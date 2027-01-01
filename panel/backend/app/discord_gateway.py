"""Lightweight Discord Gateway WebSocket tracker for full member nicknames, presence, and voice channels.

Requires an optional `DISCORD_BOT_TOKEN` with `GUILDS`, `GUILD_MEMBERS`, `GUILD_VOICE_STATES`,
and `GUILD_PRESENCES` intents enabled in the Discord Developer Portal. When not configured or
disconnected, `/api/discord-widget` gracefully falls back to Discord's public `widget.json`.
"""

from __future__ import annotations

import json
import logging
import threading
import time
from typing import Any

from websockets.sync.client import connect as ws_connect

logger = logging.getLogger("bf3panel.discord")

DISCORD_GATEWAY_URL = "wss://gateway.discord.gg/?v=10&encoding=json"
# GUILDS (1) | GUILD_MEMBERS (2) | GUILD_VOICE_STATES (128) | GUILD_PRESENCES (256)
DISCORD_INTENTS = 1 | 2 | 128 | 256


def _build_avatar_url(user: dict[str, Any], member_avatar: str | None = None, guild_id: str = "") -> str:
    uid = str(user.get("id") or "").strip()
    if not uid:
        return ""
    if member_avatar and guild_id:
        ext = "gif" if member_avatar.startswith("a_") else "png"
        return f"https://cdn.discordapp.com/guilds/{guild_id}/users/{uid}/avatars/{member_avatar}.{ext}?size=64"
    avatar = str(user.get("avatar") or "").strip()
    if avatar:
        ext = "gif" if avatar.startswith("a_") else "png"
        return f"https://cdn.discordapp.com/avatars/{uid}/{avatar}.{ext}?size=64"
    try:
        idx = (int(uid) >> 22) % 6
    except ValueError:
        idx = 0
    return f"https://cdn.discordapp.com/embed/avatars/{idx}.png"


def _extract_display_name(member: dict[str, Any], user: dict[str, Any]) -> str:
    for candidate in (
        member.get("nick"),
        user.get("global_name"),
        user.get("username"),
    ):
        val = str(candidate or "").strip()
        if val:
            return val
    return ""


def _extract_game_name(activities: Any) -> str:
    if not isinstance(activities, list):
        return ""
    for act in activities:
        if not isinstance(act, dict):
            continue
        # Type 0 = Playing, Type 1 = Streaming, Type 3 = Watching, Type 5 = Competing
        if int(act.get("type", 0) or 0) in {0, 1, 3, 5}:
            name = str(act.get("name") or "").strip()
            if name:
                return name
    return ""


