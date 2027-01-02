"""Persistent Frostbite 2 RCON event listener for live player.onKill telemetry."""

from __future__ import annotations

from collections import deque
from datetime import datetime, timezone
import hashlib
import logging
import socket
import threading
import time
from typing import Any, Callable

from .battle_reports import (
    build_and_save_battle_report,
    compute_vu_telemetry_deltas,
    fetch_vu_round_telemetry,
)
from .collector import is_bot_player
from .config import Settings
from .db import RankingStore
from .rcon import (
    FROM_SERVER_BIT,
    IS_RESPONSE_BIT,
    SEQUENCE_MASK,
    FrostbiteRconClient,
    RconError,
    decode_packet,
    encode_packet,
    parse_players,
    read_response_packet,
)

logger = logging.getLogger("bf3panel.events")


class RconEventListener:
    """Maintains a persistent RCON connection with `admin.eventsEnabled true`.

    Captures `player.onKill` events in real time to populate Battlelog-style weapon,
    headshot, killstreak, and rivalry statistics in SQLite plus a live killfeed buffer.
    """

    def __init__(
        self,
        settings: Settings,
        store: RankingStore,
        rcon: FrostbiteRconClient | None = None,
        snapshot_provider: Callable[[], dict[str, Any]] | None = None,
    ) -> None:
        self._settings = settings
        self._store = store
        self._rcon = rcon
        self._snapshot_provider = snapshot_provider
        self._stop_event = threading.Event()
        self._thread: threading.Thread | None = None
        self._lock = threading.Lock()
        self._streaks: dict[str, int] = {}
        self._overall_streaks: dict[str, int] = {}
        self._multikill_window: dict[str, tuple[float, int]] = {}
        self._pvp_multikill_window: dict[str, tuple[float, int]] = {}
        self._round_player_stats: dict[str, dict[str, int]] = {}
        self._round_weapons: dict[str, dict[str, Any]] = {}
        self._round_rivalries: dict[tuple[str, str], dict[str, Any]] = {}
        self._synced_round_vehicles: dict[str, dict[str, dict[str, int]]] = {}
        self._synced_round_accuracy: dict[str, dict[str, dict[str, int]]] = {}
        self._last_vu_sync_at: float = 0.0
        self._has_unsynced_round_activity: bool = False
        self._pending_round_over: dict[str, Any] | None = None
        self._last_report_saved_at: float = 0.0
        self._killfeed: deque[dict[str, Any]] = deque(maxlen=40)
        self._chatfeed: deque[dict[str, Any]] = deque(maxlen=60)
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

    def get_chatfeed(self, limit: int = 30) -> list[dict[str, Any]]:
        safe = max(1, min(limit, 60))
        with self._lock:
            return list(self._chatfeed)[:safe]

    @property
    def connected(self) -> bool:
        return self._connected

    @property
    def last_report_saved_at(self) -> float:
        with self._lock:
            return self._last_report_saved_at

    @property
    def has_pending_round_over(self) -> bool:
        with self._lock:
            return self._pending_round_over is not None

    def reset_runtime_tracking(self) -> None:
        """Clear in-memory streaks, active round weapons, and killfeed after a stats reset."""
        with self._lock:
            self._streaks.clear()
            self._overall_streaks.clear()
            self._multikill_window.clear()
            self._pvp_multikill_window.clear()
            self._round_player_stats.clear()
            self._round_weapons.clear()
            self._round_rivalries.clear()
            self._synced_round_vehicles.clear()
            self._synced_round_accuracy.clear()
            self._last_vu_sync_at = 0.0
            self._has_unsynced_round_activity = False
            self._killfeed.clear()

    def consume_synced_round_telemetry(
        self,
    ) -> tuple[dict[str, dict[str, dict[str, int]]], dict[str, dict[str, dict[str, int]]]]:
        """Return a snapshot of already-persisted live telemetry deltas and reset round baselines."""
        with self._lock:
            synced_v = {
                pk: {vid: dict(st) for vid, st in vmap.items()}
                for pk, vmap in self._synced_round_vehicles.items()
            }
            synced_acc = {
                pk: {wid: dict(st) for wid, st in amap.items()}
                for pk, amap in self._synced_round_accuracy.items()
            }
            self._synced_round_vehicles.clear()
            self._synced_round_accuracy.clear()
            self._has_unsynced_round_activity = False
            return synced_v, synced_acc

    def sync_live_vu_telemetry(self, force: bool = False, min_interval_seconds: float = 30.0) -> int:
        """Incrementally reconcile live `bp.roundStats current` vehicle kills and weapon accuracy.

        Prevents vehicle kills from remaining stuck as generic `Death` (`Environment / Vehicle`)
        during active rounds, when a player leaves early, or when a round ends without `onRoundOver`.
        """
        if self._rcon is None:
            return 0
        now = time.monotonic()
        with self._lock:
            if not force:
                if not self._has_unsynced_round_activity:
                    return 0
                if (now - self._last_vu_sync_at) < min_interval_seconds:
                    return 0
            self._last_vu_sync_at = now

        vu_telemetry = fetch_vu_round_telemetry(self._rcon, mode="current")
        if not vu_telemetry:
            return 0

        with self._lock:
            vehicle_deltas, accuracy_deltas = compute_vu_telemetry_deltas(
                vu_telemetry,
                self._synced_round_vehicles,
                self._synced_round_accuracy,
                bot_prefixes=self._settings.bot_prefixes,
            )
            self._has_unsynced_round_activity = False

        updated_players: set[str] = set()
        for player_name, v_delta in vehicle_deltas:
            self._store.reconcile_player_vehicle_kills(player_name, v_delta)
            updated_players.add(player_name.lower())
        for player_name, acc_delta in accuracy_deltas:
            self._store.add_player_weapon_accuracy(player_name, acc_delta)
            updated_players.add(player_name.lower())
        return len(updated_players)

    def flush_pending_round_over(self, force: bool = False) -> int | None:
        """Finalize any pending round-over battle report if players arrived or timeout elapsed."""
        with self._lock:
            pending = self._pending_round_over
            if pending is None:
                return None
            if not force and (time.monotonic() - float(pending["started_at"])) < 2.0:
                return None
            self._pending_round_over = None

        vu_telemetry = fetch_vu_round_telemetry(self._rcon, mode="last")
        report_id = build_and_save_battle_report(
            store=self._store,
            map_id=pending["map_id"],
            gamemode=pending["gamemode"],
            duration_seconds=pending["duration_seconds"],
            winning_team=pending["winning_team"],
            us_tickets=pending["us_tickets"],
            ru_tickets=pending["ru_tickets"],
            human_players=pending["human_players"],
            bot_count=pending["bot_count"],
            round_kill_stats=pending["round_kill_stats"],
            round_weapons=pending["round_weapons"],
            round_rivalries=pending.get("round_rivalries"),
            vu_telemetry=vu_telemetry,
            bot_prefixes=self._settings.bot_prefixes,
            already_synced_vehicles=pending.get("synced_vehicles"),
            already_synced_accuracy=pending.get("synced_accuracy"),
        )
        if report_id is not None:
            with self._lock:
                self._last_report_saved_at = time.monotonic()
            logger.info(
                "Saved Battle Report #%d (%s / %s, %d humans, source=%s)",
                report_id,
                pending["map_id"],
                pending["gamemode"],
                len(pending["human_players"]),
                "rcon+vu_mod" if vu_telemetry is not None else "rcon",
            )
        return report_id

    def handle_event_words(self, words: list[str]) -> dict[str, Any] | None:
        """Process a single Frostbite server event word list (unit-testable)."""
        if not words:
            return None
        event_name = words[0]

        if event_name in {"player.onJoin", "player.onAuthenticated"} and len(words) >= 2:
            player_name = words[1].strip()
            player_guid = words[2].strip() if len(words) >= 3 else ""
            if player_name and not is_bot_player(
                {"name": player_name, "guid": player_guid}, self._settings.bot_prefixes
            ):
                self._store.record_player_first_seen(player_name)
            return None

        if event_name == "player.onLeave" and len(words) >= 2:
            player_name = words[1].strip()
            if player_name and not is_bot_player(
                {"name": player_name, "guid": ""}, self._settings.bot_prefixes
            ):
                self.sync_live_vu_telemetry(force=True)
            return None

        if event_name == "server.onLevelLoaded":
            with self._lock:
                self._synced_round_vehicles.clear()
                self._synced_round_accuracy.clear()
                self._has_unsynced_round_activity = False
            return None

        if event_name == "server.onRoundOver":
            winning_team = 0
            if len(words) >= 2:
                try:
                    winning_team = int(words[1])
                except ValueError:
                    winning_team = 0

            snap = self._snapshot_provider() if self._snapshot_provider else {}
            server = snap.get("server") if isinstance(snap, dict) else None
            server = server if isinstance(server, dict) else {}
            players_obj = snap.get("players") if isinstance(snap, dict) else {}
            fallback_humans: list[dict[str, Any]] = []
            if isinstance(players_obj, dict):
                for bucket in ("us", "ru", "unassigned"):
                    items = players_obj.get(bucket)
                    if isinstance(items, list):
                        fallback_humans.extend(items)
            bots_obj = snap.get("bots") if isinstance(snap, dict) else {}
            fallback_bots = int(bots_obj.get("count", 0)) if isinstance(bots_obj, dict) else 0

            with self._lock:
                round_kill_stats = {k: dict(v) for k, v in self._round_player_stats.items()}
                round_weapons = {k: dict(v) for k, v in self._round_weapons.items()}
                round_rivalries = [dict(v) for v in self._round_rivalries.values()]
                synced_vehicles = {
                    pk: {vid: dict(st) for vid, st in vmap.items()}
                    for pk, vmap in self._synced_round_vehicles.items()
                }
                synced_accuracy = {
                    pk: {wid: dict(st) for wid, st in amap.items()}
                    for pk, amap in self._synced_round_accuracy.items()
                }
                self._streaks.clear()
                self._overall_streaks.clear()
                self._multikill_window.clear()
                self._pvp_multikill_window.clear()
                self._round_player_stats.clear()
                self._round_weapons.clear()
                self._round_rivalries.clear()
                self._synced_round_vehicles.clear()
                self._synced_round_accuracy.clear()
                self._has_unsynced_round_activity = False
                self._pending_round_over = {
                    "started_at": time.monotonic(),
                    "map_id": str(server.get("map_id") or ""),
                    "gamemode": str(server.get("gamemode") or ""),
                    "duration_seconds": int(server.get("round_time_seconds") or 0),
                    "winning_team": winning_team,
                    "us_tickets": int(server.get("us_tickets") or 0),
                    "ru_tickets": int(server.get("ru_tickets") or 0),
                    "human_players": fallback_humans,
                    "bot_count": fallback_bots,
                    "round_kill_stats": round_kill_stats,
                    "round_weapons": round_weapons,
                    "round_rivalries": round_rivalries,
                    "synced_vehicles": synced_vehicles,
                    "synced_accuracy": synced_accuracy,
                }
            return None

        if event_name == "server.onRoundOverTeamScores" and len(words) >= 4:
            try:
                num_teams = int(words[1])
                us_score = int(float(words[2])) if num_teams >= 1 else 0
                ru_score = int(float(words[3])) if num_teams >= 2 else 0
            except ValueError:
                return None
            with self._lock:
                if self._pending_round_over is not None:
                    self._pending_round_over["us_tickets"] = max(0, us_score)
                    self._pending_round_over["ru_tickets"] = max(0, ru_score)
            return None

        if event_name == "server.onRoundOverPlayers" and len(words) >= 3:
            try:
                all_players = parse_players(["OK", *words[1:]])
            except RconError:
                return None
            humans: list[dict[str, Any]] = []
            bot_count = 0
            for p in all_players:
                if is_bot_player(p, self._settings.bot_prefixes):
                    bot_count += 1
                else:
                    humans.append(p)
            with self._lock:
                if self._pending_round_over is not None:
                    self._pending_round_over["human_players"] = humans
                    self._pending_round_over["bot_count"] = bot_count
            self.flush_pending_round_over(force=True)
            return None

        if event_name == "player.onKill" and len(words) >= 5:
            killer = words[1].strip()
            victim = words[2].strip()
            weapon = words[3].strip()
            headshot = words[4].strip().lower() == "true"

            killer_is_bot = is_bot_player({"name": killer, "guid": ""}, self._settings.bot_prefixes) if killer else False
            victim_is_bot = is_bot_player({"name": victim, "guid": ""}, self._settings.bot_prefixes) if victim else False

            killer_streak = 0
            killer_overall_streak = 0
            with self._lock:
                if killer and not killer_is_bot:
                    self._has_unsynced_round_activity = True
                if victim and not victim_is_bot:
                    self._streaks[victim.lower()] = 0
                    self._overall_streaks[victim.lower()] = 0
                if killer and not killer_is_bot and killer.lower() != victim.lower():
                    k_key = killer.lower()
                    killer_overall_streak = self._overall_streaks.get(k_key, 0) + 1
                    self._overall_streaks[k_key] = killer_overall_streak
                    if not victim_is_bot:
                        killer_streak = self._streaks.get(k_key, 0) + 1
                        self._streaks[k_key] = killer_streak

            snap = self._snapshot_provider() if self._snapshot_provider else {}
            server = snap.get("server") if isinstance(snap, dict) else None
            server = server if isinstance(server, dict) else {}
            cur_map_id = str(server.get("map_id") or "")
            cur_map_name = str(server.get("map_name") or "")

            entry = self._store.record_kill_event(
                killer_name=killer,
                victim_name=victim,
                raw_weapon=weapon,
                headshot=headshot,
                killer_is_bot=killer_is_bot,
                victim_is_bot=victim_is_bot,
                killer_streak=killer_streak,
                killer_overall_streak=killer_overall_streak,
                map_id=cur_map_id,
                map_name=cur_map_name,
            )
            with self._lock:
                def _ensure_ps(p_key: str) -> dict[str, int]:
                    return self._round_player_stats.setdefault(
                        p_key,
                        {
                            "headshots": 0,
                            "best_streak": 0,
                            "melee_kills": 0,
                            "explosive_kills": 0,
                            "best_multikill": 0,
                            "pvp_kills": 0,
                            "pvp_deaths": 0,
                            "pvp_melee_kills": 0,
                            "pvp_explosive_kills": 0,
                            "pvp_best_multikill": 0,
                        },
                    )

                if victim and not victim_is_bot and not killer_is_bot and killer and killer.lower() != victim.lower():
                    _ensure_ps(victim.lower())["pvp_deaths"] += 1

                if killer and not killer_is_bot and killer.lower() != victim.lower():
                    k_key = killer.lower()
                    ps = _ensure_ps(k_key)
                    now_ts = time.monotonic()

                    if not victim_is_bot:
                        ps["pvp_kills"] += 1
                        if headshot:
                            ps["headshots"] += 1
                        if killer_streak > ps["best_streak"]:
                            ps["best_streak"] = killer_streak
                        if entry["weapon_category"] == "Melee":
                            ps["pvp_melee_kills"] += 1
                        elif entry["weapon_category"] == "Explosive":
                            ps["pvp_explosive_kills"] += 1
                        prev_pvp_ts, prev_pvp_mk = self._pvp_multikill_window.get(k_key, (0.0, 0))
                        cur_pvp_mk = (prev_pvp_mk + 1) if (now_ts - prev_pvp_ts) <= 5.0 else 1
                        self._pvp_multikill_window[k_key] = (now_ts, cur_pvp_mk)
                        if cur_pvp_mk > ps["pvp_best_multikill"]:
                            ps["pvp_best_multikill"] = cur_pvp_mk
                        r_key = (k_key, victim.lower())
                        rv = self._round_rivalries.setdefault(
                            r_key, {"killer": killer, "victim": victim, "kills": 0}
                        )
                        rv["kills"] += 1

                    if entry["weapon_category"] == "Melee":
                        ps["melee_kills"] += 1
                    elif entry["weapon_category"] == "Explosive":
                        ps["explosive_kills"] += 1

                    prev_ts, prev_mk = self._multikill_window.get(k_key, (0.0, 0))
                    cur_mk = (prev_mk + 1) if (now_ts - prev_ts) <= 5.0 else 1
                    self._multikill_window[k_key] = (now_ts, cur_mk)
                    if cur_mk > ps["best_multikill"]:
                        ps["best_multikill"] = cur_mk

                    w_id = entry["weapon_id"]
                    ws = self._round_weapons.setdefault(
                        w_id,
                        {
                            "weapon_id": w_id,
                            "weapon_name": entry["weapon_name"],
                            "category": entry["weapon_category"],
                            "kills": 0,
                            "headshots": 0,
                        },
                    )
                    ws["kills"] += 1
                    if headshot:
                        ws["headshots"] += 1

                self._killfeed.appendleft(entry)
            return entry

        if event_name == "player.onChat" and len(words) >= 3:
            speaker = words[1].strip()
            text = words[2].strip()
            if not text:
                return None
            raw_target = words[3].strip().lower() if len(words) >= 4 else "all"
            target_scope = "all"
            if raw_target == "team" and len(words) >= 5:
                team_str = words[4].strip()
                target_scope = "us" if team_str == "1" else "ru" if team_str == "2" else "team"
            elif raw_target == "squad":
                target_scope = "squad"
            elif raw_target == "player":
                target_scope = "player"

            speaker_is_bot = (
                is_bot_player({"name": speaker, "guid": ""}, self._settings.bot_prefixes)
                if speaker and speaker.lower() != "server"
                else False
            )
            chat_entry = {
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "speaker": speaker or "Server",
                "message": text[:300],
                "scope": target_scope,
                "is_server": speaker.lower() == "server",
                "is_bot": speaker_is_bot,
            }
            with self._lock:
                self._chatfeed.appendleft(chat_entry)
            return chat_entry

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
            sent_seq = seq
            sock.sendall(encode_packet(words, sequence=sent_seq))
            seq += 1
            return read_response_packet(sock, sent_seq)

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
                    self.flush_pending_round_over(force=False)
                    self.sync_live_vu_telemetry(force=False)
                    if time.monotonic() - last_keepalive >= 25.0:
                        sock.sendall(encode_packet(["version"], sequence=seq))
                        seq += 1
                        last_keepalive = time.monotonic()
                    continue

                is_from_server = bool(raw_seq & FROM_SERVER_BIT)
                is_response = bool(raw_seq & IS_RESPONSE_BIT)

                if is_from_server and not is_response:
                    # Acknowledge server-initiated Frostbite event packet
                    ack_pkt = encode_packet(
                        ["OK"],
                        sequence=raw_seq & SEQUENCE_MASK,
                        is_response=True,
                        from_server=True,
                    )
                    sock.sendall(ack_pkt)
                    self.handle_event_words(words)
                    self.sync_live_vu_telemetry(force=False)
        finally:
            self._connected = False
            try:
                sock.close()
            except OSError:
                pass
