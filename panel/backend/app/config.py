"""Application configuration loaded from environment variables."""

from __future__ import annotations

from dataclasses import dataclass
import os
import secrets


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        return int(raw)
    except ValueError:
        return default


def _env_float(name: str, default: float) -> float:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        return float(raw)
    except ValueError:
        return default


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name, "").strip().lower()
    if not raw:
        return default
    return raw in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    # RCON connection (internal network only)
    rcon_host: str
    rcon_port: int
    rcon_password: str
    rcon_timeout: float

    # Public server display metadata
    server_title: str
    server_subtitle: str
    server_join_address: str
    server_tickrate: str
    server_vu_version: str
    server_mods: tuple[str, ...]
    server_rules: tuple[str, ...]
    footer_text: str
    default_locale: str
    bot_prefixes: tuple[str, ...]
    bot_difficulty: str

    # Admin authentication
    admin_username: str
    admin_password: str
    session_secret: str
    session_ttl_seconds: int
    cookie_secure: bool

    # Storage & polling
    db_path: str
    startup_txt_path: str
    pelican_url: str
    pelican_api_key: str
    pelican_server_id: str
    poll_interval_seconds: int
    rank_flush_interval_seconds: int
    static_dir: str
    ranking_timezone: str = "UTC"
    discord_bot_token: str = ""


def _normalize_locale(raw: str) -> str:
    val = raw.strip().lower()
    if val in {"pt", "pt-br", "pt_br"}:
        return "pt-BR"
    return "en"


def load_settings() -> Settings:
    prefixes_raw = os.getenv("BOT_PREFIXES", "BOT_,[BOT]")
    prefixes = tuple(p.strip().lower() for p in prefixes_raw.split(",") if p.strip())

    mods_raw = os.getenv("SERVER_MODS", "gameAdmin,BetterIngameAdmin,fun-bots")
    mods = tuple(m.strip() for m in mods_raw.split(",") if m.strip())

    rules_raw = os.getenv("SERVER_RULES", "")
    rules = tuple(r.strip() for r in rules_raw.split("|") if r.strip())

    session_secret = os.getenv("SESSION_SECRET", "").strip()
    if not session_secret:
        session_secret = secrets.token_hex(32)

    return Settings(
        rcon_host=os.getenv("RCON_HOST", "127.0.0.1"),
        rcon_port=_env_int("RCON_PORT", 47200),
        rcon_password=os.getenv("RCON_PASSWORD", ""),
        rcon_timeout=_env_float("RCON_TIMEOUT", 4.0),
        server_title=os.getenv("SERVER_TITLE", "BF3 VU SERVER"),
        server_subtitle=os.getenv(
            "SERVER_SUBTITLE",
            "VENICE UNLEASHED · DEDICATED SERVER 60Hz",
        ),
        server_join_address=os.getenv("SERVER_JOIN_ADDRESS", "bf3.example.org:7948"),
        server_tickrate=os.getenv("SERVER_TICKRATE", "60Hz"),
        server_vu_version=os.getenv("SERVER_VU_VERSION", "VU"),
        server_mods=mods,
        server_rules=rules,
        footer_text=os.getenv("FOOTER_TEXT", "").strip(),
        default_locale=_normalize_locale(os.getenv("DEFAULT_LOCALE", "en")),
        bot_prefixes=prefixes or ("bot_",),
        bot_difficulty=os.getenv("BOT_DIFFICULTY", "Medium"),
        admin_username=os.getenv("ADMIN_USERNAME", "admin"),
        admin_password=os.getenv("ADMIN_PASSWORD", ""),
        session_secret=session_secret,
        session_ttl_seconds=_env_int("SESSION_TTL_SECONDS", 43200),
        cookie_secure=_env_bool("COOKIE_SECURE", False),
        db_path=os.getenv("DB_PATH", "/data/bf3panel.db"),
        startup_txt_path=os.getenv("STARTUP_TXT_PATH", "").strip(),
        pelican_url=os.getenv("PELICAN_URL", "").strip().rstrip("/"),
        pelican_api_key=os.getenv("PELICAN_API_KEY", "").strip(),
        pelican_server_id=os.getenv("PELICAN_SERVER_ID", "").strip(),
        poll_interval_seconds=max(3, _env_int("POLL_INTERVAL_SECONDS", 5)),
        rank_flush_interval_seconds=max(30, _env_int("RANK_FLUSH_INTERVAL_SECONDS", 300)),
        static_dir=os.getenv("STATIC_DIR", "/app/static"),
        ranking_timezone=(
            os.getenv("RANKING_TIMEZONE", "").strip()
            or os.getenv("TZ", "").strip()
            or "UTC"
        ),
        discord_bot_token=os.getenv("DISCORD_BOT_TOKEN", "").strip(),
    )