class DiscordGatewayTracker:
    """Maintains live in-memory guild presence & voice state via Discord Gateway v10."""

    def __init__(self, bot_token: str) -> None:
        self._token = (bot_token or "").strip()
        self._lock = threading.Lock()
        self._stop_event = threading.Event()
        self._thread: threading.Thread | None = None
        self._connected = False
        # guild_id -> {name, channels: {cid: {id, name, position}}, members: {uid: {...}}, presences: {uid: {...}}, voice_states: {uid: cid}}
        self._guilds: dict[str, dict[str, Any]] = {}

    @property
    def enabled(self) -> bool:
        return bool(self._token)

    @property
    def connected(self) -> bool:
        with self._lock:
            return self._connected

    def start(self) -> None:
        if not self._token:
            return
        if self._thread and self._thread.is_alive():
            return
        self._stop_event.clear()
        self._thread = threading.Thread(
            target=self._run_loop,
            name="discord-gateway-tracker",
            daemon=True,
        )
        self._thread.start()
        logger.info("Discord Gateway tracker started")

    def stop(self) -> None:
        self._stop_event.set()
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=3.0)
        with self._lock:
            self._connected = False

    def handle_dispatch(self, event_type: str, data: dict[str, Any]) -> None:
        """Process a Discord Gateway dispatch event (exposed for unit tests)."""
        if not isinstance(data, dict):
            return
        with self._lock:
            if event_type == "GUILD_CREATE":
                gid = str(data.get("id") or "").strip()
                if not gid:
                    return
                channels: dict[str, dict[str, Any]] = {}
                for ch in data.get("channels") or []:
                    if not isinstance(ch, dict):
                        continue
                    # Voice (2) or Stage Voice (13)
                    if int(ch.get("type", -1) or -1) not in {2, 13}:
                        continue
                    cid = str(ch.get("id") or "").strip()
                    cname = str(ch.get("name") or "").strip()
                    if cid and cname:
                        channels[cid] = {
                            "id": cid,
                            "name": cname,
                            "position": int(ch.get("position", 0) or 0),
                        }

                members: dict[str, dict[str, Any]] = {}
                for m in data.get("members") or []:
                    if not isinstance(m, dict):
                        continue
                    user = m.get("user") if isinstance(m.get("user"), dict) else {}
                    if user.get("bot"):
                        continue
                    uid = str(user.get("id") or "").strip()
                    dname = _extract_display_name(m, user)
                    if uid and dname:
                        members[uid] = {
                            "id": uid,
                            "username": dname,
                            "avatar_url": _build_avatar_url(user, m.get("avatar"), gid),
                        }

                presences: dict[str, dict[str, Any]] = {}
                for pr in data.get("presences") or []:
                    if not isinstance(pr, dict):
                        continue
                    user = pr.get("user") if isinstance(pr.get("user"), dict) else {}
                    uid = str(user.get("id") or "").strip()
                    if not uid:
                        continue
                    presences[uid] = {
                        "status": str(pr.get("status") or "offline"),
                        "game": _extract_game_name(pr.get("activities")),
                    }

                voice_states: dict[str, str] = {}
                for vs in data.get("voice_states") or []:
                    if not isinstance(vs, dict):
                        continue
                    uid = str(vs.get("user_id") or "").strip()
                    cid = str(vs.get("channel_id") or "").strip()
                    if uid and cid:
                        voice_states[uid] = cid

                self._guilds[gid] = {
                    "name": str(data.get("name") or "Discord"),
                    "channels": channels,
                    "members": members,
                    "presences": presences,
                    "voice_states": voice_states,
                }
                return

            gid = str(data.get("guild_id") or "").strip()
            guild = self._guilds.get(gid)
            if guild is None:
                return

            if event_type == "PRESENCE_UPDATE":
                user = data.get("user") if isinstance(data.get("user"), dict) else {}
                uid = str(user.get("id") or "").strip()
                if not uid or user.get("bot"):
                    return
                status = str(data.get("status") or "offline")
                if status == "offline":
                    guild["presences"].pop(uid, None)
                else:
                    guild["presences"][uid] = {
                        "status": status,
                        "game": _extract_game_name(data.get("activities")),
                    }
                if uid not in guild["members"]:
                    dname = _extract_display_name({}, user)
                    if dname:
                        guild["members"][uid] = {
                            "id": uid,
                            "username": dname,
                            "avatar_url": _build_avatar_url(user, None, gid),
                        }

            elif event_type == "VOICE_STATE_UPDATE":
                uid = str(data.get("user_id") or "").strip()
                cid = str(data.get("channel_id") or "").strip()
                member = data.get("member") if isinstance(data.get("member"), dict) else {}
                user = member.get("user") if isinstance(member.get("user"), dict) else {}
                if user.get("bot"):
                    return
                if uid and user:
                    dname = _extract_display_name(member, user)
                    if dname:
                        guild["members"][uid] = {
                            "id": uid,
                            "username": dname,
                            "avatar_url": _build_avatar_url(user, member.get("avatar"), gid),
                        }
                if uid:
                    if cid:
                        guild["voice_states"][uid] = cid
                    else:
                        guild["voice_states"].pop(uid, None)

            elif event_type in {"GUILD_MEMBER_ADD", "GUILD_MEMBER_UPDATE"}:
                user = data.get("user") if isinstance(data.get("user"), dict) else {}
                if user.get("bot"):
                    return
                uid = str(user.get("id") or "").strip()
                dname = _extract_display_name(data, user)
                if uid and dname:
                    guild["members"][uid] = {
                        "id": uid,
                        "username": dname,
                        "avatar_url": _build_avatar_url(user, data.get("avatar"), gid),
                    }

            elif event_type == "GUILD_MEMBER_REMOVE":
                user = data.get("user") if isinstance(data.get("user"), dict) else {}
                uid = str(user.get("id") or "").strip()
                if uid:
                    guild["members"].pop(uid, None)
                    guild["presences"].pop(uid, None)
                    guild["voice_states"].pop(uid, None)

            elif event_type in {"CHANNEL_CREATE", "CHANNEL_UPDATE"}:
                if int(data.get("type", -1) or -1) in {2, 13}:
                    cid = str(data.get("id") or "").strip()
                    cname = str(data.get("name") or "").strip()
                    if cid and cname:
                        guild["channels"][cid] = {
                            "id": cid,
                            "name": cname,
                            "position": int(data.get("position", 0) or 0),
                        }

            elif event_type == "CHANNEL_DELETE":
                cid = str(data.get("id") or "").strip()
                if cid:
                    guild["channels"].pop(cid, None)

    def get_widget_snapshot(self, guild_id: str, invite_url: str = "") -> dict[str, Any] | None:
        """Return a `/api/discord-widget`-compatible payload for `guild_id`, or None if unavailable."""
        gid = (guild_id or "").strip()
        if not gid:
            return None
        with self._lock:
            guild = self._guilds.get(gid)
            if guild is None:
                return None

            status_rank = {"online": 0, "idle": 1, "dnd": 2}
            members_map: dict[str, dict[str, Any]] = guild["members"]
            presences_map: dict[str, dict[str, Any]] = guild["presences"]
            voice_map: dict[str, str] = guild["voice_states"]

            online_ids = set(presences_map.keys()) | set(voice_map.keys())
            parsed_members: list[dict[str, Any]] = []
            members_by_channel: dict[str, list[dict[str, Any]]] = {}

            for uid in online_ids:
                m_info = members_map.get(uid)
                if not m_info:
                    continue
                pr = presences_map.get(uid) or {}
                st = str(pr.get("status") or "online")
                if st == "offline" and uid not in voice_map:
                    continue
                ch_id = voice_map.get(uid, "")
                entry = {
                    "id": uid,
                    "username": m_info["username"],
                    "status": "online" if st == "offline" else st,
                    "avatar_url": m_info["avatar_url"],
                    "game": str(pr.get("game") or ""),
                    "channel_id": ch_id,
                }
                parsed_members.append(entry)
                if ch_id:
                    members_by_channel.setdefault(ch_id, []).append(entry)

            parsed_members.sort(
                key=lambda x: (
                    0 if x["channel_id"] else 1,
                    status_rank.get(x["status"], 3),
                    x["username"].lower(),
                )
            )

            parsed_channels: list[dict[str, Any]] = []
            for ch in sorted(
                guild["channels"].values(),
                key=lambda c: (int(c.get("position", 0)), str(c.get("name", "")).lower()),
            ):
                cid = ch["id"]
                ch_members = sorted(
                    members_by_channel.get(cid, []),
                    key=lambda x: x["username"].lower(),
                )
                parsed_channels.append(
                    {
                        "id": cid,
                        "name": ch["name"],
                        "members": [
                            {
                                "id": cm["id"],
                                "username": cm["username"],
                                "avatar_url": cm["avatar_url"],
                            }
                            for cm in ch_members
                        ],
                    }
                )

            return {
                "configured": True,
                "online": True,
                "server_id": gid,
                "server_name": guild["name"],
                "presence_count": len(parsed_members),
                "invite_url": invite_url,
                "channels": parsed_channels[:12],
                "members": parsed_members[:24],
                "error": None,
            }

    def _run_loop(self) -> None:
        backoff = 3.0
        while not self._stop_event.is_set():
            try:
                self._connect_and_listen()
                backoff = 3.0
            except Exception as exc:
                logger.warning("Discord Gateway disconnected (%s); retrying in %.0fs", exc, backoff)
                with self._lock:
                    self._connected = False
                self._stop_event.wait(backoff)
                backoff = min(60.0, backoff * 2.0)

    def _connect_and_listen(self) -> None:
        last_seq: int | None = None
        with ws_connect(
            DISCORD_GATEWAY_URL,
            open_timeout=8.0,
            close_timeout=3.0,
            max_size=4 * 1024 * 1024,
        ) as ws:
            hello_raw = ws.recv(timeout=10.0)
            hello = json.loads(hello_raw)
            if hello.get("op") != 10:
                raise RuntimeError(f"Unexpected Discord Gateway hello op: {hello.get('op')}")
            heartbeat_interval = max(
                10.0, float((hello.get("d") or {}).get("heartbeat_interval", 41250)) / 1000.0
            )

            identify = {
                "op": 2,
                "d": {
                    "token": self._token,
                    "intents": DISCORD_INTENTS,
                    "properties": {
                        "os": "linux",
                        "browser": "bf3-vu-battlepanel",
                        "device": "bf3-vu-battlepanel",
                    },
                },
            }
            ws.send(json.dumps(identify))
            with self._lock:
                self._connected = True
            last_hb = time.monotonic()

            while not self._stop_event.is_set():
                now = time.monotonic()
                if (now - last_hb) >= heartbeat_interval:
                    ws.send(json.dumps({"op": 1, "d": last_seq}))
                    last_hb = now

                try:
                    raw = ws.recv(timeout=2.0)
                except TimeoutError:
                    continue

                msg = json.loads(raw)
                seq = msg.get("s")
                if seq is not None:
                    last_seq = int(seq)

                op = msg.get("op")
                if op == 0:
                    ev_type = str(msg.get("t") or "")
                    ev_data = msg.get("d")
                    if isinstance(ev_data, dict):
                        self.handle_dispatch(ev_type, ev_data)
                elif op == 1:
                    ws.send(json.dumps({"op": 1, "d": last_seq}))
                    last_hb = time.monotonic()
                elif op in {7, 9}:
                    logger.info("Discord Gateway requested reconnect (op=%s)", op)
                    return
