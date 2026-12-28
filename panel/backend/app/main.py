"""FastAPI application for the BF3 Venice Unleashed Admin & Status Panel."""

from __future__ import annotations

from contextlib import asynccontextmanager
import logging
import os
import shlex
from typing import Any, Literal

from fastapi import Depends, FastAPI, HTTPException, Request, Response, status
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .auth import (
    SESSION_COOKIE_NAME,
    LoginRateLimiter,
    create_session_token,
    verify_credentials,
    verify_session_token,
)
from .collector import ServerCollector
from .config import Settings, load_settings
from .db import RankingStore, current_month_key
from .rcon import FrostbiteRconClient, RconError

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("bf3panel.api")


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class MapIndexRequest(BaseModel):
    index: int = Field(ge=0, le=500)


class MessageRequest(BaseModel):
    kind: Literal["say", "yell"] = "say"
    message: str = Field(min_length=1, max_length=256)
    target: Literal["all", "team", "player"] = "all"
    target_value: str | None = Field(default=None, max_length=64)
    duration: int = Field(default=10, ge=1, le=60)


class PlayerActionRequest(BaseModel):
    player_name: str = Field(min_length=1, max_length=64)
    reason: str = Field(default="Admin action", max_length=128)
    team_id: int = Field(default=1, ge=1, le=2)
    squad_id: int = Field(default=0, ge=0, le=8)


class RawRconRequest(BaseModel):
    command: str = Field(min_length=1, max_length=256)


