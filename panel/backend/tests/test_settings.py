"""Unit tests for SQLite panel settings and Startup.txt synchronization."""

from __future__ import annotations

from pathlib import Path

from app.auth import create_session_token, hash_password, verify_password, verify_session_token
from app.db import RankingStore
from app.startup_sync import sync_startup_vars


def test_password_hashing_and_role_session() -> None:
    hashed = hash_password("StrongPass123!")
    assert hashed.startswith("pbkdf2_sha256$")
    assert verify_password("StrongPass123!", hashed) is True
    assert verify_password("WrongPass", hashed) is False

    token = create_session_token("mod1", "secret-key", 3600, role="admin")
    payload = verify_session_token(token, "secret-key")
    assert payload is not None
    assert payload["u"] == "mod1"
    assert payload["r"] == "admin"


def test_admin_users_crud(tmp_path: Path) -> None:
    store = RankingStore(str(tmp_path / "users.db"))
    assert store.list_users() == []

    store.upsert_user("mod1", hash_password("pass1234"), "admin")
    user = store.get_user("MOD1")
    assert user is not None
    assert user["role"] == "admin"
    assert verify_password("pass1234", user["password_hash"]) is True

    assert store.delete_user("mod1") is True
    assert store.get_user("mod1") is None


def test_admin_user_password_update(tmp_path: Path) -> None:
    store = RankingStore(str(tmp_path / "users_pw.db"))
    store.upsert_user("mod1", hash_password("InitialPass1!"), "admin")
    store.upsert_user("mod1", hash_password("UpdatedPass2!"), "admin")
    updated = store.get_user("mod1")
    assert updated is not None
    assert updated["role"] == "admin"
    assert verify_password("InitialPass1!", updated["password_hash"]) is False
    assert verify_password("UpdatedPass2!", updated["password_hash"]) is True


def test_panel_settings_roundtrip(tmp_path: Path) -> None:
    store = RankingStore(str(tmp_path / "panel.db"))
    assert store.get_panel_settings() == {}

    saved = store.set_panel_settings(
        {
            "title": "CUSTOM VU SERVER",
            "rules": ["Rule 1", "Rule 2"],
            "ranking_note": "Custom ranking info",
        }
    )
    assert saved["title"] == "CUSTOM VU SERVER"
    assert saved["rules"] == ["Rule 1", "Rule 2"]
    assert saved["ranking_note"] == "Custom ranking info"

    # Setting a key to None removes the override
    after = store.set_panel_settings({"ranking_note": None})
    assert "ranking_note" not in after
    assert after["title"] == "CUSTOM VU SERVER"


def test_sync_startup_vars_updates_and_protects_admin_password(tmp_path: Path) -> None:
    startup = tmp_path / "Startup.txt"
    startup.write_text(
        'admin.password "topsecret"\n'
        'vars.friendlyFire false\n'
        'vars.serverName "Old Name"\n',
        encoding="utf-8",
    )

    ok = sync_startup_vars(
        str(startup),
        {
            "admin.password": "hacked",
            "vars.friendlyFire": "true",
            "vars.serverName": "New Cool Server",
            "vu.ColorCorrectionEnabled": "false",
        },
    )
    assert ok is True
    content = startup.read_text(encoding="utf-8")
    assert 'admin.password "topsecret"' in content
    assert "hacked" not in content
    assert "vars.friendlyFire true" in content
    assert 'vars.serverName "New Cool Server"' in content
    assert "vu.ColorCorrectionEnabled false" in content


def test_panel_settings_request_separates_title_and_server_name() -> None:
    from app.main import PanelSettingsRequest

    req = PanelSettingsRequest(
        title="Sorocaba BattlePanel",
        subtitle="VENICE UNLEASHED · HARDCORE 60Hz",
        server_name="SOROCABA GAMERS | Hardcore | 60Hz",
    )
    assert req.title == "Sorocaba BattlePanel"
    assert req.subtitle == "VENICE UNLEASHED · HARDCORE 60Hz"
    assert req.server_name == "SOROCABA GAMERS | Hardcore | 60Hz"
    assert req.sync_server_name is False


def test_server_banner_upload_serve_and_delete(tmp_path: Path) -> None:
    import base64
    from dataclasses import replace
    from fastapi.testclient import TestClient

    from app.config import load_settings
    from app.main import create_app

    startup = tmp_path / "Startup.txt"
    startup.write_text('vars.serverName "Test"\n', encoding="utf-8")

    cfg = replace(
        load_settings(),
        db_path=str(tmp_path / "panel.db"),
        startup_txt_path=str(startup),
        admin_username="super",
        admin_password="SuperSecretPassword!",
        session_secret="test-secret-key",
        static_dir=str(tmp_path / "static"),
    )
    app = create_app(settings=cfg, start_collector=False)
    client = TestClient(app)

    # Not uploaded yet -> 404
    assert client.get("/server-banner.jpg").status_code == 404

    # Authenticate as superadmin
    login = client.post(
        "/api/auth/login",
        json={"username": "super", "password": "SuperSecretPassword!"},
    )
    assert login.status_code == 200

    # Reject non-JPEG payload (PNG magic bytes)
    png_b64 = base64.b64encode(b"\x89PNG\r\n\x1a\nfake-png-data").decode("ascii")
    bad = client.post(
        "/api/admin/server-banner",
        json={"image_base64": png_b64, "apply_rcon": False},
    )
    assert bad.status_code == 400

    # Accept valid JPEG payload
    fake_jpg = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9"
    jpg_b64 = "data:image/jpeg;base64," + base64.b64encode(fake_jpg).decode("ascii")
    up = client.post(
        "/api/admin/server-banner",
        json={
            "image_base64": jpg_b64,
            "apply_rcon": True,
            "public_url": "https://bf3.example.org/server-banner.jpg",
        },
    )
    assert up.status_code == 200
    body = up.json()
    assert body["ok"] is True
    assert body["size_bytes"] == len(fake_jpg)
    assert body["banner_url"] == "https://bf3.example.org/server-banner.jpg"
    assert body["synced_startup"] is True
    assert 'vu.ServerBanner "https://bf3.example.org/server-banner.jpg"' in startup.read_text(encoding="utf-8")

    # Public GET serves the exact JPEG bytes
    served = client.get("/server-banner.jpg")
    assert served.status_code == 200
    assert served.headers["content-type"].startswith("image/jpeg")
    assert served.content == fake_jpg

    # Delete removes the file and returns 404 afterwards
    deleted = client.delete("/api/admin/server-banner")
    assert deleted.status_code == 200
    assert client.get("/server-banner.jpg").status_code == 404
