"""Tests for VU-Loading config parser/writer and API endpoints."""

from __future__ import annotations

import base64
import os
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.config import Settings
from app.vu_loading import (
    parse_vu_loading_config,
    parse_vu_loading_hold_seconds,
    parse_vu_loading_info,
    read_vu_loading_config,
    read_vu_loading_hold_seconds,
    read_vu_loading_info,
    render_vu_loading_config,
    write_vu_loading_config,
)


def _make_settings(tmp_path: Path) -> Settings:
    admin_dir = tmp_path / "Admin"
    (admin_dir / "Mods" / "VU-Loading" / "ext" / "Shared").mkdir(parents=True, exist_ok=True)
    startup = admin_dir / "Startup.txt"
    startup.write_text('vars.serverName "Test"\n', encoding="utf-8")
    cfg = admin_dir / "Mods" / "VU-Loading" / "ext" / "Shared" / "config.lua"
    cfg.write_text(
        'CONFIG = {\n    RULES = {\n        "No base rape",\n    },\n    MAPS = {},\n}\n',
        encoding="utf-8",
    )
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
        server_mods=("VU-Loading",),
        server_rules=("Panel Rule 1", "Panel Rule 2"),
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
        startup_txt_path=str(startup),
        pelican_url="",
        pelican_api_key="",
        pelican_server_id="",
        poll_interval_seconds=60,
        rank_flush_interval_seconds=60,
        static_dir=str(tmp_path / "missing_static"),
    )


def test_parse_and_render_roundtrip() -> None:
    sample = r"""
CONFIG = {
    RULES = {
        --"Commented rule",
        "No cheating",
        "Respect \"all\" players",
    },
    MAPS = {
        --[[
        ["MP_003"] = {
            "https://ignored.example/01.jpg",
        },
        ]]
        ["MP_001"] = {
            "https://example.com/mp001-1.jpg",
            "https://example.com/mp001-2.jpg",
        },
    }
}
"""
    rules, maps = parse_vu_loading_config(sample)
    assert rules == ["No cheating", 'Respect "all" players']
    assert maps == {
        "MP_001": [
            "https://example.com/mp001-1.jpg",
            "https://example.com/mp001-2.jpg",
        ]
    }

    rendered = render_vu_loading_config(
        rules,
        maps,
        hold_seconds=5,
        info=["Discord: https://discord.gg/example", "Panel: https://example.com"],
    )
    rules2, maps2 = parse_vu_loading_config(rendered)
    assert rules2 == rules
    assert maps2 == maps
    assert parse_vu_loading_hold_seconds(rendered) == 5.0
    assert parse_vu_loading_info(rendered) == [
        "Discord: https://discord.gg/example",
        "Panel: https://example.com",
    ]


def test_read_and_write_config_on_disk(tmp_path: Path) -> None:
    settings = _make_settings(tmp_path)
    exists, rules, maps = read_vu_loading_config(settings.startup_txt_path)
    assert exists is True
    assert rules == ["No base rape"]
    assert maps == {}

    ok = write_vu_loading_config(
        settings.startup_txt_path,
        ["Regra 1", "Regra 2"],
        {"MP_Subway": ["https://example.com/metro.jpg"]},
        hold_seconds=6.5,
        info=["Site: https://example.com"],
    )
    assert ok is True

    exists2, rules2, maps2 = read_vu_loading_config(settings.startup_txt_path)
    assert exists2 is True
    assert rules2 == ["Regra 1", "Regra 2"]
    assert maps2 == {"MP_Subway": ["https://example.com/metro.jpg"]}
    assert read_vu_loading_info(settings.startup_txt_path) == ["Site: https://example.com"]
    assert read_vu_loading_hold_seconds(settings.startup_txt_path) == 6.5


def test_vu_loading_api_endpoints(tmp_path: Path) -> None:
    os.environ["DB_PATH"] = str(tmp_path / "boot.db")
    from app.main import create_app

    settings = _make_settings(tmp_path)
    app = create_app(settings=settings, start_collector=False)
    client = TestClient(app)

    login = client.post("/api/auth/login", json={"username": "admin", "password": "password123"})
    assert login.status_code == 200

    def fake_rcon(cmd: str, *args: str) -> list[str]:
        if cmd == "modList.List":
            return ["OK", "VU-Loading"]
        if cmd == "modList.ListAvailable":
            return ["OK", "VU-Loading"]
        if cmd == "vars.serverDescription":
            return ["OK", "Bem-vindo ao servidor"]
        if cmd == "vuloading.getConfig":
            return ["OK", '{"rules":["Regra RCON"],"maps":{},"hold_seconds":5}']
        if cmd == "vuloading.setConfig":
            return ["OK"]
        return ["OK"]

    with patch("app.rcon.FrostbiteRconClient.execute", side_effect=fake_rcon):
        res = client.get("/api/admin/vu-loading")
        assert res.status_code == 200
        body = res.json()
        assert body["installed"] is True
        assert body["configured"] is True
        assert body["rcon_bridge"] is True
        assert body["file_sync_enabled"] is True
        assert body["server_description"] == "Bem-vindo ao servidor"
        assert body["rules"] == ["Regra RCON"]
        assert body["hold_seconds"] == 5.0
        assert body["panel_rules"] == ["Panel Rule 1", "Panel Rule 2"]

        upd = client.put(
            "/api/admin/vu-loading",
            json={
                "server_description": "Servidor Hardcore 60Hz",
                "rules": ["Sem base rape", "Respeite os jogadores"],
                "maps": {
                    "MP_001": ["https://example.com/bazaar.jpg", "invalid-url"],
                },
                "hold_seconds": 7,
            },
        )
        assert upd.status_code == 200
        ubody = upd.json()
        assert ubody["synced_rcon"] is True
        assert ubody["synced_file"] is True
        assert ubody["synced_description"] is True
        assert ubody["synced_startup"] is True
        assert ubody["hold_seconds"] == 7.0
        assert ubody["maps"] == {"MP_001": ["https://example.com/bazaar.jpg"]}

        # Upload a valid minimal JPEG and verify public serving + delete
        tiny_jpg = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9"
        up = client.post(
            "/api/admin/vu-loading/upload-image",
            json={
                "map_id": "MP_001",
                "image_base64": "data:image/jpeg;base64," + base64.b64encode(tiny_jpg).decode("ascii"),
            },
        )
        assert up.status_code == 200
        up_data = up.json()
        filename = up_data["filename"]
        assert up_data["url"].endswith(f"/loading-images/MP_001/{filename}")

        served = client.get(f"/loading-images/MP_001/{filename}")
        assert served.status_code == 200
        assert served.content == tiny_jpg

        deleted = client.delete(f"/api/admin/vu-loading/upload-image/MP_001/{filename}")
        assert deleted.status_code == 200
        assert deleted.json()["removed"] is True

        missing = client.get(f"/loading-images/MP_001/{filename}")
        assert missing.status_code == 404
