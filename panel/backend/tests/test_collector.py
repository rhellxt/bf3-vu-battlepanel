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


def test_monthly_stats_migrates_and_merges_guid_duplicates(tmp_path: Path) -> None:
    import sqlite3

    db_file = tmp_path / "legacy.db"
    store = RankingStore(str(db_file))

    # Simulate legacy name-keyed row + GUID-keyed duplicate for the same player in the same month
    with sqlite3.connect(str(db_file)) as conn:
        conn.execute(
            """
            INSERT INTO monthly_stats (
                month, player_key, player_name, kills, deaths, pvp_kills, pvp_deaths,
                score, play_seconds, wins, last_seen
            ) VALUES
                ('2026-12', 'rhellxt', 'rhellxt', 633, 168, 38, 41, 136545, 20206, 22, '2026-12-31T13:01:26+00:00'),
                ('2026-12', '9a392a67ee7f465b9f9155da561c40a7', 'rhellxt', 90, 18, 0, 1, 16206, 1774, 2, '2026-12-31T13:06:57+00:00'),
                ('2026-12', 'ad0904fdd85d4d78b084a20b94c0b2ee', 'asighofrelief', 127, 6, 0, 0, 26727, 2311, 1, '2026-12-31T12:00:00+00:00')
            """
        )

    # Re-initializing RankingStore runs the idempotent migration
    store2 = RankingStore(str(db_file))
    rankings = store2.get_monthly_rankings(month="2026-12", limit=10)
    assert len(rankings) == 2

    by_name = {r["name"]: r for r in rankings}
    assert by_name["rhellxt"]["kills"] == 723
    assert by_name["rhellxt"]["deaths"] == 186
    assert by_name["rhellxt"]["pvp_kills"] == 38
    assert by_name["rhellxt"]["pvp_deaths"] == 42
    assert by_name["rhellxt"]["score"] == 152751
    assert by_name["rhellxt"]["play_seconds"] == 21980
    assert by_name["rhellxt"]["wins"] == 24
    assert by_name["asighofrelief"]["score"] == 26727

    # Subsequent PvP kill event and collector delta must never duplicate
    store2.record_kill_event(
        killer_name="asighofrelief",
        victim_name="rhellxt",
        raw_weapon="M16A4",
        headshot=True,
        killer_is_bot=False,
        victim_is_bot=False,
    )
    store2.add_player_delta(
        month="2026-12",
        player_key="9a392a67ee7f465b9f9155da561c40a7",
        player_name="rhellxt",
        kills_delta=1,
        deaths_delta=0,
        score_delta=100,
        play_seconds_delta=5,
        wins_delta=0,
    )
    rankings_after = store2.get_monthly_rankings(month="2026-12", limit=10)
    assert len(rankings_after) == 2
    by_name_after = {r["name"]: r for r in rankings_after}
    assert by_name_after["rhellxt"]["kills"] == 724
    assert by_name_after["rhellxt"]["score"] == 152851


def test_current_month_key_respects_ranking_timezone(monkeypatch, tmp_path) -> None:
    from datetime import datetime, timezone
    from app.config import load_settings
    from app.db import current_month_key, resolve_ranking_timezone

    # 2027-01-01 00:00:00 UTC == 2026-12-31 21:00:00 America/Sao_Paulo
    utc_midnight = datetime(2027, 1, 1, 0, 0, 0, tzinfo=timezone.utc)
    # 2027-01-01 02:59:59 UTC == 2026-12-31 23:59:59 America/Sao_Paulo
    sp_before_midnight = datetime(2027, 1, 1, 2, 59, 59, tzinfo=timezone.utc)
    # 2027-01-01 03:00:00 UTC == 2027-01-01 00:00:00 America/Sao_Paulo
    sp_midnight = datetime(2027, 1, 1, 3, 0, 0, tzinfo=timezone.utc)

    assert current_month_key(utc_midnight, tz="UTC") == "2027-01"
    assert current_month_key(utc_midnight, tz="America/Sao_Paulo") == "2026-12"
    assert current_month_key(sp_before_midnight, tz="America/Sao_Paulo") == "2026-12"
    assert current_month_key(sp_midnight, tz="America/Sao_Paulo") == "2027-01"

    # Environment variable precedence: RANKING_TIMEZONE > TZ > UTC
    monkeypatch.delenv("RANKING_TIMEZONE", raising=False)
    monkeypatch.setenv("TZ", "America/Sao_Paulo")
    assert current_month_key(utc_midnight) == "2026-12"
    assert load_settings().ranking_timezone == "America/Sao_Paulo"

    monkeypatch.setenv("RANKING_TIMEZONE", "UTC")
    assert current_month_key(utc_midnight) == "2027-01"
    assert load_settings().ranking_timezone == "UTC"

    # Invalid timezone degrades gracefully to UTC
    assert resolve_ranking_timezone("Invalid/Timezone_Name") == timezone.utc
    assert current_month_key(utc_midnight, tz="Invalid/Timezone_Name") == "2027-01"

    # RankingStore uses its configured ranking_timezone
    store = RankingStore(str(tmp_path / "tz_rankings.db"), ranking_timezone="America/Sao_Paulo")
    assert store.current_month_key(utc_midnight) == "2026-12"
    assert store.current_month_key(sp_midnight) == "2027-01"