def create_app(settings: Settings | None = None, start_collector: bool = True) -> FastAPI:
    cfg = settings or load_settings()
    store = RankingStore(cfg.db_path)
    rcon = FrostbiteRconClient(
        host=cfg.rcon_host,
        port=cfg.rcon_port,
        password=cfg.rcon_password,
        timeout=cfg.rcon_timeout,
    )
    collector = ServerCollector(cfg, store, rcon)
    limiter = LoginRateLimiter()

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        if start_collector:
            collector.start()
        try:
            yield
        finally:
            collector.stop()

    app = FastAPI(title="BF3 VU Admin & Status Panel", version="0.1.0", lifespan=lifespan)

    def require_admin(request: Request) -> str:
        token = request.cookies.get(SESSION_COOKIE_NAME)
        payload = verify_session_token(token, cfg.session_secret)
        if not payload:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Admin login required")
        return str(payload.get("u", "admin"))

    def run_rcon_or_502(*words: str) -> list[str]:
        try:
            resp = rcon.execute(*words)
        except RconError as exc:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
        if not resp or resp[0] != "OK":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"RCON rejected command: {' '.join(resp)}",
            )
        return resp

    # --- Public read-only endpoints ---

    @app.get("/api/health")
    def health() -> dict[str, Any]:
        snap = collector.get_snapshot()
        return {"status": "ok", "bf3_online": bool(snap.get("online"))}

    @app.get("/api/status")
    def get_status() -> dict[str, Any]:
        return collector.get_snapshot()

    @app.get("/api/rankings")
    def get_rankings(month: str | None = None, limit: int = 20) -> dict[str, Any]:
        safe_limit = max(1, min(limit, 50))
        target_month = month or current_month_key()
        return {
            "month": target_month,
            "next_update_seconds": collector.seconds_until_next_rank_refresh(),
            "entries": store.get_monthly_rankings(month=target_month, limit=safe_limit),
        }

    # --- Auth endpoints ---

    @app.get("/api/auth/me")
    def auth_me(request: Request) -> dict[str, Any]:
        token = request.cookies.get(SESSION_COOKIE_NAME)
        payload = verify_session_token(token, cfg.session_secret)
        if not payload:
            return {"authenticated": False, "username": None}
        return {"authenticated": True, "username": payload.get("u")}

    @app.post("/api/auth/login")
    def auth_login(body: LoginRequest, request: Request, response: Response) -> dict[str, Any]:
        client_ip = request.client.host if request.client else "unknown"
        if limiter.is_limited(client_ip):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many failed login attempts. Try again in a few minutes.",
            )
        if not verify_credentials(body.username, body.password, cfg.admin_username, cfg.admin_password):
            limiter.record_failure(client_ip)
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

        limiter.reset(client_ip)
        token = create_session_token(cfg.admin_username, cfg.session_secret, cfg.session_ttl_seconds)
        response.set_cookie(
            key=SESSION_COOKIE_NAME,
            value=token,
            max_age=cfg.session_ttl_seconds,
            httponly=True,
            samesite="lax",
            secure=cfg.cookie_secure,
            path="/",
        )
        store.log_admin_action(cfg.admin_username, "login", f"from {client_ip}")
        return {"authenticated": True, "username": cfg.admin_username}

    @app.post("/api/auth/logout")
    def auth_logout(response: Response) -> dict[str, Any]:
        response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
        return {"authenticated": False}

    # --- Admin RCON endpoints ---

    @app.post("/api/admin/map/switch")
    def admin_switch_map(body: MapIndexRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        run_rcon_or_502("mapList.setNextMapIndex", str(body.index))
        run_rcon_or_502("mapList.runNextRound")
        store.log_admin_action(admin, "map.switch", f"index={body.index}")
        collector.poll_once()
        return {"ok": True, "index": body.index}

    @app.post("/api/admin/map/next")
    def admin_set_next_map(body: MapIndexRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        run_rcon_or_502("mapList.setNextMapIndex", str(body.index))
        store.log_admin_action(admin, "map.next", f"index={body.index}")
        collector.poll_once()
        return {"ok": True, "index": body.index}

    @app.post("/api/admin/round/restart")
    def admin_restart_round(admin: str = Depends(require_admin)) -> dict[str, Any]:
        run_rcon_or_502("mapList.restartRound")
        store.log_admin_action(admin, "round.restart", "restarted current round")
        collector.poll_once()
        return {"ok": True}

    @app.post("/api/admin/round/next")
    def admin_next_round(admin: str = Depends(require_admin)) -> dict[str, Any]:
        run_rcon_or_502("mapList.runNextRound")
        store.log_admin_action(admin, "round.next", "skipped to next round")
        collector.poll_once()
        return {"ok": True}

    @app.post("/api/admin/message")
    def admin_send_message(body: MessageRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        if body.target == "all":
            target_args = ["all"]
        elif body.target == "team":
            if not body.target_value or body.target_value not in {"1", "2"}:
                raise HTTPException(status_code=400, detail="team target requires target_value '1' or '2'")
            target_args = ["team", body.target_value]
        else:
            if not body.target_value:
                raise HTTPException(status_code=400, detail="player target requires target_value")
            target_args = ["player", body.target_value]

        if body.kind == "yell":
            words = ["admin.yell", body.message, str(body.duration), *target_args]
        else:
            words = ["admin.say", body.message, *target_args]

        run_rcon_or_502(*words)
        store.log_admin_action(admin, f"message.{body.kind}", f"target={target_args} msg={body.message}")
        return {"ok": True}

    @app.post("/api/admin/player/kick")
    def admin_kick_player(body: PlayerActionRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        run_rcon_or_502("admin.kickPlayer", body.player_name, body.reason)
        store.log_admin_action(admin, "player.kick", f"{body.player_name}: {body.reason}")
        collector.poll_once()
        return {"ok": True}

    @app.post("/api/admin/player/kill")
    def admin_kill_player(body: PlayerActionRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        run_rcon_or_502("admin.killPlayer", body.player_name)
        store.log_admin_action(admin, "player.kill", body.player_name)
        return {"ok": True}

    @app.post("/api/admin/player/move")
    def admin_move_player(body: PlayerActionRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        run_rcon_or_502(
            "admin.movePlayer",
            body.player_name,
            str(body.team_id),
            str(body.squad_id),
            "true",
        )
        store.log_admin_action(
            admin,
            "player.move",
            f"{body.player_name} -> team={body.team_id} squad={body.squad_id}",
        )
        collector.poll_once()
        return {"ok": True}

    @app.post("/api/admin/rcon")
    def admin_raw_rcon(body: RawRconRequest, admin: str = Depends(require_admin)) -> dict[str, Any]:
        try:
            words = shlex.split(body.command)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=f"Invalid command syntax: {exc}") from exc
        if not words:
            raise HTTPException(status_code=400, detail="Empty command")
        if words[0].lower().startswith("login.") or words[0].lower() == "admin.password":
            raise HTTPException(status_code=403, detail="Credential commands are blocked in console")
        try:
            resp = rcon.execute(*words)
        except RconError as exc:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
        store.log_admin_action(admin, "rcon.raw", body.command)
        return {"ok": resp[0] == "OK" if resp else False, "response": resp}

    @app.get("/api/admin/audit")
    def admin_audit(admin: str = Depends(require_admin)) -> dict[str, Any]:
        _ = admin
        return {"entries": store.get_recent_audit(limit=30)}

    # --- Serve compiled React SPA if present ---
    static_dir = cfg.static_dir
    if static_dir and os.path.isdir(static_dir):
        assets_dir = os.path.join(static_dir, "assets")
        if os.path.isdir(assets_dir):
            app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

        index_html = os.path.join(static_dir, "index.html")

        @app.get("/{full_path:path}")
        def serve_spa(full_path: str) -> Response:
            if full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="Not found")
            candidate = os.path.join(static_dir, full_path)
            if full_path and os.path.isfile(candidate):
                return FileResponse(candidate)
            if os.path.isfile(index_html):
                return FileResponse(index_html)
            raise HTTPException(status_code=404, detail="Frontend bundle not found")

    return app


app = create_app()
