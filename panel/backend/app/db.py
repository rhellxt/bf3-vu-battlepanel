"""SQLite persistence for monthly player rankings and admin audit logs."""

from __future__ import annotations

from datetime import datetime, timezone
import json
import os
import sqlite3
import threading
from typing import Any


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
                """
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
                SELECT player_key, player_name, kills, deaths, score, play_seconds, wins, last_seen
                FROM monthly_stats
                WHERE month = ?
                ORDER BY score DESC, kills DESC, player_name ASC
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
                    "kills": row["kills"],
                    "deaths": row["deaths"],
                    "score": row["score"],
                    "spm": spm,
                    "wins": row["wins"],
                    "play_seconds": row["play_seconds"],
                    "last_seen": row["last_seen"],
                }
            )
        return result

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
