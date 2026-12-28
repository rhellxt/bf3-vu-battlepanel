"""Persistent Frostbite 2 RCON event listener for live player.onKill telemetry."""

from __future__ import annotations

from collections import deque
import hashlib
import logging
import socket
import threading
import time
from typing import Any

from .collector import is_bot_player
from .config import Settings
from .db import RankingStore
from .rcon import RconError, decode_packet, encode_packet

logger = logging.getLogger("bf3panel.events")

FROM_SERVER_BIT = 0x80000000
IS_RESPONSE_BIT = 0x40000000


class RconEventListener:
    """Maintains a persistent RCON connection with `admin.eventsEnabled true`.

    Captures `player.onKill` events in real time to populate Battlelog-style weapon,
    headshot, killstreak, and rivalry statistics in SQLite plus a live killfeed buffer.
    """

    def __init__(self, settings: Settings, store: RankingStore) -> None:
        self._settings = settings
        self._store = store
        self._stop_event = threading.Event()
        self._thread: threading.Thread | None = None
        self._lock = threading.Lock()
        self._streaks: dict[str, int] = {}
        self._killfeed: deque[dict[str, Any]] = deque(maxlen=40)
        self._connected = False

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop_event.clear()
        self._thread = threading.Thread(target=self._run_loop, name="rcon-events", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop_event.set()
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=3.0)

    def get_killfeed(self, limit: int = 20) -> list[dict[str, Any]]:
        safe = max(1, min(limit, 40))
        with self._lock:
            return list(self._killfeed)[:safe]

    @property
    def connected(self) -> bool:
        return self._connected

    def handle_event_words(self, words: list[str]) -> dict[str, Any] | None:
        """Process a single Frostbite server event word list (unit-testable)."""
        if not words:
            return None
        event_name = words[0]

        if event_name == "server.onRoundOver":
            with self._lock:
                self._streaks.clear()
            return None

        if event_name == "player.onKill" and len(words) >= 5:
            killer = words[1].strip()
            victim = words[2].strip()
            weapon = words[3].strip()
            headshot = words[4].strip().lower() == "true"

            killer_is_bot = is_bot_player({"name": killer, "guid": ""}, self._settings.bot_prefixes) if killer else False
            victim_is_bot = is_bot_player({"name": victim, "guid": ""}, self._settings.bot_prefixes) if victim else False

            killer_streak = 0
            with self._lock:
                if victim and not victim_is_bot:
                    self._streaks[victim.lower()] = 0
                if killer and not killer_is_bot and not victim_is_bot and killer.lower() != victim.lower():
                    k_key = killer.lower()
                    killer_streak = self._streaks.get(k_key, 0) + 1
                    self._streaks[k_key] = killer_streak

            entry = self._store.record_kill_event(
                killer_name=killer,
                victim_name=victim,
                raw_weapon=weapon,
                headshot=headshot,
                killer_is_bot=killer_is_bot,
                victim_is_bot=victim_is_bot,
                killer_streak=killer_streak,
            )
            with self._lock:
                self._killfeed.appendleft(entry)
            return entry

        return None

    def _run_loop(self) -> None:
        backoff = 3.0
        while not self._stop_event.is_set():
            if not self._settings.rcon_password:
                self._stop_event.wait(10.0)
                continue
            try:
                self._listen_session()
                backoff = 3.0
            except Exception as exc:
                self._connected = False
                logger.warning("RCON event stream disconnected: %s (retrying in %.0fs)", exc, backoff)
                self._stop_event.wait(backoff)
                backoff = min(backoff * 1.5, 15.0)

    def _listen_session(self) -> None:
        sock = socket.create_connection(
            (self._settings.rcon_host, self._settings.rcon_port),
            timeout=self._settings.rcon_timeout,
        )
        sock.settimeout(self._settings.rcon_timeout)
        seq = 1

        def send_cmd(words: list[str]) -> list[str]:
            nonlocal seq
            sock.sendall(encode_packet(words, sequence=seq))
            seq += 1
            _, resp = decode_packet(sock)
            return resp

        try:
            salt_resp = send_cmd(["login.hashed"])
            if not salt_resp or salt_resp[0] != "OK" or len(salt_resp) < 2:
                raise RconError(f"Event stream login challenge failed: {salt_resp}")
            salt = bytes.fromhex(salt_resp[1])
            digest = hashlib.md5(salt + self._settings.rcon_password.encode("utf-8")).hexdigest().upper()
            auth_resp = send_cmd(["login.hashed", digest])
            if not auth_resp or auth_resp[0] != "OK":
                raise RconError(f"Event stream auth failed: {auth_resp}")

            ev_resp = send_cmd(["admin.eventsEnabled", "true"])
            if not ev_resp or ev_resp[0] != "OK":
                raise RconError(f"admin.eventsEnabled failed: {ev_resp}")

            self._connected = True
            logger.info("RCON event stream connected (admin.eventsEnabled true)")

            sock.settimeout(2.0)
            last_keepalive = time.monotonic()

            while not self._stop_event.is_set():
                try:
                    raw_seq, words = decode_packet(sock)
                except socket.timeout:
                    if time.monotonic() - last_keepalive >= 25.0:
                        sock.sendall(encode_packet(["version"], sequence=seq))
                        seq += 1
                        last_keepalive = time.monotonic()
                    continue

                is_from_server = bool(raw_seq & FROM_SERVER_BIT)
                is_response = bool(raw_seq & IS_RESPONSE_BIT)

                if is_from_server and not is_response:
                    # Acknowledge server-initiated Frostbite event packet
                    ack_seq = (raw_seq & 0x3FFFFFFF) | FROM_SERVER_BIT | IS_RESPONSE_BIT
                    ack_pkt = _encode_raw_packet(["OK"], header_seq=ack_seq)
                    sock.sendall(ack_pkt)
                    self.handle_event_words(words)
        finally:
            self._connected = False
            try:
                sock.close()
            except OSError:
                pass


def _encode_raw_packet(words: list[str], header_seq: int) -> bytes:
    import struct

    body = bytearray()
    for word in words:
        encoded = word.encode("utf-8")
        body.extend(struct.pack("<I", len(encoded)))
        body.extend(encoded)
        body.append(0)
    total_size = 12 + len(body)
    return struct.pack("<III", header_seq, total_size, len(words)) + bytes(body)
