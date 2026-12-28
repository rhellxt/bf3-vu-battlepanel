"""Unit tests for anti-bot filtering and monthly ranking accumulation."""

from __future__ import annotations

from pathlib import Path

from app.collector import ServerCollector, is_bot_player
from app.config import Settings
from app.db import RankingStore
from app.rcon import FrostbiteRconClient


def _make_settings(db_path: Path) -> Settings:
    return Settings(
        rcon_host="127.0.0.1",
        rcon_port=47200,
        rcon_password="secret",
        rcon_timeout=2.0,
        server_title="BF3 VU SERVER",
        server_subtitle="VENICE UNLEASHED",
        server_join_address="bf3.example.org:7948",
        server_tickrate="60Hz",
        server_vu_version="VU 1.0.0",
        server_mods=("gameAdmin", "fun-bots"),
        server_rules=(),
        footer_text="",
        default_locale="en",
        bot_prefixes=("bot_", "[bot]"),
        bot_difficulty="Medium",
        admin_username="admin",
        admin_password="secret",
        session_secret="session-secret",
        session_ttl_seconds=3600,
        cookie_secure=False,
        db_path=str(db_path),
        startup_txt_path="",
        pelican_url="",
        pelican_api_key="",
        pelican_server_id="",
        poll_interval_seconds=5,
        rank_flush_interval_seconds=300,
        static_dir="",
    )


def test_bot_detection() -> None:
    assert is_bot_player({"name": "BOT_Isaac", "guid": "EA_1"}, ("bot_",)) is True
    assert is_bot_player({"name": "Player1", "guid": "BOT_0001"}, ("bot_",)) is True
    assert is_bot_player({"name": "AlphaPlayer", "guid": "EA_12345"}, ("bot_",)) is False


def test_collector_separates_bots_and_accumulates_human_deltas(tmp_path: Path) -> None:
    cfg = _make_settings(tmp_path / "test.db")
    store = RankingStore(cfg.db_path)
    collector = ServerCollector(cfg, store, FrostbiteRconClient("127.0.0.1", 47200, "secret"))

    raw1 = {
        "server": {
            "server_name": "BF3 VU 60Hz Server",
            "map_id": "MP_007",
            "map_name": "Caspian Border",
            "gamemode": "ConquestLarge0",
            "gamemode_label": "Conquest Large",
            "rounds_played": 0,
            "rounds_total": 1,
            "us_tickets": 150,
            "ru_tickets": 10,
            "uptime_seconds": 500,
            "round_time_seconds": 300,
            "max_players": 32,
            "player_count": 2,
        },
        "current_map_index": 2,
        "next_map_index": 3,
        "map_list": [],
        "players": [
            {"name": "AlphaPlayer", "guid": "EA_1", "team_id": 1, "squad_id": 1, "squad_name": "Squad Alpha", "kills": 5, "deaths": 1, "score": 1000, "rank": 50, "ping": 12, "spectator": False},
            {"name": "BOT_Isaac", "guid": "BOT_1", "team_id": 2, "squad_id": 0, "squad_name": "Sem Esquadrão", "kills": 3, "deaths": 4, "score": 400, "rank": 1, "ping": 0, "spectator": False},
        ],
    }

    snap1 = collector.process_raw_snapshot(raw1, rcon_ms=8)
    assert snap1["players"]["total_humans"] == 1
    assert snap1["bots"]["count"] == 1
    assert snap1["bots"]["names"] == ["BOT_Isaac"]

    # Second poll with +3 kills, +500 score on same round
    raw2 = {
        **raw1,
        "server": {**raw1["server"], "round_time_seconds": 310},
        "players": [
            {**raw1["players"][0], "kills": 8, "deaths": 2, "score": 1500},
            raw1["players"][1],
        ],
    }
    collector.process_raw_snapshot(raw2, rcon_ms=8)

    rankings = store.get_monthly_rankings()
    assert len(rankings) == 1
    assert rankings[0]["name"] == "AlphaPlayer"
    assert rankings[0]["kills"] == 8
    assert rankings[0]["deaths"] == 2
    assert rankings[0]["score"] == 1500
