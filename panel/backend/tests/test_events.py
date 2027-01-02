"""Unit tests for Battlelog-style RCON kill event telemetry and weapon stats."""

from __future__ import annotations

from pathlib import Path

from app.config import Settings
from app.db import RankingStore
from app.event_listener import RconEventListener
from app.weapons_catalog import normalize_weapon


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
        server_mods=("fun-bots",),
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


def test_weapon_normalization() -> None:
    assert normalize_weapon("Weapons/M16A4/M16A4") == ("M16A4", "M16A3 / M16A4", "Assault Rifle")
    assert normalize_weapon("AEK-971") == ("AEK971", "AEK-971", "Assault Rifle")
    assert normalize_weapon("Weapons/Knife/Knife") == ("Knife", "Combat Knife", "Melee")
    assert normalize_weapon("Gameplay/Vehicles/M1Abrams/M1Abrams") == ("M1Abrams", "M1 Abrams", "Vehicle")
    # Previously unclassified Frostbite / Procon / VU variants
    assert normalize_weapon("Model98B") == ("M98B", "M98B", "Sniper Rifle")
    assert normalize_weapon("Weapons/Model98B/U_M98B") == ("M98B", "M98B", "Sniper Rifle")
    assert normalize_weapon("Taurus .44") == ("Taurus44", ".44 Magnum", "Sidearm")
    assert normalize_weapon("870MCS") == ("870", "870MCS", "Shotgun")
    assert normalize_weapon("M15 AT Mine") == ("M15", "M15 AT Mine", "Explosive")
    assert normalize_weapon("SoldierCollision") == ("RoadKill", "Roadkill", "Vehicle")
    assert normalize_weapon("Weapons/MagpulPDR/U_MagpulPDR") == ("PDW-R", "PDW-R", "PDW")
    assert normalize_weapon("Weapons/XP2_HK417/U_HK417") == ("M417", "M417", "Sniper Rifle")
    assert normalize_weapon("Weapons/XP1_QBZ-95B/U_QBZ-95B") == ("QA95", "QBZ-95B", "Carbine")
    assert normalize_weapon("Weapons/XP2_MTAR/U_MTAR") == ("MTAR21", "MTAR-21", "Carbine")
    assert normalize_weapon("Weapons/SAIGA20K/U_Saiga_20k_Slug") == ("Saiga20K", "SAIGA 12K", "Shotgun")
    assert normalize_weapon("Weapons/Pecheneg/U_Peceheneg_Camo_ATACS") == ("Pecheneg", "PKP Pecheneg", "LMG")
    # Individualized BF3 vehicles & stationary weapons
    assert normalize_weapon("M1Abrams") == ("M1Abrams", "M1 Abrams", "Vehicle")
    assert normalize_weapon("T90") == ("T90", "T-90A", "Vehicle")
    assert normalize_weapon("AH1Z") == ("AH1Z", "AH-1Z Viper", "Vehicle")
    assert normalize_weapon("LAV25") == ("LAV25", "LAV-25", "Vehicle")
    assert normalize_weapon("F16") == ("F16", "F/A-18E Super Hornet", "Vehicle")
    assert normalize_weapon("9K22_Tunguska_M") == ("9K22_Tunguska_M", "9K22 Tunguska-M", "Vehicle")
    assert normalize_weapon("TOW2") == ("TOW2", "M220 TOW", "Stationary")


def test_kill_events_populate_profile_weapons_streaks_and_rivalries(tmp_path: Path) -> None:
    cfg = _make_settings(tmp_path / "events.db")
    store = RankingStore(cfg.db_path)
    listener = RconEventListener(cfg, store)

    # Alpha kills Bravo twice (1 HS with M16A4, 1 melee with Knife) and kills 1 bot
    listener.handle_event_words(["player.onKill", "Alpha", "Bravo", "Weapons/M16A4/M16A4", "true"])
    listener.handle_event_words(["player.onKill", "Alpha", "Bravo", "Weapons/Knife/Knife", "false"])
    listener.handle_event_words(["player.onKill", "Alpha", "BOT_Isaac", "Weapons/M16A4/M16A4", "false"])
    # Bravo kills Alpha once (breaks Alpha's streak of 2)
    listener.handle_event_words(["player.onKill", "Bravo", "Alpha", "Weapons/M98B/M98B", "true"])
    # Bot kills Alpha — must NOT increment Alpha's PvP deaths
    listener.handle_event_words(["player.onKill", "BOT_Isaac", "Alpha", "AEK-971", "false"])

    alpha = store.get_player_profile("Alpha")
    assert alpha["has_combat_data"] is True
    assert alpha["combat"]["kills"] == 2
    assert alpha["combat"]["deaths"] == 1
    assert alpha["combat"]["headshots"] == 1
    assert alpha["combat"]["headshot_pct"] == 50.0
    assert alpha["combat"]["bot_kills"] == 1
    assert alpha["combat"]["best_killstreak"] == 2
    assert alpha["combat"]["melee_kills"] == 1
    assert alpha["favorite_victim"] == {"name": "Bravo", "kills": 2}
    assert alpha["nemesis"] == {"name": "Bravo", "kills": 1}

    # Monthly ranking must track human-vs-human PvP kills/deaths separately from bot kills/deaths
    monthly = {r["name"]: r for r in store.get_monthly_rankings()}
    assert monthly["Alpha"]["pvp_kills"] == 2
    assert monthly["Alpha"]["pvp_deaths"] == 1
    assert monthly["Bravo"]["pvp_kills"] == 1
    assert monthly["Bravo"]["pvp_deaths"] == 2

    weapons_by_id = {w["weapon_id"]: w for w in alpha["weapons"]}
    assert weapons_by_id["M16A4"]["kills"] == 1
    assert weapons_by_id["M16A4"]["headshots"] == 1
    assert weapons_by_id["M16A4"]["bot_kills"] == 1
    assert weapons_by_id["Knife"]["kills"] == 1
    assert len(listener.get_killfeed()) == 5


