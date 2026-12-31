"""Frostbite 2 binary TCP RCON client for Battlefield 3 / Venice Unleashed."""

from __future__ import annotations

from dataclasses import dataclass
import hashlib
import socket
import struct
from typing import Any

from .maps_catalog import gamemode_display_name, map_display_name, squad_display_name


FROM_SERVER_BIT = 0x80000000
IS_RESPONSE_BIT = 0x40000000
SEQUENCE_MASK = 0x3FFFFFFF


class RconError(Exception):
    """Raised when RCON transport, authentication, or command execution fails."""


def encode_packet(
    words: list[str],
    sequence: int = 1,
    is_response: bool = False,
    from_server: bool = False,
) -> bytes:
    """Encode a Frostbite 2 RCON packet."""
    body = bytearray()
    for word in words:
        encoded = word.encode("utf-8")
        body.extend(struct.pack("<I", len(encoded)))
        body.extend(encoded)
        body.append(0)
    header_seq = sequence & SEQUENCE_MASK
    if from_server:
        header_seq |= FROM_SERVER_BIT
    if is_response:
        header_seq |= IS_RESPONSE_BIT
    total_size = 12 + len(body)
    return struct.pack("<III", header_seq, total_size, len(words)) + bytes(body)


def _recv_exact(sock: socket.socket, size: int) -> bytes:
    chunks = bytearray()
    while len(chunks) < size:
        chunk = sock.recv(size - len(chunks))
        if not chunk:
            raise RconError("RCON connection closed unexpectedly")
        chunks.extend(chunk)
    return bytes(chunks)


def decode_packet(sock: socket.socket) -> tuple[int, list[str]]:
    """Read and decode a single Frostbite 2 RCON packet from a TCP socket."""
    header = _recv_exact(sock, 12)
    seq, total_size, num_words = struct.unpack("<III", header)
    if total_size < 12 or total_size > 1_048_576:
        raise RconError(f"Invalid RCON packet size: {total_size}")
    payload = _recv_exact(sock, total_size - 12)
    words: list[str] = []
    pos = 0
    for _ in range(num_words):
        if pos + 4 > len(payload):
            raise RconError("Truncated RCON word length")
        word_len = struct.unpack("<I", payload[pos : pos + 4])[0]
        pos += 4
        if pos + word_len + 1 > len(payload):
            raise RconError("Truncated RCON word payload")
        words.append(payload[pos : pos + word_len].decode("utf-8", errors="replace"))
        pos += word_len + 1
    return seq, words


def read_response_packet(
    sock: socket.socket,
    expected_seq: int,
    max_skipped: int = 128,
) -> list[str]:
    """Read packets until the Frostbite response matching `expected_seq` arrives.

    Venice Unleashed may emit server-initiated event packets (FROM_SERVER_BIT set, e.g.
    `player.onKill`) on any open RCON socket when `admin.eventsEnabled true` is active.
    Those packets are acknowledged and skipped so request/response framing stays in sync.
    """
    target_seq = expected_seq & SEQUENCE_MASK
    for _ in range(max_skipped):
        raw_seq, words = decode_packet(sock)
        if raw_seq & FROM_SERVER_BIT:
            if not (raw_seq & IS_RESPONSE_BIT):
                try:
                    ack = encode_packet(
                        ["OK"],
                        sequence=raw_seq & SEQUENCE_MASK,
                        is_response=True,
                        from_server=True,
                    )
                    sock.sendall(ack)
                except OSError:
                    pass
            continue
        if (raw_seq & SEQUENCE_MASK) == target_seq:
            return words
    raise RconError(f"Timed out waiting for RCON response sequence {target_seq}")


def _to_int(value: str, default: int = 0) -> int:
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return default


