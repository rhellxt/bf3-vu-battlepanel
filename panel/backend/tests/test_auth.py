"""Unit tests for admin auth and rate limiting."""

from __future__ import annotations

from app.auth import (
    LoginRateLimiter,
    create_session_token,
    verify_credentials,
    verify_session_token,
)


def test_session_token_roundtrip_and_tamper_rejection() -> None:
    secret = "test-secret-key"
    token = create_session_token("admin", secret, ttl_seconds=60)
    payload = verify_session_token(token, secret)
    assert payload is not None
    assert payload["u"] == "admin"

    assert verify_session_token(token + "x", secret) is None
    assert verify_session_token(token, "wrong-secret") is None


def test_verify_credentials_rejects_empty_expected_password() -> None:
    assert verify_credentials("admin", "pass", "admin", "pass") is True
    assert verify_credentials("admin", "wrong", "admin", "pass") is False
    assert verify_credentials("admin", "", "admin", "") is False


def test_rate_limiter_blocks_after_threshold() -> None:
    limiter = LoginRateLimiter(max_attempts=3, window_seconds=60)
    assert limiter.is_limited("1.2.3.4") is False
    for _ in range(3):
        limiter.record_failure("1.2.3.4")
    assert limiter.is_limited("1.2.3.4") is True
    limiter.reset("1.2.3.4")
    assert limiter.is_limited("1.2.3.4") is False
