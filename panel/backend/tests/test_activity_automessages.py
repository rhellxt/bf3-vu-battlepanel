"""Tests for activity history, 1v1 player comparator, auto-messages scheduler, and mapvote."""

from __future__ import annotations

import os
from pathlib import Path
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.collector import ServerCollector
from app.config import Settings
from app.db import RankingStore


def _make_settings(tmp_path: Path) -> Settings:
    return Settings(
        rcon_host="127.0.0.1",
        rcon_port=47200,
        rcon_password="secret",
        rcon_timeout=1.0,
        server_title="Test",
        server_subtitle="Sub",
        server_join_address="127.0.0.1:7948",
        server_tickrate="60Hz",
        server_vu_version="VU 1.0.0",
        server_mods=("vu-mapvote",),
        server_rules=(),
        footer_text="",
        default_locale="pt-BR",
        bot_prefixes=("bot_",),
        bot_difficulty="Medium",
        admin_username="admin",
        admin_password="password123",
        session_secret="test-secret-key",
        session_ttl_seconds=3600,
        cookie_secure=False,
        db_path=str(tmp_path / "panel.db"),
        startup_txt_path="",
        pelican_url="",
        pelican_api_key="",
        pelican_server_id="",
        poll_interval_seconds=60,
        rank_flush_interval_seconds=60,
        static_dir=str(tmp_path / "missing"),
    )


def test_activity_summary_and_player_comparator(tmp_path: Path) -> None:
    store = RankingStore(str(tmp_path / "act.db"))
    store.record_activity_sample(
        human_count=4,
        bot_count=8,
        map_id="MP_001",
        map_name="Grand Bazaar",
        gamemode="ConquestSmall0",
        gamemode_label="Conquest Small",
    )
    store.record_activity_sample(
        human_count=10,
        bot_count=4,
        map_id="MP_Subway",
        map_name="Operation Metro",
        gamemode="ConquestSmall0",
        gamemode_label="Conquest Small",
    )

    summary = store.get_activity_summary(hours=24)
    assert summary["total_samples"] == 2
    assert summary["peak_humans"] == 10
    assert summary["avg_humans"] == 7.0
    assert summary["top_maps"][0]["map_id"] == "MP_Subway"

    # Seed combat profiles & direct rivalry between Alpha and Bravo
    store.record_kill_event(
        killer_name="Alpha",
        victim_name="Bravo",
        raw_weapon="M16A3",
        headshot=True,
        killer_is_bot=False,
        victim_is_bot=False,
    )
    store.record_kill_event(
        killer_name="Alpha",
        victim_name="Bravo",
        raw_weapon="M16A3",
        headshot=False,
        killer_is_bot=False,
        victim_is_bot=False,
    )
    store.record_kill_event(
        killer_name="Bravo",
        victim_name="Alpha",
        raw_weapon="AEK-971",
        headshot=False,
        killer_is_bot=False,
        victim_is_bot=False,
    )

    known = store.list_known_players()
    assert "Alpha" in known and "Bravo" in known

    cmp_data = store.compare_players("Alpha", "Bravo")
    assert cmp_data["head_to_head"] == {"a_kills_b": 2, "b_kills_a": 1, "total": 3}
    assert cmp_data["head_to_head_monthly"]["a_kills_b"] == 2
    assert cmp_data["head_to_head_monthly"]["b_kills_a"] == 1
    assert cmp_data["head_to_head_monthly"]["total"] == 3
    assert cmp_data["player_a"]["player_name"] == "Alpha"
    assert cmp_data["player_b"]["player_name"] == "Bravo"

    # Multi-month totals aggregate across all months while an unplayed month returns monthly=None
    store.add_player_delta("2026-11", "alpha", "Alpha", 10, 4, 2500, 300, 1)
    store.add_player_delta("2026-12", "alpha", "Alpha", 15, 6, 4000, 600, 2)
    store.add_player_delta("2026-12", "bravo", "Bravo", 8, 5, 1800, 240, 0)
    cmp_empty_month = store.compare_players("Alpha", "Bravo", month="2099-01")
    assert cmp_empty_month["player_a"]["monthly"] is None
    assert cmp_empty_month["player_a"]["totals"]["kills"] == 25
    assert cmp_empty_month["player_a"]["totals"]["score"] == 6500
    assert cmp_empty_month["player_b"]["monthly"] is None
    assert cmp_empty_month["player_b"]["totals"]["kills"] == 8
    assert cmp_empty_month["player_b"]["totals"]["score"] == 1800
    assert cmp_empty_month["head_to_head"] == {"a_kills_b": 2, "b_kills_a": 1, "total": 3}
    assert cmp_empty_month["head_to_head_monthly"] == {
        "month": "2099-01",
        "a_kills_b": 0,
        "b_kills_a": 0,
        "total": 0,
    }


def test_auto_messages_scheduler_rotates_and_respects_min_humans(tmp_path: Path) -> None:
    settings = _make_settings(tmp_path)
    store = RankingStore(settings.db_path)
    rcon = MagicMock()
    rcon.execute.return_value = ["OK"]
    collector = ServerCollector(settings, store, rcon)

    store.set_auto_messages_config(
        {
            "enabled": True,
            "interval_minutes": 5,
            "kind": "say",
            "min_humans": 1,
            "messages": ["Msg 1", "Msg 2"],
        }
    )

    # 0 humans -> should NOT send
    collector._maybe_send_auto_message(human_count=0, now=1000.0)
    assert rcon.execute.call_count == 0

    # 1 human -> sends Msg 1
    collector._maybe_send_auto_message(human_count=1, now=1000.0)
    rcon.execute.assert_called_with("admin.say", "Msg 1", "all")

    # Too soon (100s < 300s) -> does not send
    collector._maybe_send_auto_message(human_count=2, now=1100.0)
    assert rcon.execute.call_count == 1

    # After interval -> rotates to Msg 2
    collector._maybe_send_auto_message(human_count=2, now=1305.0)
    rcon.execute.assert_called_with("admin.say", "Msg 2", "all")


def test_api_activity_compare_automessages_and_mapvote(tmp_path: Path) -> None:
    os.environ["DB_PATH"] = str(tmp_path / "boot.db")
    from app.main import create_app

    settings = _make_settings(tmp_path)
    app = create_app(settings=settings, start_collector=False)
    client = TestClient(app)

    assert client.get("/api/activity?hours=24").status_code == 200
    assert client.get("/api/players/list").status_code == 200
    cmp_res = client.get("/api/players/compare?a=Alpha&b=Bravo")
    assert cmp_res.status_code == 200
    assert cmp_res.json()["head_to_head"]["total"] == 0

    login = client.post("/api/auth/login", json={"username": "admin", "password": "password123"})
    assert login.status_code == 200

    with patch("app.rcon.FrostbiteRconClient.execute", return_value=["OK"]):
        upd = client.put(
            "/api/admin/auto-messages",
            json={
                "enabled": True,
                "interval_minutes": 15,
                "kind": "yell",
                "yell_duration": 10,
                "min_humans": 1,
                "messages": ["Bem-vindo!", "Veja o ranking!"],
            },
        )
        assert upd.status_code == 200
        assert upd.json()["enabled"] is True
        assert upd.json()["messages"] == ["Bem-vindo!", "Veja o ranking!"]

        tst = client.post(
            "/api/admin/auto-messages/test",
            json={"message": "Teste ao vivo", "kind": "say"},
        )
        assert tst.status_code == 200

        mv = client.post("/api/admin/mapvote/start")
        assert mv.status_code == 200