def parse_server_info(words: list[str]) -> dict[str, Any]:
    """Parse Frostbite 2 `serverInfo` response words into a structured dict."""
    if not words or words[0] != "OK" or len(words) < 10:
        raise RconError(f"Unexpected serverInfo response: {words[:4]}")

    server_name = words[1]
    player_count = _to_int(words[2])
    max_players = _to_int(words[3])
    gamemode = words[4]
    map_id = words[5]
    rounds_played = _to_int(words[6])
    rounds_total = _to_int(words[7])
    num_teams = _to_int(words[8])

    idx = 9
    team_scores: list[int] = []
    for _ in range(max(0, num_teams)):
        if idx < len(words):
            team_scores.append(_to_int(words[idx]))
            idx += 1

    target_score = _to_int(words[idx]) if idx < len(words) else 0
    idx += 1
    online_state = words[idx] if idx < len(words) else ""
    idx += 1
    ranked = words[idx].lower() == "true" if idx < len(words) else False
    idx += 1
    punkbuster = words[idx].lower() == "true" if idx < len(words) else False
    idx += 1
    has_password = words[idx].lower() == "true" if idx < len(words) else False
    idx += 1
    uptime_seconds = _to_int(words[idx]) if idx < len(words) else 0
    idx += 1
    round_time_seconds = _to_int(words[idx]) if idx < len(words) else 0

    return {
        "server_name": server_name,
        "player_count": player_count,
        "max_players": max_players,
        "gamemode": gamemode,
        "gamemode_label": gamemode_display_name(gamemode),
        "map_id": map_id,
        "map_name": map_display_name(map_id),
        "rounds_played": rounds_played,
        "rounds_total": rounds_total,
        "us_tickets": team_scores[0] if len(team_scores) > 0 else 0,
        "ru_tickets": team_scores[1] if len(team_scores) > 1 else 0,
        "team_scores": team_scores,
        "target_score": target_score,
        "online_state": online_state,
        "ranked": ranked,
        "punkbuster": punkbuster,
        "has_password": has_password,
        "uptime_seconds": uptime_seconds,
        "round_time_seconds": round_time_seconds,
    }


def parse_players(words: list[str]) -> list[dict[str, Any]]:
    """Parse Frostbite 2 `listPlayers all` response, stripping sensitive fields like IP."""
    if not words or words[0] != "OK" or len(words) < 3:
        raise RconError(f"Unexpected listPlayers response: {words[:4]}")

    num_cols = _to_int(words[1])
    if num_cols <= 0 or len(words) < 3 + num_cols:
        return []
    cols = words[2 : 2 + num_cols]
    num_players = _to_int(words[2 + num_cols])
    start = 3 + num_cols

    players: list[dict[str, Any]] = []
    for i in range(num_players):
        row_start = start + i * num_cols
        row = words[row_start : row_start + num_cols]
        if len(row) < num_cols:
            break
        raw = dict(zip(cols, row))
        squad_id = _to_int(raw.get("squadId", "0"))
        players.append(
            {
                "name": raw.get("name", ""),
                "guid": raw.get("guid") or raw.get("playerGuid") or "",
                "team_id": _to_int(raw.get("teamId", "0")),
                "squad_id": squad_id,
                "squad_name": squad_display_name(squad_id),
                "kills": _to_int(raw.get("kills", "0")),
                "deaths": _to_int(raw.get("deaths", "0")),
                "score": _to_int(raw.get("score", "0")),
                "rank": _to_int(raw.get("rank", "0")),
                "ping": _to_int(raw.get("ping", "0")),
                "spectator": str(raw.get("spectator", "false")).lower() == "true",
            }
        )
    return players


def parse_player_ips(words: list[str]) -> dict[str, str]:
    """Extract lowercase player_name -> raw ip map from Frostbite `listPlayers` (internal use only)."""
    if not words or words[0] != "OK" or len(words) < 3:
        return {}
    num_cols = _to_int(words[1])
    if num_cols <= 0 or len(words) < 3 + num_cols:
        return {}
    cols = words[2 : 2 + num_cols]
    if "ip" not in cols or "name" not in cols:
        return {}
    num_players = _to_int(words[2 + num_cols])
    start = 3 + num_cols
    ip_map: dict[str, str] = {}
    for i in range(num_players):
        row_start = start + i * num_cols
        row = words[row_start : row_start + num_cols]
        if len(row) < num_cols:
            break
        raw = dict(zip(cols, row))
        name = str(raw.get("name") or "").strip().lower()
        ip_val = str(raw.get("ip") or "").strip()
        if name and ip_val:
            ip_map[name] = ip_val
    return ip_map


def parse_map_list(words: list[str]) -> list[dict[str, Any]]:
    """Parse Frostbite 2 `mapList.list` response."""
    if not words or words[0] != "OK" or len(words) < 3:
        raise RconError(f"Unexpected mapList.list response: {words[:4]}")

    num_maps = _to_int(words[1])
    words_per_map = max(1, _to_int(words[2], 3))
    entries: list[dict[str, Any]] = []
    idx = 3
    for map_idx in range(num_maps):
        chunk = words[idx : idx + words_per_map]
        if len(chunk) < 2:
            break
        map_id = chunk[0]
        gamemode = chunk[1]
        rounds = _to_int(chunk[2], 1) if len(chunk) > 2 else 1
        entries.append(
            {
                "index": map_idx,
                "map_id": map_id,
                "map_name": map_display_name(map_id),
                "gamemode": gamemode,
                "gamemode_label": gamemode_display_name(gamemode),
                "rounds": rounds,
            }
        )
        idx += words_per_map
    return entries


