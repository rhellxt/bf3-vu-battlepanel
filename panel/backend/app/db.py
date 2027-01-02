"""SQLite persistence for monthly player rankings and admin audit logs."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone, tzinfo
import json
import logging
import os
import sqlite3
import threading
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from .weapons_catalog import normalize_weapon

logger = logging.getLogger("bf3panel.db")


def resolve_ranking_timezone(tz_name: str | None = None) -> tzinfo:
    """Resolve the IANA timezone used for monthly ranking boundaries (defaults to UTC)."""
    candidate = (
        tz_name.strip()
        if tz_name is not None
        else (os.getenv("RANKING_TIMEZONE", "").strip() or os.getenv("TZ", "").strip())
    )
    if not candidate or candidate.upper() in {"UTC", "ETC/UTC", "Z"}:
        return timezone.utc
    try:
        return ZoneInfo(candidate)
    except (ZoneInfoNotFoundError, ValueError):
        logger.warning("Invalid ranking timezone %r; falling back to UTC", candidate)
        return timezone.utc


def current_month_key(now: datetime | None = None, tz: tzinfo | str | None = None) -> str:
    target_tz = tz if isinstance(tz, tzinfo) else resolve_ranking_timezone(tz)
    if now is None:
        dt = datetime.now(target_tz)
    elif now.tzinfo is not None:
        dt = now.astimezone(target_tz)
    else:
        dt = now
    return dt.strftime("%Y-%m")


class RankingStore:
    def __init__(self, db_path: str, ranking_timezone: str | None = None) -> None:
        self._db_path = db_path
        self._ranking_tz = (
            resolve_ranking_timezone(ranking_timezone) if ranking_timezone is not None else None
        )
        self._lock = threading.Lock()
        parent = os.path.dirname(os.path.abspath(db_path))
        if parent:
            os.makedirs(parent, exist_ok=True)
        self._init_schema()

    def current_month_key(self, now: datetime | None = None) -> str:
        return current_month_key(now=now, tz=self._ranking_tz)

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self._db_path, timeout=5.0)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._lock, self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS monthly_stats (
                    month TEXT NOT NULL,
                    player_key TEXT NOT NULL,
                    player_name TEXT NOT NULL,
                    kills INTEGER NOT NULL DEFAULT 0,
                    deaths INTEGER NOT NULL DEFAULT 0,
                    score INTEGER NOT NULL DEFAULT 0,
                    play_seconds INTEGER NOT NULL DEFAULT 0,
                    wins INTEGER NOT NULL DEFAULT 0,
                    last_seen TEXT NOT NULL,
                    PRIMARY KEY (month, player_key)
                );

                CREATE INDEX IF NOT EXISTS idx_monthly_stats_score
                    ON monthly_stats (month, score DESC);

                CREATE TABLE IF NOT EXISTS admin_audit (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    created_at TEXT NOT NULL,
                    username TEXT NOT NULL,
                    action TEXT NOT NULL,
                    detail TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS panel_settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS admin_users (
                    username TEXT PRIMARY KEY,
                    password_hash TEXT NOT NULL,
                    role TEXT NOT NULL DEFAULT 'admin',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS player_combat_profile (
                    player_key TEXT PRIMARY KEY,
                    player_name TEXT NOT NULL,
                    kills INTEGER NOT NULL DEFAULT 0,
                    deaths INTEGER NOT NULL DEFAULT 0,
                    headshots INTEGER NOT NULL DEFAULT 0,
                    bot_kills INTEGER NOT NULL DEFAULT 0,
                    bot_headshots INTEGER NOT NULL DEFAULT 0,
                    best_killstreak INTEGER NOT NULL DEFAULT 0,
                    overall_best_killstreak INTEGER NOT NULL DEFAULT 0,
                    melee_kills INTEGER NOT NULL DEFAULT 0,
                    last_seen TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS player_weapon_stats (
                    player_key TEXT NOT NULL,
                    player_name TEXT NOT NULL,
                    weapon_id TEXT NOT NULL,
                    kills INTEGER NOT NULL DEFAULT 0,
                    headshots INTEGER NOT NULL DEFAULT 0,
                    bot_kills INTEGER NOT NULL DEFAULT 0,
                    bot_headshots INTEGER NOT NULL DEFAULT 0,
                    shots_fired INTEGER NOT NULL DEFAULT 0,
                    shots_hit INTEGER NOT NULL DEFAULT 0,
                    bot_shots_hit INTEGER NOT NULL DEFAULT 0,
                    last_used TEXT NOT NULL,
                    PRIMARY KEY (player_key, weapon_id)
                );

                CREATE INDEX IF NOT EXISTS idx_weapon_stats_kills
                    ON player_weapon_stats (player_key, kills DESC);

                CREATE TABLE IF NOT EXISTS player_rivalries (
                    killer_key TEXT NOT NULL,
                    killer_name TEXT NOT NULL,
                    victim_key TEXT NOT NULL,
                    victim_name TEXT NOT NULL,
                    kills INTEGER NOT NULL DEFAULT 0,
                    PRIMARY KEY (killer_key, victim_key)
                );

                CREATE TABLE IF NOT EXISTS monthly_player_rivalries (
                    month TEXT NOT NULL,
                    killer_key TEXT NOT NULL,
                    killer_name TEXT NOT NULL,
                    victim_key TEXT NOT NULL,
                    victim_name TEXT NOT NULL,
                    kills INTEGER NOT NULL DEFAULT 0,
                    PRIMARY KEY (month, killer_key, victim_key)
                );

                CREATE TABLE IF NOT EXISTS player_dogtags (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    killer_key TEXT NOT NULL,
                    killer_name TEXT NOT NULL,
                    victim_key TEXT NOT NULL,
                    victim_name TEXT NOT NULL,
                    weapon_id TEXT NOT NULL,
                    weapon_name TEXT NOT NULL,
                    map_id TEXT NOT NULL DEFAULT '',
                    map_name TEXT NOT NULL DEFAULT '',
                    collected_at TEXT NOT NULL,
                    report_id INTEGER
                );

                CREATE INDEX IF NOT EXISTS idx_player_dogtags_killer
                    ON player_dogtags (killer_key, id DESC);

                CREATE TABLE IF NOT EXISTS battle_reports (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    created_at TEXT NOT NULL,
                    map_id TEXT NOT NULL,
                    map_name TEXT NOT NULL,
                    gamemode TEXT NOT NULL,
                    gamemode_label TEXT NOT NULL,
                    duration_seconds INTEGER NOT NULL DEFAULT 0,
                    winning_team INTEGER NOT NULL DEFAULT 0,
                    us_tickets INTEGER NOT NULL DEFAULT 0,
                    ru_tickets INTEGER NOT NULL DEFAULT 0,
                    human_count INTEGER NOT NULL DEFAULT 0,
                    bot_count INTEGER NOT NULL DEFAULT 0,
                    mvp_name TEXT NOT NULL DEFAULT '',
                    mvp_score INTEGER NOT NULL DEFAULT 0,
                    telemetry_source TEXT NOT NULL DEFAULT 'rcon',
                    report_json TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_battle_reports_created
                    ON battle_reports (id DESC);

                CREATE TABLE IF NOT EXISTS maplist_presets (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL UNIQUE,
                    description TEXT NOT NULL DEFAULT '',
                    created_by TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    entries_json TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS server_activity (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    recorded_at TEXT NOT NULL,
                    human_count INTEGER NOT NULL DEFAULT 0,
                    bot_count INTEGER NOT NULL DEFAULT 0,
                    map_id TEXT NOT NULL DEFAULT '',
                    map_name TEXT NOT NULL DEFAULT '',
                    gamemode TEXT NOT NULL DEFAULT '',
                    gamemode_label TEXT NOT NULL DEFAULT ''
                );

                CREATE INDEX IF NOT EXISTS idx_server_activity_time
                    ON server_activity (recorded_at DESC);

                CREATE TABLE IF NOT EXISTS player_countries (
                    player_key TEXT PRIMARY KEY,
                    player_name TEXT NOT NULL,
                    country_code TEXT NOT NULL DEFAULT '',
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS player_first_seen (
                    player_key TEXT PRIMARY KEY,
                    player_name TEXT NOT NULL,
                    first_seen TEXT NOT NULL
                );
                """
            )
            # Idempotent schema migration for monthly PvP K/D tracking
            cols = {
                str(r["name"])
                for r in conn.execute("PRAGMA table_info(monthly_stats)").fetchall()
            }
            if "pvp_kills" not in cols:
                conn.execute(
                    "ALTER TABLE monthly_stats ADD COLUMN pvp_kills INTEGER NOT NULL DEFAULT 0"
                )
            if "pvp_deaths" not in cols:
                conn.execute(
                    "ALTER TABLE monthly_stats ADD COLUMN pvp_deaths INTEGER NOT NULL DEFAULT 0"
                )
            combat_cols = {
                str(r["name"])
                for r in conn.execute("PRAGMA table_info(player_combat_profile)").fetchall()
            }
            if "bot_headshots" not in combat_cols:
                conn.execute(
                    "ALTER TABLE player_combat_profile ADD COLUMN bot_headshots INTEGER NOT NULL DEFAULT 0"
                )
            if "overall_best_killstreak" not in combat_cols:
                conn.execute(
                    "ALTER TABLE player_combat_profile ADD COLUMN overall_best_killstreak INTEGER NOT NULL DEFAULT 0"
                )
                conn.execute(
                    "UPDATE player_combat_profile SET overall_best_killstreak = best_killstreak WHERE overall_best_killstreak < best_killstreak"
                )
            weapon_cols = {
                str(r["name"])
                for r in conn.execute("PRAGMA table_info(player_weapon_stats)").fetchall()
            }
            if "bot_headshots" not in weapon_cols:
                conn.execute(
                    "ALTER TABLE player_weapon_stats ADD COLUMN bot_headshots INTEGER NOT NULL DEFAULT 0"
                )
            if "shots_fired" not in weapon_cols:
                conn.execute(
                    "ALTER TABLE player_weapon_stats ADD COLUMN shots_fired INTEGER NOT NULL DEFAULT 0"
                )
            if "shots_hit" not in weapon_cols:
                conn.execute(
                    "ALTER TABLE player_weapon_stats ADD COLUMN shots_hit INTEGER NOT NULL DEFAULT 0"
                )
            if "bot_shots_hit" not in weapon_cols:
                conn.execute(
                    "ALTER TABLE player_weapon_stats ADD COLUMN bot_shots_hit INTEGER NOT NULL DEFAULT 0"
                )
            self._migrate_monthly_player_keys(conn)
            self._migrate_weapon_ids(conn)
            # Only true Melee takedowns collect dogtags (ignore regular Knife / ACB-90 slash kills)
            conn.execute("DELETE FROM player_dogtags WHERE weapon_id != 'Melee'")
            dogtag_cols = {
                str(r["name"])
                for r in conn.execute("PRAGMA table_info(player_dogtags)").fetchall()
            }
            if "report_id" not in dogtag_cols:
                conn.execute("ALTER TABLE player_dogtags ADD COLUMN report_id INTEGER")
            self._backfill_dogtag_reports(conn)
            self._backfill_player_first_seen(conn)

    @staticmethod
    def _touch_player_first_seen(
        conn: sqlite3.Connection,
        player_name: str,
        seen_iso: str,
    ) -> None:
        clean_name = (player_name or "").strip()
        p_key = clean_name.lower()
        clean_iso = (seen_iso or "").strip()
        if not p_key or not clean_iso:
            return
        conn.execute(
            """
            INSERT INTO player_first_seen (player_key, player_name, first_seen)
            VALUES (?, ?, ?)
            ON CONFLICT(player_key) DO UPDATE SET
                player_name = excluded.player_name,
                first_seen = CASE
                    WHEN excluded.first_seen < first_seen THEN excluded.first_seen
                    ELSE first_seen
                END
            """,
            (p_key, clean_name, clean_iso),
        )

    @classmethod
    def _backfill_player_first_seen(cls, conn: sqlite3.Connection) -> None:
        """Idempotently backfill earliest known timestamp per player across existing tables."""
        earliest: dict[str, tuple[str, str]] = {}

        def _consider(name: str, ts: str) -> None:
            clean_name = (name or "").strip()
            clean_ts = (ts or "").strip()
            if not clean_name or not clean_ts:
                return
            key = clean_name.lower()
            prev = earliest.get(key)
            if prev is None or clean_ts < prev[1]:
                earliest[key] = (clean_name, clean_ts)

        for query in (
            "SELECT player_name, last_seen AS ts FROM monthly_stats",
            "SELECT player_name, last_seen AS ts FROM player_combat_profile",
            "SELECT player_name, last_used AS ts FROM player_weapon_stats",
            "SELECT killer_name AS player_name, collected_at AS ts FROM player_dogtags",
            "SELECT victim_name AS player_name, collected_at AS ts FROM player_dogtags",
            "SELECT player_name, updated_at AS ts FROM player_countries",
        ):
            for row in conn.execute(query).fetchall():
                _consider(str(row["player_name"] or ""), str(row["ts"] or ""))

        for row in conn.execute("SELECT created_at, report_json FROM battle_reports").fetchall():
            created_at = str(row["created_at"] or "").strip()
            if not created_at:
                continue
            try:
                payload = json.loads(str(row["report_json"] or "{}"))
            except (TypeError, ValueError):
                continue
            if not isinstance(payload, dict):
                continue
            players_list = payload.get("players")
            if isinstance(players_list, list):
                for item in players_list:
                    if isinstance(item, dict):
                        _consider(str(item.get("name") or ""), created_at)

        for name, ts in earliest.values():
            cls._touch_player_first_seen(conn, name, ts)

    def record_player_first_seen(self, player_name: str, seen_at: str | None = None) -> None:
        """Record a player's earliest known join/enlistment timestamp (UTC ISO)."""
        clean_name = (player_name or "").strip()
        if not clean_name:
            return
        iso = (seen_at or "").strip() or datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            self._touch_player_first_seen(conn, clean_name, iso)

    def add_player_weapon_accuracy(
        self,
        player_name: str,
        weapon_accuracy: dict[str, dict[str, int]],
    ) -> None:
        """Accumulate per-weapon shots fired and PvP/bot hits from BattlePanelTelemetry."""
        if not player_name or not weapon_accuracy:
            return
        p_key = player_name.strip().lower()
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            for raw_wid, stat in weapon_accuracy.items():
                if not isinstance(raw_wid, str) or not raw_wid.strip() or not isinstance(stat, dict):
                    continue
                shots = max(0, int(stat.get("shots", 0) or 0))
                pvp_hits = max(0, int(stat.get("pvp_hits", 0) or 0))
                bot_hits = max(0, int(stat.get("bot_hits", 0) or 0))
                if shots == 0 and pvp_hits == 0 and bot_hits == 0:
                    continue
                vid, _, _ = normalize_weapon(raw_wid)
                conn.execute(
                    """
                    INSERT INTO player_weapon_stats (
                        player_key, player_name, weapon_id, kills, headshots, bot_kills,
                        shots_fired, shots_hit, bot_shots_hit, last_used
                    )
                    VALUES (?, ?, ?, 0, 0, 0, ?, ?, ?, ?)
                    ON CONFLICT(player_key, weapon_id) DO UPDATE SET
                        player_name = excluded.player_name,
                        shots_fired = shots_fired + excluded.shots_fired,
                        shots_hit = shots_hit + excluded.shots_hit,
                        bot_shots_hit = bot_shots_hit + excluded.bot_shots_hit,
                        last_used = excluded.last_used
                    """,
                    (p_key, player_name, vid, shots, pvp_hits, bot_hits, now_iso),
                )

    @staticmethod
    def _migrate_monthly_player_keys(conn: sqlite3.Connection) -> None:
        """Idempotently normalize legacy GUID-based player_key rows to lower(player_name) and merge duplicates."""
        rows = conn.execute(
            """
            SELECT month, player_key, player_name, kills, deaths, pvp_kills, pvp_deaths,
                   score, play_seconds, wins, last_seen
            FROM monthly_stats
            WHERE player_key != lower(trim(player_name))
            """
        ).fetchall()
        for row in rows:
            raw_key = str(row["player_key"])
            canonical_key = str(row["player_name"] or "").strip().lower()
            if not canonical_key or canonical_key == raw_key:
                continue
            conn.execute(
                """
                INSERT INTO monthly_stats (
                    month, player_key, player_name, kills, deaths, pvp_kills, pvp_deaths,
                    score, play_seconds, wins, last_seen
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(month, player_key) DO UPDATE SET
                    player_name = CASE
                        WHEN excluded.last_seen >= last_seen THEN excluded.player_name
                        ELSE player_name
                    END,
                    kills = kills + excluded.kills,
                    deaths = deaths + excluded.deaths,
                    pvp_kills = pvp_kills + excluded.pvp_kills,
                    pvp_deaths = pvp_deaths + excluded.pvp_deaths,
                    score = score + excluded.score,
                    play_seconds = play_seconds + excluded.play_seconds,
                    wins = wins + excluded.wins,
                    last_seen = CASE
                        WHEN excluded.last_seen > last_seen THEN excluded.last_seen
                        ELSE last_seen
                    END
                """,
                (
                    row["month"],
                    canonical_key,
                    str(row["player_name"]).strip(),
                    int(row["kills"]),
                    int(row["deaths"]),
                    int(row["pvp_kills"]),
                    int(row["pvp_deaths"]),
                    int(row["score"]),
                    int(row["play_seconds"]),
                    int(row["wins"]),
                    row["last_seen"],
                ),
            )
            conn.execute(
                "DELETE FROM monthly_stats WHERE month = ? AND player_key = ?",
                (row["month"], raw_key),
            )

    @staticmethod
    def _migrate_weapon_ids(conn: sqlite3.Connection) -> None:
        """Idempotently normalize legacy/alias weapon_id rows in player_weapon_stats."""
        rows = conn.execute(
            """
            SELECT player_key, player_name, weapon_id, kills, headshots, bot_kills,
                   shots_fired, shots_hit, bot_shots_hit, last_used
            FROM player_weapon_stats
            """
        ).fetchall()
        for row in rows:
            raw_id = str(row["weapon_id"])
            canonical_id, _, _ = normalize_weapon(raw_id)
            if canonical_id == raw_id:
                continue
            conn.execute(
                """
                INSERT INTO player_weapon_stats (
                    player_key, player_name, weapon_id, kills, headshots, bot_kills,
                    shots_fired, shots_hit, bot_shots_hit, last_used
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(player_key, weapon_id) DO UPDATE SET
                    player_name = excluded.player_name,
                    kills = kills + excluded.kills,
                    headshots = headshots + excluded.headshots,
                    bot_kills = bot_kills + excluded.bot_kills,
                    shots_fired = shots_fired + excluded.shots_fired,
                    shots_hit = shots_hit + excluded.shots_hit,
                    bot_shots_hit = bot_shots_hit + excluded.bot_shots_hit,
                    last_used = CASE
                        WHEN excluded.last_used > last_used THEN excluded.last_used
                        ELSE last_used
                    END
                """,
                (
                    row["player_key"],
                    row["player_name"],
                    canonical_id,
                    int(row["kills"]),
                    int(row["headshots"]),
                    int(row["bot_kills"]),
                    int(row["shots_fired"]),
                    int(row["shots_hit"]),
                    int(row["bot_shots_hit"]),
                    row["last_used"],
                ),
            )
            conn.execute(
                "DELETE FROM player_weapon_stats WHERE player_key = ? AND weapon_id = ?",
                (row["player_key"], raw_id),
            )

    def reconcile_player_vehicle_kills(
        self,
        player_name: str,
        vehicle_kills: dict[str, dict[str, int]],
    ) -> None:
        """Replace generic RCON 'Death'/'RoadKill' rows with individualized VU vehicle kills."""
        if not player_name or not vehicle_kills:
            return
        p_key = player_name.strip().lower()
        now_iso = datetime.now(timezone.utc).isoformat()
        total_pvp = 0
        total_pvp_hs = 0
        total_bot = 0

        with self._lock, self._connect() as conn:
            for raw_vid, stat in vehicle_kills.items():
                vid, _, _ = normalize_weapon(raw_vid)
                pvp_k = max(0, int(stat.get("pvp_kills", 0) or 0))
                pvp_hs = max(0, int(stat.get("pvp_headshots", 0) or 0))
                bot_k = max(0, int(stat.get("bot_kills", 0) or 0))
                if pvp_k == 0 and bot_k == 0:
                    continue
                total_pvp += pvp_k
                total_pvp_hs += pvp_hs
                total_bot += bot_k
                conn.execute(
                    """
                    INSERT INTO player_weapon_stats (
                        player_key, player_name, weapon_id, kills, headshots, bot_kills, last_used
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(player_key, weapon_id) DO UPDATE SET
                        player_name = excluded.player_name,
                        kills = kills + excluded.kills,
                        headshots = headshots + excluded.headshots,
                        bot_kills = bot_kills + excluded.bot_kills,
                        last_used = excluded.last_used
                    """,
                    (p_key, player_name, vid, pvp_k, pvp_hs, bot_k, now_iso),
                )

            rem_pvp = total_pvp
            rem_hs = total_pvp_hs
            rem_bot = total_bot
            for generic_id in ("Death", "RoadKill"):
                if rem_pvp <= 0 and rem_bot <= 0:
                    break
                row = conn.execute(
                    """
                    SELECT kills, headshots, bot_kills
                    FROM player_weapon_stats
                    WHERE player_key = ? AND weapon_id = ?
                    """,
                    (p_key, generic_id),
                ).fetchone()
                if row is None:
                    continue
                cur_pvp = int(row["kills"])
                cur_hs = int(row["headshots"])
                cur_bot = int(row["bot_kills"])
                dec_pvp = min(cur_pvp, rem_pvp)
                dec_hs = min(cur_hs, rem_hs)
                dec_bot = min(cur_bot, rem_bot)
                new_pvp = cur_pvp - dec_pvp
                new_hs = min(new_pvp, max(0, cur_hs - dec_hs))
                new_bot = cur_bot - dec_bot
                rem_pvp -= dec_pvp
                rem_hs -= dec_hs
                rem_bot -= dec_bot
                if new_pvp <= 0 and new_bot <= 0:
                    conn.execute(
                        "DELETE FROM player_weapon_stats WHERE player_key = ? AND weapon_id = ?",
                        (p_key, generic_id),
                    )
                else:
                    conn.execute(
                        """
                        UPDATE player_weapon_stats
                        SET kills = ?, headshots = ?, bot_kills = ?
                        WHERE player_key = ? AND weapon_id = ?
                        """,
                        (new_pvp, new_hs, new_bot, p_key, generic_id),
                    )

    def add_player_delta(
        self,
        month: str,
        player_key: str,
        player_name: str,
        kills_delta: int,
        deaths_delta: int,
        score_delta: int,
        play_seconds_delta: int,
        wins_delta: int = 0,
    ) -> None:
        canonical_key = (player_name or player_key).strip().lower()
        clean_name = (player_name or player_key).strip()
        if not canonical_key:
            return
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO monthly_stats (
                    month, player_key, player_name, kills, deaths, score, play_seconds, wins, last_seen
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(month, player_key) DO UPDATE SET
                    player_name = excluded.player_name,
                    kills = kills + excluded.kills,
                    deaths = deaths + excluded.deaths,
                    score = score + excluded.score,
                    play_seconds = play_seconds + excluded.play_seconds,
                    wins = wins + excluded.wins,
                    last_seen = excluded.last_seen
                """,
                (
                    month,
                    canonical_key,
                    clean_name,
                    max(0, kills_delta),
                    max(0, deaths_delta),
                    max(0, score_delta),
                    max(0, play_seconds_delta),
                    max(0, wins_delta),
                    now_iso,
                ),
            )
            self._touch_player_first_seen(conn, clean_name, now_iso)

    def get_monthly_rankings(self, month: str | None = None, limit: int = 25) -> list[dict[str, Any]]:
        target = month or self.current_month_key()
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                """
                SELECT m.player_key, m.player_name, m.kills, m.deaths, m.pvp_kills, m.pvp_deaths,
                       m.score, m.play_seconds, m.wins, m.last_seen,
                       COALESCE(c.country_code, '') AS country_code
                FROM monthly_stats m
                LEFT JOIN player_countries c ON c.player_key = lower(m.player_name)
                WHERE m.month = ?
                ORDER BY m.score DESC, m.kills DESC, m.player_name ASC
                LIMIT ?
                """,
                (target, limit),
            ).fetchall()

        result: list[dict[str, Any]] = []
        for rank_idx, row in enumerate(rows, start=1):
            play_minutes = max(1.0, row["play_seconds"] / 60.0)
            spm = round(row["score"] / play_minutes) if row["play_seconds"] > 0 else 0
            result.append(
                {
                    "rank": rank_idx,
                    "name": row["player_name"],
                    "country_code": str(row["country_code"] or ""),
                    "kills": row["kills"],
                    "deaths": row["deaths"],
                    "pvp_kills": int(row["pvp_kills"]),
                    "pvp_deaths": int(row["pvp_deaths"]),
                    "score": row["score"],
                    "spm": spm,
                    "wins": row["wins"],
                    "play_seconds": row["play_seconds"],
                    "last_seen": row["last_seen"],
                }
            )
        return result

    def set_player_country(self, player_name: str, country_code: str) -> None:
        key = player_name.strip().lower()
        code = country_code.strip().upper()
        if not key or len(code) != 2 or not code.isalpha():
            return
        now = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO player_countries (player_key, player_name, country_code, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(player_key) DO UPDATE SET
                    player_name = excluded.player_name,
                    country_code = excluded.country_code,
                    updated_at = excluded.updated_at
                """,
                (key, player_name.strip(), code, now),
            )

    def get_player_countries_map(self, player_names: list[str] | None = None) -> dict[str, str]:
        with self._lock, self._connect() as conn:
            if player_names is not None:
                keys = [n.strip().lower() for n in player_names if n and n.strip()]
                if not keys:
                    return {}
                placeholders = ",".join("?" for _ in keys)
                rows = conn.execute(
                    f"SELECT player_key, country_code FROM player_countries WHERE player_key IN ({placeholders})",
                    keys,
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT player_key, country_code FROM player_countries"
                ).fetchall()
        return {str(r["player_key"]): str(r["country_code"] or "") for r in rows}

    def get_available_ranking_months(self) -> list[str]:
        current = self.current_month_key()
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT DISTINCT month FROM monthly_stats ORDER BY month DESC"
            ).fetchall()
        months = [str(row["month"]) for row in rows if row["month"]]
        if current not in months:
            months.insert(0, current)
        months.sort(reverse=True)
        return months

    def get_monthly_champions(
        self,
        *,
        exclude_current: bool = True,
        limit: int = 24,
    ) -> list[dict[str, Any]]:
        current = self.current_month_key()
        with self._lock, self._connect() as conn:
            if exclude_current:
                month_rows = conn.execute(
                    "SELECT DISTINCT month FROM monthly_stats WHERE month < ? ORDER BY month DESC LIMIT ?",
                    (current, max(1, min(limit, 60))),
                ).fetchall()
            else:
                month_rows = conn.execute(
                    "SELECT DISTINCT month FROM monthly_stats ORDER BY month DESC LIMIT ?",
                    (max(1, min(limit, 60)),),
                ).fetchall()

            champions: list[dict[str, Any]] = []
            for mrow in month_rows:
                m = str(mrow["month"])
                top = conn.execute(
                    """
                    SELECT player_name, kills, deaths, score, play_seconds, wins
                    FROM monthly_stats
                    WHERE month = ?
                    ORDER BY score DESC, kills DESC, player_name ASC
                    LIMIT 1
                    """,
                    (m,),
                ).fetchone()
                if top is None:
                    continue
                play_minutes = max(1.0, int(top["play_seconds"]) / 60.0)
                spm = round(int(top["score"]) / play_minutes) if int(top["play_seconds"]) > 0 else 0
                champions.append(
                    {
                        "month": m,
                        "name": top["player_name"],
                        "score": int(top["score"]),
                        "kills": int(top["kills"]),
                        "deaths": int(top["deaths"]),
                        "spm": spm,
                        "wins": int(top["wins"]),
                    }
                )
        return champions

    def log_admin_action(self, username: str, action: str, detail: str) -> None:
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            conn.execute(
                "INSERT INTO admin_audit (created_at, username, action, detail) VALUES (?, ?, ?, ?)",
                (now_iso, username, action, detail[:500]),
            )

    def get_recent_audit(self, limit: int = 30) -> list[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT id, created_at, username, action, detail FROM admin_audit ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
        return [dict(row) for row in rows]

    def get_panel_settings(self) -> dict[str, Any]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT key, value FROM panel_settings").fetchall()
        result: dict[str, Any] = {}
        for row in rows:
            try:
                result[row["key"]] = json.loads(row["value"])
            except json.JSONDecodeError:
                result[row["key"]] = row["value"]
        return result

    def set_panel_settings(self, updates: dict[str, Any]) -> dict[str, Any]:
        with self._lock, self._connect() as conn:
            for key, value in updates.items():
                if value is None:
                    conn.execute("DELETE FROM panel_settings WHERE key = ?", (key,))
                else:
                    conn.execute(
                        """
                        INSERT INTO panel_settings (key, value) VALUES (?, ?)
                        ON CONFLICT(key) DO UPDATE SET value = excluded.value
                        """,
                        (key, json.dumps(value)),
                    )
        return self.get_panel_settings()

    def list_users(self) -> list[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT username, role, created_at FROM admin_users ORDER BY role DESC, username ASC"
            ).fetchall()
        return [dict(row) for row in rows]

    def get_user(self, username: str) -> dict[str, Any] | None:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT username, password_hash, role, created_at FROM admin_users WHERE lower(username) = lower(?)",
                (username,),
            ).fetchone()
        return dict(row) if row else None

    def upsert_user(self, username: str, password_hash: str, role: str) -> None:
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO admin_users (username, password_hash, role, created_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(username) DO UPDATE SET
                    password_hash = excluded.password_hash,
                    role = excluded.role
                """,
                (username, password_hash, role, now_iso),
            )

    def update_user_role(self, username: str, role: str) -> bool:
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                "UPDATE admin_users SET role = ? WHERE lower(username) = lower(?)",
                (role, username),
            )
            return cur.rowcount > 0

    def delete_user(self, username: str) -> bool:
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                "DELETE FROM admin_users WHERE lower(username) = lower(?)",
                (username,),
            )
            return cur.rowcount > 0

    def record_kill_event(
        self,
        killer_name: str,
        victim_name: str,
        raw_weapon: str,
        headshot: bool,
        killer_is_bot: bool,
        victim_is_bot: bool,
        killer_streak: int = 0,
        map_id: str = "",
        map_name: str = "",
        killer_overall_streak: int = 0,
    ) -> dict[str, Any]:
        """Record a Frostbite player.onKill event into combat profile, weapon stats, and rivalries."""
        now_iso = datetime.now(timezone.utc).isoformat()
        weapon_id, weapon_name, weapon_cat = normalize_weapon(raw_weapon)
        is_suicide = not killer_name or killer_name.lower() == victim_name.lower()
        is_melee = weapon_cat == "Melee"
        is_dogtag = weapon_id == "Melee"

        with self._lock, self._connect() as conn:
            # Record killer stats (humans only, excluding suicides)
            if killer_name and not killer_is_bot:
                self._touch_player_first_seen(conn, killer_name, now_iso)
            if victim_name and not victim_is_bot:
                self._touch_player_first_seen(conn, victim_name, now_iso)

            if killer_name and not killer_is_bot and not is_suicide:
                k_key = killer_name.strip().lower()
                human_kill_inc = 0 if victim_is_bot else 1
                bot_kill_inc = 1 if victim_is_bot else 0
                hs_inc = 1 if (headshot and not victim_is_bot) else 0
                bot_hs_inc = 1 if (headshot and victim_is_bot) else 0
                melee_inc = 1 if (is_melee and not victim_is_bot) else 0
                effective_overall_streak = max(0, killer_overall_streak, killer_streak)

                conn.execute(
                    """
                    INSERT INTO player_combat_profile (
                        player_key, player_name, kills, deaths, headshots,
                        bot_kills, bot_headshots, best_killstreak, overall_best_killstreak,
                        melee_kills, last_seen
                    )
                    VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(player_key) DO UPDATE SET
                        player_name = excluded.player_name,
                        kills = kills + excluded.kills,
                        headshots = headshots + excluded.headshots,
                        bot_kills = bot_kills + excluded.bot_kills,
                        bot_headshots = bot_headshots + excluded.bot_headshots,
                        best_killstreak = MAX(best_killstreak, excluded.best_killstreak),
                        overall_best_killstreak = MAX(overall_best_killstreak, excluded.overall_best_killstreak),
                        melee_kills = melee_kills + excluded.melee_kills,
                        last_seen = excluded.last_seen
                    """,
                    (
                        k_key,
                        killer_name,
                        human_kill_inc,
                        hs_inc,
                        bot_kill_inc,
                        bot_hs_inc,
                        max(0, killer_streak),
                        effective_overall_streak,
                        melee_inc,
                        now_iso,
                    ),
                )

                conn.execute(
                    """
                    INSERT INTO player_weapon_stats (
                        player_key, player_name, weapon_id, kills, headshots,
                        bot_kills, bot_headshots, last_used
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(player_key, weapon_id) DO UPDATE SET
                        player_name = excluded.player_name,
                        kills = kills + excluded.kills,
                        headshots = headshots + excluded.headshots,
                        bot_kills = bot_kills + excluded.bot_kills,
                        bot_headshots = bot_headshots + excluded.bot_headshots,
                        last_used = excluded.last_used
                    """,
                    (
                        k_key,
                        killer_name,
                        weapon_id,
                        human_kill_inc,
                        hs_inc,
                        bot_kill_inc,
                        bot_hs_inc,
                        now_iso,
                    ),
                )

                # Human-vs-human rivalry & monthly PvP kills tracking
                if victim_name and not victim_is_bot:
                    v_key = victim_name.strip().lower()
                    month = self.current_month_key()
                    conn.execute(
                        """
                        INSERT INTO player_rivalries (
                            killer_key, killer_name, victim_key, victim_name, kills
                        )
                        VALUES (?, ?, ?, ?, 1)
                        ON CONFLICT(killer_key, victim_key) DO UPDATE SET
                            killer_name = excluded.killer_name,
                            victim_name = excluded.victim_name,
                            kills = kills + 1
                        """,
                        (k_key, killer_name, v_key, victim_name),
                    )
                    conn.execute(
                        """
                        INSERT INTO monthly_player_rivalries (
                            month, killer_key, killer_name, victim_key, victim_name, kills
                        )
                        VALUES (?, ?, ?, ?, ?, 1)
                        ON CONFLICT(month, killer_key, victim_key) DO UPDATE SET
                            killer_name = excluded.killer_name,
                            victim_name = excluded.victim_name,
                            kills = kills + 1
                        """,
                        (month, k_key, killer_name, v_key, victim_name),
                    )
                    if is_dogtag:
                        conn.execute(
                            """
                            INSERT INTO player_dogtags (
                                killer_key, killer_name, victim_key, victim_name,
                                weapon_id, weapon_name, map_id, map_name, collected_at
                            )
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                            """,
                            (
                                k_key,
                                killer_name,
                                v_key,
                                victim_name,
                                weapon_id,
                                weapon_name,
                                map_id.strip(),
                                map_name.strip(),
                                now_iso,
                            ),
                        )
                    conn.execute(
                        """
                        INSERT INTO monthly_stats (
                            month, player_key, player_name, kills, deaths,
                            pvp_kills, pvp_deaths, score, play_seconds, wins, last_seen
                        )
                        VALUES (?, ?, ?, 0, 0, 1, 0, 0, 0, 0, ?)
                        ON CONFLICT(month, player_key) DO UPDATE SET
                            player_name = excluded.player_name,
                            pvp_kills = pvp_kills + 1,
                            last_seen = excluded.last_seen
                        """,
                        (month, k_key, killer_name.strip(), now_iso),
                    )

            # Record victim death (human-vs-human PvP only; deaths to bots are excluded from PvP K/D)
            if victim_name and not victim_is_bot and not killer_is_bot:
                v_key = victim_name.strip().lower()
                conn.execute(
                    """
                    INSERT INTO player_combat_profile (
                        player_key, player_name, kills, deaths, headshots,
                        bot_kills, best_killstreak, melee_kills, last_seen
                    )
                    VALUES (?, ?, 0, 1, 0, 0, 0, 0, ?)
                    ON CONFLICT(player_key) DO UPDATE SET
                        player_name = excluded.player_name,
                        deaths = deaths + 1,
                        last_seen = excluded.last_seen
                    """,
                    (v_key, victim_name, now_iso),
                )
                month = self.current_month_key()
                conn.execute(
                    """
                    INSERT INTO monthly_stats (
                        month, player_key, player_name, kills, deaths,
                        pvp_kills, pvp_deaths, score, play_seconds, wins, last_seen
                    )
                    VALUES (?, ?, ?, 0, 0, 0, 1, 0, 0, 0, ?)
                    ON CONFLICT(month, player_key) DO UPDATE SET
                        player_name = excluded.player_name,
                        pvp_deaths = pvp_deaths + 1,
                        last_seen = excluded.last_seen
                    """,
                    (month, v_key, victim_name.strip(), now_iso),
                )

        return {
            "timestamp": now_iso,
            "killer": killer_name,
            "victim": victim_name,
            "weapon_id": weapon_id,
            "weapon_name": weapon_name,
            "weapon_category": weapon_cat,
            "headshot": headshot,
            "killer_is_bot": killer_is_bot,
            "victim_is_bot": victim_is_bot,
        }

    def get_player_profile(self, player_name: str, month: str | None = None) -> dict[str, Any]:
        """Return Battlelog-style combat profile, monthly stats, weapons breakdown, and rivalries."""
        key = player_name.strip().lower()
        target_month = month or self.current_month_key()

        with self._lock, self._connect() as conn:
            combat = conn.execute(
                "SELECT * FROM player_combat_profile WHERE player_key = ?",
                (key,),
            ).fetchone()

            monthly = conn.execute(
                """
                SELECT player_name, kills, deaths, pvp_kills, pvp_deaths,
                       score, play_seconds, wins, last_seen
                FROM monthly_stats
                WHERE month = ? AND lower(player_name) = ?
                ORDER BY score DESC LIMIT 1
                """,
                (target_month, key),
            ).fetchone()

            totals_row = conn.execute(
                """
                SELECT COALESCE(SUM(kills), 0) AS kills,
                       COALESCE(SUM(deaths), 0) AS deaths,
                       COALESCE(SUM(pvp_kills), 0) AS pvp_kills,
                       COALESCE(SUM(pvp_deaths), 0) AS pvp_deaths,
                       COALESCE(SUM(score), 0) AS score,
                       COALESCE(SUM(play_seconds), 0) AS play_seconds,
                       COALESCE(SUM(wins), 0) AS wins
                FROM monthly_stats
                WHERE lower(player_name) = ?
                """,
                (key,),
            ).fetchone()

            weapon_rows = conn.execute(
                """
                SELECT weapon_id, kills, headshots, bot_kills, bot_headshots,
                       shots_fired, shots_hit, bot_shots_hit, last_used
                FROM player_weapon_stats
                WHERE player_key = ?
                ORDER BY (kills + bot_kills) DESC, kills DESC, shots_fired DESC
                LIMIT 20
                """,
                (key,),
            ).fetchall()

            fav_victim = conn.execute(
                """
                SELECT victim_name AS name, kills
                FROM player_rivalries
                WHERE killer_key = ?
                ORDER BY kills DESC, victim_name ASC LIMIT 1
                """,
                (key,),
            ).fetchone()

            nemesis = conn.execute(
                """
                SELECT killer_name AS name, kills
                FROM player_rivalries
                WHERE victim_key = ?
                ORDER BY kills DESC, killer_name ASC LIMIT 1
                """,
                (key,),
            ).fetchone()

            dogtag_count_row = conn.execute(
                """
                SELECT COUNT(*) AS cnt
                FROM player_dogtags
                WHERE killer_key = ? AND weapon_id = 'Melee'
                """,
                (key,),
            ).fetchone()
            dogtag_count = int(dogtag_count_row["cnt"]) if dogtag_count_row else 0

            dogtag_rows = conn.execute(
                """
                SELECT id, victim_name, weapon_id, weapon_name, map_id, map_name, collected_at, report_id
                FROM player_dogtags
                WHERE killer_key = ? AND weapon_id = 'Melee'
                ORDER BY id DESC
                LIMIT 100
                """,
                (key,),
            ).fetchall()

            country_row = conn.execute(
                "SELECT country_code FROM player_countries WHERE player_key = ?",
                (key,),
            ).fetchone()

            first_seen_row = conn.execute(
                "SELECT first_seen FROM player_first_seen WHERE player_key = ?",
                (key,),
            ).fetchone()

        display_name = (
            (combat["player_name"] if combat else None)
            or (monthly["player_name"] if monthly else None)
            or player_name
        )

        kills = int(combat["kills"]) if combat else 0
        deaths = int(combat["deaths"]) if combat else 0
        headshots = int(combat["headshots"]) if combat else 0
        bot_kills = int(combat["bot_kills"]) if combat else 0
        bot_headshots = int(combat["bot_headshots"]) if combat else 0
        best_streak = int(combat["best_killstreak"]) if combat else 0
        overall_best_streak = (
            max(best_streak, int(combat["overall_best_killstreak"])) if combat else 0
        )
        melee_kills = int(combat["melee_kills"]) if combat else 0

        kd = round(kills / max(1, deaths), 2) if (kills or deaths) else 0.0
        hs_pct = round((headshots / kills) * 100.0, 1) if kills > 0 else 0.0
        total_combat_kills = kills + bot_kills
        overall_hs_pct = (
            round(((headshots + bot_headshots) / total_combat_kills) * 100.0, 1)
            if total_combat_kills > 0
            else 0.0
        )

        weapons_merged: dict[str, dict[str, Any]] = {}
        total_shots_fired = 0
        total_shots_hit = 0
        total_bot_shots_hit = 0
        for w in weapon_rows:
            wid, wname, wcat = normalize_weapon(w["weapon_id"])
            wk = int(w["kills"])
            whs = int(w["headshots"])
            wbot = int(w["bot_kills"])
            wboths = int(w["bot_headshots"])
            wshots = int(w["shots_fired"])
            whits = int(w["shots_hit"])
            wbothits = int(w["bot_shots_hit"])
            total_shots_fired += wshots
            total_shots_hit += whits
            total_bot_shots_hit += wbothits
            bucket = weapons_merged.get(wid)
            if bucket is None:
                weapons_merged[wid] = {
                    "weapon_id": wid,
                    "weapon_name": wname,
                    "category": wcat,
                    "kills": wk,
                    "headshots": whs,
                    "bot_kills": wbot,
                    "bot_headshots": wboths,
                    "shots_fired": wshots,
                    "shots_hit": whits,
                    "bot_shots_hit": wbothits,
                    "last_used": w["last_used"],
                }
            else:
                bucket["kills"] += wk
                bucket["headshots"] += whs
                bucket["bot_kills"] += wbot
                bucket["bot_headshots"] += wboths
                bucket["shots_fired"] += wshots
                bucket["shots_hit"] += whits
                bucket["bot_shots_hit"] += wbothits
                if str(w["last_used"]) > str(bucket["last_used"]):
                    bucket["last_used"] = w["last_used"]

        weapons: list[dict[str, Any]] = []
        for bucket in sorted(
            weapons_merged.values(),
            key=lambda x: (
                -(x["kills"] + x["bot_kills"]),
                -x["kills"],
                -x["shots_fired"],
                x["weapon_name"],
            ),
        ):
            wk = bucket["kills"]
            whs = bucket["headshots"]
            wtotal_k = wk + bucket["bot_kills"]
            wtotal_hs = whs + bucket["bot_headshots"]
            wshots = bucket["shots_fired"]
            wtotal_hits = bucket["shots_hit"] + bucket["bot_shots_hit"]
            bucket["headshot_pct"] = round((whs / wk) * 100.0, 1) if wk > 0 else 0.0
            bucket["overall_headshot_pct"] = (
                round((wtotal_hs / wtotal_k) * 100.0, 1) if wtotal_k > 0 else 0.0
            )
            bucket["accuracy_pct"] = (
                round(min(100.0, (wtotal_hits / wshots) * 100.0), 1) if wshots > 0 else 0.0
            )
            weapons.append(bucket)

        overall_acc_pct = (
            round(min(100.0, ((total_shots_hit + total_bot_shots_hit) / total_shots_fired) * 100.0), 1)
            if total_shots_fired > 0
            else 0.0
        )

        monthly_data = None
        if monthly:
            play_min = max(1.0, monthly["play_seconds"] / 60.0)
            monthly_data = {
                "month": target_month,
                "kills": int(monthly["kills"]),
                "deaths": int(monthly["deaths"]),
                "pvp_kills": int(monthly["pvp_kills"]),
                "pvp_deaths": int(monthly["pvp_deaths"]),
                "score": int(monthly["score"]),
                "spm": round(monthly["score"] / play_min) if monthly["play_seconds"] > 0 else 0,
                "wins": int(monthly["wins"]),
                "play_seconds": int(monthly["play_seconds"]),
                "last_seen": monthly["last_seen"],
            }

        first_seen_candidates = [
            str(first_seen_row["first_seen"]) if first_seen_row and first_seen_row["first_seen"] else "",
            str(combat["last_seen"]) if combat and combat["last_seen"] else "",
            str(monthly["last_seen"]) if monthly and monthly["last_seen"] else "",
        ]
        valid_first_seen = [ts for ts in first_seen_candidates if ts]
        first_seen = min(valid_first_seen) if valid_first_seen else None

        return {
            "player_name": display_name,
            "country_code": str(country_row["country_code"] or "") if country_row else "",
            "first_seen": first_seen,
            "has_combat_data": combat is not None,
            "combat": {
                "kills": kills,
                "deaths": deaths,
                "kd": kd,
                "headshots": headshots,
                "headshot_pct": hs_pct,
                "bot_kills": bot_kills,
                "bot_headshots": bot_headshots,
                "overall_headshot_pct": overall_hs_pct,
                "best_killstreak": best_streak,
                "overall_best_killstreak": overall_best_streak,
                "melee_kills": melee_kills,
                "shots_fired": total_shots_fired,
                "shots_hit": total_shots_hit,
                "bot_shots_hit": total_bot_shots_hit,
                "accuracy_pct": overall_acc_pct,
                "last_seen": combat["last_seen"] if combat else None,
            },
            "monthly": monthly_data,
            "totals": {
                "kills": int(totals_row["kills"]) if totals_row else 0,
                "deaths": int(totals_row["deaths"]) if totals_row else 0,
                "pvp_kills": int(totals_row["pvp_kills"]) if totals_row else 0,
                "pvp_deaths": int(totals_row["pvp_deaths"]) if totals_row else 0,
                "score": int(totals_row["score"]) if totals_row else 0,
                "wins": int(totals_row["wins"]) if totals_row else 0,
                "play_seconds": int(totals_row["play_seconds"]) if totals_row else 0,
            },
            "weapons": weapons,
            "dogtag_count": dogtag_count,
            "dogtags": [
                {
                    "id": int(r["id"]),
                    "victim_name": r["victim_name"],
                    "weapon_id": r["weapon_id"],
                    "weapon_name": r["weapon_name"],
                    "map_id": r["map_id"],
                    "map_name": r["map_name"],
                    "collected_at": r["collected_at"],
                    "report_id": int(r["report_id"]) if r["report_id"] is not None else None,
                }
                for r in dogtag_rows
            ],
            "favorite_victim": dict(fav_victim) if fav_victim else None,
            "nemesis": dict(nemesis) if nemesis else None,
        }

    def get_arsenal_leaderboard(
        self,
        mode: str = "all",
        top_players_per_weapon: int = 10,
    ) -> dict[str, Any]:
        """Aggregate global weapon & vehicle kills across all human players with top specialists."""
        resolved_mode = "pvp" if str(mode).strip().lower() == "pvp" else "all"
        ignored_ids = {"Death", "Suicide", "DamageArea", "Environment", "Unknown", "RoadKill"}

        with self._lock, self._connect() as conn:
            rows = conn.execute(
                """
                SELECT player_key, player_name, weapon_id, kills, headshots, bot_kills
                FROM player_weapon_stats
                """
            ).fetchall()

        weapons_map: dict[str, dict[str, Any]] = {}
        for row in rows:
            wid, wname, wcat = normalize_weapon(str(row["weapon_id"]))
            if wid in ignored_ids or wcat == "Environment":
                continue

            pvp_k = max(0, int(row["kills"]))
            hs = max(0, int(row["headshots"]))
            bot_k = max(0, int(row["bot_kills"]))
            effective_k = pvp_k if resolved_mode == "pvp" else (pvp_k + bot_k)
            if effective_k <= 0:
                continue

            bucket = weapons_map.setdefault(
                wid,
                {
                    "weapon_id": wid,
                    "weapon_name": wname,
                    "category": wcat,
                    "kills": 0,
                    "pvp_kills": 0,
                    "bot_kills": 0,
                    "headshots": 0,
                    "players": {},
                },
            )
            bucket["kills"] += effective_k
            bucket["pvp_kills"] += pvp_k
            bucket["bot_kills"] += bot_k
            bucket["headshots"] += hs

            pkey = str(row["player_key"])
            p_entry = bucket["players"].setdefault(
                pkey,
                {
                    "name": str(row["player_name"]),
                    "kills": 0,
                    "pvp_kills": 0,
                    "bot_kills": 0,
                    "headshots": 0,
                },
            )
            p_entry["name"] = str(row["player_name"])
            p_entry["kills"] += effective_k
            p_entry["pvp_kills"] += pvp_k
            p_entry["bot_kills"] += bot_k
            p_entry["headshots"] += hs

        entries: list[dict[str, Any]] = []
        for bucket in weapons_map.values():
            raw_players = list(bucket.pop("players").values())
            for p in raw_players:
                p["headshot_pct"] = (
                    round((p["headshots"] / p["pvp_kills"]) * 100.0, 1)
                    if p["pvp_kills"] > 0
                    else 0.0
                )
            raw_players.sort(
                key=lambda x: (-x["kills"], -x["pvp_kills"], -x["headshots"], x["name"].lower())
            )
            pvp_total = bucket["pvp_kills"]
            bucket["headshot_pct"] = (
                round((bucket["headshots"] / pvp_total) * 100.0, 1) if pvp_total > 0 else 0.0
            )
            bucket["players_count"] = len(raw_players)
            bucket["top_players"] = raw_players[: max(1, min(top_players_per_weapon, 25))]
            entries.append(bucket)

        entries.sort(key=lambda x: (-x["kills"], -x["pvp_kills"], x["weapon_name"].lower()))
        return {
            "mode": resolved_mode,
            "total_weapons": len(entries),
            "total_kills": sum(int(e["kills"]) for e in entries),
            "weapons": entries,
        }

    @staticmethod
    def _link_dogtags_to_report(
        conn: sqlite3.Connection,
        *,
        report_id: int,
        map_id: str,
        created_at_iso: str,
        duration_seconds: int,
    ) -> None:
        if report_id <= 0 or not created_at_iso:
            return
        try:
            created_dt = datetime.fromisoformat(created_at_iso)
            if created_dt.tzinfo is None:
                created_dt = created_dt.replace(tzinfo=timezone.utc)
        except ValueError:
            return
        lookback = max(300, int(duration_seconds) + 120)
        window_start = (created_dt - timedelta(seconds=lookback)).isoformat()
        window_end = (created_dt + timedelta(seconds=30)).isoformat()
        conn.execute(
            """
            UPDATE player_dogtags
            SET report_id = ?
            WHERE report_id IS NULL
              AND collected_at >= ?
              AND collected_at <= ?
              AND (map_id = '' OR lower(map_id) = lower(?))
            """,
            (report_id, window_start, window_end, map_id.strip()),
        )

    @classmethod
    def _backfill_dogtag_reports(cls, conn: sqlite3.Connection) -> None:
        """Link existing unlinked dogtags to their matching saved battle reports."""
        has_unlinked = conn.execute(
            "SELECT 1 FROM player_dogtags WHERE report_id IS NULL LIMIT 1"
        ).fetchone()
        if not has_unlinked:
            return
        reports = conn.execute(
            """
            SELECT id, map_id, created_at, duration_seconds
            FROM battle_reports
            ORDER BY id ASC
            """
        ).fetchall()
        for r in reports:
            cls._link_dogtags_to_report(
                conn,
                report_id=int(r["id"]),
                map_id=str(r["map_id"] or ""),
                created_at_iso=str(r["created_at"] or ""),
                duration_seconds=int(r["duration_seconds"] or 0),
            )

    def save_battle_report(
        self,
        *,
        map_id: str,
        map_name: str,
        gamemode: str,
        gamemode_label: str,
        duration_seconds: int,
        winning_team: int,
        us_tickets: int,
        ru_tickets: int,
        human_count: int,
        bot_count: int,
        mvp_name: str,
        mvp_score: int,
        telemetry_source: str,
        report_payload: dict[str, Any],
        max_reports: int = 200,
    ) -> int:
        now_iso = datetime.now(timezone.utc).isoformat()
        serialized = json.dumps(report_payload, ensure_ascii=False)
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO battle_reports (
                    created_at, map_id, map_name, gamemode, gamemode_label,
                    duration_seconds, winning_team, us_tickets, ru_tickets,
                    human_count, bot_count, mvp_name, mvp_score,
                    telemetry_source, report_json
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    now_iso,
                    map_id,
                    map_name,
                    gamemode,
                    gamemode_label,
                    max(0, int(duration_seconds)),
                    int(winning_team),
                    max(0, int(us_tickets)),
                    max(0, int(ru_tickets)),
                    max(0, int(human_count)),
                    max(0, int(bot_count)),
                    mvp_name,
                    max(0, int(mvp_score)),
                    telemetry_source,
                    serialized,
                ),
            )
            report_id = int(cur.lastrowid or 0)
            self._link_dogtags_to_report(
                conn,
                report_id=report_id,
                map_id=map_id,
                created_at_iso=now_iso,
                duration_seconds=max(0, int(duration_seconds)),
            )
            if max_reports > 0:
                conn.execute(
                    """
                    DELETE FROM battle_reports
                    WHERE id NOT IN (
                        SELECT id FROM battle_reports ORDER BY id DESC LIMIT ?
                    )
                    """,
                    (max_reports,),
                )
            return report_id

    def has_recent_battle_report(
        self,
        map_id: str,
        gamemode: str,
        within_seconds: int = 90,
    ) -> bool:
        """Return True if a battle report for the same map and mode was saved recently."""
        if within_seconds <= 0:
            return False
        with self._lock, self._connect() as conn:
            row = conn.execute(
                """
                SELECT created_at, map_id, gamemode
                FROM battle_reports
                ORDER BY id DESC
                LIMIT 1
                """
            ).fetchone()
        if row is None:
            return False
        if str(row["map_id"]) != map_id or str(row["gamemode"]) != gamemode:
            return False
        try:
            created = datetime.fromisoformat(str(row["created_at"]))
        except ValueError:
            return False
        if created.tzinfo is None:
            created = created.replace(tzinfo=timezone.utc)
        elapsed = (datetime.now(timezone.utc) - created).total_seconds()
        return 0 <= elapsed < within_seconds

    def get_available_report_months(self) -> list[str]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                """
                SELECT DISTINCT substr(created_at, 1, 7) AS ym
                FROM battle_reports
                WHERE length(created_at) >= 7
                ORDER BY ym DESC
                """
            ).fetchall()
        return [str(r["ym"]) for r in rows if r["ym"]]

    def count_battle_reports(self, month: str | None = None) -> int:
        clean_month = (month or "").strip()
        with self._lock, self._connect() as conn:
            if len(clean_month) == 7 and clean_month[4] == "-":
                row = conn.execute(
                    "SELECT COUNT(*) AS cnt FROM battle_reports WHERE substr(created_at, 1, 7) = ?",
                    (clean_month,),
                ).fetchone()
            else:
                row = conn.execute("SELECT COUNT(*) AS cnt FROM battle_reports").fetchone()
        return int(row["cnt"]) if row else 0

    def list_battle_reports(
        self,
        limit: int = 20,
        offset: int = 0,
        month: str | None = None,
    ) -> list[dict[str, Any]]:
        safe = max(1, min(limit, 100))
        safe_offset = max(0, int(offset))
        clean_month = (month or "").strip()
        with self._lock, self._connect() as conn:
            if len(clean_month) == 7 and clean_month[4] == "-":
                rows = conn.execute(
                    """
                    SELECT id, created_at, map_id, map_name, gamemode, gamemode_label,
                           duration_seconds, winning_team, us_tickets, ru_tickets,
                           human_count, bot_count, mvp_name, mvp_score,
                           telemetry_source, report_json
                    FROM battle_reports
                    WHERE substr(created_at, 1, 7) = ?
                    ORDER BY id DESC
                    LIMIT ? OFFSET ?
                    """,
                    (clean_month, safe, safe_offset),
                ).fetchall()
            else:
                rows = conn.execute(
                    """
                    SELECT id, created_at, map_id, map_name, gamemode, gamemode_label,
                           duration_seconds, winning_team, us_tickets, ru_tickets,
                           human_count, bot_count, mvp_name, mvp_score,
                           telemetry_source, report_json
                    FROM battle_reports
                    ORDER BY id DESC
                    LIMIT ? OFFSET ?
                    """,
                    (safe, safe_offset),
                ).fetchall()

        results: list[dict[str, Any]] = []
        for row in rows:
            highlights: dict[str, Any] = {}
            try:
                parsed = json.loads(row["report_json"])
                if isinstance(parsed, dict) and isinstance(parsed.get("highlights"), dict):
                    highlights = parsed["highlights"]
                    lk = highlights.get("longest_kill")
                    if isinstance(lk, dict) and lk.get("weapon_name"):
                        _, norm_lk_name, _ = normalize_weapon(str(lk["weapon_name"]))
                        highlights = {
                            **highlights,
                            "longest_kill": {**lk, "weapon_name": norm_lk_name},
                        }
            except json.JSONDecodeError:
                highlights = {}
            results.append(
                {
                    "id": int(row["id"]),
                    "created_at": row["created_at"],
                    "map_id": row["map_id"],
                    "map_name": row["map_name"],
                    "gamemode": row["gamemode"],
                    "gamemode_label": row["gamemode_label"],
                    "duration_seconds": int(row["duration_seconds"]),
                    "winning_team": int(row["winning_team"]),
                    "us_tickets": int(row["us_tickets"]),
                    "ru_tickets": int(row["ru_tickets"]),
                    "human_count": int(row["human_count"]),
                    "bot_count": int(row["bot_count"]),
                    "mvp_name": row["mvp_name"],
                    "mvp_score": int(row["mvp_score"]),
                    "telemetry_source": row["telemetry_source"],
                    "highlights": highlights,
                }
            )
        return results

    def get_battle_report(self, report_id: int) -> dict[str, Any] | None:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                """
                SELECT id, created_at, map_id, map_name, gamemode, gamemode_label,
                       duration_seconds, winning_team, us_tickets, ru_tickets,
                       human_count, bot_count, mvp_name, mvp_score,
                       telemetry_source, report_json
                FROM battle_reports
                WHERE id = ?
                """,
                (report_id,),
            ).fetchone()
            dogtag_rows = (
                conn.execute(
                    """
                    SELECT
                        MAX(victim_name) AS victim_name,
                        MAX(killer_name) AS killer_name,
                        COUNT(*) AS count,
                        MAX(collected_at) AS last_collected_at
                    FROM player_dogtags
                    WHERE report_id = ? AND weapon_id = 'Melee'
                    GROUP BY victim_key, killer_key
                    ORDER BY count DESC, MAX(id) DESC
                    """,
                    (report_id,),
                ).fetchall()
                if row is not None
                else []
            )
        if row is None:
            return None

        payload: dict[str, Any] = {}
        try:
            parsed = json.loads(row["report_json"])
            if isinstance(parsed, dict):
                payload = parsed
        except json.JSONDecodeError:
            payload = {}

        highlights = payload.get("highlights", {})
        if isinstance(highlights, dict):
            highlights = dict(highlights)
            for dist_key in ("longest_kill", "longest_headshot"):
                lk = highlights.get(dist_key)
                if isinstance(lk, dict) and lk.get("weapon_name"):
                    _, norm_lk_name, _ = normalize_weapon(str(lk["weapon_name"]))
                    highlights[dist_key] = {**lk, "weapon_name": norm_lk_name}

            # Backfill derivable highlights for legacy reports stored before v1.2
            players_obj = payload.get("players", {})
            all_players: list[dict[str, Any]] = []
            if isinstance(players_obj, dict):
                for bucket in ("us", "ru", "unassigned"):
                    items = players_obj.get(bucket)
                    if isinstance(items, list):
                        all_players.extend(p for p in items if isinstance(p, dict))
            if all_players:
                if "best_kd" not in highlights:
                    kd_cands = [p for p in all_players if int(p.get("kills", 0) or 0) >= 3]
                    if kd_cands:
                        bk = max(
                            kd_cands,
                            key=lambda x: (
                                int(x.get("kills", 0) or 0) / max(1, int(x.get("deaths", 0) or 0)),
                                int(x.get("kills", 0) or 0),
                                int(x.get("score", 0) or 0),
                            ),
                        )
                        k_val = int(bk.get("kills", 0) or 0)
                        d_val = int(bk.get("deaths", 0) or 0)
                        highlights["best_kd"] = {
                            "name": str(bk.get("name") or ""),
                            "kd": round(k_val / max(1, d_val), 2),
                            "kills": k_val,
                            "deaths": d_val,
                        }
                if "survivor" not in highlights:
                    surv_cands = [p for p in all_players if int(p.get("kills", 0) or 0) >= 5]
                    if surv_cands and (
                        len(all_players) >= 2
                        or min(int(p.get("deaths", 0) or 0) for p in surv_cands) <= 3
                    ):
                        sv = min(
                            surv_cands,
                            key=lambda x: (
                                int(x.get("deaths", 0) or 0),
                                -int(x.get("kills", 0) or 0),
                                -int(x.get("score", 0) or 0),
                            ),
                        )
                        highlights["survivor"] = {
                            "name": str(sv.get("name") or ""),
                            "deaths": int(sv.get("deaths", 0) or 0),
                            "kills": int(sv.get("kills", 0) or 0),
                        }
                if "anti_vehicle" not in highlights:
                    av = max(
                        all_players,
                        key=lambda x: (int(x.get("vehicle_victim_kills", 0) or 0), int(x.get("score", 0) or 0)),
                    )
                    if int(av.get("vehicle_victim_kills", 0) or 0) > 0:
                        highlights["anti_vehicle"] = {
                            "name": str(av.get("name") or ""),
                            "kills": int(av["vehicle_victim_kills"]),
                        }
                if "roadkills" not in highlights:
                    rk = max(
                        all_players,
                        key=lambda x: (int(x.get("roadkills", 0) or 0), int(x.get("score", 0) or 0)),
                    )
                    if int(rk.get("roadkills", 0) or 0) > 0:
                        highlights["roadkills"] = {
                            "name": str(rk.get("name") or ""),
                            "kills": int(rk["roadkills"]),
                        }
                if "melee_king" not in highlights:
                    mk = max(
                        all_players,
                        key=lambda x: (int(x.get("melee_kills", 0) or 0), int(x.get("score", 0) or 0)),
                    )
                    if int(mk.get("melee_kills", 0) or 0) > 0:
                        highlights["melee_king"] = {
                            "name": str(mk.get("name") or ""),
                            "kills": int(mk["melee_kills"]),
                        }

        raw_top_weapons = payload.get("top_weapons", [])
        merged_top: dict[str, dict[str, Any]] = {}
        if isinstance(raw_top_weapons, list):
            for w in raw_top_weapons:
                if not isinstance(w, dict):
                    continue
                wid, wname, wcat = normalize_weapon(
                    str(w.get("weapon_id") or w.get("weapon_name") or "")
                )
                bucket = merged_top.setdefault(
                    wid,
                    {
                        "weapon_id": wid,
                        "weapon_name": wname,
                        "category": wcat,
                        "kills": 0,
                        "headshots": 0,
                    },
                )
                bucket["kills"] += max(0, int(w.get("kills", 0) or 0))
                bucket["headshots"] += max(0, int(w.get("headshots", 0) or 0))

        top_weapons = sorted(
            merged_top.values(),
            key=lambda w: (-int(w["kills"]), -int(w["headshots"]), str(w["weapon_name"])),
        )

        return {
            "id": int(row["id"]),
            "created_at": row["created_at"],
            "map_id": row["map_id"],
            "map_name": row["map_name"],
            "gamemode": row["gamemode"],
            "gamemode_label": row["gamemode_label"],
            "duration_seconds": int(row["duration_seconds"]),
            "winning_team": int(row["winning_team"]),
            "us_tickets": int(row["us_tickets"]),
            "ru_tickets": int(row["ru_tickets"]),
            "human_count": int(row["human_count"]),
            "bot_count": int(row["bot_count"]),
            "mvp_name": row["mvp_name"],
            "mvp_score": int(row["mvp_score"]),
            "telemetry_source": row["telemetry_source"],
            "players": payload.get("players", {"us": [], "ru": [], "unassigned": []}),
            "highlights": highlights,
            "top_weapons": top_weapons,
            "dogtags_lost": [
                {
                    "victim_name": r["victim_name"],
                    "killer_name": r["killer_name"],
                    "count": int(r["count"]),
                    "last_collected_at": r["last_collected_at"],
                }
                for r in dogtag_rows
            ],
        }

    def list_maplist_presets(self) -> list[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                """
                SELECT id, name, description, created_by, created_at, updated_at, entries_json
                FROM maplist_presets
                ORDER BY updated_at DESC, id DESC
                """
            ).fetchall()
        results: list[dict[str, Any]] = []
        for row in rows:
            entries: list[dict[str, Any]] = []
            try:
                parsed = json.loads(row["entries_json"])
                if isinstance(parsed, list):
                    entries = parsed
            except json.JSONDecodeError:
                entries = []
            results.append(
                {
                    "id": int(row["id"]),
                    "name": row["name"],
                    "description": row["description"],
                    "created_by": row["created_by"],
                    "created_at": row["created_at"],
                    "updated_at": row["updated_at"],
                    "entries": entries,
                }
            )
        return results

    def get_maplist_preset(self, preset_id: int) -> dict[str, Any] | None:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                """
                SELECT id, name, description, created_by, created_at, updated_at, entries_json
                FROM maplist_presets
                WHERE id = ?
                """,
                (preset_id,),
            ).fetchone()
        if row is None:
            return None
        try:
            entries = json.loads(row["entries_json"])
            if not isinstance(entries, list):
                entries = []
        except json.JSONDecodeError:
            entries = []
        return {
            "id": int(row["id"]),
            "name": row["name"],
            "description": row["description"],
            "created_by": row["created_by"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
            "entries": entries,
        }

    def save_maplist_preset(
        self,
        *,
        name: str,
        description: str,
        created_by: str,
        entries: list[dict[str, Any]],
    ) -> dict[str, Any]:
        now_iso = datetime.now(timezone.utc).isoformat()
        clean_name = name.strip()
        serialized = json.dumps(entries, ensure_ascii=False)
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO maplist_presets (
                    name, description, created_by, created_at, updated_at, entries_json
                )
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(name) DO UPDATE SET
                    description = excluded.description,
                    created_by = excluded.created_by,
                    updated_at = excluded.updated_at,
                    entries_json = excluded.entries_json
                """,
                (clean_name, description.strip(), created_by, now_iso, now_iso, serialized),
            )
            row = conn.execute(
                "SELECT id FROM maplist_presets WHERE name = ?",
                (clean_name,),
            ).fetchone()
        preset_id = int(row["id"]) if row else 0
        return self.get_maplist_preset(preset_id) or {
            "id": preset_id,
            "name": clean_name,
            "description": description.strip(),
            "created_by": created_by,
            "created_at": now_iso,
            "updated_at": now_iso,
            "entries": entries,
        }

    def delete_maplist_preset(self, preset_id: int) -> bool:
        with self._lock, self._connect() as conn:
            cur = conn.execute("DELETE FROM maplist_presets WHERE id = ?", (preset_id,))
            return cur.rowcount > 0

    def reset_stats(self, scope: str = "all") -> dict[str, int]:
        """Reset monthly rankings and/or full combat statistics & battle reports.

        Preserves admin_users, panel_settings, maplist_presets, and admin_audit.
        """
        deleted: dict[str, int] = {}
        with self._lock, self._connect() as conn:
            if scope == "current_month":
                month = self.current_month_key()
                cur = conn.execute("DELETE FROM monthly_stats WHERE month = ?", (month,))
                deleted["monthly_stats"] = max(0, int(cur.rowcount))
                cur_riv = conn.execute(
                    "DELETE FROM monthly_player_rivalries WHERE month = ?", (month,)
                )
                deleted["monthly_player_rivalries"] = max(0, int(cur_riv.rowcount))
            else:
                for table in (
                    "monthly_stats",
                    "monthly_player_rivalries",
                    "player_combat_profile",
                    "player_weapon_stats",
                    "player_rivalries",
                    "player_dogtags",
                    "player_first_seen",
                    "battle_reports",
                    "server_activity",
                ):
                    cur = conn.execute(f"DELETE FROM {table}")
                    deleted[table] = max(0, int(cur.rowcount))
                try:
                    conn.execute(
                        """
                        DELETE FROM sqlite_sequence
                        WHERE name IN ('battle_reports', 'player_dogtags', 'server_activity')
                        """
                    )
                except sqlite3.OperationalError:
                    pass
        return deleted

    def record_activity_sample(
        self,
        *,
        human_count: int,
        bot_count: int,
        map_id: str,
        map_name: str,
        gamemode: str,
        gamemode_label: str,
        recorded_at: str | None = None,
    ) -> None:
        now_dt = datetime.now(timezone.utc)
        now_iso = recorded_at or now_dt.isoformat()
        cutoff_iso = (now_dt - timedelta(days=30)).isoformat()
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO server_activity
                    (recorded_at, human_count, bot_count, map_id, map_name, gamemode, gamemode_label)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    now_iso,
                    max(0, int(human_count)),
                    max(0, int(bot_count)),
                    str(map_id or ""),
                    str(map_name or ""),
                    str(gamemode or ""),
                    str(gamemode_label or ""),
                ),
            )
            conn.execute("DELETE FROM server_activity WHERE recorded_at < ?", (cutoff_iso,))

    def get_activity_summary(self, hours: int = 24) -> dict[str, Any]:
        clamped_hours = max(1, min(int(hours), 24 * 30))
        cutoff_iso = (datetime.now(timezone.utc) - timedelta(hours=clamped_hours)).isoformat()
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                """
                SELECT recorded_at, human_count, bot_count, map_id, map_name, gamemode, gamemode_label
                FROM server_activity
                WHERE recorded_at >= ?
                ORDER BY recorded_at ASC
                """,
                (cutoff_iso,),
            ).fetchall()

        raw_points = [
            {
                "recorded_at": str(r["recorded_at"]),
                "human_count": int(r["human_count"]),
                "bot_count": int(r["bot_count"]),
                "map_id": str(r["map_id"]),
                "map_name": str(r["map_name"]),
                "gamemode": str(r["gamemode"]),
                "gamemode_label": str(r["gamemode_label"]),
            }
            for r in rows
        ]

        if not raw_points:
            return {
                "hours": clamped_hours,
                "total_samples": 0,
                "peak_humans": 0,
                "avg_humans": 0.0,
                "points": [],
                "top_maps": [],
                "top_modes": [],
            }

        peak_humans = max(p["human_count"] for p in raw_points)
        avg_humans = round(sum(p["human_count"] for p in raw_points) / len(raw_points), 1)

        # Downsample into hourly buckets if > 48h to keep charts crisp
        if clamped_hours > 48 and len(raw_points) > 120:
            buckets: dict[str, dict[str, Any]] = {}
            for p in raw_points:
                hour_key = p["recorded_at"][:13] + ":00:00+00:00"
                b = buckets.get(hour_key)
                if b is None:
                    buckets[hour_key] = {
                        "recorded_at": hour_key,
                        "human_count": p["human_count"],
                        "bot_count": p["bot_count"],
                        "map_id": p["map_id"],
                        "map_name": p["map_name"],
                        "gamemode_label": p["gamemode_label"],
                    }
                else:
                    if p["human_count"] > b["human_count"]:
                        b["human_count"] = p["human_count"]
                        b["map_id"] = p["map_id"]
                        b["map_name"] = p["map_name"]
                        b["gamemode_label"] = p["gamemode_label"]
                    if p["bot_count"] > b["bot_count"]:
                        b["bot_count"] = p["bot_count"]
            points = list(buckets.values())
        else:
            points = raw_points[-180:]

        # Top maps & top game modes by activity (count distinct map/mode runs as plays)
        map_agg: dict[str, dict[str, Any]] = {}
        mode_agg: dict[str, dict[str, Any]] = {}
        prev_mid: str | None = None
        prev_run_sig: tuple[str, str] | None = None
        for p in raw_points:
            mid = p["map_id"] or p["map_name"]
            if mid:
                entry = map_agg.get(mid)
                if entry is None:
                    entry = {
                        "map_id": p["map_id"],
                        "map_name": p["map_name"] or p["map_id"],
                        "plays": 0,
                        "samples": 0,
                        "human_sum": 0,
                        "peak_humans": 0,
                    }
                    map_agg[mid] = entry
                if mid != prev_mid:
                    entry["plays"] += 1
                    prev_mid = mid
                entry["samples"] += 1
                entry["human_sum"] += p["human_count"]
                if p["human_count"] > entry["peak_humans"]:
                    entry["peak_humans"] = p["human_count"]

            gm = p["gamemode"] or p["gamemode_label"]
            if gm:
                m_entry = mode_agg.get(gm)
                if m_entry is None:
                    m_entry = {
                        "gamemode": p["gamemode"],
                        "gamemode_label": p["gamemode_label"] or p["gamemode"],
                        "plays": 0,
                        "samples": 0,
                        "human_sum": 0,
                        "peak_humans": 0,
                    }
                    mode_agg[gm] = m_entry
                run_sig = (mid, gm)
                if run_sig != prev_run_sig:
                    m_entry["plays"] += 1
                    prev_run_sig = run_sig
                m_entry["samples"] += 1
                m_entry["human_sum"] += p["human_count"]
                if p["human_count"] > m_entry["peak_humans"]:
                    m_entry["peak_humans"] = p["human_count"]

        top_maps = [
            {
                "map_id": v["map_id"],
                "map_name": v["map_name"],
                "plays": v["plays"],
                "samples": v["samples"],
                "avg_humans": round(v["human_sum"] / v["samples"], 1),
                "peak_humans": v["peak_humans"],
            }
            for v in sorted(
                map_agg.values(),
                key=lambda x: (x["plays"], x["human_sum"], x["samples"]),
                reverse=True,
            )[:8]
        ]

        top_modes = [
            {
                "gamemode": v["gamemode"],
                "gamemode_label": v["gamemode_label"],
                "plays": v["plays"],
                "samples": v["samples"],
                "avg_humans": round(v["human_sum"] / v["samples"], 1),
                "peak_humans": v["peak_humans"],
            }
            for v in sorted(
                mode_agg.values(),
                key=lambda x: (x["plays"], x["human_sum"], x["samples"]),
                reverse=True,
            )[:8]
        ]

        return {
            "hours": clamped_hours,
            "total_samples": len(raw_points),
            "peak_humans": peak_humans,
            "avg_humans": avg_humans,
            "points": points,
            "top_maps": top_maps,
            "top_modes": top_modes,
        }

    def list_known_players(self, limit: int = 150) -> list[str]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                """
                SELECT player_name, MAX(last_seen) AS seen
                FROM (
                    SELECT player_name, last_seen FROM monthly_stats
                    UNION ALL
                    SELECT player_name, last_seen FROM player_combat_profile
                )
                GROUP BY LOWER(player_name)
                ORDER BY seen DESC, player_name ASC
                LIMIT ?
                """,
                (max(1, min(int(limit), 500)),),
            ).fetchall()
        return [str(r["player_name"]) for r in rows if str(r["player_name"]).strip()]

    def compare_players(
        self,
        player_a: str,
        player_b: str,
        month: str | None = None,
    ) -> dict[str, Any]:
        target_month = month or self.current_month_key()
        prof_a = self.get_player_profile(player_a, month=target_month)
        prof_b = self.get_player_profile(player_b, month=target_month)
        name_a = str(prof_a.get("player_name") or player_a).strip().lower()
        name_b = str(prof_b.get("player_name") or player_b).strip().lower()

        a_kills_b = 0
        b_kills_a = 0
        m_a_kills_b = 0
        m_b_kills_a = 0
        with self._lock, self._connect() as conn:
            row_ab = conn.execute(
                """
                SELECT COALESCE(SUM(kills), 0) AS c
                FROM player_rivalries
                WHERE LOWER(killer_name) = ? AND LOWER(victim_name) = ?
                """,
                (name_a, name_b),
            ).fetchone()
            row_ba = conn.execute(
                """
                SELECT COALESCE(SUM(kills), 0) AS c
                FROM player_rivalries
                WHERE LOWER(killer_name) = ? AND LOWER(victim_name) = ?
                """,
                (name_b, name_a),
            ).fetchone()
            m_row_ab = conn.execute(
                """
                SELECT COALESCE(SUM(kills), 0) AS c
                FROM monthly_player_rivalries
                WHERE month = ? AND LOWER(killer_name) = ? AND LOWER(victim_name) = ?
                """,
                (target_month, name_a, name_b),
            ).fetchone()
            m_row_ba = conn.execute(
                """
                SELECT COALESCE(SUM(kills), 0) AS c
                FROM monthly_player_rivalries
                WHERE month = ? AND LOWER(killer_name) = ? AND LOWER(victim_name) = ?
                """,
                (target_month, name_b, name_a),
            ).fetchone()
            a_kills_b = int(row_ab["c"]) if row_ab else 0
            b_kills_a = int(row_ba["c"]) if row_ba else 0
            m_a_kills_b = int(m_row_ab["c"]) if m_row_ab else 0
            m_b_kills_a = int(m_row_ba["c"]) if m_row_ba else 0

        return {
            "player_a": prof_a,
            "player_b": prof_b,
            "head_to_head": {
                "a_kills_b": a_kills_b,
                "b_kills_a": b_kills_a,
                "total": a_kills_b + b_kills_a,
            },
            "head_to_head_monthly": {
                "month": target_month,
                "a_kills_b": m_a_kills_b,
                "b_kills_a": m_b_kills_a,
                "total": m_a_kills_b + m_b_kills_a,
            },
        }

    def get_auto_messages_config(self) -> dict[str, Any]:
        settings = self.get_panel_settings()
        raw = settings.get("auto_messages")
        if not isinstance(raw, dict):
            raw = {}
        messages = raw.get("messages")
        if not isinstance(messages, list):
            messages = []
        return {
            "enabled": bool(raw.get("enabled", False)),
            "interval_minutes": max(1, min(int(raw.get("interval_minutes", 10) or 10), 180)),
            "kind": "yell" if str(raw.get("kind", "say")) == "yell" else "say",
            "yell_duration": max(2, min(int(raw.get("yell_duration", 8) or 8), 30)),
            "min_humans": max(0, min(int(raw.get("min_humans", 1) or 0), 64)),
            "messages": [str(m).strip() for m in messages if str(m).strip()][:30],
        }

    def set_auto_messages_config(self, cfg_data: dict[str, Any]) -> dict[str, Any]:
        clean = {
            "enabled": bool(cfg_data.get("enabled", False)),
            "interval_minutes": max(1, min(int(cfg_data.get("interval_minutes", 10) or 10), 180)),
            "kind": "yell" if str(cfg_data.get("kind", "say")) == "yell" else "say",
            "yell_duration": max(2, min(int(cfg_data.get("yell_duration", 8) or 8), 30)),
            "min_humans": max(0, min(int(cfg_data.get("min_humans", 1) or 0), 64)),
            "messages": [
                str(m).replace("\r", " ").replace("\n", " ").strip()[:200]
                for m in (cfg_data.get("messages") or [])
                if str(m).strip()
            ][:30],
        }
        self.set_panel_settings({"auto_messages": clean})
        return clean

    def get_battle_records(
        self,
        month: str | None = None,
        top_n: int = 3,
        mode: str = "pvp",
        bot_prefixes: tuple[str, ...] = ("bot_", "[bot]"),
    ) -> dict[str, Any]:
        """Aggregate all-time or monthly server records across persisted Battle Reports.

        In `pvp` mode (default), bot kills and single-human vs bots matches are excluded so
        distance, multi-kill, K/D, and combat records reflect genuine human-vs-human play.
        """
        safe_top = max(1, min(int(top_n), 10))
        clean_month = (month or "").strip()
        is_month_filter = len(clean_month) == 7 and clean_month[4] == "-"
        pvp_only = str(mode or "pvp").strip().lower() != "all"
        norm_prefixes = tuple(p.strip().lower() for p in bot_prefixes if p and p.strip())

        def _is_bot_name(name: str) -> bool:
            low = name.strip().lower()
            return bool(low) and any(low.startswith(pref) for pref in norm_prefixes)

        with self._lock, self._connect() as conn:
            if is_month_filter:
                rows = conn.execute(
                    """
                    SELECT id, created_at, map_id, map_name, gamemode, gamemode_label,
                           duration_seconds, winning_team, us_tickets, ru_tickets,
                           human_count, bot_count, report_json
                    FROM battle_reports
                    WHERE substr(created_at, 1, 7) = ?
                    ORDER BY id DESC
                    """,
                    (clean_month,),
                ).fetchall()
            else:
                rows = conn.execute(
                    """
                    SELECT id, created_at, map_id, map_name, gamemode, gamemode_label,
                           duration_seconds, winning_team, us_tickets, ru_tickets,
                           human_count, bot_count, report_json
                    FROM battle_reports
                    ORDER BY id DESC
                    """
                ).fetchall()

            rivalry_rows = (
                []
                if is_month_filter
                else conn.execute(
                    """
                    SELECT killer_name, victim_name, kills
                    FROM player_rivalries
                    WHERE kills >= 2
                    ORDER BY kills DESC, killer_name ASC
                    LIMIT ?
                    """,
                    (safe_top,),
                ).fetchall()
            )

        available_months = self.get_available_report_months()
        countries = self.get_player_countries_map()

        buckets: dict[str, list[dict[str, Any]]] = {
            "longest_kill": [],
            "longest_headshot": [],
            "multi_kill": [],
            "killstreak": [],
            "most_headshots": [],
            "melee_kills": [],
            "nemesis": [],
            "highest_score": [],
            "most_kills": [],
            "best_kd": [],
            "vehicle_ace": [],
            "anti_vehicle": [],
            "explosives": [],
            "roadkills": [],
            "revives": [],
            "longest_match": [],
            "closest_match": [],
        }

        for row in rows:
            rep_id = int(row["id"])
            created_at = str(row["created_at"] or "")
            map_id = str(row["map_id"] or "")
            map_name = str(row["map_name"] or map_id)
            gamemode = str(row["gamemode"] or "")
            gamemode_label = str(row["gamemode_label"] or gamemode)
            duration = int(row["duration_seconds"] or 0)
            winning_team = int(row["winning_team"] or 0)
            us_tickets = int(row["us_tickets"] or 0)
            ru_tickets = int(row["ru_tickets"] or 0)
            human_count = int(row["human_count"] or 0)
            bot_count = int(row["bot_count"] or 0)

            # PvP records require at least 2 human players in the round
            if pvp_only and human_count < 2:
                continue

            base_ctx = {
                "report_id": rep_id,
                "created_at": created_at,
                "map_id": map_id,
                "map_name": map_name,
                "gamemode": gamemode,
                "gamemode_label": gamemode_label,
            }

            # Exclude idle/abandoned server rounds (> 2 hours) from match duration records
            if 60 <= duration <= 7200 and (not pvp_only or human_count >= 2):
                buckets["longest_match"].append(
                    {
                        **base_ctx,
                        "player_name": "",
                        "value": duration,
                        "sort_key": (duration, human_count, rep_id),
                        "detail": {
                            "us_tickets": us_tickets,
                            "ru_tickets": ru_tickets,
                            "winning_team": winning_team,
                            "human_count": human_count,
                        },
                    }
                )
            if (
                120 <= duration <= 7200
                and winning_team in (1, 2)
                and (us_tickets > 0 or ru_tickets > 0)
                and (not pvp_only or human_count >= 2)
            ):
                diff = abs(us_tickets - ru_tickets)
                if diff >= 1:
                    buckets["closest_match"].append(
                        {
                            **base_ctx,
                            "player_name": "",
                            "value": diff,
                            "sort_key": (-diff, duration, rep_id),
                            "detail": {
                                "us_tickets": us_tickets,
                                "ru_tickets": ru_tickets,
                                "winning_team": winning_team,
                                "duration_seconds": duration,
                            },
                        }
                    )

            try:
                payload = json.loads(row["report_json"])
            except (TypeError, json.JSONDecodeError):
                continue
            if not isinstance(payload, dict):
                continue

            highlights = payload.get("highlights")
            highlights = highlights if isinstance(highlights, dict) else {}

            # Longest kill (PvP-only uses pvp_longest_kill or legacy longest_kill with non-bot victim)
            lk = highlights.get("pvp_longest_kill") if pvp_only else highlights.get("longest_kill")
            if pvp_only and not isinstance(lk, dict):
                legacy_lk = highlights.get("longest_kill")
                if isinstance(legacy_lk, dict):
                    victim_str = str(legacy_lk.get("victim") or "").strip()
                    if victim_str and not _is_bot_name(victim_str):
                        lk = legacy_lk
            lk_recorded_player = ""
            if isinstance(lk, dict) and int(lk.get("distance_m", 0) or 0) > 0:
                lk_dist = int(lk["distance_m"])
                lk_name = str(lk.get("name") or "").strip()
                raw_wpn = str(lk.get("weapon_name") or "").strip()
                _, norm_wpn, _ = normalize_weapon(raw_wpn) if raw_wpn else ("", "", "")
                if lk_name:
                    lk_recorded_player = lk_name.lower()
                    buckets["longest_kill"].append(
                        {
                            **base_ctx,
                            "player_name": lk_name,
                            "value": lk_dist,
                            "sort_key": (lk_dist, rep_id),
                            "detail": {
                                "weapon_name": norm_wpn or raw_wpn,
                                "victim": str(lk.get("victim") or ""),
                            },
                        }
                    )

            # Longest headshot (PvP-only uses pvp_longest_headshot or legacy with non-bot victim)
            lhs = highlights.get("pvp_longest_headshot") if pvp_only else highlights.get("longest_headshot")
            if pvp_only and not isinstance(lhs, dict):
                legacy_lhs = highlights.get("longest_headshot")
                if isinstance(legacy_lhs, dict):
                    victim_str = str(legacy_lhs.get("victim") or "").strip()
                    if victim_str and not _is_bot_name(victim_str):
                        lhs = legacy_lhs
            lhs_recorded_player = ""
            if isinstance(lhs, dict) and int(lhs.get("distance_m", 0) or 0) > 0:
                lhs_dist = int(lhs["distance_m"])
                lhs_name = str(lhs.get("name") or "").strip()
                raw_wpn = str(lhs.get("weapon_name") or "").strip()
                _, norm_wpn, _ = normalize_weapon(raw_wpn) if raw_wpn else ("", "", "")
                if lhs_name:
                    lhs_recorded_player = lhs_name.lower()
                    buckets["longest_headshot"].append(
                        {
                            **base_ctx,
                            "player_name": lhs_name,
                            "value": lhs_dist,
                            "sort_key": (lhs_dist, rep_id),
                            "detail": {
                                "weapon_name": norm_wpn or raw_wpn,
                                "victim": str(lhs.get("victim") or ""),
                            },
                        }
                    )

            # Nemesis in a single match (always human-vs-human)
            nem = highlights.get("nemesis")
            if isinstance(nem, dict) and int(nem.get("kills", 0) or 0) >= 2:
                nem_killer = str(nem.get("killer") or nem.get("name") or "").strip()
                nem_victim = str(nem.get("victim") or "").strip()
                nem_kills = int(nem["kills"])
                if nem_killer and nem_victim and not _is_bot_name(nem_killer) and not _is_bot_name(nem_victim):
                    buckets["nemesis"].append(
                        {
                            **base_ctx,
                            "player_name": nem_killer,
                            "value": nem_kills,
                            "sort_key": (nem_kills, rep_id),
                            "detail": {"victim": nem_victim},
                        }
                    )

            players_obj = payload.get("players")
            all_players: list[dict[str, Any]] = []
            if isinstance(players_obj, dict):
                for team_bucket in ("us", "ru", "unassigned"):
                    items = players_obj.get(team_bucket)
                    if isinstance(items, list):
                        all_players.extend(p for p in items if isinstance(p, dict))

            pure_pvp_round = bot_count == 0
            for p in all_players:
                pname = str(p.get("name") or "").strip()
                if not pname or _is_bot_name(pname):
                    continue
                pkey = pname.lower()
                has_pvp_fields = "pvp_kills" in p
                kills = (
                    int(p.get("pvp_kills", 0) or 0)
                    if (pvp_only and has_pvp_fields)
                    else (int(p.get("kills", 0) or 0) if (not pvp_only or pure_pvp_round) else 0)
                )
                deaths = (
                    int(p.get("pvp_deaths", 0) or 0)
                    if (pvp_only and has_pvp_fields)
                    else int(p.get("deaths", 0) or 0)
                )
                score = int(p.get("score", 0) or 0)
                # headshots and best_streak have always been tracked strictly human-vs-human
                headshots = int(p.get("headshots", 0) or 0)
                streak = int(p.get("best_streak", 0) or 0)
                mk = (
                    int(p.get("pvp_best_multikill", 0) or 0)
                    if (pvp_only and "pvp_best_multikill" in p)
                    else (int(p.get("best_multikill", 0) or 0) if (not pvp_only or pure_pvp_round) else 0)
                )
                melee = (
                    int(p.get("pvp_melee_kills", 0) or 0)
                    if (pvp_only and "pvp_melee_kills" in p)
                    else (int(p.get("melee_kills", 0) or 0) if (not pvp_only or pure_pvp_round) else 0)
                )
                expl = (
                    int(p.get("pvp_explosive_kills", 0) or 0)
                    if (pvp_only and "pvp_explosive_kills" in p)
                    else (int(p.get("explosive_kills", 0) or 0) if (not pvp_only or pure_pvp_round) else 0)
                )
                revives = (
                    int(p.get("pvp_revives", 0) or 0)
                    if (pvp_only and "pvp_revives" in p)
                    else (int(p.get("revives", 0) or 0) if (not pvp_only or pure_pvp_round) else 0)
                )
                roadkills = (
                    int(p.get("pvp_roadkills", 0) or 0)
                    if (pvp_only and "pvp_roadkills" in p)
                    else (int(p.get("roadkills", 0) or 0) if (not pvp_only or pure_pvp_round) else 0)
                )
                v_kills = (
                    int(p.get("pvp_vehicle_kills", 0) or 0)
                    if (pvp_only and "pvp_vehicle_kills" in p)
                    else (int(p.get("vehicle_kills", 0) or 0) if (not pvp_only or pure_pvp_round) else 0)
                )
                av_kills = (
                    int(p.get("pvp_vehicle_victim_kills", 0) or 0)
                    if (pvp_only and "pvp_vehicle_victim_kills" in p)
                    else (int(p.get("vehicle_victim_kills", 0) or 0) if (not pvp_only or pure_pvp_round) else 0)
                )
                p_lk = (
                    int(p.get("pvp_longest_kill_m", 0) or 0)
                    if pvp_only
                    else int(p.get("longest_kill_m", 0) or 0)
                )
                p_lhs = (
                    int(p.get("pvp_longest_hs_m", 0) or 0)
                    if pvp_only
                    else int(p.get("longest_hs_m", 0) or 0)
                )

                if p_lk > 0 and pkey != lk_recorded_player:
                    buckets["longest_kill"].append(
                        {
                            **base_ctx,
                            "player_name": pname,
                            "value": p_lk,
                            "sort_key": (p_lk, rep_id),
                            "detail": {},
                        }
                    )
                if p_lhs > 0 and pkey != lhs_recorded_player:
                    buckets["longest_headshot"].append(
                        {
                            **base_ctx,
                            "player_name": pname,
                            "value": p_lhs,
                            "sort_key": (p_lhs, rep_id),
                            "detail": {},
                        }
                    )
                if mk >= 2:
                    buckets["multi_kill"].append(
                        {
                            **base_ctx,
                            "player_name": pname,
                            "value": mk,
                            "sort_key": (mk, kills, rep_id),
                            "detail": {},
                        }
                    )
                if streak >= 3:
                    buckets["killstreak"].append(
                        {
                            **base_ctx,
                            "player_name": pname,
                            "value": streak,
                            "sort_key": (streak, kills, rep_id),
                            "detail": {},
                        }
                    )
                if headshots >= 1:
                    buckets["most_headshots"].append(
                        {
                            **base_ctx,
                            "player_name": pname,
                            "value": headshots,
                            "sort_key": (headshots, kills, rep_id),
                            "detail": {"kills": kills},
                        }
                    )
                if melee >= 1:
                    buckets["melee_kills"].append(
                        {
                            **base_ctx,
                            "player_name": pname,
                            "value": melee,
                            "sort_key": (melee, kills, rep_id),
                            "detail": {},
                        }
                    )
                if score > 0 and (not pvp_only or pure_pvp_round or kills > 0):
                    buckets["highest_score"].append(
                        {
                            **base_ctx,
                            "player_name": pname,
                            "value": score,
                            "sort_key": (score, kills, rep_id),
                            "detail": {"kills": kills, "deaths": deaths},
                        }
                    )
                if kills > 0:
                    buckets["most_kills"].append(
                        {
                            **base_ctx,
                            "player_name": pname,
                            "value": kills,
                            "sort_key": (kills, score, rep_id),
                            "detail": {"deaths": deaths, "score": score},
                        }
                    )
                min_kd_kills = 5 if pvp_only else 10
                if kills >= min_kd_kills:
                    kd = round(kills / max(1, deaths), 2)
                    buckets["best_kd"].append(
                        {
                            **base_ctx,
                            "player_name": pname,
                            "value": kd,
                            "sort_key": (kd, kills, score, rep_id),
                            "detail": {"kills": kills, "deaths": deaths},
                        }
                    )
                if v_kills > 0:
                    raw_v = str(
                        (p.get("pvp_top_vehicle_name") if pvp_only else p.get("top_vehicle_name"))
                        or p.get("top_vehicle_name")
                        or ""
                    ).strip()
                    _, norm_v, _ = normalize_weapon(raw_v) if raw_v else ("", "", "")
                    buckets["vehicle_ace"].append(
                        {
                            **base_ctx,
                            "player_name": pname,
                            "value": v_kills,
                            "sort_key": (v_kills, score, rep_id),
                            "detail": {"vehicle_name": norm_v or raw_v},
                        }
                    )
                if av_kills > 0:
                    buckets["anti_vehicle"].append(
                        {
                            **base_ctx,
                            "player_name": pname,
                            "value": av_kills,
                            "sort_key": (av_kills, score, rep_id),
                            "detail": {},
                        }
                    )
                if expl > 0:
                    buckets["explosives"].append(
                        {
                            **base_ctx,
                            "player_name": pname,
                            "value": expl,
                            "sort_key": (expl, score, rep_id),
                            "detail": {},
                        }
                    )
                if roadkills > 0:
                    buckets["roadkills"].append(
                        {
                            **base_ctx,
                            "player_name": pname,
                            "value": roadkills,
                            "sort_key": (roadkills, score, rep_id),
                            "detail": {},
                        }
                    )
                if revives > 0:
                    buckets["revives"].append(
                        {
                            **base_ctx,
                            "player_name": pname,
                            "value": revives,
                            "sort_key": (revives, score, rep_id),
                            "detail": {},
                        }
                    )

        record_defs: list[tuple[str, str, str, bool]] = [
            # (record_id, group, unit, dedupe_by_player)
            ("longest_kill", "precision", "m", True),
            ("longest_headshot", "precision", "m", True),
            ("multi_kill", "precision", "x", True),
            ("killstreak", "precision", "kills", True),
            ("most_headshots", "precision", "hs", True),
            ("melee_kills", "precision", "tags", True),
            ("nemesis", "precision", "kills", True),
            ("highest_score", "performance", "pts", True),
            ("most_kills", "performance", "kills", True),
            ("best_kd", "performance", "kd", True),
            ("vehicle_ace", "vehicles_support", "kills", True),
            ("anti_vehicle", "vehicles_support", "kills", True),
            ("explosives", "vehicles_support", "kills", True),
            ("roadkills", "vehicles_support", "kills", True),
            ("revives", "vehicles_support", "revives", True),
            ("longest_match", "matches", "s", False),
            ("closest_match", "matches", "tickets", False),
        ]

        records: list[dict[str, Any]] = []
        for rec_id, group, unit, dedupe_player in record_defs:
            cands = buckets.get(rec_id, [])
            if not cands:
                continue
            cands.sort(key=lambda x: x["sort_key"], reverse=True)
            picked: list[dict[str, Any]] = []
            seen_players: set[str] = set()
            for item in cands:
                pkey = str(item.get("player_name") or "").strip().lower()
                if dedupe_player and pkey:
                    if pkey in seen_players:
                        continue
                    seen_players.add(pkey)
                clean_item = {
                    "player_name": item["player_name"],
                    "country_code": countries.get(pkey, "") if pkey else "",
                    "value": item["value"],
                    "detail": item["detail"],
                    "report_id": item["report_id"],
                    "created_at": item["created_at"],
                    "map_id": item["map_id"],
                    "map_name": item["map_name"],
                    "gamemode": item["gamemode"],
                    "gamemode_label": item["gamemode_label"],
                }
                picked.append(clean_item)
                if len(picked) >= safe_top:
                    break

            if picked:
                records.append(
                    {
                        "id": rec_id,
                        "group": group,
                        "unit": unit,
                        "holder": picked[0],
                        "runners_up": picked[1:],
                    }
                )

        if rivalry_rows:
            r_entries = [
                {
                    "player_name": str(r["killer_name"]),
                    "country_code": countries.get(str(r["killer_name"]).strip().lower(), ""),
                    "value": int(r["kills"]),
                    "detail": {"victim": str(r["victim_name"])},
                    "report_id": None,
                    "created_at": "",
                    "map_id": "",
                    "map_name": "",
                    "gamemode": "",
                    "gamemode_label": "",
                }
                for r in rivalry_rows
            ]
            records.append(
                {
                    "id": "all_time_rivalry",
                    "group": "matches",
                    "unit": "kills",
                    "holder": r_entries[0],
                    "runners_up": r_entries[1:],
                }
            )

        return {
            "mode": "pvp" if pvp_only else "all",
            "month": clean_month if is_month_filter else None,
            "available_months": available_months,
            "total_reports_analyzed": len(rows),
            "records": records,
        }
