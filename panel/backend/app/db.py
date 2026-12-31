"""SQLite persistence for monthly player rankings and admin audit logs."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import json
import os
import sqlite3
import threading
from typing import Any

from .weapons_catalog import normalize_weapon


def current_month_key(now: datetime | None = None) -> str:
    dt = now or datetime.now(timezone.utc)
    return dt.strftime("%Y-%m")


class RankingStore:
    def __init__(self, db_path: str) -> None:
        self._db_path = db_path
        self._lock = threading.Lock()
        parent = os.path.dirname(os.path.abspath(db_path))
        if parent:
            os.makedirs(parent, exist_ok=True)
        self._init_schema()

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
                    best_killstreak INTEGER NOT NULL DEFAULT 0,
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
                    collected_at TEXT NOT NULL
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
            self._migrate_weapon_ids(conn)

    @staticmethod
    def _migrate_weapon_ids(conn: sqlite3.Connection) -> None:
        """Idempotently normalize legacy/alias weapon_id rows in player_weapon_stats."""
        rows = conn.execute(
            """
            SELECT player_key, player_name, weapon_id, kills, headshots, bot_kills, last_used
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
                    player_key, player_name, weapon_id, kills, headshots, bot_kills, last_used
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(player_key, weapon_id) DO UPDATE SET
                    player_name = excluded.player_name,
                    kills = kills + excluded.kills,
                    headshots = headshots + excluded.headshots,
                    bot_kills = bot_kills + excluded.bot_kills,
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
                    player_key,
                    player_name,
                    max(0, kills_delta),
                    max(0, deaths_delta),
                    max(0, score_delta),
                    max(0, play_seconds_delta),
                    max(0, wins_delta),
                    now_iso,
                ),
            )

    def get_monthly_rankings(self, month: str | None = None, limit: int = 25) -> list[dict[str, Any]]:
        target = month or current_month_key()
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
        current = current_month_key()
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
        current = current_month_key()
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
    ) -> dict[str, Any]:
        """Record a Frostbite player.onKill event into combat profile, weapon stats, and rivalries."""
        now_iso = datetime.now(timezone.utc).isoformat()
        weapon_id, weapon_name, weapon_cat = normalize_weapon(raw_weapon)
        is_suicide = not killer_name or killer_name.lower() == victim_name.lower()
        is_melee = weapon_cat == "Melee"

        with self._lock, self._connect() as conn:
            # Record killer stats (humans only, excluding suicides)
            if killer_name and not killer_is_bot and not is_suicide:
                k_key = killer_name.strip().lower()
                human_kill_inc = 0 if victim_is_bot else 1
                bot_kill_inc = 1 if victim_is_bot else 0
                hs_inc = 1 if (headshot and not victim_is_bot) else 0
                melee_inc = 1 if (is_melee and not victim_is_bot) else 0

                conn.execute(
                    """
                    INSERT INTO player_combat_profile (
                        player_key, player_name, kills, deaths, headshots,
                        bot_kills, best_killstreak, melee_kills, last_seen
                    )
                    VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?)
                    ON CONFLICT(player_key) DO UPDATE SET
                        player_name = excluded.player_name,
                        kills = kills + excluded.kills,
                        headshots = headshots + excluded.headshots,
                        bot_kills = bot_kills + excluded.bot_kills,
                        best_killstreak = MAX(best_killstreak, excluded.best_killstreak),
                        melee_kills = melee_kills + excluded.melee_kills,
                        last_seen = excluded.last_seen
                    """,
                    (
                        k_key,
                        killer_name,
                        human_kill_inc,
                        hs_inc,
                        bot_kill_inc,
                        max(0, killer_streak),
                        melee_inc,
                        now_iso,
                    ),
                )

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
                    (
                        k_key,
                        killer_name,
                        weapon_id,
                        human_kill_inc,
                        hs_inc,
                        bot_kill_inc,
                        now_iso,
                    ),
                )

                # Human-vs-human rivalry & monthly PvP kills tracking
                if victim_name and not victim_is_bot:
                    v_key = victim_name.strip().lower()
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
                    if is_melee:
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
                    month = current_month_key()
                    cur = conn.execute(
                        """
                        UPDATE monthly_stats
                        SET pvp_kills = pvp_kills + 1, last_seen = ?
                        WHERE month = ? AND lower(player_name) = ?
                        """,
                        (now_iso, month, k_key),
                    )
                    if cur.rowcount == 0:
                        conn.execute(
                            """
                            INSERT INTO monthly_stats (
                                month, player_key, player_name, kills, deaths,
                                pvp_kills, pvp_deaths, score, play_seconds, wins, last_seen
                            )
                            VALUES (?, ?, ?, 0, 0, 1, 0, 0, 0, 0, ?)
                            ON CONFLICT(month, player_key) DO UPDATE SET
                                pvp_kills = pvp_kills + 1,
                                last_seen = excluded.last_seen
                            """,
                            (month, k_key, killer_name, now_iso),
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
                month = current_month_key()
                cur = conn.execute(
                    """
                    UPDATE monthly_stats
                    SET pvp_deaths = pvp_deaths + 1, last_seen = ?
                    WHERE month = ? AND lower(player_name) = ?
                    """,
                    (now_iso, month, v_key),
                )
                if cur.rowcount == 0:
                    conn.execute(
                        """
                        INSERT INTO monthly_stats (
                            month, player_key, player_name, kills, deaths,
                            pvp_kills, pvp_deaths, score, play_seconds, wins, last_seen
                        )
                        VALUES (?, ?, ?, 0, 0, 0, 1, 0, 0, 0, ?)
                        ON CONFLICT(month, player_key) DO UPDATE SET
                            pvp_deaths = pvp_deaths + 1,
                            last_seen = excluded.last_seen
                        """,
                        (month, v_key, victim_name, now_iso),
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
        target_month = month or current_month_key()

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

            weapon_rows = conn.execute(
                """
                SELECT weapon_id, kills, headshots, bot_kills, last_used
                FROM player_weapon_stats
                WHERE player_key = ?
                ORDER BY (kills + bot_kills) DESC, kills DESC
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

            dogtag_rows = conn.execute(
                """
                SELECT id, victim_name, weapon_id, weapon_name, map_id, map_name, collected_at
                FROM player_dogtags
                WHERE killer_key = ?
                ORDER BY id DESC
                LIMIT 100
                """,
                (key,),
            ).fetchall()

            country_row = conn.execute(
                "SELECT country_code FROM player_countries WHERE player_key = ?",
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
        best_streak = int(combat["best_killstreak"]) if combat else 0
        melee_kills = int(combat["melee_kills"]) if combat else 0

        kd = round(kills / max(1, deaths), 2) if (kills or deaths) else 0.0
        hs_pct = round((headshots / kills) * 100.0, 1) if kills > 0 else 0.0

        weapons_merged: dict[str, dict[str, Any]] = {}
        for w in weapon_rows:
            wid, wname, wcat = normalize_weapon(w["weapon_id"])
            wk = int(w["kills"])
            whs = int(w["headshots"])
            wbot = int(w["bot_kills"])
            bucket = weapons_merged.get(wid)
            if bucket is None:
                weapons_merged[wid] = {
                    "weapon_id": wid,
                    "weapon_name": wname,
                    "category": wcat,
                    "kills": wk,
                    "headshots": whs,
                    "bot_kills": wbot,
                    "last_used": w["last_used"],
                }
            else:
                bucket["kills"] += wk
                bucket["headshots"] += whs
                bucket["bot_kills"] += wbot
                if str(w["last_used"]) > str(bucket["last_used"]):
                    bucket["last_used"] = w["last_used"]

        weapons: list[dict[str, Any]] = []
        for bucket in sorted(
            weapons_merged.values(),
            key=lambda x: (-(x["kills"] + x["bot_kills"]), -x["kills"], x["weapon_name"]),
        ):
            wk = bucket["kills"]
            whs = bucket["headshots"]
            bucket["headshot_pct"] = round((whs / wk) * 100.0, 1) if wk > 0 else 0.0
            weapons.append(bucket)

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

        return {
            "player_name": display_name,
            "country_code": str(country_row["country_code"] or "") if country_row else "",
            "has_combat_data": combat is not None,
            "combat": {
                "kills": kills,
                "deaths": deaths,
                "kd": kd,
                "headshots": headshots,
                "headshot_pct": hs_pct,
                "bot_kills": bot_kills,
                "best_killstreak": best_streak,
                "melee_kills": melee_kills,
                "last_seen": combat["last_seen"] if combat else None,
            },
            "monthly": monthly_data,
            "weapons": weapons,
            "dogtags": [
                {
                    "id": int(r["id"]),
                    "victim_name": r["victim_name"],
                    "weapon_id": r["weapon_id"],
                    "weapon_name": r["weapon_name"],
                    "map_id": r["map_id"],
                    "map_name": r["map_name"],
                    "collected_at": r["collected_at"],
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
                month = current_month_key()
                cur = conn.execute("DELETE FROM monthly_stats WHERE month = ?", (month,))
                deleted["monthly_stats"] = max(0, int(cur.rowcount))
            else:
                for table in (
                    "monthly_stats",
                    "player_combat_profile",
                    "player_weapon_stats",
                    "player_rivalries",
                    "player_dogtags",
                    "battle_reports",
                ):
                    cur = conn.execute(f"DELETE FROM {table}")
                    deleted[table] = max(0, int(cur.rowcount))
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

        # Top maps by activity (count distinct map runs as plays)
        map_agg: dict[str, dict[str, Any]] = {}
        prev_mid: str | None = None
        for p in raw_points:
            mid = p["map_id"] or p["map_name"]
            if not mid:
                continue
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

        return {
            "hours": clamped_hours,
            "total_samples": len(raw_points),
            "peak_humans": peak_humans,
            "avg_humans": avg_humans,
            "points": points,
            "top_maps": top_maps,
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
        prof_a = self.get_player_profile(player_a, month=month)
        prof_b = self.get_player_profile(player_b, month=month)
        name_a = str(prof_a.get("player_name") or player_a).strip().lower()
        name_b = str(prof_b.get("player_name") or player_b).strip().lower()

        a_kills_b = 0
        b_kills_a = 0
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
            a_kills_b = int(row_ab["c"]) if row_ab else 0
            b_kills_a = int(row_ba["c"]) if row_ba else 0

        return {
            "player_a": prof_a,
            "player_b": prof_b,
            "head_to_head": {
                "a_kills_b": a_kills_b,
                "b_kills_a": b_kills_a,
                "total": a_kills_b + b_kills_a,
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
