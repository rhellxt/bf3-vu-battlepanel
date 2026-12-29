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
