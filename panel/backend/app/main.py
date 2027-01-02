"""FastAPI application for the BF3 Venice Unleashed Admin & Status Panel."""

from __future__ import annotations

import base64
from contextlib import asynccontextmanager
from datetime import datetime, timezone
import html
import json
import logging
import os
import re
import secrets
import shlex
import threading
import time
from typing import Any, Literal
import urllib.error
from urllib.parse import unquote
import urllib.request

from fastapi import Depends, FastAPI, HTTPException, Request, Response, status
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .auth import (
    SESSION_COOKIE_NAME,
    LoginRateLimiter,
    create_session_token,
    hash_password,
    verify_credentials,
    verify_password,
    verify_session_token,
)
from .collector import ServerCollector
from .config import Settings, load_settings
from .db import RankingStore
from .discord_gateway import DiscordGatewayTracker
from .event_listener import RconEventListener
from .maps_catalog import (
    GAMEMODE_LABELS,
    MAP_NAMES,
    build_maps_catalog,
    gamemode_display_name,
    is_valid_map_mode,
    map_display_name,
)
from .rcon import (
    FrostbiteRconClient,
    RconError,
    derive_bot_difficulty_label,
    parse_ban_list,
    parse_map_list,
)
from .startup_sync import sync_startup_vars
from .vu_loading import (
    VU_LOADING_CDN_BASE,
    read_vu_loading_config,
    read_vu_loading_hold_seconds,
    read_vu_loading_info,
    write_vu_loading_config,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("bf3panel.api")

ALLOWED_SERVER_VARS: set[str] = {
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
    "vars.serverDescription",
    "vars.gamePassword",
    "vu.ColorCorrectionEnabled",
    "vu.SunFlareEnabled",
    "vu.DestructionEnabled",
    "vu.DesertingAllowed",
    "vu.VehicleDisablingEnabled",
    "vu.SuppressionMultiplier",
    "vu.SquadSize",
    "vu.TimeScale",
    "vu.ServerBanner",
    "mapvote.limit",
    "mapvote.randomize",
    "mapvote.excludecurrentmap",
}

GAMEPLAY_PRESETS: dict[str, dict[str, str]] = {
    "normal": {
        "vars.hud": "true",
        "vars.miniMap": "true",
        "vars.3dSpotting": "true",
        "vars.killCam": "true",
        "vars.regenerateHealth": "true",
        "vars.friendlyFire": "false",
        "vars.vehicleSpawnAllowed": "true",
        "vars.soldierHealth": "100",
    },
    "hardcore": {
        "vars.hud": "false",
        "vars.miniMap": "false",
        "vars.3dSpotting": "false",
        "vars.killCam": "false",
        "vars.regenerateHealth": "false",
        "vars.friendlyFire": "true",
        "vars.vehicleSpawnAllowed": "true",
        "vars.soldierHealth": "60",
    },
    "infantry": {
        "vars.vehicleSpawnAllowed": "false",
        "vars.friendlyFire": "false",
        "vars.hud": "true",
        "vars.miniMap": "true",
        "vars.regenerateHealth": "true",
        "vars.soldierHealth": "100",
    },
    "clean_vu": {
        "vu.ColorCorrectionEnabled": "false",
        "vu.SunFlareEnabled": "false",
        "vu.DestructionEnabled": "true",
    },
}

MODE_PRESETS: dict[str, tuple[str, str, int]] = {
    "gunmaster_ziba": ("XP2_Skybar", "GunMaster0", 1),
    "gunmaster_scrapmetal": ("XP2_Factory", "GunMaster0", 1),
    "tdm_metro": ("MP_Subway", "TeamDeathMatch0", 1),
    "cq_caspian": ("MP_007", "ConquestLarge0", 1),
    "ctf_riverside": ("XP5_001", "CaptureTheFlag0", 1),
}

FUNBOTS_CONFIG_KEYS: list[str] = [
    "BotAimError",
    "BotSniperAimError",
    "BotSupportAimError",
    "VehicleAimError",
    "ReactionTime",
    "BotRecoilControlBest",
    "BotRecoilControlWorst",
    "BotMaxHealth",
    "AimForHead",
    "AimForHeadSniper",
    "SpawnMode",
    "InitNumberOfBots",
    "NewBotsPerNewPlayer",
    "AdditionalBotSpawnDelay",
    "BotWeapon",
    "BotKit",
    "DefendObjectives",
    "KeepOneSlotForPlayers",
    "KeepVehicleSeatForPlayer",
    "SpawnInMobileRespawnVehicles",
    "ChopperDriversAttack",
    "AABots",
    "EnableParadrop",
    "DamageFactorAssault",
    "DamageFactorSniper",
    "DamageFactorVehicles",
]
ALLOWED_FUNBOTS_VARS: set[str] = set(FUNBOTS_CONFIG_KEYS)

FUNBOTS_DIFFICULTY_PRESETS: dict[str, dict[str, str]] = {
    "very_easy": {
        "BotAimError": "18.0",
        "BotSniperAimError": "14.0",
        "BotSupportAimError": "20.0",
        "VehicleAimError": "12.0",
        "ReactionTime": "1.0",
        "BotRecoilControlBest": "0.2",
        "BotRecoilControlWorst": "0.1",
        "BotMaxHealth": "60.0",
        "DamageFactorAssault": "0.5",
        "DamageFactorSniper": "0.5",
        "DamageFactorVehicles": "0.6",
        "AimForHead": "false",
        "AimForHeadSniper": "false",
    },
    "easy": {
        "BotAimError": "12.0",
        "BotSniperAimError": "8.0",
        "BotSupportAimError": "14.0",
        "VehicleAimError": "8.0",
        "ReactionTime": "0.5",
        "BotRecoilControlBest": "0.4",
        "BotRecoilControlWorst": "0.2",
        "BotMaxHealth": "100.0",
        "DamageFactorAssault": "1.0",
        "DamageFactorSniper": "1.0",
        "DamageFactorVehicles": "1.0",
        "AimForHead": "false",
        "AimForHeadSniper": "false",
    },
    "medium": {
        "BotAimError": "6.0",
        "BotSniperAimError": "3.0",
        "BotSupportAimError": "8.0",
        "VehicleAimError": "3.0",
        "ReactionTime": "0.25",
        "BotRecoilControlBest": "0.8",
        "BotRecoilControlWorst": "0.5",
        "BotMaxHealth": "100.0",
        "DamageFactorAssault": "1.0",
        "DamageFactorSniper": "1.0",
        "DamageFactorVehicles": "1.0",
        "AimForHead": "false",
        "AimForHeadSniper": "false",
    },
    "hard": {
        "BotAimError": "2.5",
        "BotSniperAimError": "1.2",
        "BotSupportAimError": "3.5",
        "VehicleAimError": "1.5",
        "ReactionTime": "0.12",
        "BotRecoilControlBest": "0.95",
        "BotRecoilControlWorst": "0.75",
        "BotMaxHealth": "100.0",
        "DamageFactorAssault": "1.0",
        "DamageFactorSniper": "1.0",
        "DamageFactorVehicles": "1.0",
        "AimForHead": "false",
        "AimForHeadSniper": "true",
    },
    "insane": {
        "BotAimError": "0.5",
        "BotSniperAimError": "0.3",
        "BotSupportAimError": "1.0",
        "VehicleAimError": "0.5",
        "ReactionTime": "0.05",
        "BotRecoilControlBest": "1.0",
        "BotRecoilControlWorst": "0.9",
        "BotMaxHealth": "100.0",
        "DamageFactorAssault": "1.0",
        "DamageFactorSniper": "1.0",
        "DamageFactorVehicles": "1.0",
        "AimForHead": "true",
        "AimForHeadSniper": "true",
    },
}


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class MapIndexRequest(BaseModel):
    index: int = Field(ge=0, le=500)


class MessageRequest(BaseModel):
    kind: Literal["say", "yell", "bigyell"] = "say"
    message: str = Field(min_length=1, max_length=256)
    target: Literal["all", "team", "player"] = "all"
    target_value: str | None = Field(default=None, max_length=64)
    duration: int = Field(default=10, ge=1, le=60)


class PlayerActionRequest(BaseModel):
    player_name: str = Field(min_length=1, max_length=64)
    reason: str = Field(default="Admin action", max_length=128)
    team_id: int = Field(default=1, ge=1, le=2)
    squad_id: int = Field(default=0, ge=0, le=8)


class RawRconRequest(BaseModel):
    command: str = Field(min_length=1, max_length=256)


class ResetStatsRequest(BaseModel):
    scope: Literal["current_month", "all"] = "all"
    confirm: bool = False
    confirm_phrase: str = Field(default="", max_length=32)


class PanelSettingsRequest(BaseModel):
    title: str | None = Field(default=None, max_length=120)
    subtitle: str | None = Field(default=None, max_length=200)
    server_name: str | None = Field(default=None, max_length=120)
    join_address: str | None = Field(default=None, max_length=120)
    footer_text: str | None = Field(default=None, max_length=240)
    rules: list[str] | None = Field(default=None, max_length=20)
    ranking_note: str | None = Field(default=None, max_length=600)
    discord_url: str | None = Field(default=None, max_length=300)
    discord_server_id: str | None = Field(default=None, max_length=32)
    whatsapp_url: str | None = Field(default=None, max_length=300)
    website_url: str | None = Field(default=None, max_length=300)
    auto_restart_watchdog_enabled: bool | None = None
    auto_restart_watchdog_seconds: int | None = Field(default=None, ge=60, le=900)
    sync_server_name: bool = False


class AutoMessagesRequest(BaseModel):
    enabled: bool = False
    interval_minutes: int = Field(default=10, ge=1, le=180)
    kind: Literal["say", "yell"] = "say"
    yell_duration: int = Field(default=8, ge=2, le=30)
    min_humans: int = Field(default=1, ge=0, le=64)
    messages: list[str] = Field(default_factory=list, max_length=30)


class AutoMessagesTestRequest(BaseModel):
    message: str = Field(min_length=1, max_length=200)
    kind: Literal["say", "yell"] = "say"
    yell_duration: int = Field(default=8, ge=2, le=30)


class ServerVarsRequest(BaseModel):
    vars: dict[str, str] = Field(default_factory=dict)


class ServerBannerUploadRequest(BaseModel):
    image_base64: str = Field(min_length=16, max_length=4_000_000)
    apply_rcon: bool = True
    public_url: str | None = Field(default=None, max_length=300)


class ModToggleRequest(BaseModel):
    mod_name: str = Field(min_length=1, max_length=100)
    enabled: bool


class UserCreateRequest(BaseModel):
    username: str = Field(min_length=2, max_length=48, pattern=r"^[a-zA-Z0-9_.-]+$")
    password: str = Field(min_length=6, max_length=128)
    role: Literal["admin", "superadmin"] = "admin"


class BanPlayerRequest(BaseModel):
    player_name: str = Field(min_length=1, max_length=64)
    reason: str = Field(default="Banned by admin", max_length=128)
    duration_seconds: int = Field(default=0, ge=0, le=31_536_000)


class ServerRestartRequest(BaseModel):
    confirm: bool = False


class BanRemoveRequest(BaseModel):
    id_type: Literal["name", "guid", "ip"]
    id_value: str = Field(min_length=1, max_length=128)


class MapListAddRequest(BaseModel):
    map_id: str = Field(min_length=2, max_length=48, pattern=r"^[A-Za-z0-9_]+$")
    gamemode: str = Field(min_length=2, max_length=48, pattern=r"^[A-Za-z0-9_]+$")
    rounds: int = Field(default=1, ge=1, le=10)
    index: int | None = Field(default=None, ge=0, le=500)


class MapListMoveRequest(BaseModel):
    from_index: int = Field(ge=0, le=500)
    to_index: int = Field(ge=0, le=500)


class MapListPresetEntry(BaseModel):
    map_id: str = Field(min_length=2, max_length=48, pattern=r"^[A-Za-z0-9_]+$")
    gamemode: str = Field(min_length=2, max_length=48, pattern=r"^[A-Za-z0-9_]+$")
    rounds: int = Field(default=1, ge=1, le=10)


class MapListPresetCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    description: str = Field(default="", max_length=200)
    entries: list[MapListPresetEntry] = Field(default_factory=list, max_length=100)


class MapListPresetApplyRequest(BaseModel):
    switch_now: bool = False


class FunBotsConfigRequest(BaseModel):
    vars: dict[str, str] = Field(default_factory=dict)
    save: bool = False


class FunBotsPresetRequest(BaseModel):
    save: bool = True


class FunBotsActionRequest(BaseModel):
    action: Literal["spawn", "kick_all", "kill_all", "save_all", "restore_defaults"]
    amount: int = Field(default=2, ge=1, le=32)
    team: Literal["Team1", "Team2"] = "Team1"


class VuLoadingUpdateRequest(BaseModel):
    server_description: str | None = Field(default=None, max_length=256)
    info: list[str] = Field(default_factory=list, max_length=20)
    rules: list[str] = Field(default_factory=list, max_length=50)
    maps: dict[str, list[str]] = Field(default_factory=dict)
    hold_seconds: float = Field(default=0.0, ge=0.0, le=30.0)


class VuLoadingImageUploadRequest(BaseModel):
    map_id: str = Field(min_length=2, max_length=48, pattern=r"^[A-Za-z0-9_]+$")
    image_base64: str = Field(min_length=16, max_length=7_500_000)
    public_url_base: str | None = Field(default=None, max_length=300)


def create_app(settings: Settings | None = None, start_collector: bool = True) -> FastAPI:
    cfg = settings or load_settings()
    store = RankingStore(cfg.db_path, ranking_timezone=cfg.ranking_timezone)
    banner_file_path = os.path.join(os.path.dirname(os.path.abspath(cfg.db_path)), "server-banner.jpg")
    loading_images_dir = os.path.join(os.path.dirname(os.path.abspath(cfg.db_path)), "loading-images")
    rcon = FrostbiteRconClient(
        host=cfg.rcon_host,
        port=cfg.rcon_port,
        password=cfg.rcon_password,
        timeout=cfg.rcon_timeout,
    )
    collector = ServerCollector(cfg, store, rcon)
    event_listener = RconEventListener(
        cfg,
        store,
        rcon=rcon,
        snapshot_provider=collector.get_snapshot,
    )
    collector.set_last_report_time_provider(lambda: event_listener.last_report_saved_at)
    collector.set_pending_round_provider(lambda: event_listener.has_pending_round_over)
    collector.set_synced_telemetry_provider(event_listener.consume_synced_round_telemetry)
    limiter = LoginRateLimiter()
    discord_tracker = DiscordGatewayTracker(cfg.discord_bot_token)
    discord_widget_cache: dict[str, Any] = {"server_id": "", "fetched_at": 0.0, "payload": None}

    active_viewers: dict[str, float] = {}
    active_viewers_lock = threading.Lock()
    viewer_id_re = re.compile(r"^[A-Za-z0-9_-]{8,64}$")

    def _track_active_viewer(request: Request) -> int:
        raw_vid = (request.headers.get("x-viewer-id") or "").strip()
        if raw_vid and viewer_id_re.match(raw_vid):
            key = f"v:{raw_vid}"
        else:
            xff = (request.headers.get("x-forwarded-for") or "").split(",")[0].strip()
            host = xff or (request.client.host if request.client else "unknown")
            key = f"ip:{host[:64]}"
        now = time.monotonic()
        cutoff = now - 20.0
        with active_viewers_lock:
            expired = [k for k, ts in active_viewers.items() if ts < cutoff]
            for k in expired:
                del active_viewers[k]
            if key in active_viewers or len(active_viewers) < 5000:
                active_viewers[key] = now
            return len(active_viewers)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        if start_collector:
            collector.start()
            event_listener.start()
            discord_tracker.start()
        try:
            yield
        finally:
            discord_tracker.stop()
            event_listener.stop()
            collector.stop()

    app = FastAPI(title="BF3 VU Admin & Status Panel", version="0.1.0", lifespan=lifespan)

    def _current_session(request: Request) -> tuple[str, str] | None:
        token = request.cookies.get(SESSION_COOKIE_NAME)
        payload = verify_session_token(token, cfg.session_secret)
        if not payload:
            return None
        username = str(payload.get("u", ""))
        role = str(payload.get("r", "admin"))
        if not username:
            return None
        return username, role

    def require_admin(request: Request) -> str:
        sess = _current_session(request)
        if not sess:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Admin login required")
        return sess[0]

    def require_superadmin(request: Request) -> str:
        sess = _current_session(request)
        if not sess:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Admin login required")
        if sess[1] != "superadmin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Superadmin privileges required",
            )
        return sess[0]

    def run_rcon_or_502(*words: str) -> list[str]:
        try:
            resp = rcon.execute(*words)
        except RconError as exc:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
        if not resp or resp[0] != "OK":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"RCON rejected command: {' '.join(resp)}",
            )
        return resp

    # --- Public read-only endpoints ---

    @app.get("/api/discord-widget")
    def get_discord_widget() -> dict[str, Any]:
        """Proxy and cache Discord's public Server Widget JSON (no bot token required)."""
        overrides = store.get_panel_settings()
        server_id = str(overrides.get("discord_server_id") or "").strip()
        configured_invite = str(overrides.get("discord_url") or "").strip()
        if not server_id:
            return {
                "configured": False,
                "online": False,
                "server_id": "",
                "server_name": "",
                "presence_count": 0,
                "invite_url": configured_invite,
                "channels": [],
                "members": [],
                "error": None,
            }

        # Prefer live Discord Gateway snapshot (full nicknames, real avatars, live voice states) when configured
        bot_snapshot = discord_tracker.get_widget_snapshot(server_id, invite_url=configured_invite)
        if bot_snapshot is not None:
            return bot_snapshot

        now_mono = datetime.now(timezone.utc).timestamp()
        if (
            discord_widget_cache.get("server_id") == server_id
            and discord_widget_cache.get("payload") is not None
            and (now_mono - float(discord_widget_cache.get("fetched_at") or 0.0)) < 60.0
        ):
            cached = dict(discord_widget_cache["payload"])
            if configured_invite:
                cached["invite_url"] = configured_invite
            return cached

        widget_url = f"https://discord.com/api/guilds/{server_id}/widget.json"
        req = urllib.request.Request(
            widget_url,
            headers={"User-Agent": "BF3-VU-BattlePanel/1.0", "Accept": "application/json"},
            method="GET",
        )
        try:
            with urllib.request.urlopen(req, timeout=4.0) as resp:
                raw_data = json.loads(resp.read().decode("utf-8", errors="replace"))
        except urllib.error.HTTPError as exc:
            err_msg = (
                "Discord Server Widget is disabled in Server Settings → Widget"
                if exc.code == 403
                else f"Discord API returned HTTP {exc.code}"
            )
            return {
                "configured": True,
                "online": False,
                "server_id": server_id,
                "server_name": "",
                "presence_count": 0,
                "invite_url": configured_invite,
                "channels": [],
                "members": [],
                "error": err_msg,
            }
        except Exception:
            return {
                "configured": True,
                "online": False,
                "server_id": server_id,
                "server_name": "",
                "presence_count": 0,
                "invite_url": configured_invite,
                "channels": [],
                "members": [],
                "error": "Unable to reach Discord widget API",
            }

        if not isinstance(raw_data, dict):
            raw_data = {}

        raw_channels = raw_data.get("channels") if isinstance(raw_data.get("channels"), list) else []
        raw_members = raw_data.get("members") if isinstance(raw_data.get("members"), list) else []

        status_rank = {"online": 0, "idle": 1, "dnd": 2}
        parsed_members: list[dict[str, Any]] = []
        members_by_channel: dict[str, list[dict[str, Any]]] = {}
        for m in raw_members:
            if not isinstance(m, dict):
                continue
            uname = str(m.get("username") or "").strip()
            if not uname:
                continue
            ch_id = str(m.get("channel_id") or "").strip()
            game_obj = m.get("game")
            game_name = str(game_obj.get("name") or "").strip() if isinstance(game_obj, dict) else ""
            entry = {
                "id": str(m.get("id") or ""),
                "username": uname,
                "status": str(m.get("status") or "online"),
                "avatar_url": str(m.get("avatar_url") or ""),
                "game": game_name,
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
            [c for c in raw_channels if isinstance(c, dict)],
            key=lambda c: int(c.get("position", 0) or 0),
        ):
            cid = str(ch.get("id") or "").strip()
            cname = str(ch.get("name") or "").strip()
            if not cid or not cname:
                continue
            ch_members = members_by_channel.get(cid, [])
            parsed_channels.append(
                {
                    "id": cid,
                    "name": cname,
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

        invite_url = configured_invite or str(raw_data.get("instant_invite") or "").strip()
        payload = {
            "configured": True,
            "online": True,
            "server_id": server_id,
            "server_name": str(raw_data.get("name") or "Discord"),
            "presence_count": max(0, int(raw_data.get("presence_count", len(parsed_members)) or 0)),
            "invite_url": invite_url,
            "channels": parsed_channels[:12],
            "members": parsed_members[:24],
            "error": None,
        }
        discord_widget_cache["server_id"] = server_id
        discord_widget_cache["fetched_at"] = now_mono
        discord_widget_cache["payload"] = payload
        return payload

    @app.get("/api/health")
    def health() -> dict[str, Any]:
        snap = collector.get_snapshot()
        return {"status": "ok", "bf3_online": bool(snap.get("online"))}

    @app.get("/api/status")
    def get_status(request: Request) -> dict[str, Any]:
        snap = collector.get_snapshot()
        viewers = _track_active_viewer(request)
        if _current_session(request) is None and isinstance(snap.get("meta"), dict):
            return {
                **snap,
                "active_viewers": viewers,
                "meta": {**snap["meta"], "join_address": "", "fps": None},
            }
        return {**snap, "active_viewers": viewers}

    @app.get("/api/rankings")
    def get_rankings(month: str | None = None, limit: int = 20) -> dict[str, Any]:
        safe_limit = max(1, min(limit, 50))
        current_month = store.current_month_key()
        target_month = month or current_month
        return {
            "month": target_month,
            "current_month": current_month,
            "available_months": store.get_available_ranking_months(),
            "next_update_seconds": collector.seconds_until_next_rank_refresh(),
            "entries": store.get_monthly_rankings(month=target_month, limit=safe_limit),
            "champions": store.get_monthly_champions(exclude_current=True),
        }

    @app.get("/api/players/{player_name}/stats")
    def get_player_stats(player_name: str, month: str | None = None) -> dict[str, Any]:
        return store.get_player_profile(player_name=player_name, month=month)

    @app.get("/api/killfeed")
    def get_killfeed(limit: int = 20) -> dict[str, Any]:
        return {
            "events_connected": event_listener.connected,
            "entries": event_listener.get_killfeed(limit=limit),
        }

    @app.get("/api/live-feed")
    def get_live_feed(kill_limit: int = 25, chat_limit: int = 30) -> dict[str, Any]:
        return {
            "events_connected": event_listener.connected,
            "kills": event_listener.get_killfeed(limit=kill_limit),
            "chat": event_listener.get_chatfeed(limit=chat_limit),
        }

    @app.get("/api/maps/catalog")
    def get_maps_catalog() -> dict[str, Any]:
        return build_maps_catalog()

    @app.get("/api/reports")
    def get_battle_reports(
        limit: int = 15,
        page: int = 1,
        month: str | None = None,
    ) -> dict[str, Any]:
        safe_limit = max(1, min(limit, 50))
        safe_page = max(1, page)
        clean_month = (month or "").strip() or None
        if clean_month and (len(clean_month) != 7 or clean_month[4] != "-"):
            clean_month = None
        total = store.count_battle_reports(month=clean_month)
        total_pages = max(1, (total + safe_limit - 1) // safe_limit)
        if safe_page > total_pages:
            safe_page = total_pages
        offset = (safe_page - 1) * safe_limit
        return {
            "entries": store.list_battle_reports(limit=safe_limit, offset=offset, month=clean_month),
            "total": total,
            "page": safe_page,
            "page_size": safe_limit,
            "total_pages": total_pages,
            "month": clean_month,
            "available_months": store.get_available_report_months(),
        }

    @app.get("/api/reports/{report_id}")
    def get_battle_report_detail(report_id: int) -> dict[str, Any]:
        report = store.get_battle_report(report_id)
        if report is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Battle report not found")
        return report

    @app.get("/api/arsenal")
    def get_arsenal(mode: str = "all") -> dict[str, Any]:
        return store.get_arsenal_leaderboard(mode=mode, top_players_per_weapon=10)

    @app.get("/api/records")
    def get_records(month: str | None = None, mode: str = "pvp", top: int = 3) -> dict[str, Any]:
        clean_month = (month or "").strip() or None
        if clean_month and (len(clean_month) != 7 or clean_month[4] != "-"):
            clean_month = None
        clean_mode = "all" if str(mode or "pvp").strip().lower() == "all" else "pvp"
        return store.get_battle_records(
            month=clean_month,
            top_n=top,
            mode=clean_mode,
            bot_prefixes=cfg.bot_prefixes,
        )

    # --- Auth endpoints ---

    @app.get("/api/auth/me")
    def auth_me(request: Request) -> dict[str, Any]:
        sess = _current_session(request)
        if not sess:
            return {"authenticated": False, "username": None, "role": None}
        return {"authenticated": True, "username": sess[0], "role": sess[1]}

    @app.post("/api/auth/login")
    def auth_login(body: LoginRequest, request: Request, response: Response) -> dict[str, Any]:
        client_ip = request.client.host if request.client else "unknown"
        if limiter.is_limited(client_ip):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many failed login attempts. Try again in a few minutes.",
            )

        auth_user: str | None = None
        auth_role: str | None = None

        # 1. Check SQLite admin_users table first (also honors password overrides for primary superadmin)
        db_user = store.get_user(body.username.strip())
        if db_user is not None:
            if verify_password(body.password, db_user["password_hash"]):
                auth_user = db_user["username"]
                auth_role = db_user["role"] if db_user["role"] in {"admin", "superadmin"} else "admin"
        elif verify_credentials(body.username, body.password, cfg.admin_username, cfg.admin_password):
            # 2. Fallback to primary .env superadmin account
            auth_user = cfg.admin_username
            auth_role = "superadmin"

        if not auth_user or not auth_role:
            limiter.record_failure(client_ip)
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

        limiter.reset(client_ip)
        token = create_session_token(auth_user, cfg.session_secret, cfg.session_ttl_seconds, role=auth_role)
        response.set_cookie(
            key=SESSION_COOKIE_NAME,
            value=token,
            max_age=cfg.session_ttl_seconds,
            httponly=True,
            samesite="lax",
            secure=cfg.cookie_secure,
            path="/",
        )
        store.log_admin_action(auth_user, "login", f"role={auth_role} from {client_ip}")
        return {"authenticated": True, "username": auth_user, "role": auth_role}

    @app.post("/api/auth/logout")
    def auth_logout(response: Response) -> dict[str, Any]:
        response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
        return {"authenticated": False, "username": None, "role": None}

    @app.post("/api/auth/change-password")
    def auth_change_password(
        body: ChangePasswordRequest,
        request: Request,
    ) -> dict[str, Any]:
        sess = _current_session(request)
        if not sess:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Admin authentication required",
            )
        username, role = sess
        db_user = store.get_user(username)
        if db_user is not None:
            valid = verify_password(body.current_password, db_user["password_hash"])
            effective_username = db_user["username"]
            effective_role = db_user["role"] if db_user["role"] in {"admin", "superadmin"} else role
        elif username.lower() == cfg.admin_username.lower():
            valid = verify_credentials(username, body.current_password, cfg.admin_username, cfg.admin_password)
            effective_username = cfg.admin_username
            effective_role = "superadmin"
        else:
            valid = False
            effective_username = username
            effective_role = role

        if not valid:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Current password is incorrect",
            )

        store.upsert_user(effective_username, hash_password(body.new_password), effective_role)
        store.log_admin_action(effective_username, "auth.change_password", "updated own password")
        return {"ok": True}

    # --- Admin RCON endpoints ---

    def _describe_map_index(index: int) -> str:
        snap = collector.get_snapshot()
        map_list = snap.get("map_list") if isinstance(snap, dict) else None
        if isinstance(map_list, list):
            for entry in map_list:
                if isinstance(entry, dict) and entry.get("index") == index:
                    m_name = entry.get("map_name") or map_display_name(str(entry.get("map_id") or ""))
                    g_label = entry.get("gamemode_label") or gamemode_display_name(str(entry.get("gamemode") or ""))
                    return f"#{index} · {m_name} ({g_label})"
        return f"#{index}"

    def _describe_current_map() -> str:
        snap = collector.get_snapshot()
        server = snap.get("server") if isinstance(snap, dict) else None
        if isinstance(server, dict) and server.get("map_id"):
            m_name = server.get("map_name") or map_display_name(str(server.get("map_id") or ""))
            g_label = server.get("gamemode_label") or gamemode_display_name(str(server.get("gamemode") or ""))
            return f"{m_name} ({g_label})"
        return "current map"

    @app.post("/api/admin/map/switch")
    def admin_switch_map(body: MapIndexRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        target_label = _describe_map_index(body.index)
        run_rcon_or_502("mapList.setNextMapIndex", str(body.index))
        run_rcon_or_502("mapList.runNextRound")
        store.log_admin_action(admin, "map.switch", target_label)
        collector.poll_once()
        return {"ok": True, "index": body.index}

    @app.post("/api/admin/map/next")
    def admin_set_next_map(body: MapIndexRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        target_label = _describe_map_index(body.index)
        run_rcon_or_502("mapList.setNextMapIndex", str(body.index))
        store.log_admin_action(admin, "map.next", f"next → {target_label}")
        collector.poll_once()
        return {"ok": True, "index": body.index}

    @app.post("/api/admin/round/restart")
    def admin_restart_round(admin: str = Depends(require_admin)) -> dict[str, Any]:
        curr_label = _describe_current_map()
        run_rcon_or_502("mapList.restartRound")
        store.log_admin_action(admin, "round.restart", f"restarted {curr_label}")
        collector.poll_once()
        return {"ok": True}

    @app.post("/api/admin/round/next")
    def admin_next_round(admin: str = Depends(require_admin)) -> dict[str, Any]:
        snap = collector.get_snapshot()
        curr_label = _describe_current_map()
        next_idx = snap.get("next_map_index", -1) if isinstance(snap, dict) else -1
        next_label = _describe_map_index(next_idx) if isinstance(next_idx, int) and next_idx >= 0 else "next map"
        run_rcon_or_502("mapList.runNextRound")
        store.log_admin_action(admin, "round.next", f"{curr_label} → {next_label}")
        collector.poll_once()
        return {"ok": True}

    @app.post("/api/admin/message")
    def admin_send_message(body: MessageRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        if body.kind == "bigyell":
            dur = min(body.duration, 30)
            words = ["bia.bigYell", body.message, str(dur), admin]
            run_rcon_or_502(*words)
            store.log_admin_action(admin, "message.bigyell", f"duration={dur}s msg={body.message}")
            return {"ok": True}

        if body.target == "all":
            target_args = ["all"]
        elif body.target == "team":
            if not body.target_value or body.target_value not in {"1", "2"}:
                raise HTTPException(status_code=400, detail="team target requires target_value '1' or '2'")
            target_args = ["team", body.target_value]
        else:
            if not body.target_value:
                raise HTTPException(status_code=400, detail="player target requires target_value")
            target_args = ["player", body.target_value]

        if body.kind == "yell":
            words = ["admin.yell", body.message, str(body.duration), *target_args]
        else:
            words = ["admin.say", body.message, *target_args]

        run_rcon_or_502(*words)
        store.log_admin_action(admin, f"message.{body.kind}", f"target={target_args} msg={body.message}")
        return {"ok": True}

    @app.post("/api/admin/player/kick")
    def admin_kick_player(body: PlayerActionRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        run_rcon_or_502("admin.kickPlayer", body.player_name, body.reason)
        store.log_admin_action(admin, "player.kick", f"{body.player_name}: {body.reason}")
        collector.poll_once()
        return {"ok": True}

    @app.post("/api/admin/player/ban")
    def admin_ban_player(body: BanPlayerRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        if body.duration_seconds > 0:
            run_rcon_or_502("banList.add", "name", body.player_name, "seconds", str(body.duration_seconds), body.reason)
        else:
            run_rcon_or_502("banList.add", "name", body.player_name, "perm", body.reason)
        try:
            rcon.execute("banList.save")
        except RconError:
            pass
        dur_label = f"{body.duration_seconds}s" if body.duration_seconds > 0 else "perm"
        store.log_admin_action(admin, "player.ban", f"{body.player_name} ({dur_label}): {body.reason}")
        collector.poll_once()
        return {"ok": True}

    @app.get("/api/admin/bans")
    def admin_list_bans(_admin: str = Depends(require_admin)) -> dict[str, Any]:
        resp = run_rcon_or_502("banList.list")
        entries = parse_ban_list(resp)
        return {"entries": entries}

    @app.post("/api/admin/bans/remove")
    def admin_remove_ban(body: BanRemoveRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        run_rcon_or_502("banList.remove", body.id_type, body.id_value)
        try:
            rcon.execute("banList.save")
        except RconError:
            pass
        store.log_admin_action(admin, "ban.remove", f"{body.id_type}:{body.id_value}")
        return {"ok": True}

    @app.post("/api/admin/maplist/add")
    def admin_maplist_add(body: MapListAddRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        if not is_valid_map_mode(body.map_id, body.gamemode):
            raise HTTPException(
                status_code=400,
                detail=f"Incompatible map/mode combination: {body.map_id} does not support {body.gamemode}",
            )
        cmd = ["mapList.add", body.map_id, body.gamemode, str(body.rounds)]
        if body.index is not None:
            cmd.append(str(body.index))
        run_rcon_or_502(*cmd)
        try:
            rcon.execute("mapList.save")
        except RconError:
            pass
        store.log_admin_action(
            admin,
            "maplist.add",
            f"{map_display_name(body.map_id)} ({gamemode_display_name(body.gamemode)}) ×{body.rounds}"
            + (f" @#{body.index}" if body.index is not None else ""),
        )
        collector.poll_once()
        return {"ok": True}

    @app.post("/api/admin/maplist/remove")
    def admin_maplist_remove(body: MapIndexRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        removed_label = _describe_map_index(body.index)
        run_rcon_or_502("mapList.remove", str(body.index))
        try:
            rcon.execute("mapList.save")
        except RconError:
            pass
        store.log_admin_action(admin, "maplist.remove", removed_label)
        collector.poll_once()
        return {"ok": True}

    @app.post("/api/admin/maplist/move")
    def admin_maplist_move(body: MapListMoveRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        if body.from_index == body.to_index:
            return {"ok": True}
        list_resp = run_rcon_or_502("mapList.list")
        maps = parse_map_list(list_resp)
        if body.from_index >= len(maps) or body.to_index >= len(maps):
            raise HTTPException(status_code=400, detail="Map index out of bounds")
        target = maps[body.from_index]
        run_rcon_or_502("mapList.remove", str(body.from_index))
        run_rcon_or_502(
            "mapList.add",
            target["map_id"],
            target["gamemode"],
            str(target["rounds"]),
            str(body.to_index),
        )
        try:
            rcon.execute("mapList.save")
        except RconError:
            pass
        store.log_admin_action(
            admin,
            "maplist.move",
            f"{target['map_name']} ({target['gamemode_label']}) #{body.from_index} → #{body.to_index}",
        )
        collector.poll_once()
        return {"ok": True}

    @app.get("/api/admin/maplist/presets")
    def admin_list_maplist_presets(_admin: str = Depends(require_admin)) -> dict[str, Any]:
        return {"presets": store.list_maplist_presets()}

    @app.post("/api/admin/maplist/presets")
    def admin_save_maplist_preset(
        body: MapListPresetCreateRequest,
        admin: str = Depends(require_admin),
    ) -> dict[str, Any]:
        entries_to_save: list[dict[str, Any]] = []
        if body.entries:
            for item in body.entries:
                if not is_valid_map_mode(item.map_id, item.gamemode):
                    raise HTTPException(
                        status_code=400,
                        detail=f"Incompatible map/mode: {item.map_id} / {item.gamemode}",
                    )
                entries_to_save.append(
                    {
                        "map_id": item.map_id,
                        "map_name": map_display_name(item.map_id),
                        "gamemode": item.gamemode,
                        "gamemode_label": gamemode_display_name(item.gamemode),
                        "rounds": item.rounds,
                    }
                )
        else:
            # Snapshot current live server MapList
            list_resp = run_rcon_or_502("mapList.list")
            live_maps = parse_map_list(list_resp)
            if not live_maps:
                raise HTTPException(status_code=400, detail="Current server MapList is empty")
            for m in live_maps:
                entries_to_save.append(
                    {
                        "map_id": m["map_id"],
                        "map_name": m["map_name"],
                        "gamemode": m["gamemode"],
                        "gamemode_label": m["gamemode_label"],
                        "rounds": int(m["rounds"]),
                    }
                )

        preset = store.save_maplist_preset(
            name=body.name,
            description=body.description,
            created_by=admin,
            entries=entries_to_save,
        )
        store.log_admin_action(
            admin,
            "maplist.preset.save",
            f"name={preset['name']} count={len(entries_to_save)}",
        )
        return {"ok": True, "preset": preset}

    @app.delete("/api/admin/maplist/presets/{preset_id}")
    def admin_delete_maplist_preset(
        preset_id: int,
        admin: str = Depends(require_admin),
    ) -> dict[str, Any]:
        existing = store.get_maplist_preset(preset_id)
        if existing is None:
            raise HTTPException(status_code=404, detail="MapList preset not found")
        store.delete_maplist_preset(preset_id)
        store.log_admin_action(
            admin,
            "maplist.preset.delete",
            f"id={preset_id} name={existing['name']} (created_by={existing['created_by']})",
        )
        return {"ok": True, "id": preset_id}

    @app.post("/api/admin/maplist/presets/{preset_id}/apply")
    def admin_apply_maplist_preset(
        preset_id: int,
        body: MapListPresetApplyRequest,
        admin: str = Depends(require_admin),
    ) -> dict[str, Any]:
        preset = store.get_maplist_preset(preset_id)
        if preset is None:
            raise HTTPException(status_code=404, detail="MapList preset not found")
        entries = preset.get("entries") or []
        if not entries:
            raise HTTPException(status_code=400, detail="Preset has no map entries")

        commands: list[list[str]] = [["mapList.clear"]]
        for entry in entries:
            commands.append(
                [
                    "mapList.add",
                    str(entry["map_id"]),
                    str(entry["gamemode"]),
                    str(int(entry.get("rounds", 1))),
                ]
            )
        commands.append(["mapList.save"])
        if body.switch_now:
            commands.append(["mapList.setNextMapIndex", "0"])
            commands.append(["mapList.runNextRound"])

        try:
            responses = rcon.execute_batch(commands)
        except RconError as exc:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

        for cmd, resp in zip(commands, responses):
            if cmd[0] in ("mapList.clear", "mapList.add") and (not resp or resp[0] != "OK"):
                raise HTTPException(
                    status_code=400,
                    detail=f"RCON rejected {cmd[0]}: {' '.join(resp)}",
                )

        store.log_admin_action(
            admin,
            "maplist.preset.apply",
            f"name={preset['name']} count={len(entries)} switch_now={body.switch_now}",
        )
        collector.poll_once()
        return {"ok": True, "preset": preset["name"], "count": len(entries), "switch_now": body.switch_now}

    @app.post("/api/admin/player/kill")
    def admin_kill_player(body: PlayerActionRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        run_rcon_or_502("admin.killPlayer", body.player_name)
        store.log_admin_action(admin, "player.kill", body.player_name)
        return {"ok": True}

    @app.post("/api/admin/player/move")
    def admin_move_player(body: PlayerActionRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        run_rcon_or_502(
            "admin.movePlayer",
            body.player_name,
            str(body.team_id),
            str(body.squad_id),
            "true",
        )
        team_label = "US" if body.team_id == 1 else "RU" if body.team_id == 2 else f"Team {body.team_id}"
        store.log_admin_action(
            admin,
            "player.move",
            f"{body.player_name} → {team_label} (squad {body.squad_id})",
        )
        collector.poll_once()
        return {"ok": True}

    @app.post("/api/admin/rcon")
    def admin_raw_rcon(body: RawRconRequest, admin: str = Depends(require_superadmin)) -> dict[str, Any]:
        try:
            words = shlex.split(body.command)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=f"Invalid command syntax: {exc}") from exc
        if not words:
            raise HTTPException(status_code=400, detail="Empty command")
        if words[0].lower().startswith("login.") or words[0].lower() == "admin.password":
            raise HTTPException(status_code=403, detail="Credential commands are blocked in console")
        try:
            resp = rcon.execute(*words)
        except RconError as exc:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
        store.log_admin_action(admin, "rcon.raw", body.command)
        return {"ok": resp[0] == "OK" if resp else False, "response": resp}

    @app.get("/api/admin/audit")
    def admin_audit(admin: str = Depends(require_admin)) -> dict[str, Any]:
        _ = admin
        return {"entries": store.get_recent_audit(limit=30)}

    @app.get("/api/admin/settings")
    def admin_get_settings(admin: str = Depends(require_superadmin)) -> dict[str, Any]:
        _ = admin
        panel_overrides = store.get_panel_settings()
        live_error: str | None = None
        live_data: dict[str, Any] = {
            "vars": {},
            "vu": {"frequency_mode": "", "tickrate_live": "", "fps": None},
            "mods": {"available": [], "running": [], "configured": []},
        }
        try:
            live_data = rcon.fetch_admin_config()
        except RconError as exc:
            live_error = str(exc)

        snap = collector.get_snapshot()
        banner_exists = os.path.isfile(banner_file_path)
        return {
            "panel": {
                "title": panel_overrides.get("title") or cfg.server_title,
                "subtitle": panel_overrides.get("subtitle") or cfg.server_subtitle,
                "join_address": panel_overrides.get("join_address") or cfg.server_join_address,
                "footer_text": panel_overrides.get("footer_text") or cfg.footer_text,
                "rules": panel_overrides.get("rules")
                if isinstance(panel_overrides.get("rules"), list)
                else list(cfg.server_rules),
                "ranking_note": panel_overrides.get("ranking_note") or "",
                "discord_url": panel_overrides.get("discord_url") or "",
                "discord_server_id": panel_overrides.get("discord_server_id") or "",
                "whatsapp_url": panel_overrides.get("whatsapp_url") or "",
                "website_url": panel_overrides.get("website_url") or "",
            },
            "startup_sync_enabled": bool(cfg.startup_txt_path and os.path.isfile(cfg.startup_txt_path)),
            "pelican_restart_configured": bool(
                cfg.pelican_url and cfg.pelican_api_key and cfg.pelican_server_id
            ),
            "watchdog": collector.get_watchdog_status(),
            "live_error": live_error,
            "vars": live_data["vars"],
            "vu": live_data["vu"],
            "mods": live_data["mods"],
            "server_name": (snap.get("server") or {}).get("server_name") or live_data["vars"].get("vars.serverName", ""),
            "banner": {
                "exists": banner_exists,
                "size_bytes": os.path.getsize(banner_file_path) if banner_exists else 0,
                "updated_at": datetime.fromtimestamp(
                    os.path.getmtime(banner_file_path), tz=timezone.utc
                ).isoformat()
                if banner_exists
                else None,
                "live_url": live_data["vars"].get("vu.ServerBanner", ""),
                "version": int(panel_overrides.get("server_banner_version") or (1 if banner_exists else 0)),
                "url": (
                    f"/server-banner{int(panel_overrides.get('server_banner_version') or 1)}.jpg"
                    if int(panel_overrides.get("server_banner_version") or (1 if banner_exists else 0)) >= 2
                    else "/server-banner.jpg"
                ),
            },
        }

    @app.get("/api/admin/funbots")
    def admin_get_funbots(_admin: str = Depends(require_superadmin)) -> dict[str, Any]:
        try:
            config = rcon.fetch_funbots_config(FUNBOTS_CONFIG_KEYS)
        except RconError as exc:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
        available = bool(config)
        return {
            "available": available,
            "difficulty_label": derive_bot_difficulty_label(config.get("BotAimError")),
            "config": config,
        }

    @app.put("/api/admin/funbots/config")
    def admin_update_funbots_config(
        body: FunBotsConfigRequest,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        if not body.vars:
            raise HTTPException(status_code=400, detail="No fun-bots variables provided")

        commands: list[list[str]] = []
        clean: dict[str, str] = {}
        for key, value in body.vars.items():
            if key not in ALLOWED_FUNBOTS_VARS:
                raise HTTPException(status_code=400, detail=f"Fun-bots variable not allowed: {key}")
            val_str = str(value).strip()
            if len(val_str) > 32:
                raise HTTPException(status_code=400, detail=f"Value too long for {key}")
            commands.append([f"funbots.config.{key}", val_str])
            clean[key] = val_str

        if body.save:
            commands.append(["funbots.saveall"])

        try:
            responses = rcon.execute_batch(commands)
        except RconError as exc:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

        for cmd, resp in zip(commands, responses):
            if not resp or resp[0] != "OK":
                raise HTTPException(
                    status_code=400,
                    detail=f"RCON rejected {cmd[0]}: {' '.join(resp)}",
                )

        store.log_admin_action(
            admin,
            "funbots.config",
            f"vars={sorted(clean.keys())} save={body.save}",
        )
        collector.poll_once()
        return {"ok": True, "updated": clean, "saved": body.save}

    @app.post("/api/admin/funbots/preset/{preset_id}")
    def admin_apply_funbots_preset(
        preset_id: str,
        body: FunBotsPresetRequest,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        preset = FUNBOTS_DIFFICULTY_PRESETS.get(preset_id.lower())
        if preset is None:
            raise HTTPException(status_code=404, detail=f"Unknown fun-bots preset: {preset_id}")

        commands = [[f"funbots.config.{k}", v] for k, v in preset.items()]
        if body.save:
            commands.append(["funbots.saveall"])

        try:
            responses = rcon.execute_batch(commands)
        except RconError as exc:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

        for cmd, resp in zip(commands, responses):
            if not resp or resp[0] != "OK":
                raise HTTPException(
                    status_code=400,
                    detail=f"RCON rejected {cmd[0]}: {' '.join(resp)}",
                )

        store.log_admin_action(admin, "funbots.preset", f"preset={preset_id} save={body.save}")
        collector.poll_once()
        return {"ok": True, "preset": preset_id, "saved": body.save}

    @app.post("/api/admin/funbots/action")
    def admin_funbots_action(
        body: FunBotsActionRequest,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        if body.action == "spawn":
            run_rcon_or_502("funbots.spawn", str(body.amount), body.team)
            detail = f"spawn {body.amount} {body.team}"
        elif body.action == "kick_all":
            run_rcon_or_502("funbots.kickAll")
            detail = "kickAll"
        elif body.action == "kill_all":
            run_rcon_or_502("funbots.killAll")
            detail = "killAll"
        elif body.action == "save_all":
            run_rcon_or_502("funbots.saveall")
            detail = "saveall"
        else:
            run_rcon_or_502("funbots.restore")
            detail = "restore"

        store.log_admin_action(admin, "funbots.action", detail)
        collector.poll_once()
        return {"ok": True, "action": body.action}

    @app.put("/api/admin/panel-settings")
    def admin_update_panel_settings(
        body: PanelSettingsRequest,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        updates: dict[str, Any] = {}
        if body.title is not None:
            updates["title"] = body.title.strip() or None
        if body.subtitle is not None:
            updates["subtitle"] = body.subtitle.strip() or None
        if body.join_address is not None:
            updates["join_address"] = body.join_address.strip() or None
        if body.footer_text is not None:
            updates["footer_text"] = body.footer_text.strip() or None
        if body.rules is not None:
            cleaned_rules = [r.strip() for r in body.rules if r.strip()]
            updates["rules"] = cleaned_rules if cleaned_rules else None
        if body.ranking_note is not None:
            updates["ranking_note"] = body.ranking_note.strip() or None
        for link_key, raw_val in (
            ("discord_url", body.discord_url),
            ("whatsapp_url", body.whatsapp_url),
            ("website_url", body.website_url),
        ):
            if raw_val is not None:
                v = raw_val.strip()
                if v and not (v.startswith("http://") or v.startswith("https://")):
                    raise HTTPException(status_code=400, detail=f"Invalid URL for {link_key}")
                updates[link_key] = v or None
        if body.discord_server_id is not None:
            sid = body.discord_server_id.strip()
            if sid and (not sid.isdigit() or not (15 <= len(sid) <= 22)):
                raise HTTPException(
                    status_code=400,
                    detail="Invalid Discord Server ID (expected 15-22 digit numeric ID)",
                )
            updates["discord_server_id"] = sid or None
            discord_widget_cache["fetched_at"] = 0.0
            discord_widget_cache["payload"] = None
        if body.auto_restart_watchdog_enabled is not None:
            updates["auto_restart_watchdog_enabled"] = bool(body.auto_restart_watchdog_enabled)
        if body.auto_restart_watchdog_seconds is not None:
            updates["auto_restart_watchdog_seconds"] = max(
                60, min(900, int(body.auto_restart_watchdog_seconds))
            )

        saved = store.set_panel_settings(updates)
        synced_rcon = False
        synced_startup = False
        synced_pelican = False
        pelican_error: str | None = None
        new_server_name: str | None = None
        if body.server_name is not None and body.server_name.strip():
            new_server_name = body.server_name.strip()
        elif body.sync_server_name and body.title and body.title.strip():
            new_server_name = body.title.strip()

        if new_server_name:
            run_rcon_or_502("vars.serverName", new_server_name)
            synced_rcon = True
            synced_startup = sync_startup_vars(cfg.startup_txt_path, {"vars.serverName": new_server_name})
            if cfg.pelican_url and cfg.pelican_api_key and cfg.pelican_server_id:
                pelican_var_url = (
                    f"{cfg.pelican_url}/api/client/servers/{cfg.pelican_server_id}/startup/variable"
                )
                req = urllib.request.Request(
                    pelican_var_url,
                    data=json.dumps({"key": "SERVER_NAME", "value": new_server_name}).encode("utf-8"),
                    method="PUT",
                    headers={
                        "Authorization": f"Bearer {cfg.pelican_api_key}",
                        "Content-Type": "application/json",
                        "Accept": "application/json",
                    },
                )
                try:
                    with urllib.request.urlopen(req, timeout=8) as resp:
                        synced_pelican = 200 <= int(resp.status) < 300
                except Exception as exc:
                    pelican_error = str(exc)
                    logger.warning("Failed to sync SERVER_NAME to Pelican Panel: %s", exc)

        store.log_admin_action(
            admin,
            "panel.settings",
            f"keys={sorted(updates.keys())} server_name_updated={synced_rcon} startup_sync={synced_startup} pelican_sync={synced_pelican}",
        )
        collector.poll_once()
        return {
            "ok": True,
            "saved": saved,
            "synced_rcon": synced_rcon,
            "synced_startup": synced_startup,
            "synced_pelican": synced_pelican,
            "pelican_error": pelican_error,
        }

    @app.api_route("/server-banner.jpg", methods=["GET", "HEAD"])
    @app.api_route("/server-banner{version:int}.jpg", methods=["GET", "HEAD"])
    def get_server_banner(version: int | None = None) -> Response:
        _ = version
        if not os.path.isfile(banner_file_path):
            raise HTTPException(status_code=404, detail="Server banner not configured")
        return FileResponse(
            banner_file_path,
            media_type="image/jpeg",
            headers={"Cache-Control": "public, max-age=300"},
        )

    @app.api_route("/loading-images/{map_id}/{filename}", methods=["GET", "HEAD"])
    def get_loading_image(map_id: str, filename: str) -> Response:
        if not re.fullmatch(r"[A-Za-z0-9_]{2,48}", map_id) or not re.fullmatch(
            r"[A-Za-z0-9_.-]{3,80}\.(jpg|jpeg|png|webp)", filename, flags=re.IGNORECASE
        ):
            raise HTTPException(status_code=404, detail="Not found")
        target = os.path.realpath(os.path.join(loading_images_dir, map_id, filename))
        base_real = os.path.realpath(loading_images_dir)
        if not target.startswith(base_real + os.sep) or not os.path.isfile(target):
            raise HTTPException(status_code=404, detail="Loading image not found")
        ext = os.path.splitext(filename)[1].lower()
        media = "image/jpeg" if ext in {".jpg", ".jpeg"} else ("image/png" if ext == ".png" else "image/webp")
        return FileResponse(target, media_type=media, headers={"Cache-Control": "public, max-age=600"})

    @app.get("/api/admin/vu-loading")
    def admin_get_vu_loading(_admin: str = Depends(require_superadmin)) -> dict[str, Any]:
        snap = collector.get_snapshot()
        running_mods = [str(m).lower() for m in (snap.get("meta", {}).get("mods") or [])]
        running = "vu-loading" in running_mods

        configured = False
        available = False
        server_description = ""
        rcon_bridge = False
        rcon_info: list[str] | None = None
        rcon_rules: list[str] | None = None
        rcon_maps: dict[str, list[str]] | None = None
        rcon_hold_seconds: float | None = None

        try:
            res_list = rcon.execute("modList.List")
            if res_list and res_list[0] == "OK":
                configured = any(m.lower() == "vu-loading" for m in res_list[1:])
        except RconError:
            pass

        try:
            res_avail = rcon.execute("modList.ListAvailable")
            if res_avail and res_avail[0] == "OK":
                available = any(m.lower() == "vu-loading" for m in res_avail[1:])
        except RconError:
            pass

        try:
            res_desc = rcon.execute("vars.serverDescription")
            if res_desc and res_desc[0] == "OK" and len(res_desc) > 1:
                server_description = res_desc[1]
        except RconError:
            pass

        try:
            res_cfg = rcon.execute("vuloading.getConfig")
            if res_cfg and res_cfg[0] == "OK" and len(res_cfg) > 1:
                parsed = json.loads(res_cfg[1])
                if isinstance(parsed, dict):
                    rcon_bridge = True
                    raw_info = parsed.get("info")
                    if isinstance(raw_info, list):
                        rcon_info = [str(x) for x in raw_info]
                    raw_rules = parsed.get("rules")
                    rcon_rules = [str(x) for x in raw_rules] if isinstance(raw_rules, list) else []
                    raw_maps = parsed.get("maps")
                    rcon_maps = {}
                    if isinstance(raw_maps, dict):
                        for mk, mv in raw_maps.items():
                            if isinstance(mv, list):
                                urls = [str(u).strip() for u in mv if str(u).strip()]
                                if urls:
                                    rcon_maps[str(mk)] = urls
                    if parsed.get("hold_seconds") is not None:
                        try:
                            rcon_hold_seconds = max(0.0, min(30.0, round(float(parsed["hold_seconds"]), 1)))
                        except (TypeError, ValueError):
                            pass
        except (RconError, ValueError, TypeError):
            pass

        file_exists, file_rules, file_maps = read_vu_loading_config(cfg.startup_txt_path)
        file_info = read_vu_loading_info(cfg.startup_txt_path)
        file_hold_seconds = read_vu_loading_hold_seconds(cfg.startup_txt_path)
        info = rcon_info if rcon_info is not None else file_info
        rules = rcon_rules if rcon_rules is not None else file_rules
        maps = rcon_maps if rcon_maps is not None else file_maps
        hold_seconds = rcon_hold_seconds if rcon_hold_seconds is not None else file_hold_seconds

        panel_overrides = store.get_panel_settings()
        panel_rules = (
            panel_overrides.get("rules")
            if isinstance(panel_overrides.get("rules"), list)
            else list(cfg.server_rules)
        )

        return {
            "installed": available or running or configured or file_exists,
            "running": running,
            "configured": configured,
            "rcon_bridge": rcon_bridge,
            "file_sync_enabled": file_exists,
            "server_description": server_description,
            "info": info,
            "rules": rules,
            "maps": maps,
            "hold_seconds": hold_seconds,
            "panel_rules": [str(r) for r in panel_rules if str(r).strip()],
            "cdn_base_url": VU_LOADING_CDN_BASE,
        }

    @app.put("/api/admin/vu-loading")
    def admin_update_vu_loading(
        body: VuLoadingUpdateRequest,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        clean_info = [
            str(r).replace("\r", " ").replace("\n", " ").strip()[:160]
            for r in body.info
            if str(r).strip()
        ][:20]
        clean_rules = [
            str(r).replace("\r", " ").replace("\n", " ").strip()[:160]
            for r in body.rules
            if str(r).strip()
        ][:50]

        clean_maps: dict[str, list[str]] = {}
        for raw_key, raw_urls in body.maps.items():
            key = str(raw_key).strip()
            if not key or len(key) > 64:
                continue
            valid_urls: list[str] = []
            for raw_url in raw_urls[:12]:
                url = str(raw_url).strip()
                if url.startswith("http://") or url.startswith("https://"):
                    valid_urls.append(url[:500])
            if valid_urls:
                clean_maps[key] = valid_urls

        synced_description = False
        synced_startup = False
        if body.server_description is not None:
            desc_clean = body.server_description.replace("\r", " ").replace("\n", " ").strip()
            try:
                resp_desc = rcon.execute("vars.serverDescription", desc_clean)
                synced_description = bool(resp_desc and resp_desc[0] == "OK")
            except RconError:
                pass
            synced_startup = sync_startup_vars(cfg.startup_txt_path, {"vars.serverDescription": desc_clean})

        clean_hold = max(0.0, min(30.0, round(float(body.hold_seconds or 0.0), 1)))
        synced_rcon = False
        rcon_error: str | None = None
        payload_json = json.dumps(
            {
                "info": clean_info,
                "rules": clean_rules,
                "maps": clean_maps,
                "hold_seconds": clean_hold,
            },
            ensure_ascii=False,
        )
        try:
            resp = rcon.execute("vuloading.setConfig", payload_json)
            if resp and resp[0] == "OK":
                synced_rcon = True
            else:
                rcon_error = " ".join(resp) if resp else "Unknown RCON response"
        except RconError as exc:
            rcon_error = str(exc)

        synced_file = write_vu_loading_config(
            cfg.startup_txt_path,
            clean_rules,
            clean_maps,
            hold_seconds=clean_hold,
            info=clean_info,
        )

        store.log_admin_action(
            admin,
            "vuloading.update",
            f"info={len(clean_info)} rules={len(clean_rules)} maps={len(clean_maps)} hold={clean_hold}s rcon={synced_rcon} file={synced_file}",
        )
        return {
            "ok": True,
            "info": clean_info,
            "rules": clean_rules,
            "maps": clean_maps,
            "hold_seconds": clean_hold,
            "synced_rcon": synced_rcon,
            "synced_file": synced_file,
            "synced_description": synced_description,
            "synced_startup": synced_startup,
            "rcon_error": rcon_error,
        }

    @app.post("/api/admin/vu-loading/upload-image")
    def admin_upload_vu_loading_image(
        body: VuLoadingImageUploadRequest,
        request: Request,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        raw_b64 = body.image_base64.strip()
        if raw_b64.startswith("data:"):
            if "," not in raw_b64:
                raise HTTPException(status_code=400, detail="Invalid data URI format")
            raw_b64 = raw_b64.split(",", 1)[1]
        try:
            image_bytes = base64.b64decode(raw_b64, validate=True)
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Invalid base64 image payload") from exc

        if not image_bytes or len(image_bytes) > 5 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="Image must be between 1 byte and 5 MB")

        if image_bytes.startswith(b"\xff\xd8\xff"):
            ext = "jpg"
        elif image_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
            ext = "png"
        elif image_bytes.startswith(b"RIFF") and image_bytes[8:12] == b"WEBP":
            ext = "webp"
        else:
            raise HTTPException(status_code=400, detail="Image must be JPEG, PNG, or WebP")

        map_dir = os.path.join(loading_images_dir, body.map_id)
        os.makedirs(map_dir, exist_ok=True)
        filename = f"custom-{secrets.token_hex(6)}.{ext}"
        target = os.path.join(map_dir, filename)
        tmp_path = f"{target}.tmp"
        with open(tmp_path, "wb") as fh:
            fh.write(image_bytes)
        os.replace(tmp_path, target)

        base = (body.public_url_base or "").strip().rstrip("/")
        if not (base.startswith("http://") or base.startswith("https://")):
            proto = (request.headers.get("x-forwarded-proto") or request.url.scheme or "https").split(",")[0].strip()
            host = (request.headers.get("x-forwarded-host") or request.headers.get("host") or request.url.netloc).split(",")[0].strip()
            base = f"{proto}://{host}" if host else ""
        image_url = f"{base}/loading-images/{body.map_id}/{filename}" if base else f"/loading-images/{body.map_id}/{filename}"

        store.log_admin_action(
            admin,
            "vuloading.image.upload",
            f"map={body.map_id} file={filename} bytes={len(image_bytes)}",
        )
        return {
            "ok": True,
            "map_id": body.map_id,
            "filename": filename,
            "size_bytes": len(image_bytes),
            "url": image_url,
        }

    @app.delete("/api/admin/vu-loading/upload-image/{map_id}/{filename}")
    def admin_delete_vu_loading_image(
        map_id: str,
        filename: str,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        if not re.fullmatch(r"[A-Za-z0-9_]{2,48}", map_id) or not re.fullmatch(
            r"[A-Za-z0-9_.-]{3,80}\.(jpg|jpeg|png|webp)", filename, flags=re.IGNORECASE
        ):
            raise HTTPException(status_code=400, detail="Invalid map or filename")
        target = os.path.realpath(os.path.join(loading_images_dir, map_id, filename))
        base_real = os.path.realpath(loading_images_dir)
        if not target.startswith(base_real + os.sep):
            raise HTTPException(status_code=400, detail="Invalid path")
        removed = False
        if os.path.isfile(target):
            os.remove(target)
            removed = True
        store.log_admin_action(admin, "vuloading.image.delete", f"map={map_id} file={filename}")
        return {"ok": True, "removed": removed}

    @app.post("/api/admin/server-banner")
    def admin_upload_server_banner(
        body: ServerBannerUploadRequest,
        request: Request,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        raw_b64 = body.image_base64.strip()
        if raw_b64.startswith("data:"):
            if "," not in raw_b64:
                raise HTTPException(status_code=400, detail="Invalid data URI format")
            raw_b64 = raw_b64.split(",", 1)[1]
        try:
            image_bytes = base64.b64decode(raw_b64, validate=True)
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Invalid base64 image payload") from exc

        if not image_bytes or len(image_bytes) > 2 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="Banner image must be between 1 byte and 2 MB")
        if not image_bytes.startswith(b"\xff\xd8\xff"):
            raise HTTPException(
                status_code=400,
                detail="Banner must be a valid JPEG (.jpg) image (VU requirement)",
            )

        had_existing = os.path.isfile(banner_file_path)
        os.makedirs(os.path.dirname(banner_file_path), exist_ok=True)
        tmp_path = f"{banner_file_path}.tmp"
        with open(tmp_path, "wb") as fh:
            fh.write(image_bytes)
        os.replace(tmp_path, banner_file_path)

        prev_ver = int(store.get_panel_settings().get("server_banner_version") or (1 if had_existing else 0))
        next_ver = prev_ver + 1
        store.set_panel_settings({"server_banner_version": next_ver})
        banner_filename = f"server-banner{next_ver}.jpg" if next_ver >= 2 else "server-banner.jpg"

        banner_url = (body.public_url or "").strip()
        if banner_url and (banner_url.startswith("http://") or banner_url.startswith("https://")):
            if re.search(r"/server-banner\d*\.jpg$", banner_url, flags=re.IGNORECASE):
                banner_url = re.sub(
                    r"/server-banner\d*\.jpg$",
                    f"/{banner_filename}",
                    banner_url,
                    flags=re.IGNORECASE,
                )
            elif not banner_url.lower().endswith(".jpg"):
                banner_url = ""
        else:
            banner_url = ""
        if not banner_url:
            proto = (request.headers.get("x-forwarded-proto") or request.url.scheme or "https").split(",")[0].strip()
            host = (request.headers.get("x-forwarded-host") or request.headers.get("host") or request.url.netloc).split(",")[0].strip()
            if host:
                banner_url = f"{proto}://{host}/{banner_filename}"

        synced_rcon = False
        synced_startup = False
        rcon_error: str | None = None
        if body.apply_rcon and banner_url:
            try:
                resp = rcon.execute("vu.ServerBanner", banner_url)
                if resp and resp[0] == "OK":
                    synced_rcon = True
                else:
                    rcon_error = f"RCON rejected vu.ServerBanner: {' '.join(resp)}"
            except RconError as exc:
                rcon_error = str(exc)
            synced_startup = sync_startup_vars(cfg.startup_txt_path, {"vu.ServerBanner": banner_url})

        store.log_admin_action(
            admin,
            "server.banner.upload",
            f"v={next_ver} bytes={len(image_bytes)} rcon={synced_rcon} startup={synced_startup}",
        )
        return {
            "ok": True,
            "version": next_ver,
            "size_bytes": len(image_bytes),
            "banner_url": banner_url,
            "synced_rcon": synced_rcon,
            "synced_startup": synced_startup,
            "rcon_error": rcon_error,
        }

    @app.delete("/api/admin/server-banner")
    def admin_delete_server_banner(
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        if os.path.isfile(banner_file_path):
            os.remove(banner_file_path)
        synced_rcon = False
        try:
            resp = rcon.execute("vu.ServerBanner", "")
            synced_rcon = bool(resp and resp[0] == "OK")
        except RconError:
            pass
        synced_startup = sync_startup_vars(cfg.startup_txt_path, {"vu.ServerBanner": ""})
        store.log_admin_action(
            admin,
            "server.banner.delete",
            f"rcon={synced_rcon} startup={synced_startup}",
        )
        return {
            "ok": True,
            "synced_rcon": synced_rcon,
            "synced_startup": synced_startup,
        }

    @app.put("/api/admin/server-vars")
    def admin_update_server_vars(
        body: ServerVarsRequest,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        if not body.vars:
            raise HTTPException(status_code=400, detail="No variables provided")

        commands: list[list[str]] = []
        clean_updates: dict[str, str] = {}
        for key, value in body.vars.items():
            if key not in ALLOWED_SERVER_VARS:
                raise HTTPException(status_code=400, detail=f"Variable not allowed: {key}")
            val_str = str(value).strip()
            commands.append([key, val_str])
            clean_updates[key] = val_str

        try:
            responses = rcon.execute_batch(commands)
        except RconError as exc:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

        failed = [
            f"{cmd[0]}: {' '.join(resp)}"
            for cmd, resp in zip(commands, responses)
            if not resp or resp[0] != "OK"
        ]
        if failed:
            raise HTTPException(status_code=400, detail=f"RCON rejected: {'; '.join(failed)}")

        synced_startup = sync_startup_vars(cfg.startup_txt_path, clean_updates)
        audit_keys = [
            f"{k}=***" if k == "vars.gamePassword" else f"{k}={v}"
            for k, v in clean_updates.items()
        ]
        store.log_admin_action(
            admin,
            "server.vars",
            f"{', '.join(audit_keys)} (startup_sync={synced_startup})",
        )
        collector.poll_once()
        return {"ok": True, "synced_startup": synced_startup}

    @app.post("/api/admin/presets/{preset_id}")
    def admin_apply_preset(
        preset_id: str,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        if preset_id in GAMEPLAY_PRESETS:
            preset_vars = GAMEPLAY_PRESETS[preset_id]
            commands = [[k, v] for k, v in preset_vars.items()]
            try:
                responses = rcon.execute_batch(commands)
            except RconError as exc:
                raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
            failed = [
                f"{cmd[0]}: {' '.join(resp)}"
                for cmd, resp in zip(commands, responses)
                if not resp or resp[0] != "OK"
            ]
            if failed:
                raise HTTPException(status_code=400, detail=f"RCON rejected: {'; '.join(failed)}")
            synced_startup = sync_startup_vars(cfg.startup_txt_path, preset_vars)
            store.log_admin_action(
                admin,
                "preset.gameplay",
                f"{preset_id} (startup_sync={synced_startup})",
            )
            collector.poll_once()
            return {"ok": True, "kind": "gameplay", "preset": preset_id, "synced_startup": synced_startup}

        if preset_id in MODE_PRESETS:
            map_id, gamemode, rounds = MODE_PRESETS[preset_id]
            snap = collector.get_snapshot()
            map_list = snap.get("map_list") or []
            target_idx: int | None = None
            for entry in map_list:
                if entry.get("map_id") == map_id and entry.get("gamemode") == gamemode:
                    target_idx = int(entry["index"])
                    break
            if target_idx is None:
                run_rcon_or_502("mapList.add", map_id, gamemode, str(rounds))
                target_idx = len(map_list)
            run_rcon_or_502("mapList.setNextMapIndex", str(target_idx))
            run_rcon_or_502("mapList.runNextRound")
            store.log_admin_action(admin, "preset.mode", f"{preset_id} -> {map_id}/{gamemode}")
            collector.poll_once()
            return {"ok": True, "kind": "mode", "preset": preset_id, "map_id": map_id, "gamemode": gamemode}

        raise HTTPException(status_code=404, detail=f"Unknown preset: {preset_id}")

    @app.post("/api/admin/mods/toggle")
    def admin_toggle_mod(
        body: ModToggleRequest,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        cmd = "modList.Add" if body.enabled else "modList.Remove"
        run_rcon_or_502(cmd, body.mod_name)
        store.log_admin_action(
            admin,
            "mods.toggle",
            f"{body.mod_name} -> {'enabled' if body.enabled else 'disabled'}",
        )
        return {"ok": True, "mod_name": body.mod_name, "enabled": body.enabled, "restart_required": True}

    @app.get("/api/activity")
    def get_activity(hours: int = 24) -> dict[str, Any]:
        return store.get_activity_summary(hours=hours)

    @app.get("/api/players/list")
    def list_players(limit: int = 150) -> dict[str, Any]:
        return {"players": store.list_known_players(limit=limit)}

    @app.get("/api/players/compare")
    def compare_players_endpoint(a: str, b: str, month: str | None = None) -> dict[str, Any]:
        name_a = unquote(a).strip()
        name_b = unquote(b).strip()
        if not name_a or not name_b:
            raise HTTPException(status_code=400, detail="Both player names (a and b) are required")
        return store.compare_players(name_a, name_b, month=month)

    @app.get("/api/admin/auto-messages")
    def admin_get_auto_messages(_admin: str = Depends(require_superadmin)) -> dict[str, Any]:
        cfg_data = store.get_auto_messages_config()
        runtime = collector.get_auto_message_runtime()
        return {**cfg_data, **runtime}

    @app.put("/api/admin/auto-messages")
    def admin_update_auto_messages(
        body: AutoMessagesRequest,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        saved = store.set_auto_messages_config(body.model_dump())
        store.log_admin_action(
            admin,
            "automessages.update",
            f"enabled={saved['enabled']} every={saved['interval_minutes']}m kind={saved['kind']} count={len(saved['messages'])}",
        )
        runtime = collector.get_auto_message_runtime()
        return {"ok": True, **saved, **runtime}

    @app.post("/api/admin/auto-messages/test")
    def admin_test_auto_message(
        body: AutoMessagesTestRequest,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        msg = body.message.replace("\r", " ").replace("\n", " ").strip()
        if body.kind == "yell":
            run_rcon_or_502("admin.yell", msg, str(body.yell_duration), "all")
        else:
            run_rcon_or_502("admin.say", msg, "all")
        store.log_admin_action(admin, "automessages.test", f"{body.kind}: {msg[:80]}")
        return {"ok": True}

    @app.post("/api/admin/mapvote/start")
    def admin_start_mapvote(admin: str = Depends(require_admin)) -> dict[str, Any]:
        run_rcon_or_502("mapvote.start")
        store.log_admin_action(admin, "mapvote.start", "Triggered in-game map vote")
        return {"ok": True}

    @app.post("/api/admin/server/restart")
    def admin_restart_server(
        body: ServerRestartRequest,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        if not body.confirm:
            raise HTTPException(status_code=400, detail="Explicit confirmation required to restart server")

        method = "rcon"
        if cfg.pelican_url and cfg.pelican_api_key and cfg.pelican_server_id:
            url = f"{cfg.pelican_url}/api/client/servers/{cfg.pelican_server_id}/power"
            req = urllib.request.Request(
                url,
                data=json.dumps({"signal": "restart"}).encode("utf-8"),
                method="POST",
                headers={
                    "Authorization": f"Bearer {cfg.pelican_api_key}",
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                },
            )
            try:
                with urllib.request.urlopen(req, timeout=8.0) as resp:
                    if resp.status not in (200, 202, 204):
                        raise HTTPException(
                            status_code=status.HTTP_502_BAD_GATEWAY,
                            detail=f"Pelican API returned HTTP {resp.status}",
                        )
                method = "pelican"
            except urllib.error.URLError as exc:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"Pelican restart request failed: {exc}",
                ) from exc
        else:
            run_rcon_or_502("admin.shutDown")

        store.log_admin_action(admin, "server.restart", f"triggered via {method}")
        return {"ok": True, "method": method}

    @app.post("/api/admin/stats/reset")
    def admin_reset_stats(
        body: ResetStatsRequest,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        if not body.confirm or body.confirm_phrase.strip().upper() != "RESET":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Double confirmation required (confirm=true and confirm_phrase='RESET')",
            )
        deleted = store.reset_stats(scope=body.scope)
        if body.scope == "all":
            event_listener.reset_runtime_tracking()
        summary = ", ".join(f"{k}={v}" for k, v in deleted.items())
        store.log_admin_action(admin, "stats.reset", f"scope={body.scope} ({summary})")
        return {"ok": True, "scope": body.scope, "deleted": deleted}

    @app.get("/api/admin/users")
    def admin_list_users(admin: str = Depends(require_superadmin)) -> dict[str, Any]:
        _ = admin
        users: list[dict[str, Any]] = [
            {
                "username": cfg.admin_username,
                "role": "superadmin",
                "source": "env",
                "created_at": None,
            }
        ]
        for u in store.list_users():
            if u["username"].lower() == cfg.admin_username.lower():
                continue
            users.append(
                {
                    "username": u["username"],
                    "role": u["role"],
                    "source": "db",
                    "created_at": u["created_at"],
                }
            )
        return {"users": users}

    @app.post("/api/admin/users")
    def admin_upsert_user(
        body: UserCreateRequest,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        uname = body.username.strip()
        if uname.lower() == cfg.admin_username.lower():
            raise HTTPException(
                status_code=400,
                detail="Primary .env superadmin account cannot be modified here",
            )
        store.upsert_user(uname, hash_password(body.password), body.role)
        store.log_admin_action(admin, "users.upsert", f"{uname} (role={body.role})")
        return {"ok": True, "username": uname, "role": body.role}

    @app.delete("/api/admin/users/{username}")
    def admin_delete_user(
        username: str,
        admin: str = Depends(require_superadmin),
    ) -> dict[str, Any]:
        if username.lower() == cfg.admin_username.lower():
            raise HTTPException(
                status_code=400,
                detail="Primary .env superadmin account cannot be deleted",
            )
        if username.lower() == admin.lower():
            raise HTTPException(status_code=400, detail="You cannot delete your own active account")
        deleted = store.delete_user(username)
        if not deleted:
            raise HTTPException(status_code=404, detail="User not found")
        store.log_admin_action(admin, "users.delete", username)
        return {"ok": True, "username": username}

    # --- Serve compiled React SPA if present ---
    static_dir = cfg.static_dir
    if static_dir and os.path.isdir(static_dir):
        assets_dir = os.path.join(static_dir, "assets")
        if os.path.isdir(assets_dir):
            app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

        index_html = os.path.join(static_dir, "index.html")

        def _build_spa_meta(path: str, origin: str) -> tuple[str, str, str, str]:
            """Build dynamic (site_name, title, description, image_url) for HTML & Open Graph previews."""
            overrides = store.get_panel_settings()
            site_title = str(overrides.get("title") or cfg.server_title or "BF3 VU BattlePanel").strip()
            site_subtitle = str(overrides.get("subtitle") or cfg.server_subtitle or "").strip()
            is_pt = cfg.default_locale.lower().startswith("pt")
            clean = path.strip("/")
            parts = [p for p in clean.split("/") if p]
            snap = collector.get_snapshot()
            server = snap.get("server") if isinstance(snap, dict) else None
            server = server if isinstance(server, dict) else {}
            map_name = str(server.get("map_name") or "")
            mode_label = str(server.get("gamemode_label") or "")
            icon_img = f"{origin}/og-icon.png" if origin else "/og-icon.png"

            if len(parts) >= 2 and parts[0].lower() == "players":
                raw_name = unquote(parts[1]).strip()
                profile = store.get_player_profile(raw_name)
                pname = str(profile.get("player_name") or raw_name)
                title = (
                    f"Dossiê de Combate: {pname} — {site_title}"
                    if is_pt
                    else f"Combat Dossier: {pname} — {site_title}"
                )
                combat = profile.get("combat") or {}
                monthly = profile.get("monthly")
                bits: list[str] = []
                if monthly:
                    if is_pt:
                        bits.append(f"Mês: {monthly['score']} pts · {monthly['kills']} abates · SPM {monthly['spm']}")
                    else:
                        bits.append(f"Month: {monthly['score']} pts · {monthly['kills']} kills · SPM {monthly['spm']}")
                if combat.get("kills") or combat.get("deaths"):
                    bits.append(f"PvP K/D {combat['kd']:.2f} ({combat['kills']}K/{combat['deaths']}D)")
                if combat.get("bot_kills"):
                    bits.append(f"+{combat['bot_kills']} bots")
                desc = " · ".join(bits) if bits else (
                    f"Estatísticas, arsenal e histórico de combate de {pname} em {site_title}."
                    if is_pt
                    else f"Combat statistics, weapon arsenal, and match history for {pname} on {site_title}."
                )
                return site_title, title, desc, icon_img

            if len(parts) >= 2 and parts[0].lower() == "reports":
                try:
                    rid = int(parts[1])
                except ValueError:
                    rid = 0
                report = store.get_battle_report(rid) if rid > 0 else None
                if report:
                    title = f"Battle Report #{rid}: {report['map_name']} ({report['gamemode_label']}) — {site_title}"
                    if report["winning_team"] == 1:
                        winner = "Vitória US" if is_pt else "US Victory"
                    elif report["winning_team"] == 2:
                        winner = "Vitória RU" if is_pt else "RU Victory"
                    else:
                        winner = "Empate" if is_pt else "Draw"
                    mins = max(1, round(int(report["duration_seconds"]) / 60))
                    mvp = f" · MVP: {report['mvp_name']} ({report['mvp_score']} pts)" if report["mvp_name"] else ""
                    desc = f"{winner} ({report['us_tickets']} × {report['ru_tickets']}){mvp} · {mins}m"
                    return site_title, title, desc, icon_img
                return (
                    site_title,
                    f"Battle Report #{parts[1]} — {site_title}",
                    "Relatório completo de partida." if is_pt else "Complete match battle report.",
                    icon_img,
                )

            section_map: dict[str, tuple[str, str]] = (
                {
                    "scoreboard": ("Placar ao Vivo", "Placar em tempo real, times US vs RU, kill feed e chat."),
                    "maps": ("Rotação de Mapas", "Lista de mapas e modos ativos na rotação do servidor."),
                    "map-rotation": ("Rotação de Mapas", "Lista de mapas e modos ativos na rotação do servidor."),
                    "ranking": ("Ranking Mensal", "Classificação mensal, SPM, vitórias e Hall da Fama."),
                    "reports": ("Battle Reports", "Histórico completo de partidas encerradas com placar e MVP."),
                    "rules": ("Regras & Info", "Regras da comunidade, especificações e mods ativos do servidor."),
                    "guide": ("Guia: Como Jogar", "Passo a passo para instalar o BF3 + Venice Unleashed e entrar."),
                    "admin": ("Painel Admin", "Administração do servidor BF3 Venice Unleashed."),
                }
                if is_pt
                else {
                    "scoreboard": ("Live Scoreboard", "Live US vs RU scoreboard, kill feed, and in-game chat."),
                    "maps": ("Map Rotation", "Active map and gamemode rotation on the server."),
                    "map-rotation": ("Map Rotation", "Active map and gamemode rotation on the server."),
                    "ranking": ("Monthly Ranking", "Monthly leaderboard, SPM, wins, and Hall of Fame."),
                    "reports": ("Battle Reports", "Completed match reports with full scoreboards and MVP."),
                    "rules": ("Rules & Info", "Community rules, server specs, and active VU mods."),
                    "guide": ("How to Play Guide", "Step-by-step guide to install BF3 + Venice Unleashed and join."),
                    "admin": ("Admin Panel", "BF3 Venice Unleashed server administration."),
                }
            )
            if parts and parts[0].lower() in section_map:
                sec_title, sec_desc = section_map[parts[0].lower()]
                return site_title, f"{sec_title} — {site_title}", sec_desc, icon_img

            live_desc = site_subtitle or "Battlefield 3: Venice Unleashed"
            if snap.get("online") and map_name:
                humans = int((snap.get("players") or {}).get("total_humans", 0))
                max_p = int(server.get("max_players", 32))
                live_desc = (
                    f"Online · {map_name} ({mode_label}) · {humans}/{max_p} jogadores"
                    if is_pt
                    else f"Online · {map_name} ({mode_label}) · {humans}/{max_p} players"
                )
            return site_title, f"{site_title} — Venice Unleashed", live_desc, icon_img

        @app.api_route("/{full_path:path}", methods=["GET", "HEAD"])
        def serve_spa(full_path: str, request: Request) -> Response:
            if full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="Not found")
            candidate = os.path.join(static_dir, full_path)
            if full_path and os.path.isfile(candidate):
                return FileResponse(candidate)
            if os.path.isfile(index_html):
                try:
                    with open(index_html, "r", encoding="utf-8") as fh:
                        raw_html = fh.read()
                    proto = (request.headers.get("x-forwarded-proto") or request.url.scheme or "https").split(",")[0].strip()
                    host = (request.headers.get("x-forwarded-host") or request.headers.get("host") or request.url.netloc).split(",")[0].strip()
                    origin = f"{proto}://{host}" if host else ""
                    canonical_url = f"{origin}/{full_path.lstrip('/')}" if origin else ""
                    site_name, page_title, page_desc, page_img = _build_spa_meta(full_path, origin)
                    esc_site = html.escape(site_name, quote=True)
                    esc_title = html.escape(page_title, quote=True)
                    esc_desc = html.escape(page_desc, quote=True)
                    esc_img = html.escape(page_img, quote=True)
                    meta_lines = [
                        f"<title>{esc_title}</title>",
                        f'<meta name="description" content="{esc_desc}" />',
                        '<meta property="og:type" content="website" />',
                        f'<meta property="og:site_name" content="{esc_site}" />',
                        f'<meta property="og:title" content="{esc_title}" />',
                        f'<meta property="og:description" content="{esc_desc}" />',
                        f'<meta property="og:image" content="{esc_img}" />',
                        '<meta property="og:image:type" content="image/png" />',
                        '<meta property="og:image:width" content="512" />',
                        '<meta property="og:image:height" content="512" />',
                        '<meta name="twitter:card" content="summary" />',
                        f'<meta name="twitter:title" content="{esc_title}" />',
                        f'<meta name="twitter:description" content="{esc_desc}" />',
                        f'<meta name="twitter:image" content="{esc_img}" />',
                    ]
                    if canonical_url:
                        meta_lines.append(f'<meta property="og:url" content="{html.escape(canonical_url, quote=True)}" />')
                    injected = raw_html.replace(
                        "<title>BF3 VU BattlePanel</title>",
                        "\n    ".join(meta_lines),
                        1,
                    )
                    return HTMLResponse(content=injected)
                except OSError:
                    return FileResponse(index_html)
            raise HTTPException(status_code=404, detail="Frontend bundle not found")

    return app


app = create_app()