def test_chat_events_and_ban_list_parser(tmp_path: Path) -> None:
    from app.rcon import parse_ban_list

    cfg = _make_settings(tmp_path / "chat.db")
    store = RankingStore(cfg.db_path)
    listener = RconEventListener(cfg, store)

    listener.handle_event_words(["player.onChat", "rhellxt", "GG galera!", "all"])
    listener.handle_event_words(["player.onChat", "Alpha", "Defend B!", "team", "1"])
    listener.handle_event_words(["player.onChat", "Server", "Welcome", "all"])

    chat = listener.get_chatfeed(limit=10)
    assert len(chat) == 3
    assert chat[0]["speaker"] == "Server"
    assert chat[0]["is_server"] is True
    assert chat[1]["scope"] == "us"
    assert chat[2]["message"] == "GG galera!"
    assert chat[2]["scope"] == "all"

    bans = parse_ban_list(
        [
            "OK",
            "name",
            "Cheater99",
            "perm",
            "0",
            "0",
            "Aimbot",
            "guid",
            "EA_ABCDEF",
            "seconds",
            "3600",
            "0",
            "Teamkilling",
        ]
    )
    assert len(bans) == 2
    assert bans[0] == {
        "id_type": "name",
        "id_value": "Cheater99",
        "ban_type": "perm",
        "seconds_left": 0,
        "rounds_left": 0,
        "reason": "Aimbot",
    }
    assert bans[1]["id_type"] == "guid"
    assert bans[1]["seconds_left"] == 3600


def test_dogtag_collection_records_victim_map_and_timestamp(tmp_path):
    db_file = tmp_path / "dogtags.db"
    store = RankingStore(str(db_file))
    settings = _make_settings(db_file)
    listener = RconEventListener(
        settings,
        store,
        snapshot_provider=lambda: {
            "server": {"map_id": "MP_Subway", "map_name": "Operation Metro"},
        },
    )

    # Human Melee takedown should record a dogtag with map and timestamp
    listener.handle_event_words(["player.onKill", "rhellxt", "Uisque", "Melee", "false"])
    # Regular knife slash kills (Combat Knife / ACB-90) should NOT record a dogtag
    listener.handle_event_words(["player.onKill", "rhellxt", "Uisque", "Weapons/Knife/Knife", "false"])
    listener.handle_event_words(["player.onKill", "rhellxt", "Uisque", "Weapons/Knife_RazorBlade/Knife_RazorBlade", "false"])
    # Bot Melee takedown should NOT record a dogtag
    listener.handle_event_words(["player.onKill", "rhellxt", "BOT_Alpha", "Melee", "false"])
    # Regular rifle kill should NOT record a dogtag
    listener.handle_event_words(["player.onKill", "rhellxt", "Uisque", "Weapons/AEK971/AEK971", "true"])

    profile = store.get_player_profile("rhellxt")
    assert profile["combat"]["melee_kills"] == 3
    assert profile["dogtag_count"] == 1
    assert len(profile["dogtags"]) == 1
    tag = profile["dogtags"][0]
    assert tag["victim_name"] == "Uisque"
    assert tag["weapon_id"] == "Melee"
    assert tag["weapon_name"] == "Melee / Dogtag"
    assert tag["map_id"] == "MP_Subway"
    assert tag["map_name"] == "Operation Metro"
    assert tag["collected_at"]
    assert tag["report_id"] is None

    # Saving a matching battle report links the dogtag to that report_id
    # Add a second Melee takedown on the same victim to verify grouped 2x counter
    listener.handle_event_words(["player.onKill", "rhellxt", "Uisque", "Melee", "false"])
    rep_id = store.save_battle_report(
        map_id="MP_Subway",
        map_name="Operation Metro",
        gamemode="ConquestSmall0",
        gamemode_label="Conquest Small",
        duration_seconds=600,
        winning_team=1,
        us_tickets=100,
        ru_tickets=0,
        human_count=2,
        bot_count=0,
        mvp_name="rhellxt",
        mvp_score=3000,
        telemetry_source="rcon",
        report_payload={"players": []},
    )
    linked_profile = store.get_player_profile("rhellxt")
    assert linked_profile["dogtag_count"] == 2
    assert linked_profile["dogtags"][0]["report_id"] == rep_id
    report_detail = store.get_battle_report(rep_id)
    assert report_detail is not None
    assert len(report_detail["dogtags_lost"]) == 1
    assert report_detail["dogtags_lost"][0]["victim_name"] == "Uisque"
    assert report_detail["dogtags_lost"][0]["killer_name"] == "rhellxt"
    assert report_detail["dogtags_lost"][0]["count"] == 2

    # Startup migration must purge any legacy non-Melee rows from player_dogtags
    with store._connect() as conn:
        conn.execute(
            """
            INSERT INTO player_dogtags (
                killer_key, killer_name, victim_key, victim_name,
                weapon_id, weapon_name, map_id, map_name, collected_at
            )
            VALUES ('rhellxt', 'rhellxt', 'uisque', 'Uisque', 'Knife_RazorBlade', 'ACB-90 Knife', 'MP_Subway', 'Operation Metro', '2026-12-31T00:00:00+00:00')
            """
        )
    reopened = RankingStore(str(db_file))
    assert reopened.get_player_profile("rhellxt")["dogtag_count"] == 2

    # Full stats reset must also clear player_dogtags
    deleted = reopened.reset_stats("all")
    assert deleted["player_dogtags"] == 2
    assert reopened.get_player_profile("rhellxt")["dogtags"] == []
    assert reopened.get_player_profile("rhellxt")["dogtag_count"] == 0


