"""Background RCON poller, bot filter, and monthly ranking accumulator."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import json
import logging
import threading
import time
from typing import Any, Callable
import urllib.error
import urllib.request

from .battle_reports import build_and_save_battle_report, fetch_vu_round_telemetry
from .config import Settings
from .db import RankingStore
from .geoip import GeoIpResolver
from .rcon import FrostbiteRconClient, RconError

logger = logging.getLogger("bf3panel.collector")


def is_bot_player(player: dict[str, Any], bot_prefixes: tuple[str, ...]) -> bool:
    """Identify fun-bots / AI players so they stay separate from human scoreboards and rankings."""
    name = str(player.get("name") or "").strip().lower()
    guid = str(player.get("guid") or "").strip().lower()
    if any(name.startswith(prefix) for prefix in bot_prefixes):
        return True
    if guid.startswith("bot") or guid == "00000000000000000000000000000000":
        return True
    return False


@dataclass
class _PlayerPrevState:
    kills: int
    deaths: int
    score: int
    team_id: int
    name: str
    seen_at: float


class ServerCollector:
    """Polls Frostbite RCON periodically, caches live state, and updates monthly rankings."""

    def __init__(
        self,
        settings: Settings,
        store: RankingStore,
        rcon: FrostbiteRconClient,
        geoip: GeoIpResolver | None = None,
    ) -> None:
        self._settings = settings
        self._store = store
        self._rcon = rcon
        self._geoip = geoip or GeoIpResolver()
        self._lock = threading.Lock()
        self._stop_event = threading.Event()
        self._thread: threading.Thread | None = None

        self._snapshot: dict[str, Any] = self._offline_snapshot("Initializing...")
        self._prev_players: dict[str, _PlayerPrevState] = {}
        self._prev_round_sig: tuple[str, int, int] | None = None
        self._prev_team_scores: tuple[int, int] = (0, 0)
        self._prev_round_snapshot: dict[str, Any] | None = None
        self._last_report_time_provider: Callable[[], float] | None = None
        self._pending_round_provider: Callable[[], bool] | None = None
        self._synced_telemetry_provider: Callable[
            [], tuple[dict[str, dict[str, dict[str, int]]], dict[str, dict[str, dict[str, int]]]]
        ] | None = None
        self._consecutive_poll_failures: int = 0
        self._last_rank_flush: float = time.monotonic()
        self._last_activity_sample: float = 0.0
        self._last_auto_msg_monotonic: float = 0.0
        self._last_auto_msg_iso: str | None = None
        self._auto_msg_index: int = 0
        self._prev_human_count: int | None = None
        self._last_idle_restart_monotonic: float = 0.0
        self._offline_since_monotonic: float | None = None
        self._last_watchdog_restart_monotonic: float = 0.0
        self._watchdog_restarts_window: list[float] = []
        self._watchdog_last_trigger_iso: str | None = None
        self._watchdog_loop_warned: bool = False

    def set_last_report_time_provider(self, provider: Callable[[], float]) -> None:
        self._last_report_time_provider = provider

    def set_pending_round_provider(self, provider: Callable[[], bool]) -> None:
        self._pending_round_provider = provider

    def set_synced_telemetry_provider(
        self,
        provider: Callable[
            [], tuple[dict[str, dict[str, dict[str, int]]], dict[str, dict[str, dict[str, int]]]]
        ],
    ) -> None:
        self._synced_telemetry_provider = provider

    def _meta(self, vu: dict[str, Any] | None = None, server_build: str = "") -> dict[str, Any]:
        overrides = self._store.get_panel_settings()
        live_mods = (vu or {}).get("running_mods") or []
        live_tick = (vu or {}).get("tickrate_live") or ""
        rules = overrides.get("rules")
        if not isinstance(rules, list):
            rules = list(self._settings.server_rules)
        return {
            "title": str(overrides.get("title") or self._settings.server_title),
            "subtitle": str(overrides.get("subtitle") or self._settings.server_subtitle),
            "join_address": str(overrides.get("join_address") or self._settings.server_join_address),
            "tickrate": live_tick or self._settings.server_tickrate,
            "vu_version": self._settings.server_vu_version,
            "server_build": server_build.strip(),
            "mods": list(live_mods) if live_mods else list(self._settings.server_mods),
            "rules": [str(r) for r in rules if str(r).strip()],
            "ranking_note": str(overrides.get("ranking_note") or ""),
            "footer_text": str(overrides.get("footer_text") or self._settings.footer_text),
            "default_locale": self._settings.default_locale,
            "bot_difficulty": (vu or {}).get("bot_difficulty_live") or self._settings.bot_difficulty,
            "fps": (vu or {}).get("fps"),
            "frequency_mode": (vu or {}).get("frequency_mode") or "",
            "community_links": {
                "discord_url": str(overrides.get("discord_url") or ""),
                "discord_server_id": str(overrides.get("discord_server_id") or ""),
                "whatsapp_url": str(overrides.get("whatsapp_url") or ""),
                "website_url": str(overrides.get("website_url") or ""),
            },
        }

    def _offline_snapshot(self, error: str) -> dict[str, Any]:
        return {
            "online": False,
            "error": error,
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "meta": self._meta(),
            "server": None,
            "current_map_index": -1,
            "next_map_index": -1,
            "map_list": [],
            "players": {"us": [], "ru": [], "unassigned": [], "total_humans": 0},
            "bots": {"count": 0, "names": []},
        }

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop_event.clear()
        self._thread = threading.Thread(target=self._run_loop, name="rcon-collector", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop_event.set()
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=3.0)

    def _run_loop(self) -> None:
        while not self._stop_event.is_set():
            try:
                self.poll_once()
            except Exception as exc:  # pragma: no cover - defensive loop guard
                logger.warning("Unexpected collector error: %s", exc)
            self._stop_event.wait(self._settings.poll_interval_seconds)

    def poll_once(self) -> dict[str, Any]:
        t0 = time.perf_counter()
        raw: dict[str, Any] | None = None
        last_exc: RconError | None = None
        for attempt in range(2):
            try:
                raw = self._rcon.fetch_snapshot()
                last_exc = None
                break
            except RconError as exc:
                last_exc = exc
                if attempt == 0:
                    time.sleep(0.25)

        if last_exc is not None or raw is None:
            now_mono = time.monotonic()
            self._consecutive_poll_failures += 1
            if self._offline_since_monotonic is None:
                self._offline_since_monotonic = now_mono
            logger.warning(
                "RCON poll failed (consecutive=%d): %s",
                self._consecutive_poll_failures,
                last_exc,
            )
            self._maybe_trigger_watchdog_restart(now_mono, str(last_exc))
            with self._lock:
                # Keep the last online snapshot across a single transient failure to avoid UI flicker
                if self._snapshot.get("online") and self._consecutive_poll_failures < 2:
                    return dict(self._snapshot)
                snap = self._offline_snapshot(str(last_exc))
                self._snapshot = snap
                return snap

        self._consecutive_poll_failures = 0
        self._offline_since_monotonic = None
        self._watchdog_loop_warned = False
        rcon_ms = round((time.perf_counter() - t0) * 1000)
        return self.process_raw_snapshot(raw, rcon_ms=rcon_ms)

    def get_watchdog_status(self) -> dict[str, Any]:
        overrides = self._store.get_panel_settings()
        raw_enabled = overrides.get("auto_restart_watchdog_enabled")
        enabled = True if raw_enabled is None else bool(raw_enabled)
        try:
            threshold = int(overrides.get("auto_restart_watchdog_seconds") or 180)
        except (TypeError, ValueError):
            threshold = 180
        threshold = max(60, min(900, threshold))
        now = time.monotonic()
        recent_count = sum(1 for ts in self._watchdog_restarts_window if (now - ts) < 3600.0)
        return {
            "enabled": enabled,
            "threshold_seconds": threshold,
            "pelican_configured": bool(
                self._settings.pelican_url
                and self._settings.pelican_api_key
                and self._settings.pelican_server_id
            ),
            "restarts_last_hour": recent_count,
            "max_restarts_per_hour": 3,
            "last_triggered_at": self._watchdog_last_trigger_iso,
        }

    def _maybe_trigger_watchdog_restart(self, now: float, last_error: str) -> None:
        if not (
            self._settings.pelican_url
            and self._settings.pelican_api_key
            and self._settings.pelican_server_id
        ):
            return
        if self._offline_since_monotonic is None:
            return
        overrides = self._store.get_panel_settings()
        raw_enabled = overrides.get("auto_restart_watchdog_enabled")
        enabled = True if raw_enabled is None else bool(raw_enabled)
        if not enabled:
            return
        try:
            threshold = int(overrides.get("auto_restart_watchdog_seconds") or 180)
        except (TypeError, ValueError):
            threshold = 180
        threshold = max(60, min(900, threshold))

        offline_for = now - self._offline_since_monotonic
        if offline_for < threshold:
            return
        if (
            self._last_watchdog_restart_monotonic > 0.0
            and (now - self._last_watchdog_restart_monotonic) < 300.0
        ):
            return

        self._watchdog_restarts_window = [
            ts for ts in self._watchdog_restarts_window if (now - ts) < 3600.0
        ]
        if len(self._watchdog_restarts_window) >= 3:
            if not self._watchdog_loop_warned:
                logger.error(
                    "Auto-restart watchdog paused: reached 3 restarts in the last hour (check EA_TOKEN or BF3 logs)"
                )
                self._watchdog_loop_warned = True
            return

        url = f"{self._settings.pelican_url}/api/client/servers/{self._settings.pelican_server_id}/power"
        payload = json.dumps({"signal": "restart"}).encode("utf-8")
        req = urllib.request.Request(
            url,
            data=payload,
            headers={
                "Authorization": f"Bearer {self._settings.pelican_api_key}",
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=8.0):
                pass
        except (urllib.error.URLError, OSError) as exc:
            logger.error("Auto-restart watchdog Pelican request failed: %s", exc)
            self._last_watchdog_restart_monotonic = now
            return

        self._last_watchdog_restart_monotonic = now
        self._watchdog_restarts_window.append(now)
        self._watchdog_last_trigger_iso = datetime.now(timezone.utc).isoformat()
        detail = f"RCON unreachable for {int(offline_for)}s ({last_error[:120]}); triggered Pelican restart"
        logger.warning("Auto-restart watchdog triggered: %s", detail)
        try:
            self._store.log_admin_action("watchdog", "server.auto_restart", detail)
        except Exception as exc:  # pragma: no cover - defensive
            logger.warning("Failed to log watchdog audit action: %s", exc)

    def process_raw_snapshot(self, raw: dict[str, Any], rcon_ms: int = 0) -> dict[str, Any]:
        now = time.monotonic()
        server = raw["server"]
        all_players = raw.get("players", [])

        humans: list[dict[str, Any]] = []
        bots: list[dict[str, Any]] = []
        for p in all_players:
            if is_bot_player(p, self._settings.bot_prefixes):
                bots.append(p)
            else:
                humans.append(dict(p))

        player_ips = raw.get("player_ips") or {}
        stored_countries = self._store.get_player_countries_map([p["name"] for p in humans]) if humans else {}
        if humans and not player_ips:
            if not getattr(self, "_warned_missing_ips", False):
                logger.warning(
                    "RCON admin.listPlayers returned no player IPs for %d online human(s); GeoIP flags cannot be resolved from RCON",
                    len(humans),
                )
                self._warned_missing_ips = True
        elif player_ips:
            self._warned_missing_ips = False
        for p in humans:
            p_key = str(p.get("name") or "").strip().lower()
            raw_ip = str(player_ips.get(p_key) or "").strip()
            resolved = ""
            if raw_ip:
                resolved = self._geoip.lookup_async(
                    p["name"],
                    raw_ip,
                    on_resolved=self._store.set_player_country,
                )
            p["country_code"] = resolved or stored_countries.get(p_key, "")

        self._maybe_restart_idle_round(server, len(humans), now)
        self._accumulate_monthly_stats(server, humans, now, bot_count=len(bots))
        self._maybe_record_activity(server, len(humans), len(bots), now)
        self._maybe_send_auto_message(len(humans), now)

        us_players = sorted(
            [p for p in humans if p["team_id"] == 1],
            key=lambda x: (-x["score"], -x["kills"], x["name"]),
        )
        ru_players = sorted(
            [p for p in humans if p["team_id"] == 2],
            key=lambda x: (-x["score"], -x["kills"], x["name"]),
        )
        unassigned = sorted(
            [p for p in humans if p["team_id"] not in (1, 2)],
            key=lambda x: (-x["score"], x["name"]),
        )

        # Average human ping in-game (None when server has no human players)
        human_pings = [p["ping"] for p in humans if 0 < p["ping"] < 999]
        display_ping = round(sum(human_pings) / len(human_pings)) if human_pings else None

        vu_info = raw.get("vu") or {}
        snap = {
            "online": True,
            "error": None,
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "rcon_latency_ms": rcon_ms,
            "display_ping_ms": display_ping,
            "meta": self._meta(vu_info, server_build=str(raw.get("version") or "")),
            "server": server,
            "current_map_index": raw.get("current_map_index", -1),
            "next_map_index": raw.get("next_map_index", -1),
            "map_list": raw.get("map_list", []),
            "players": {
                "us": us_players,
                "ru": ru_players,
                "unassigned": unassigned,
                "total_humans": len(humans),
            },
            "bots": {
                "count": len(bots),
                "names": [b["name"] for b in bots],
            },
        }
        with self._lock:
            self._snapshot = snap
        return snap

    def _accumulate_monthly_stats(
        self,
        server: dict[str, Any],
        humans: list[dict[str, Any]],
        now: float,
        bot_count: int = 0,
    ) -> None:
        month = self._store.current_month_key()
        round_sig = (
            str(server.get("map_id", "")),
            int(server.get("rounds_played", 0)),
            int(server.get("round_time_seconds", 0)),
        )
        round_changed = False
        winning_team = 0
        if self._prev_round_sig is not None:
            prev_map, prev_round, prev_time = self._prev_round_sig
            if round_sig[0] != prev_map or round_sig[1] != prev_round or round_sig[2] + 15 < prev_time:
                round_changed = True
                prev_us, prev_ru = self._prev_team_scores
                if prev_us > prev_ru:
                    winning_team = 1
                elif prev_ru > prev_us:
                    winning_team = 2

                # Fallback Battle Report if the event listener didn't already save or queue this round
                last_saved = self._last_report_time_provider() if self._last_report_time_provider else 0.0
                event_pending = self._pending_round_provider() if self._pending_round_provider else False
                if (
                    self._prev_round_snapshot is not None
                    and prev_time >= 30
                    and not event_pending
                    and (now - last_saved) > 90.0
                    and self._prev_round_snapshot.get("humans")
                ):
                    vu_telemetry = fetch_vu_round_telemetry(self._rcon, mode="last")
                    synced_v, synced_acc = (
                        self._synced_telemetry_provider()
                        if self._synced_telemetry_provider
                        else (None, None)
                    )
                    build_and_save_battle_report(
                        store=self._store,
                        map_id=str(self._prev_round_snapshot["map_id"]),
                        gamemode=str(self._prev_round_snapshot["gamemode"]),
                        duration_seconds=int(self._prev_round_snapshot["round_time_seconds"]),
                        winning_team=winning_team,
                        us_tickets=prev_us,
                        ru_tickets=prev_ru,
                        human_players=self._prev_round_snapshot["humans"],
                        bot_count=int(self._prev_round_snapshot["bot_count"]),
                        vu_telemetry=vu_telemetry,
                        bot_prefixes=self._settings.bot_prefixes,
                        already_synced_vehicles=synced_v,
                        already_synced_accuracy=synced_acc,
                    )

        current_keys: set[str] = set()
        for p in humans:
            key = str(p.get("name") or "").strip().lower()
            if not key:
                continue
            current_keys.add(key)
            prev = self._prev_players.get(key)
            kills = int(p.get("kills", 0))
            deaths = int(p.get("deaths", 0))
            score = int(p.get("score", 0))
            team_id = int(p.get("team_id", 0))

            if prev is None:
                kills_d = kills
                deaths_d = deaths
                score_d = score
                secs_d = self._settings.poll_interval_seconds
                win_d = 0
            else:
                kills_d = kills - prev.kills if kills >= prev.kills else kills
                deaths_d = deaths - prev.deaths if deaths >= prev.deaths else deaths
                score_d = score - prev.score if score >= prev.score else score
                secs_d = min(max(1, int(round(now - prev.seen_at))), 60)
                win_d = 1 if (round_changed and winning_team in (1, 2) and prev.team_id == winning_team) else 0

            if kills_d > 0 or deaths_d > 0 or score_d > 0 or secs_d > 0 or win_d > 0:
                self._store.add_player_delta(
                    month=month,
                    player_key=key,
                    player_name=p["name"],
                    kills_delta=kills_d,
                    deaths_delta=deaths_d,
                    score_delta=score_d,
                    play_seconds_delta=secs_d,
                    wins_delta=win_d,
                )

            self._prev_players[key] = _PlayerPrevState(
                kills=kills,
                deaths=deaths,
                score=score,
                team_id=team_id,
                name=p["name"],
                seen_at=now,
            )

        # Prune players who disconnected
        for stale in list(self._prev_players.keys()):
            if stale not in current_keys:
                del self._prev_players[stale]

        self._prev_round_sig = round_sig
        self._prev_team_scores = (int(server.get("us_tickets", 0)), int(server.get("ru_tickets", 0)))
        self._prev_round_snapshot = {
            "map_id": str(server.get("map_id", "")),
            "gamemode": str(server.get("gamemode", "")),
            "round_time_seconds": int(server.get("round_time_seconds", 0)),
            "humans": [dict(p) for p in humans],
            "bot_count": bot_count,
        }

        if now - self._last_rank_flush >= self._settings.rank_flush_interval_seconds:
            self._last_rank_flush = now

    def _maybe_restart_idle_round(
        self,
        server: dict[str, Any],
        human_count: int,
        now: float,
    ) -> None:
        """Reset an idle round when the first human joins after the server sat empty."""
        prev_humans = self._prev_human_count
        self._prev_human_count = human_count
        if prev_humans != 0 or human_count <= 0:
            return
        round_time = int(server.get("round_time_seconds") or 0)
        if round_time < 90:
            return
        if self._last_idle_restart_monotonic > 0.0 and (now - self._last_idle_restart_monotonic) < 60.0:
            return
        self._last_idle_restart_monotonic = now
        try:
            self._rcon.execute("mapList.restartRound")
            logger.info(
                "First human joined idle round (%ds elapsed); triggered mapList.restartRound to reset round timer",
                round_time,
            )
        except RconError as exc:
            logger.warning("Failed to auto-restart idle round: %s", exc)

    def _maybe_record_activity(
        self,
        server: dict[str, Any],
        human_count: int,
        bot_count: int,
        now: float,
    ) -> None:
        if self._last_activity_sample == 0.0 or (now - self._last_activity_sample) >= 300.0:
            self._last_activity_sample = now
            try:
                self._store.record_activity_sample(
                    human_count=human_count,
                    bot_count=bot_count,
                    map_id=str(server.get("map_id", "")),
                    map_name=str(server.get("map_name", "")),
                    gamemode=str(server.get("gamemode", "")),
                    gamemode_label=str(server.get("gamemode_label", "")),
                )
            except Exception as exc:
                logger.warning("Failed to record activity sample: %s", exc)

    def _maybe_send_auto_message(self, human_count: int, now: float) -> None:
        try:
            cfg = self._store.get_auto_messages_config()
        except Exception:
            return
        if not cfg["enabled"] or not cfg["messages"]:
            return
        if human_count < int(cfg["min_humans"]):
            return
        interval_sec = max(60.0, float(cfg["interval_minutes"]) * 60.0)
        if self._last_auto_msg_monotonic > 0.0 and (now - self._last_auto_msg_monotonic) < interval_sec:
            return
        messages = cfg["messages"]
        msg = messages[self._auto_msg_index % len(messages)]
        self._auto_msg_index = (self._auto_msg_index + 1) % len(messages)
        self._last_auto_msg_monotonic = now
        try:
            if cfg["kind"] == "yell":
                self._rcon.execute("admin.yell", msg, str(cfg["yell_duration"]), "all")
            else:
                self._rcon.execute("admin.say", msg, "all")
            self._last_auto_msg_iso = datetime.now(timezone.utc).isoformat()
            logger.info("Sent scheduled %s message: %s", cfg["kind"], msg)
        except RconError as exc:
            logger.warning("Failed to send scheduled auto-message: %s", exc)

    def get_auto_message_runtime(self) -> dict[str, Any]:
        return {
            "last_sent_at": self._last_auto_msg_iso,
            "next_index": self._auto_msg_index,
        }

    def get_snapshot(self) -> dict[str, Any]:
        with self._lock:
            return dict(self._snapshot)

    def seconds_until_next_rank_refresh(self) -> int:
        elapsed = time.monotonic() - self._last_rank_flush
        remaining = self._settings.rank_flush_interval_seconds - int(elapsed)
        if remaining <= 0:
            self._last_rank_flush = time.monotonic()
            return self._settings.rank_flush_interval_seconds
        return remaining
