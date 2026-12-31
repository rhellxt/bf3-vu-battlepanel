from pathlib import Path

from app.collector import ServerCollector
from app.config import Settings
from app.db import RankingStore
from app.geoip import GeoIpResolver, extract_ip, is_private_or_local_ip
from app.rcon import parse_player_ips, parse_players


def test_extract_ip_and_private_detection() -> None:
    assert extract_ip("192.168.3.10:3659") == "192.168.3.10"
    assert extract_ip("200.147.35.149:3659") == "200.147.35.149"
    assert extract_ip("187.11.22.33") == "187.11.22.33"
    assert extract_ip("::ffff:192.168.3.10") == "192.168.3.10"
    assert extract_ip("[::ffff:200.147.35.149]:3659") == "200.147.35.149"
    assert extract_ip("not-an-ip") == ""
    assert is_private_or_local_ip("192.168.3.10") is True
    assert is_private_or_local_ip("172.28.0.2") is True
    assert is_private_or_local_ip("127.0.0.1") is True
    assert is_private_or_local_ip("200.147.35.149") is False


def test_parse_player_ips_separate_from_parse_players() -> None:
    words = [
        "OK",
        "4",
        "name",
        "guid",
        "teamId",
        "ip",
        "2",
        "rhellxt",
        "EA_1",
        "1",
        "192.168.3.50:3659",
        "vlocateli",
        "EA_2",
        "2",
        "200.147.35.149:3659",
    ]
    players = parse_players(words)
    assert all("ip" not in p for p in players)
    ips = parse_player_ips(words)
    assert ips == {
        "rhellxt": "192.168.3.50:3659",
        "vlocateli": "200.147.35.149:3659",
    }


def test_geoip_resolver_and_collector_country_flow(tmp_path: Path) -> None:
    calls: list[str | None] = []

    def fake_fetcher(ip_str: str | None) -> str:
        calls.append(ip_str)
        if ip_str is None:
            return "BR"
        if ip_str.startswith("200."):
            return "BR"
        if ip_str.startswith("8."):
            return "US"
        return ""

    resolver = GeoIpResolver(fetcher=fake_fetcher)
    assert resolver.resolve_sync("192.168.3.50:3659") == "BR"
    assert resolver.resolve_sync("192.168.3.99:3659") == "BR"  # cached server country
    assert resolver.resolve_sync("8.8.8.8:3659") == "US"
    assert calls == [None, "8.8.8.8"]

    store = RankingStore(str(tmp_path / "test.db"))
    settings = Settings(
        rcon_host="127.0.0.1",
        rcon_port=47200,
        rcon_password="secret",
        rcon_timeout=2.0,
        server_title="BF3 VU SERVER",
        server_subtitle="VENICE UNLEASHED",
        server_join_address="",
        server_tickrate="60Hz",
        server_vu_version="VU 1.0.0",
        server_mods=(),
        server_rules=(),
        footer_text="",
        default_locale="en",
        bot_prefixes=("bot_",),
        bot_difficulty="Medium",
        admin_username="admin",
        admin_password="secret",
        session_secret="test-secret",
        session_ttl_seconds=3600,
        cookie_secure=False,
        db_path=str(tmp_path / "test.db"),
        startup_txt_path="",
        pelican_url="",
        pelican_api_key="",
        pelican_server_id="",
        poll_interval_seconds=5,
        rank_flush_interval_seconds=60,
        static_dir="",
    )
    collector = ServerCollector(settings, store, rcon=None, geoip=resolver)  # type: ignore[arg-type]

    snap = collector.process_raw_snapshot(
        {
            "version": "1",
            "server": {
                "server_name": "Test",
                "player_count": 2,
                "max_players": 32,
                "gamemode": "ConquestLarge0",
                "gamemode_label": "Conquest Large",
                "map_id": "MP_001",
                "map_name": "Grand Bazaar",
                "rounds_played": 0,
                "rounds_total": 1,
                "us_tickets": 250,
                "ru_tickets": 250,
                "team_scores": [250, 250],
                "target_score": 250,
                "online_state": "Online",
                "ranked": True,
                "punkbuster": False,
                "has_password": False,
                "uptime_seconds": 100,
                "round_time_seconds": 60,
            },
            "players": [
                {
                    "name": "rhellxt",
                    "guid": "EA_1",
                    "team_id": 1,
                    "squad_id": 1,
                    "squad_name": "Alpha",
                    "kills": 5,
                    "deaths": 1,
                    "score": 1000,
                    "rank": 10,
                    "ping": 5,
                    "spectator": False,
                },
                {
                    "name": "GuestUS",
                    "guid": "EA_2",
                    "team_id": 2,
                    "squad_id": 1,
                    "squad_name": "Alpha",
                    "kills": 2,
                    "deaths": 3,
                    "score": 400,
                    "rank": 5,
                    "ping": 120,
                    "spectator": False,
                },
            ],
            "player_ips": {
                "rhellxt": "192.168.3.50:3659",
                "guestus": "8.8.8.8:3659",
            },
            "map_list": [],
        }
    )

    assert snap["players"]["us"][0]["country_code"] == "BR"
    assert snap["players"]["ru"][0]["country_code"] == "US"
    assert "ip" not in snap["players"]["us"][0]
    assert "player_ips" not in snap

    # Persisted to SQLite and surfaced in rankings & player profile
    from app.db import current_month_key
    store.add_player_delta(current_month_key(), "rhellxt", "rhellxt", 5, 1, 1000, 60)
    rankings = store.get_monthly_rankings()
    assert rankings[0]["country_code"] == "BR"
    profile = store.get_player_profile("rhellxt")
    assert profile["country_code"] == "BR"