def test_player_first_seen_join_backfill_and_reset(tmp_path):
    db_file = tmp_path / "enlist.db"
    store = RankingStore(str(db_file))
    settings = _make_settings(db_file)
    listener = RconEventListener(settings, store)

    # Human join records first_seen; bot join is ignored
    listener.handle_event_words(["player.onJoin", "FelipeKashimir", "EA_12345"])
    listener.handle_event_words(["player.onJoin", "BOT_Alpha", ""])

    prof = store.get_player_profile("FelipeKashimir")
    assert prof["first_seen"] is not None
    assert prof["has_combat_data"] is False
    assert store.get_player_profile("BOT_Alpha")["first_seen"] is None

    # Earlier timestamp (e.g. from legacy battle report) wins during backfill
    older_ts = "2026-12-20T14:30:00+00:00"
    store.record_player_first_seen("FelipeKashimir", seen_at=older_ts)
    assert store.get_player_profile("FelipeKashimir")["first_seen"] == older_ts

    # Newer join must not overwrite the earlier enlistment date
    store.record_player_first_seen("FelipeKashimir", seen_at="2027-01-01T12:00:00+00:00")
    assert store.get_player_profile("FelipeKashimir")["first_seen"] == older_ts

    # Reset all stats clears player_first_seen
    deleted = store.reset_stats("all")
    assert deleted["player_first_seen"] >= 1
    assert store.get_player_profile("FelipeKashimir")["first_seen"] is None


def test_bot_headshots_and_overall_killstreak_tracking(tmp_path):
    db_file = tmp_path / "bot_hs_streak.db"
    store = RankingStore(str(db_file))
    settings = _make_settings(db_file)
    listener = RconEventListener(settings, store)

    # 1 PvP headshot + 3 bot kills (2 of them headshots) without dying -> overall streak 4, PvP streak 1
    listener.handle_event_words(["player.onKill", "KojotBF3", "AmigoRU", "AEK971", "true"])
    listener.handle_event_words(["player.onKill", "KojotBF3", "BOT_1", "AEK971", "true"])
    listener.handle_event_words(["player.onKill", "KojotBF3", "BOT_2", "AEK971", "true"])
    listener.handle_event_words(["player.onKill", "KojotBF3", "BOT_3", "AEK971", "false"])

    # Dying to a bot resets both overall and PvP streaks
    listener.handle_event_words(["player.onKill", "BOT_4", "KojotBF3", "M16A4", "false"])
    listener.handle_event_words(["player.onKill", "KojotBF3", "BOT_5", "AEK971", "false"])

    prof = store.get_player_profile("KojotBF3")
    c = prof["combat"]
    assert c["kills"] == 1
    assert c["bot_kills"] == 4
    assert c["headshots"] == 1
    assert c["headshot_pct"] == 100.0
    assert c["bot_headshots"] == 2
    assert c["overall_headshot_pct"] == 60.0  # (1 + 2) / (1 + 4)
    assert c["best_killstreak"] == 1
    assert c["overall_best_killstreak"] == 4

    w = {item["weapon_id"]: item for item in prof["weapons"]}["AEK971"]
    assert w["kills"] == 1
    assert w["bot_kills"] == 4
    assert w["headshots"] == 1
    assert w["headshot_pct"] == 100.0
    assert w["bot_headshots"] == 2
    assert w["overall_headshot_pct"] == 60.0



