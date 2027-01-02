"""Unit tests for Battle Reports capture, optional VU telemetry enrichment, and API."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import RankingStore
from app.event_listener import RconEventListener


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


class _StubRcon:
    def __init__(self, response: list[str]) -> None:
        self._response = response

    def execute(self, *words: str) -> list[str]:
        return self._response


def _sample_snapshot() -> dict[str, Any]:
    return {
        "online": True,
        "server": {
            "map_id": "MP_007",
            "gamemode": "ConquestLarge0",
            "round_time_seconds": 945,
            "us_tickets": 120,
            "ru_tickets": 0,
        },
        "players": {"us": [], "ru": [], "unassigned": [], "total_humans": 0},
        "bots": {"count": 1, "names": ["BOT_Alpha"]},
    }


def _round_over_players_words() -> list[str]:
    return [
        "server.onRoundOverPlayers",
        "8",
        "name",
        "guid",
        "teamId",
        "squadId",
        "kills",
        "deaths",
        "score",
        "ping",
        "3",
        "rhellxt",
        "EA_111",
        "1",
        "1",
        "22",
        "5",
        "6100",
        "18",
        "AmigoRU",
        "EA_222",
        "2",
        "1",
        "14",
        "9",
        "3900",
        "25",
        "BOT_Soldier",
        "BOT_000",
        "2",
        "0",
        "5",
        "10",
        "800",
        "0",
    ]


def test_battle_report_captured_via_rcon_events_without_vu_mod(tmp_path: Path) -> None:
    cfg = _make_settings(tmp_path / "reports.db")
    store = RankingStore(cfg.db_path)
    rcon = _StubRcon(["UnknownCommand"])
    listener = RconEventListener(
        cfg,
        store,
        rcon=rcon,  # type: ignore[arg-type]
        snapshot_provider=_sample_snapshot,
    )

    # Simulate kills during the round
    listener.handle_event_words(["player.onKill", "rhellxt", "AmigoRU", "Weapons/M16A4/M16A4", "true"])
    listener.handle_event_words(["player.onKill", "rhellxt", "AmigoRU", "Weapons/M16A4/M16A4", "false"])
    listener.handle_event_words(["player.onKill", "rhellxt", "BOT_Soldier", "Weapons/Knife/Knife", "false"])

    # Round ends
    listener.handle_event_words(["server.onRoundOver", "1"])
    listener.handle_event_words(["server.onRoundOverTeamScores", "2", "185", "0", "300"])
    listener.handle_event_words(_round_over_players_words())

    reports = store.list_battle_reports(limit=10)
    assert len(reports) == 1
    summary = reports[0]
    assert summary["map_id"] == "MP_007"
    assert summary["map_name"] == "Caspian Border"
    assert summary["gamemode_label"] == "Conquest Large"
    assert summary["winning_team"] == 1
    assert summary["us_tickets"] == 185
    assert summary["ru_tickets"] == 0
    assert summary["human_count"] == 2
    assert summary["bot_count"] == 1
    assert summary["mvp_name"] == "rhellxt"
    assert summary["telemetry_source"] == "rcon"

    detail = store.get_battle_report(summary["id"])
    assert detail is not None
    assert len(detail["players"]["us"]) == 1
    assert len(detail["players"]["ru"]) == 1
    assert detail["players"]["us"][0]["headshots"] == 1
    assert detail["players"]["us"][0]["best_streak"] == 2
    assert detail["highlights"]["best_streak"] == {"name": "rhellxt", "streak": 2}
    assert detail["highlights"]["top_headshots"] == {"name": "rhellxt", "headshots": 1}
    assert detail["highlights"]["top_reviver"] is None
    assert detail["highlights"]["longest_kill"] is None
    assert detail["top_weapons"][0]["weapon_id"] == "M16A4"


def test_battle_report_enriched_with_vu_telemetry_mod(tmp_path: Path) -> None:
    cfg = _make_settings(tmp_path / "reports_vu.db")
    store = RankingStore(cfg.db_path)
    vu_payload = {
        "version": "1.0.0",
        "round_state": "last",
        "players": {
            "rhellxt": {
                "revives": 6,
                "roadkills": 1,
                "longest_kill_m": 243,
                "longest_kill_weapon": "Weapons/M98B/M98B",
                "longest_kill_victim": "AmigoRU",
                "vehicle_victim_kills": 2,
                "kit": "Assault",
            }
        },
    }
    rcon = _StubRcon(["OK", json.dumps(vu_payload)])
    listener = RconEventListener(
        cfg,
        store,
        rcon=rcon,  # type: ignore[arg-type]
        snapshot_provider=_sample_snapshot,
    )

    listener.handle_event_words(["server.onRoundOver", "1"])
    listener.handle_event_words(["server.onRoundOverTeamScores", "2", "210", "0", "300"])
    listener.handle_event_words(_round_over_players_words())

    reports = store.list_battle_reports(limit=10)
    assert len(reports) == 1
    assert reports[0]["telemetry_source"] == "rcon+vu_mod"

    detail = store.get_battle_report(reports[0]["id"])
    assert detail is not None
    us_p = detail["players"]["us"][0]
    assert us_p["revives"] == 6
    assert us_p["roadkills"] == 1
    assert us_p["longest_kill_m"] == 243
    assert us_p["kit"] == "Assault"
    assert detail["highlights"]["top_reviver"] == {"name": "rhellxt", "revives": 6}
    assert detail["highlights"]["longest_kill"] == {
        "name": "rhellxt",
        "distance_m": 243,
        "weapon_name": "M98B",
        "victim": "AmigoRU",
    }
    assert detail["highlights"]["anti_vehicle"] == {"name": "rhellxt", "kills": 2}
    assert detail["highlights"]["roadkills"] == {"name": "rhellxt", "kills": 1}
    assert detail["highlights"]["best_kd"] == {"name": "rhellxt", "kd": 4.4, "kills": 22, "deaths": 5}
    assert detail["highlights"]["survivor"] == {"name": "rhellxt", "deaths": 5, "kills": 22}


def test_battle_report_extended_highlights(tmp_path: Path) -> None:
    cfg = _make_settings(tmp_path / "reports_ext.db")
    store = RankingStore(cfg.db_path)
    vu_payload = {
        "version": "1.2.0",
        "round_state": "last",
        "players": {
            "rhellxt": {
                "revives": 4,
                "roadkills": 2,
                "longest_kill_m": 320,
                "longest_kill_weapon": "Weapons/M98B/M98B",
                "longest_kill_victim": "AmigoRU",
                "longest_hs_m": 295,
                "longest_hs_weapon": "Weapons/M98B/M98B",
                "longest_hs_victim": "AmigoRU",
                "best_multikill": 4,
                "objectives": 5,
                "vehicle_victim_kills": 3,
                "kit": "Recon",
                "vehicles": {
                    "M1Abrams": {"kills": 6, "pvp_kills": 4, "bot_kills": 2, "headshots": 0, "pvp_headshots": 0},
                },
            }
        },
    }
    rcon = _StubRcon(["OK", json.dumps(vu_payload)])
    listener = RconEventListener(
        cfg,
        store,
        rcon=rcon,  # type: ignore[arg-type]
        snapshot_provider=_sample_snapshot,
    )

    # Simulate PvP rivalry (nemesis), explosives, and melee kills
    listener.handle_event_words(["player.onKill", "rhellxt", "AmigoRU", "Weapons/M67/M67", "false"])
    listener.handle_event_words(["player.onKill", "rhellxt", "AmigoRU", "Weapons/M67/M67", "false"])
    listener.handle_event_words(["player.onKill", "rhellxt", "AmigoRU", "Weapons/Knife/Knife", "false"])

    listener.handle_event_words(["server.onRoundOver", "1"])
    listener.handle_event_words(["server.onRoundOverTeamScores", "2", "250", "0", "300"])
    listener.handle_event_words(_round_over_players_words())

    reports = store.list_battle_reports(limit=10)
    assert len(reports) == 1
    detail = store.get_battle_report(reports[0]["id"])
    assert detail is not None
    hl = detail["highlights"]
    assert hl["longest_headshot"] == {
        "name": "rhellxt",
        "distance_m": 295,
        "weapon_name": "M98B",
        "victim": "AmigoRU",
    }
    assert hl["multi_kill"] == {"name": "rhellxt", "count": 4}
    assert hl["vehicle_ace"] == {"name": "rhellxt", "kills": 6, "vehicle_name": "M1 Abrams"}
    assert hl["anti_vehicle"] == {"name": "rhellxt", "kills": 3}
    assert hl["explosives_master"] == {"name": "rhellxt", "kills": 2}
    assert hl["melee_king"] == {"name": "rhellxt", "kills": 1}
    assert hl["roadkills"] == {"name": "rhellxt", "kills": 2}
    assert hl["nemesis"] == {"killer": "rhellxt", "victim": "AmigoRU", "kills": 3}
    assert hl["objective_hero"] == {"name": "rhellxt", "objectives": 5}
    assert hl["best_kd"] == {"name": "rhellxt", "kd": 4.4, "kills": 22, "deaths": 5}
    assert hl["survivor"] == {"name": "rhellxt", "deaths": 5, "kills": 22}


def test_vu_telemetry_individualizes_vehicles_and_reconciles_death_bucket(tmp_path: Path) -> None:
    cfg = _make_settings(tmp_path / "reports_vehicles.db")
    store = RankingStore(cfg.db_path)
    vu_payload = {
        "version": "1.1.0",
        "round_state": "last",
        "players": {
            "rhellxt": {
                "revives": 0,
                "roadkills": 1,
                "longest_kill_m": 310,
                "longest_kill_weapon": "M1Abrams",
                "longest_kill_victim": "AmigoRU",
                "vehicle_victim_kills": 2,
                "kit": "Engineer",
                "vehicles": {
                    "M1Abrams": {"kills": 3, "pvp_kills": 2, "bot_kills": 1, "headshots": 1, "pvp_headshots": 1},
                    "AH1Z": {"kills": 2, "pvp_kills": 1, "bot_kills": 1, "headshots": 0, "pvp_headshots": 0},
                },
            }
        },
    }
    rcon = _StubRcon(["OK", json.dumps(vu_payload)])
    listener = RconEventListener(
        cfg,
        store,
        rcon=rcon,  # type: ignore[arg-type]
        snapshot_provider=_sample_snapshot,
    )

    # Frostbite RCON sends "Death" for vehicle kills and "Model98B" / "Taurus .44" for weapons
    listener.handle_event_words(["player.onKill", "rhellxt", "AmigoRU", "Death", "true"])
    listener.handle_event_words(["player.onKill", "rhellxt", "AmigoRU", "Death", "false"])
    listener.handle_event_words(["player.onKill", "rhellxt", "AmigoRU", "Death", "false"])
    listener.handle_event_words(["player.onKill", "rhellxt", "BOT_Soldier", "Death", "false"])
    listener.handle_event_words(["player.onKill", "rhellxt", "BOT_Soldier", "Death", "false"])
    listener.handle_event_words(["player.onKill", "rhellxt", "AmigoRU", "Model98B", "true"])
    listener.handle_event_words(["player.onKill", "rhellxt", "AmigoRU", "Taurus .44", "false"])

    listener.handle_event_words(["server.onRoundOver", "1"])
    listener.handle_event_words(["server.onRoundOverTeamScores", "2", "210", "0", "300"])
    listener.handle_event_words(_round_over_players_words())

    reports = store.list_battle_reports(limit=10)
    assert len(reports) == 1
    detail = store.get_battle_report(reports[0]["id"])
    assert detail is not None

    by_id = {w["weapon_id"]: w for w in detail["top_weapons"]}
    # Generic "Death" bucket completely replaced by individualized vehicles
    assert "Death" not in by_id
    assert by_id["M1Abrams"] == {
        "weapon_id": "M1Abrams",
        "weapon_name": "M1 Abrams",
        "category": "Vehicle",
        "kills": 3,
        "headshots": 1,
    }
    assert by_id["AH1Z"] == {
        "weapon_id": "AH1Z",
        "weapon_name": "AH-1Z Viper",
        "category": "Vehicle",
        "kills": 2,
        "headshots": 0,
    }
    assert by_id["M98B"]["category"] == "Sniper Rifle"
    assert by_id["Taurus44"]["weapon_name"] == ".44 Magnum"
    assert by_id["Taurus44"]["category"] == "Sidearm"
    assert detail["highlights"]["longest_kill"]["weapon_name"] == "M1 Abrams"

    # Persistent Player Dossier must also reflect individualized vehicles and zero "Death"
    profile = store.get_player_profile("rhellxt")
    prof_weapons = {w["weapon_id"]: w for w in profile["weapons"]}
    assert "Death" not in prof_weapons
    assert prof_weapons["M1Abrams"]["kills"] == 2
    assert prof_weapons["M1Abrams"]["bot_kills"] == 1
    assert prof_weapons["M1Abrams"]["headshots"] == 1
    assert prof_weapons["AH1Z"]["kills"] == 1
    assert prof_weapons["AH1Z"]["bot_kills"] == 1
    assert prof_weapons["M98B"]["category"] == "Sniper Rifle"
    assert prof_weapons["Taurus44"]["category"] == "Sidearm"


def test_legacy_battle_report_weapons_are_renormalized_on_read(tmp_path: Path) -> None:
    cfg = _make_settings(tmp_path / "legacy_reports.db")
    store = RankingStore(cfg.db_path)
    report_id = store.save_battle_report(
        map_id="MP_013",
        map_name="Damavand Peak",
        gamemode="RushLarge0",
        gamemode_label="Rush",
        duration_seconds=864,
        winning_team=2,
        us_tickets=4,
        ru_tickets=891,
        human_count=2,
        bot_count=28,
        mvp_name="Uisque",
        mvp_score=4170,
        telemetry_source="rcon+vu_mod",
        report_payload={
            "players": {"us": [], "ru": [], "unassigned": []},
            "highlights": {
                "longest_kill": {"name": "Uisque", "distance_m": 173, "weapon_name": "Model98B", "victim": "BOT_1"}
            },
            "top_weapons": [
                {"weapon_id": "Model98B", "weapon_name": "Model98B", "category": "Other", "kills": 30, "headshots": 0},
                {"weapon_id": "Taurus .44", "weapon_name": "Taurus .44", "category": "Other", "kills": 1, "headshots": 0},
                {"weapon_id": "870MCS", "weapon_name": "870MCS", "category": "Other", "kills": 5, "headshots": 1},
                {"weapon_id": "M15 AT Mine", "weapon_name": "M15 AT Mine", "category": "Other", "kills": 4, "headshots": 0},
            ],
        },
    )

    detail = store.get_battle_report(report_id)
    assert detail is not None
    assert detail["highlights"]["longest_kill"]["weapon_name"] == "M98B"
    by_id = {w["weapon_id"]: w for w in detail["top_weapons"]}
    assert by_id["M98B"] == {"weapon_id": "M98B", "weapon_name": "M98B", "category": "Sniper Rifle", "kills": 30, "headshots": 0}
    assert by_id["Taurus44"] == {"weapon_id": "Taurus44", "weapon_name": ".44 Magnum", "category": "Sidearm", "kills": 1, "headshots": 0}
    assert by_id["870"] == {"weapon_id": "870", "weapon_name": "870MCS", "category": "Shotgun", "kills": 5, "headshots": 1}
    assert by_id["M15"] == {"weapon_id": "M15", "weapon_name": "M15 AT Mine", "category": "Explosive", "kills": 4, "headshots": 0}


def test_bot_only_round_is_not_saved(tmp_path: Path) -> None:
    cfg = _make_settings(tmp_path / "reports_bots.db")
    store = RankingStore(cfg.db_path)
    listener = RconEventListener(cfg, store, snapshot_provider=_sample_snapshot)

    listener.handle_event_words(["server.onRoundOver", "1"])
    listener.handle_event_words(
        [
            "server.onRoundOverPlayers",
            "5",
            "name",
            "guid",
            "teamId",
            "kills",
            "score",
            "1",
            "BOT_Only",
            "BOT_1",
            "1",
            "10",
            "1000",
        ]
    )
    assert store.list_battle_reports(limit=10) == []


def test_warmup_or_zero_activity_round_is_not_saved(tmp_path: Path) -> None:
    cfg = _make_settings(tmp_path / "reports_warmup.db")
    store = RankingStore(cfg.db_path)
    listener = RconEventListener(cfg, store, snapshot_provider=_sample_snapshot)

    # Human joined an idle server that triggered an initial map restart (all stats 0)
    listener.handle_event_words(["server.onRoundOver", "0"])
    listener.handle_event_words(
        [
            "server.onRoundOverPlayers",
            "6",
            "name",
            "guid",
            "teamId",
            "kills",
            "deaths",
            "score",
            "1",
            "rhellxt",
            "EA_111",
            "1",
            "0",
            "0",
            "0",
        ]
    )
    assert store.list_battle_reports(limit=10) == []


def test_duplicate_round_over_within_window_is_deduplicated(tmp_path: Path) -> None:
    cfg = _make_settings(tmp_path / "reports_dedupe.db")
    store = RankingStore(cfg.db_path)
    listener = RconEventListener(cfg, store, snapshot_provider=_sample_snapshot)

    listener.handle_event_words(["player.onKill", "rhellxt", "AmigoRU", "Weapons/M16A4/M16A4", "true"])

    # First server.onRoundOver saves the report with weapon telemetry
    listener.handle_event_words(["server.onRoundOver", "1"])
    listener.handle_event_words(["server.onRoundOverTeamScores", "2", "185", "0", "300"])
    listener.handle_event_words(_round_over_players_words())

    # Second server.onRoundOver for the same map/mode seconds later must be ignored
    listener.handle_event_words(["server.onRoundOver", "1"])
    listener.handle_event_words(["server.onRoundOverTeamScores", "2", "185", "0", "300"])
    listener.handle_event_words(_round_over_players_words())

    reports = store.list_battle_reports(limit=10)
    assert len(reports) == 1
    detail = store.get_battle_report(reports[0]["id"])
    assert detail is not None
    assert len(detail["top_weapons"]) == 1


def test_reports_api_endpoints(tmp_path: Path, monkeypatch: Any) -> None:
    monkeypatch.setenv("DB_PATH", str(tmp_path / "default.db"))
    from app.main import create_app

    cfg = _make_settings(tmp_path / "reports_api.db")
    app = create_app(settings=cfg, start_collector=False)
    store = RankingStore(cfg.db_path)
    report_id = store.save_battle_report(
        map_id="MP_Subway",
        map_name="Operation Metro",
        gamemode="TeamDeathMatch0",
        gamemode_label="TDM",
        duration_seconds=420,
        winning_team=2,
        us_tickets=84,
        ru_tickets=100,
        human_count=4,
        bot_count=0,
        mvp_name="rhellxt",
        mvp_score=3200,
        telemetry_source="rcon+vu_mod",
        report_payload={"players": {"us": [], "ru": [], "unassigned": []}, "highlights": {}, "top_weapons": []},
    )

    client = TestClient(app)
    res_list = client.get("/api/reports")
    assert res_list.status_code == 200
    entries = res_list.json()["entries"]
    assert len(entries) == 1
    assert entries[0]["id"] == report_id
    assert entries[0]["map_name"] == "Operation Metro"

    res_detail = client.get(f"/api/reports/{report_id}")
    assert res_detail.status_code == 200
    assert res_detail.json()["id"] == report_id

    res_missing = client.get("/api/reports/99999")
    assert res_missing.status_code == 404


def test_arsenal_leaderboard_endpoint_and_modes(tmp_path: Path, monkeypatch: Any) -> None:
    monkeypatch.setenv("DB_PATH", str(tmp_path / "default_arsenal.db"))
    from app.main import create_app

    cfg = _make_settings(tmp_path / "arsenal.db")
    app = create_app(settings=cfg, start_collector=False)
    store = RankingStore(cfg.db_path)

    # Seed PvP and bot kills across players and weapons
    store.record_kill_event("rhellxt", "Uisque", "Weapons/AEK971/AEK971", True, False, False, 1)
    store.record_kill_event("rhellxt", "Uisque", "Weapons/AEK971/AEK971", False, False, False, 2)
    store.record_kill_event("rhellxt", "BOT_1", "Weapons/AEK971/AEK971", False, False, True, 0)
    store.record_kill_event("Uisque", "BOT_1", "Weapons/M98B/M98B", True, False, True, 0)
    store.record_kill_event("Uisque", "BOT_2", "Weapons/M98B/M98B", False, False, True, 0)
    store.record_kill_event("Uisque", "BOT_3", "Weapons/M98B/M98B", False, False, True, 0)
    store.record_kill_event("Uisque", "BOT_4", "Weapons/M98B/M98B", False, False, True, 0)
    store.record_kill_event("Uisque", "rhellxt", "Weapons/AEK971/AEK971", False, False, False, 1)

    client = TestClient(app)

    # Overall mode: M98B (4 bot kills) vs AEK-971 (3 + 1 = 4 kills, higher pvp_kills wins tie)
    res_all = client.get("/api/arsenal?mode=all")
    assert res_all.status_code == 200
    body_all = res_all.json()
    assert body_all["mode"] == "all"
    assert body_all["total_weapons"] == 2
    assert body_all["total_kills"] == 8
    aek = body_all["weapons"][0]
    assert aek["weapon_id"] == "AEK971"
    assert aek["kills"] == 4
    assert aek["pvp_kills"] == 3
    assert aek["bot_kills"] == 1
    assert aek["players_count"] == 2
    assert aek["top_players"][0]["name"] == "rhellxt"
    assert aek["top_players"][0]["kills"] == 3

    # PvP-only mode: only AEK-971 appears (M98B only had bot kills)
    res_pvp = client.get("/api/arsenal?mode=pvp")
    assert res_pvp.status_code == 200
    body_pvp = res_pvp.json()
    assert body_pvp["mode"] == "pvp"
    assert body_pvp["total_weapons"] == 1
    assert body_pvp["weapons"][0]["weapon_id"] == "AEK971"
    assert body_pvp["weapons"][0]["kills"] == 3


def test_monthly_ranking_history_and_champions(tmp_path: Path, monkeypatch: Any) -> None:
    monkeypatch.setenv("DB_PATH", str(tmp_path / "default_hist.db"))
    from app.main import create_app

    cfg = _make_settings(tmp_path / "history.db")
    app = create_app(settings=cfg, start_collector=False)
    store = RankingStore(cfg.db_path)

    # Seed two past months and verify champions + month selector
    store.add_player_delta("2025-10", "p1", "Alpha", 20, 5, 5000, 1200, wins_delta=2)
    store.add_player_delta("2025-10", "p2", "Bravo", 15, 8, 3200, 1200, wins_delta=1)
    store.add_player_delta("2025-11", "p2", "Bravo", 30, 10, 7500, 1800, wins_delta=4)

    client = TestClient(app)
    res_curr = client.get("/api/rankings")
    assert res_curr.status_code == 200
    body = res_curr.json()
    assert "2025-11" in body["available_months"]
    assert "2025-10" in body["available_months"]
    assert body["current_month"] in body["available_months"]
    assert len(body["champions"]) == 2
    assert body["champions"][0]["month"] == "2025-11"
    assert body["champions"][0]["name"] == "Bravo"
    assert body["champions"][1]["month"] == "2025-10"
    assert body["champions"][1]["name"] == "Alpha"

    res_oct = client.get("/api/rankings?month=2025-10")
    assert res_oct.status_code == 200
    oct_body = res_oct.json()
    assert oct_body["month"] == "2025-10"
    assert oct_body["entries"][0]["name"] == "Alpha"
    assert oct_body["entries"][1]["name"] == "Bravo"


def test_funbots_endpoints_require_superadmin(tmp_path: Path, monkeypatch: Any) -> None:
    from app.auth import SESSION_COOKIE_NAME, create_session_token

    monkeypatch.setenv("DB_PATH", str(tmp_path / "default_fb.db"))
    from app.main import create_app

    cfg = _make_settings(tmp_path / "fb_rbac.db")
    app = create_app(settings=cfg, start_collector=False)
    client = TestClient(app)

    # Unauthenticated -> 401
    assert client.get("/api/admin/funbots").status_code == 401

    # Normal admin -> 403 Forbidden
    admin_token = create_session_token("mod1", cfg.session_secret, 3600, role="admin")
    client.cookies.set(SESSION_COOKIE_NAME, admin_token)
    assert client.get("/api/admin/funbots").status_code == 403
    assert client.post("/api/admin/funbots/preset/hard", json={"save": False}).status_code == 403
    assert client.post("/api/admin/funbots/action", json={"action": "kill_all"}).status_code == 403


def test_funbots_var_parsing_and_difficulty_label() -> None:
    from app.rcon import derive_bot_difficulty_label, parse_funbots_var

    assert parse_funbots_var(["OK", "value of var BotAimError is 10.0"]) == "10.0"
    assert parse_funbots_var(["UnknownCommand"]) is None
    assert derive_bot_difficulty_label("18.0") == "Very Easy"
    assert derive_bot_difficulty_label("12.0") == "Easy"
    assert derive_bot_difficulty_label("6.0") == "Medium"
    assert derive_bot_difficulty_label("2.5") == "Hard"
    assert derive_bot_difficulty_label("0.5") == "Insane"
    assert derive_bot_difficulty_label(None) == ""


def test_map_mode_compatibility_and_shared_presets(tmp_path: Path, monkeypatch: Any) -> None:
    from app.auth import SESSION_COOKIE_NAME, create_session_token
    from app.maps_catalog import build_maps_catalog, is_valid_map_mode

    assert is_valid_map_mode("XP2_Skybar", "GunMaster0") is True
    assert is_valid_map_mode("XP2_Skybar", "ConquestLarge0") is False
    assert is_valid_map_mode("XP1_001", "ConquestAssaultLarge0") is True
    assert is_valid_map_mode("XP1_001", "ConquestLarge0") is False
    assert is_valid_map_mode("XP5_004", "AirSuperiority0") is False
    assert is_valid_map_mode("XP5_001", "AirSuperiority0") is True

    catalog = build_maps_catalog()
    ziba = next(m for m in catalog["maps"] if m["id"] == "XP2_Skybar")
    assert "GunMaster0" in ziba["modes"]
    assert "ConquestLarge0" not in ziba["modes"]

    monkeypatch.setenv("DB_PATH", str(tmp_path / "default_presets.db"))
    from app.main import create_app

    cfg = _make_settings(tmp_path / "presets.db")
    app = create_app(settings=cfg, start_collector=False)
    client = TestClient(app)

    # Admin 1 creates a shared preset
    admin1_token = create_session_token("admin1", cfg.session_secret, 3600, role="admin")
    client.cookies.set(SESSION_COOKIE_NAME, admin1_token)

    # Incompatible map/mode rejected
    bad = client.post(
        "/api/admin/maplist/presets",
        json={
            "name": "Bad Preset",
            "entries": [{"map_id": "XP2_Skybar", "gamemode": "ConquestLarge0", "rounds": 1}],
        },
    )
    assert bad.status_code == 400

    # Valid Gun Master preset created
    ok = client.post(
        "/api/admin/maplist/presets",
        json={
            "name": "Gun Master Night",
            "description": "Close Quarters GM",
            "entries": [
                {"map_id": "XP2_Skybar", "gamemode": "GunMaster0", "rounds": 1},
                {"map_id": "XP2_Factory", "gamemode": "GunMaster0", "rounds": 1},
            ],
        },
    )
    assert ok.status_code == 200
    preset_id = ok.json()["preset"]["id"]
    assert ok.json()["preset"]["created_by"] == "admin1"

    # Admin 2 can list and delete Admin 1's preset
    admin2_token = create_session_token("admin2", cfg.session_secret, 3600, role="admin")
    client.cookies.set(SESSION_COOKIE_NAME, admin2_token)
    listed = client.get("/api/admin/maplist/presets")
    assert listed.status_code == 200
    assert len(listed.json()["presets"]) == 1

    deleted = client.delete(f"/api/admin/maplist/presets/{preset_id}")
    assert deleted.status_code == 200
    assert client.get("/api/admin/maplist/presets").json()["presets"] == []


def test_dynamic_spa_meta_and_open_graph_tags(tmp_path: Path, monkeypatch: Any) -> None:
    static_dir = tmp_path / "static"
    static_dir.mkdir()
    (static_dir / "index.html").write_text(
        "<!doctype html><html><head><title>BF3 VU BattlePanel</title></head><body></body></html>",
        encoding="utf-8",
    )

    monkeypatch.setenv("DB_PATH", str(tmp_path / "default_og.db"))
    from app.main import create_app

    cfg = _make_settings(tmp_path / "og.db")
    cfg = Settings(**{**cfg.__dict__, "static_dir": str(static_dir), "default_locale": "pt-BR", "server_title": "BF3 SOROCABA GAMERS"})
    app = create_app(settings=cfg, start_collector=False)
    store = RankingStore(cfg.db_path)
    report_id = store.save_battle_report(
        map_id="MP_001",
        map_name="Grand Bazaar",
        gamemode="ConquestSmall0",
        gamemode_label="Conquest Small",
        duration_seconds=720,
        winning_team=2,
        us_tickets=0,
        ru_tickets=78,
        human_count=1,
        bot_count=30,
        mvp_name="rhellxt",
        mvp_score=6852,
        telemetry_source="rcon+vu_mod",
        report_payload={"players": {"us": [], "ru": [], "unassigned": []}, "highlights": {}, "top_weapons": []},
    )

    client = TestClient(app)

    res_player = client.get("/players/rhellxt")
    assert res_player.status_code == 200
    assert "Dossiê de Combate: rhellxt — BF3 SOROCABA GAMERS" in res_player.text
    assert 'property="og:title"' in res_player.text

    res_report = client.get(f"/reports/{report_id}")
    assert res_report.status_code == 200
    assert f"Battle Report #{report_id}: Grand Bazaar (Conquest Small)" in res_report.text
    assert "Vitória RU (0 × 78)" in res_report.text
    assert "/og-icon.png" in res_report.text
    assert 'property="og:image:type" content="image/png"' in res_report.text

    res_rank = client.get("/ranking")
    assert res_rank.status_code == 200
    assert "Ranking Mensal — BF3 SOROCABA GAMERS" in res_rank.text
    assert "/og-icon.png" in res_rank.text


def test_superadmin_stats_reset_rbac_and_scopes(tmp_path: Path, monkeypatch: Any) -> None:
    from app.auth import SESSION_COOKIE_NAME, create_session_token
    from app.db import current_month_key

    monkeypatch.setenv("DB_PATH", str(tmp_path / "default_reset.db"))
    from app.main import create_app

    cfg = _make_settings(tmp_path / "reset_stats.db")
    app = create_app(settings=cfg, start_collector=False)
    store = RankingStore(cfg.db_path)

    cur_month = current_month_key()
    store.add_player_delta("2025-10", "p1", "Alpha", 10, 2, 2000, 600, wins_delta=1)
    store.add_player_delta(cur_month, "p1", "Alpha", 25, 5, 5000, 1200, wins_delta=2)
    store.record_kill_event("Alpha", "Bravo", "Weapons/M16A4/M16A4", True, False, False, 1)
    store.save_battle_report(
        map_id="MP_007",
        map_name="Caspian Border",
        gamemode="ConquestLarge0",
        gamemode_label="Conquest Large",
        duration_seconds=600,
        winning_team=1,
        us_tickets=100,
        ru_tickets=0,
        human_count=2,
        bot_count=0,
        mvp_name="Alpha",
        mvp_score=5000,
        telemetry_source="rcon",
        report_payload={"players": {"us": [], "ru": [], "unassigned": []}, "highlights": {}, "top_weapons": []},
    )
    store.set_panel_settings({"title": "PRESERVED TITLE"})
    store.record_activity_sample(
        human_count=2,
        bot_count=10,
        map_id="MP_007",
        map_name="Caspian Border",
        gamemode="ConquestLarge0",
        gamemode_label="Conquest Large",
    )

    client = TestClient(app)

    # Unauthenticated -> 401
    assert client.post("/api/admin/stats/reset", json={"scope": "all", "confirm": True, "confirm_phrase": "RESET"}).status_code == 401

    # Normal admin -> 403
    admin_token = create_session_token("mod1", cfg.session_secret, 3600, role="admin")
    client.cookies.set(SESSION_COOKIE_NAME, admin_token)
    assert client.post("/api/admin/stats/reset", json={"scope": "all", "confirm": True, "confirm_phrase": "RESET"}).status_code == 403

    # Superadmin without valid double confirmation -> 400
    super_token = create_session_token("admin", cfg.session_secret, 3600, role="superadmin")
    client.cookies.set(SESSION_COOKIE_NAME, super_token)
    assert client.post("/api/admin/stats/reset", json={"scope": "all", "confirm": False, "confirm_phrase": "RESET"}).status_code == 400
    assert client.post("/api/admin/stats/reset", json={"scope": "all", "confirm": True, "confirm_phrase": "WRONG"}).status_code == 400

    # Scope: current_month -> clears only current month, keeps past month & battle reports
    res_month = client.post(
        "/api/admin/stats/reset",
        json={"scope": "current_month", "confirm": True, "confirm_phrase": "RESET"},
    )
    assert res_month.status_code == 200
    assert store.get_monthly_rankings(month=cur_month) == []
    assert len(store.get_monthly_rankings(month="2025-10")) == 1
    assert len(store.list_battle_reports()) == 1

    # Scope: all -> clears everything stats-related while preserving panel_settings & audit log
    res_all = client.post(
        "/api/admin/stats/reset",
        json={"scope": "all", "confirm": True, "confirm_phrase": "reset"},
    )
    assert res_all.status_code == 200
    assert store.get_monthly_rankings(month="2025-10") == []
    assert store.list_battle_reports() == []
    assert store.get_activity_summary(hours=24)["points"] == []
    assert store.get_player_profile("Alpha")["has_combat_data"] is False
    assert store.get_panel_settings()["title"] == "PRESERVED TITLE"
    audit = store.get_recent_audit(limit=5)
    assert any(a["action"] == "stats.reset" for a in audit)

    # Battle Report IDs restart from #1 after a full reset
    new_report_id = store.save_battle_report(
        map_id="MP_001",
        map_name="Grand Bazaar",
        gamemode="ConquestSmall0",
        gamemode_label="Conquest Small",
        duration_seconds=300,
        winning_team=1,
        us_tickets=50,
        ru_tickets=0,
        human_count=2,
        bot_count=0,
        mvp_name="Alpha",
        mvp_score=1000,
        telemetry_source="rcon",
        report_payload={"players": {"us": [], "ru": [], "unassigned": []}, "highlights": {}, "top_weapons": []},
    )
    assert new_report_id == 1


def test_battle_records_endpoint_and_month_filter(tmp_path: Path, monkeypatch: Any) -> None:
    monkeypatch.setenv("DB_PATH", str(tmp_path / "default_records.db"))
    from app.main import create_app

    cfg = _make_settings(tmp_path / "records.db")
    app = create_app(settings=cfg, start_collector=False)
    store = RankingStore(cfg.db_path)

    r1 = store.save_battle_report(
        map_id="MP_007",
        map_name="Caspian Border",
        gamemode="ConquestLarge0",
        gamemode_label="Conquest Large",
        duration_seconds=1200,
        winning_team=1,
        us_tickets=12,
        ru_tickets=0,
        human_count=2,
        bot_count=20,
        mvp_name="Alpha",
        mvp_score=9500,
        telemetry_source="rcon+vu_mod",
        report_payload={
            "players": {
                "us": [
                    {
                        "name": "Alpha",
                        "kills": 32,
                        "deaths": 4,
                        "pvp_kills": 14,
                        "pvp_deaths": 3,
                        "score": 9500,
                        "headshots": 11,
                        "best_streak": 9,
                        "best_multikill": 4,
                        "pvp_best_multikill": 3,
                        "melee_kills": 3,
                        "pvp_melee_kills": 2,
                        "explosive_kills": 5,
                        "pvp_explosive_kills": 3,
                        "revives": 7,
                        "pvp_revives": 4,
                        "roadkills": 2,
                        "pvp_roadkills": 1,
                        "vehicle_kills": 14,
                        "pvp_vehicle_kills": 6,
                        "top_vehicle_name": "AH-1Z Viper",
                        "pvp_top_vehicle_name": "AH-1Z Viper",
                        "vehicle_victim_kills": 4,
                        "pvp_vehicle_victim_kills": 2,
                        "longest_kill_m": 420,
                        "pvp_longest_kill_m": 420,
                        "longest_hs_m": 420,
                        "pvp_longest_hs_m": 420,
                    }
                ],
                "ru": [
                    {
                        "name": "Bravo",
                        "kills": 18,
                        "deaths": 6,
                        "pvp_kills": 7,
                        "pvp_deaths": 5,
                        "score": 5400,
                        "headshots": 6,
                        "best_streak": 5,
                        "best_multikill": 3,
                        "pvp_best_multikill": 2,
                        "melee_kills": 1,
                        "pvp_melee_kills": 1,
                        "explosive_kills": 2,
                        "pvp_explosive_kills": 1,
                        "revives": 2,
                        "pvp_revives": 1,
                        "roadkills": 0,
                        "pvp_roadkills": 0,
                        "vehicle_kills": 6,
                        "pvp_vehicle_kills": 2,
                        "top_vehicle_name": "T-90A",
                        "pvp_top_vehicle_name": "T-90A",
                        "vehicle_victim_kills": 1,
                        "pvp_vehicle_victim_kills": 1,
                        "longest_kill_m": 210,
                        "pvp_longest_kill_m": 210,
                        "longest_hs_m": 180,
                        "pvp_longest_hs_m": 180,
                    }
                ],
                "unassigned": [],
            },
            "highlights": {
                "longest_kill": {"name": "Alpha", "distance_m": 420, "weapon_name": "M98B", "victim": "Bravo"},
                "longest_headshot": {"name": "Alpha", "distance_m": 420, "weapon_name": "M98B", "victim": "Bravo"},
                "pvp_longest_kill": {"name": "Alpha", "distance_m": 420, "weapon_name": "M98B", "victim": "Bravo"},
                "pvp_longest_headshot": {"name": "Alpha", "distance_m": 420, "weapon_name": "M98B", "victim": "Bravo"},
                "nemesis": {"killer": "Alpha", "victim": "Bravo", "kills": 6},
            },
            "top_weapons": [],
        },
    )

    # Save a bot-victim & idle-duration (5h+) report that must be excluded in default PvP mode
    store.save_battle_report(
        map_id="MP_001",
        map_name="Grand Bazaar",
        gamemode="ConquestSmall0",
        gamemode_label="Conquest Small",
        duration_seconds=20000,
        winning_team=1,
        us_tickets=250,
        ru_tickets=0,
        human_count=1,
        bot_count=20,
        mvp_name="SoloBotFarmer",
        mvp_score=99999,
        telemetry_source="rcon+vu_mod",
        report_payload={
            "players": {
                "us": [
                    {
                        "name": "SoloBotFarmer",
                        "kills": 150,
                        "deaths": 0,
                        "score": 99999,
                        "longest_kill_m": 999,
                        "longest_hs_m": 999,
                    }
                ],
                "ru": [],
                "unassigned": [],
            },
            "highlights": {
                "longest_kill": {"name": "SoloBotFarmer", "distance_m": 999, "weapon_name": "M98B", "victim": "BOT_Target"},
                "longest_headshot": {"name": "SoloBotFarmer", "distance_m": 999, "weapon_name": "M98B", "victim": "BOT_Target"},
            },
            "top_weapons": [],
        },
    )

    store.record_kill_event("Alpha", "Bravo", "Weapons/M98B/M98B", True, False, False, 1)
    store.record_kill_event("Alpha", "Bravo", "Weapons/M98B/M98B", True, False, False, 2)
    store.set_player_country("Alpha", "BR")

    client = TestClient(app)
    res = client.get("/api/records")
    assert res.status_code == 200
    body = res.json()
    assert body["mode"] == "pvp"
    assert body["total_reports_analyzed"] == 2
    by_id = {rec["id"]: rec for rec in body["records"]}

    assert by_id["longest_kill"]["holder"]["player_name"] == "Alpha"
    assert by_id["longest_kill"]["holder"]["value"] == 420
    assert by_id["longest_kill"]["holder"]["report_id"] == r1
    assert by_id["longest_kill"]["holder"]["country_code"] == "BR"
    assert by_id["longest_kill"]["runners_up"][0]["player_name"] == "Bravo"
    assert by_id["longest_headshot"]["holder"]["value"] == 420
    assert by_id["multi_kill"]["holder"]["value"] == 3
    assert by_id["melee_kills"]["holder"]["value"] == 2
    assert by_id["most_kills"]["holder"]["value"] == 14
    assert by_id["nemesis"]["holder"]["detail"]["victim"] == "Bravo"
    assert by_id["vehicle_ace"]["holder"]["value"] == 6
    assert by_id["vehicle_ace"]["holder"]["detail"]["vehicle_name"] == "AH-1Z Viper"
    assert by_id["longest_match"]["holder"]["value"] == 1200  # 20000s idle round excluded
    assert by_id["closest_match"]["holder"]["value"] == 12
    assert by_id["all_time_rivalry"]["holder"]["value"] == 2

    # Overall mode includes bots (still excludes >2h idle round from longest_match)
    res_all = client.get("/api/records?mode=all")
    assert res_all.status_code == 200
    all_by_id = {rec["id"]: rec for rec in res_all.json()["records"]}
    assert all_by_id["longest_kill"]["holder"]["player_name"] == "SoloBotFarmer"
    assert all_by_id["longest_kill"]["holder"]["value"] == 999
    assert all_by_id["longest_match"]["holder"]["value"] == 1200

    # Filtering by a month with no reports returns empty records cleanly
    empty = client.get("/api/records?month=2020-01")
    assert empty.status_code == 200
    assert empty.json()["total_reports_analyzed"] == 0
    assert empty.json()["records"] == []


def test_vu_telemetry_persists_weapon_accuracy_pvp_and_bots(tmp_path: Path) -> None:
    from app.battle_reports import build_and_save_battle_report

    store = RankingStore(str(tmp_path / "accuracy.db"))
    store.record_kill_event(
        killer_name="rhellxt",
        victim_name="Uisque",
        raw_weapon="AK74M",
        headshot=True,
        killer_is_bot=False,
        victim_is_bot=False,
    )

    report_id = build_and_save_battle_report(
        store=store,
        map_id="MP_001",
        gamemode="ConquestSmall0",
        duration_seconds=600,
        winning_team=1,
        us_tickets=120,
        ru_tickets=0,
        human_players=[
            {"name": "rhellxt", "team_id": 1, "squad_id": 1, "kills": 10, "deaths": 2, "score": 3200, "ping": 25},
        ],
        vu_telemetry={
            "rhellxt": {
                "weapon_accuracy": {
                    "Weapons/AK74M/AK74M": {"shots": 200, "pvp_hits": 25, "bot_hits": 35},
                    "Weapons/M98B/M98B": {"shots": 20, "pvp_hits": 8, "bot_hits": 4},
                }
            }
        },
    )
    assert report_id is not None

    profile = store.get_player_profile("rhellxt")
    weapons_by_id = {w["weapon_id"]: w for w in profile["weapons"]}

    ak = weapons_by_id["AK74M"]
    assert ak["shots_fired"] == 200
    assert ak["shots_hit"] == 25
    assert ak["bot_shots_hit"] == 35
    assert ak["accuracy_pct"] == 30.0  # (25 + 35) / 200

    m98 = weapons_by_id["M98B"]
    assert m98["shots_fired"] == 20
    assert m98["shots_hit"] == 8
    assert m98["bot_shots_hit"] == 4
    assert m98["accuracy_pct"] == 60.0  # (8 + 4) / 20

    # Overall accuracy across all weapons: (25+35+8+4) / (200+20) = 72 / 220 = 32.7%
    assert profile["combat"]["shots_fired"] == 220
    assert profile["combat"]["shots_hit"] == 33
    assert profile["combat"]["bot_shots_hit"] == 39
    assert profile["combat"]["accuracy_pct"] == 32.7


def test_live_vu_telemetry_sync_and_no_double_counting_on_round_over(tmp_path: Path) -> None:
    cfg = _make_settings(tmp_path / "live_sync.db")
    store = RankingStore(cfg.db_path)

    class _DynamicRcon:
        def __init__(self) -> None:
            self.payload: dict = {}

        def execute(self, *words: str) -> list[str]:
            return ["OK", json.dumps(self.payload)]

    rcon = _DynamicRcon()
    listener = RconEventListener(
        cfg,
        store,
        rcon=rcon,  # type: ignore[arg-type]
        snapshot_provider=_sample_snapshot,
    )

    # First half of the round: 2 bot kills in Su-35 + 100 shots with AK-74M
    listener.handle_event_words(["player.onKill", "rhellxt", "BOT_1", "Death", "false"])
    listener.handle_event_words(["player.onKill", "rhellxt", "BOT_2", "Death", "false"])
    rcon.payload = {
        "version": "1.2.0",
        "round_state": "current",
        "players": {
            "rhellxt": {
                "vehicles": {
                    "Su-35BM Flanker-E": {"kills": 2, "pvp_kills": 0, "bot_kills": 2, "headshots": 0, "pvp_headshots": 0}
                },
                "weapon_accuracy": {
                    "Weapons/AK74M/AK74M": {"shots": 100, "pvp_hits": 10, "bot_hits": 20}
                },
            }
        },
    }
    assert listener.sync_live_vu_telemetry(force=True) == 1

    mid_profile = store.get_player_profile("rhellxt")
    mid_weapons = {w["weapon_id"]: w for w in mid_profile["weapons"]}
    assert "Death" not in mid_weapons
    assert mid_weapons["Su-35BM Flanker-E"]["bot_kills"] == 2
    assert mid_weapons["AK74M"]["shots_fired"] == 100

    # Second half of the round: 1 more PvP kill in Su-35 + 50 more shots
    listener.handle_event_words(["player.onKill", "rhellxt", "AmigoRU", "Death", "false"])
    rcon.payload = {
        "version": "1.2.0",
        "round_state": "last",
        "players": {
            "rhellxt": {
                "vehicles": {
                    "Su-35BM Flanker-E": {"kills": 3, "pvp_kills": 1, "bot_kills": 2, "headshots": 0, "pvp_headshots": 0}
                },
                "weapon_accuracy": {
                    "Weapons/AK74M/AK74M": {"shots": 150, "pvp_hits": 15, "bot_hits": 30}
                },
            }
        },
    }
    listener.handle_event_words(["server.onRoundOver", "1"])
    listener.handle_event_words(["server.onRoundOverTeamScores", "2", "180", "0", "300"])
    listener.handle_event_words(_round_over_players_words())

    # Persistent profile must have exact cumulative totals with ZERO double counting
    final_profile = store.get_player_profile("rhellxt")
    final_weapons = {w["weapon_id"]: w for w in final_profile["weapons"]}
    assert "Death" not in final_weapons
    assert final_weapons["Su-35BM Flanker-E"]["kills"] == 1
    assert final_weapons["Su-35BM Flanker-E"]["bot_kills"] == 2
    assert final_weapons["AK74M"]["shots_fired"] == 150
    assert final_weapons["AK74M"]["shots_hit"] == 15
    assert final_weapons["AK74M"]["bot_shots_hit"] == 30

    # Battle Report top_weapons must still show full round total (3 kills)
    reports = store.list_battle_reports(limit=5)
    assert len(reports) == 1
    detail = store.get_battle_report(reports[0]["id"])
    assert detail is not None
    by_id = {w["weapon_id"]: w for w in detail["top_weapons"]}
    assert "Death" not in by_id
    assert "Environment" not in by_id
    assert by_id["Su-35BM Flanker-E"]["kills"] == 3


def test_player_leave_flushes_live_vehicle_telemetry_without_round_over(tmp_path: Path) -> None:
    cfg = _make_settings(tmp_path / "leave_sync.db")
    store = RankingStore(cfg.db_path)
    vu_payload = {
        "version": "1.2.0",
        "round_state": "current",
        "players": {
            "KojotBF3": {
                "vehicles": {
                    "Su-35BM Flanker-E": {"kills": 3, "pvp_kills": 0, "bot_kills": 3, "headshots": 0, "pvp_headshots": 0}
                }
            },
            "BOT_IgnoreMe": {
                "vehicles": {
                    "M1Abrams": {"kills": 5, "pvp_kills": 0, "bot_kills": 5, "headshots": 0, "pvp_headshots": 0}
                }
            },
        },
    }
    rcon = _StubRcon(["OK", json.dumps(vu_payload)])
    listener = RconEventListener(
        cfg,
        store,
        rcon=rcon,  # type: ignore[arg-type]
        snapshot_provider=_sample_snapshot,
    )

    for idx in range(3):
        listener.handle_event_words(["player.onKill", "KojotBF3", f"BOT_{idx}", "Death", "false"])

    # Player disconnects before round ever finishes with server.onRoundOver
    listener.handle_event_words(["player.onLeave", "KojotBF3"])

    profile = store.get_player_profile("KojotBF3")
    weapons = {w["weapon_id"]: w for w in profile["weapons"]}
    assert "Death" not in weapons
    assert weapons["Su-35BM Flanker-E"]["bot_kills"] == 3
    # Bot must never be persisted into player_weapon_stats
    bot_profile = store.get_player_profile("BOT_IgnoreMe")
    assert bot_profile["weapons"] == []


def test_disconnected_player_vehicles_included_in_battle_report(tmp_path: Path) -> None:
    from app.battle_reports import build_and_save_battle_report

    cfg = _make_settings(tmp_path / "disconnected_report.db")
    store = RankingStore(cfg.db_path)

    # rhellxt got 4 tank kills and left before round over; only AmigoRU remained at round end
    store.record_kill_event("rhellxt", "BOT_1", "Death", False, False, True, 0)
    store.record_kill_event("rhellxt", "BOT_2", "Death", False, False, True, 0)
    store.record_kill_event("rhellxt", "BOT_3", "Death", False, False, True, 0)
    store.record_kill_event("rhellxt", "BOT_4", "Death", False, False, True, 0)

    report_id = build_and_save_battle_report(
        store=store,
        map_id="MP_013",
        gamemode="ConquestSmall0",
        duration_seconds=900,
        winning_team=1,
        us_tickets=120,
        ru_tickets=0,
        human_players=[
            {"name": "AmigoRU", "guid": "EA_222", "team_id": 2, "squad_id": 1, "kills": 5, "deaths": 3, "score": 900}
        ],
        bot_count=20,
        round_weapons={
            "Death": {"weapon_id": "Death", "weapon_name": "Environment / Vehicle", "category": "Other", "kills": 4, "headshots": 0},
            "AKS74u": {"weapon_id": "AKS74u", "weapon_name": "AKS-74u", "category": "Carbine", "kills": 5, "headshots": 1},
        },
        vu_telemetry={
            "rhellxt": {
                "name": "rhellxt",
                "vehicles": {
                    "M1Abrams": {"kills": 4, "pvp_kills": 0, "bot_kills": 4, "headshots": 0, "pvp_headshots": 0}
                },
            },
            "bot_tank": {
                "name": "BOT_Tank",
                "vehicles": {
                    "T90": {"kills": 9, "pvp_kills": 0, "bot_kills": 9, "headshots": 0, "pvp_headshots": 0}
                },
            },
        },
        bot_prefixes=cfg.bot_prefixes,
    )
    assert report_id is not None

    detail = store.get_battle_report(report_id)
    assert detail is not None
    by_id = {w["weapon_id"]: w for w in detail["top_weapons"]}
    assert "Environment" not in by_id
    assert "Death" not in by_id
    assert "T90" not in by_id  # bot ignored
    assert by_id["M1Abrams"]["kills"] == 4

    rhellxt_profile = store.get_player_profile("rhellxt")
    rhellxt_weapons = {w["weapon_id"]: w for w in rhellxt_profile["weapons"]}
    assert "Death" not in rhellxt_weapons
    assert rhellxt_weapons["M1Abrams"]["bot_kills"] == 4