def parse_ban_list(words: list[str]) -> list[dict[str, Any]]:
    """Parse Frostbite 2 `banList.list` response (6 words per ban entry after OK)."""
    if not words or words[0] != "OK":
        raise RconError(f"Unexpected banList.list response: {words[:4]}")

    entries: list[dict[str, Any]] = []
    idx = 1
    while idx + 5 < len(words):
        id_type = words[idx]
        id_value = words[idx + 1]
        ban_type = words[idx + 2]
        seconds_left = _to_int(words[idx + 3], 0)
        rounds_left = _to_int(words[idx + 4], 0)
        reason = words[idx + 5]
        entries.append(
            {
                "id_type": id_type,
                "id_value": id_value,
                "ban_type": ban_type,
                "seconds_left": seconds_left,
                "rounds_left": rounds_left,
                "reason": reason,
            }
        )
        idx += 6
    return entries


@dataclass
class FrostbiteRconClient:
    host: str
    port: int
    password: str
    timeout: float = 4.0

    def _run_session(self, commands: list[list[str]], authenticate: bool = True) -> list[list[str]]:
        try:
            sock = socket.create_connection((self.host, self.port), timeout=self.timeout)
        except OSError as exc:
            raise RconError(f"Unable to connect to RCON {self.host}:{self.port}: {exc}") from exc

        sock.settimeout(self.timeout)
        seq = 1

        def send(words: list[str]) -> list[str]:
            nonlocal seq
            sent_seq = seq
            sock.sendall(encode_packet(words, sequence=sent_seq))
            seq += 1
            return read_response_packet(sock, sent_seq)

        try:
            if authenticate:
                if not self.password:
                    raise RconError("RCON_PASSWORD is not configured")
                salt_resp = send(["login.hashed"])
                if not salt_resp or salt_resp[0] != "OK" or len(salt_resp) < 2:
                    raise RconError(f"RCON login.hashed challenge failed: {salt_resp}")
                salt = bytes.fromhex(salt_resp[1])
                digest = hashlib.md5(salt + self.password.encode("utf-8")).hexdigest().upper()
                auth_resp = send(["login.hashed", digest])
                if not auth_resp or auth_resp[0] != "OK":
                    raise RconError(f"RCON authentication failed: {auth_resp}")

            return [send(cmd) for cmd in commands]
        except OSError as exc:
            raise RconError(f"RCON socket error: {exc}") from exc
        finally:
            try:
                sock.close()
            except OSError:
                pass

    def execute(self, *words: str, authenticate: bool = True) -> list[str]:
        return self._run_session([list(words)], authenticate=authenticate)[0]

    def execute_batch(
        self, commands: list[list[str]], authenticate: bool = True
    ) -> list[list[str]]:
        if not commands:
            return []
        return self._run_session(commands, authenticate=authenticate)

    def fetch_snapshot(self) -> dict[str, Any]:
        """Fetch server info, version, map list, active indices, players, and VU live specs."""
        responses = self._run_session(
            [
                ["version"],
                ["serverInfo"],
                ["mapList.getMapIndices"],
                ["mapList.list"],
                ["admin.listPlayers", "all"],
                ["vu.FrequencyMode"],
                ["vu.Fps"],
                ["modList.ListRunning"],
                ["funbots.config.BotAimError"],
            ],
            authenticate=True,
        )
        (
            version_resp,
            info_resp,
            indices_resp,
            maplist_resp,
            players_resp,
            freq_resp,
            fps_resp,
            mods_resp,
            bot_aim_resp,
        ) = responses

        server_info = parse_server_info(info_resp)
        players = parse_players(players_resp)
        player_ips = parse_player_ips(players_resp)
        maps = parse_map_list(maplist_resp)

        current_idx = _to_int(indices_resp[1], -1) if len(indices_resp) > 1 and indices_resp[0] == "OK" else -1
        next_idx = _to_int(indices_resp[2], -1) if len(indices_resp) > 2 and indices_resp[0] == "OK" else -1

        freq_mode = freq_resp[1] if len(freq_resp) > 1 and freq_resp[0] == "OK" else ""
        tickrate_live = _frequency_to_tickrate(freq_mode)
        fps_val: float | None = None
        if len(fps_resp) > 1 and fps_resp[0] == "OK":
            try:
                fps_val = round(float(fps_resp[1]), 1)
            except ValueError:
                fps_val = None
        running_mods = (
            [m for m in mods_resp[1:] if m.strip()]
            if mods_resp and mods_resp[0] == "OK"
            else []
        )

        return {
            "version": version_resp[2] if len(version_resp) > 2 and version_resp[0] == "OK" else "",
            "server": server_info,
            "current_map_index": current_idx,
            "next_map_index": next_idx,
            "map_list": maps,
            "players": players,
            "player_ips": player_ips,
            "vu": {
                "frequency_mode": freq_mode,
                "tickrate_live": tickrate_live,
                "fps": fps_val,
                "running_mods": running_mods,
                "bot_difficulty_live": derive_bot_difficulty_label(parse_funbots_var(bot_aim_resp)),
            },
        }

    def fetch_funbots_config(self, keys: list[str]) -> dict[str, str]:
        """Fetch live fun-bots config values in a single RCON session."""
        commands = [[f"funbots.config.{k}"] for k in keys]
        responses = self._run_session(commands, authenticate=True)
        result: dict[str, str] = {}
        for key, resp in zip(keys, responses):
            val = parse_funbots_var(resp)
            if val is not None:
                result[key] = val
        return result

    def fetch_admin_config(self) -> dict[str, Any]:
        """Fetch live Frostbite vars, VU vars, and mod lists in a single RCON session."""
        var_keys = [
            "vars.serverName",
            "vars.friendlyFire",
            "vars.autoBalance",
            "vars.killCam",
            "vars.miniMap",
            "vars.miniMapSpotting",
            "vars.3dSpotting",
            "vars.3pCam",
            "vars.nameTag",
            "vars.onlySquadLeaderSpawn",
            "vars.hud",
            "vars.regenerateHealth",
            "vars.vehicleSpawnAllowed",
            "vars.soldierHealth",
            "vars.bulletDamage",
            "vars.gameModeCounter",
            "vars.vehicleSpawnDelay",
            "vars.playerRespawnTime",
            "vars.playerManDownTime",
            "vars.idleTimeout",
            "vars.teamKillCountForKick",
            "vars.maxPlayers",
            "vars.serverMessage",
            "vu.ColorCorrectionEnabled",
            "vu.SunFlareEnabled",
            "vu.DestructionEnabled",
            "vu.DesertingAllowed",
            "vu.VehicleDisablingEnabled",
            "vu.SuppressionMultiplier",
            "vu.SquadSize",
            "vu.TimeScale",
            "vu.ServerBanner",
        ]
        commands = [[k] for k in var_keys] + [
            ["vu.FrequencyMode"],
            ["vu.Fps"],
            ["modList.Available"],
            ["modList.ListRunning"],
            ["modList.List"],
        ]
        responses = self._run_session(commands, authenticate=True)

        live_vars: dict[str, str] = {}
        for key, resp in zip(var_keys, responses[: len(var_keys)]):
            if resp and resp[0] == "OK" and len(resp) > 1:
                live_vars[key] = resp[1]

        tail = responses[len(var_keys) :]
        freq_resp, fps_resp, avail_resp, run_resp, list_resp = tail

        freq_mode = freq_resp[1] if len(freq_resp) > 1 and freq_resp[0] == "OK" else ""
        fps_val: float | None = None
        if len(fps_resp) > 1 and fps_resp[0] == "OK":
            try:
                fps_val = round(float(fps_resp[1]), 1)
            except ValueError:
                fps_val = None

        return {
            "vars": live_vars,
            "vu": {
                "frequency_mode": freq_mode,
                "tickrate_live": _frequency_to_tickrate(freq_mode),
                "fps": fps_val,
            },
            "mods": {
                "available": [m for m in avail_resp[1:] if m.strip()] if avail_resp and avail_resp[0] == "OK" else [],
                "running": [m for m in run_resp[1:] if m.strip()] if run_resp and run_resp[0] == "OK" else [],
                "configured": [m for m in list_resp[1:] if m.strip()] if list_resp and list_resp[0] == "OK" else [],
            },
        }


def _frequency_to_tickrate(freq_mode: str) -> str:
    low = freq_mode.strip().lower()
    if low == "regular":
        return "30Hz"
    if low == "high60":
        return "60Hz"
    if low == "high120":
        return "120Hz"
    return ""


def parse_funbots_var(words: list[str]) -> str | None:
    """Parse fun-bots RCON getter response: `['OK', 'value of var <Name> is <Val>']`."""
    if not words or words[0] != "OK" or len(words) < 2:
        return None
    raw = words[1].strip()
    marker = " is "
    if marker in raw:
        return raw.rsplit(marker, 1)[1].strip()
    return raw or None


def derive_bot_difficulty_label(aim_error_str: str | None) -> str:
    """Map fun-bots `BotAimError` (milliradians) to a human-readable difficulty tier."""
    if aim_error_str is None:
        return ""
    try:
        err = float(aim_error_str)
    except ValueError:
        return ""
    if err <= 1.5:
        return "Insane"
    if err <= 4.0:
        return "Hard"
    if err <= 8.0:
        return "Medium"
    if err < 16.0:
        return "Easy"
    return "Very Easy"
