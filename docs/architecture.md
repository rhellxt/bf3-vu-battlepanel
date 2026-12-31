# Architecture

This document describes the system topology, trust boundaries, and planned design for the BF3
Venice Unleashed (VU) server stack, automation, and web admin panel.

## System topology

```mermaid
flowchart LR
    Admin["Admin / Player Browser"] -->|"HTTPS :8443"| NPM["Nginx Proxy Manager"]
    NPM -->|"HTTP internal"| Panel["BF3 Web Admin Panel<br/>(Auth + API + UI)"]
    Panel -->|"Frostbite RCON TCP :47200<br/>(internal only)"| BF3["BF3 VU Dedicated Server<br/>(Pelican Wings / Wine 10)"]
    Pelican["Pelican Panel<br/>(internal)"] -->|"Wings API"| BF3
    Players["BF3 VU Clients"] -->|"Game :25200 + Harmony :7948"| BF3
    Auto["Automation Scripts<br/>(Health / Backups / Alerts)"] -->|"RCON & Docker inspect"| BF3
```

## Components

1. **BF3 VU Dedicated Server (Pelican Wings)**
   - Runs under `ghcr.io/parkervcp/yolks:wine_10` (`WINEARCH=win64`).
   - Mounts base BF3 game files read-only (`/bf3`) and the persistent VU instance read-write
     (`/home/container`).
   - Exposes game traffic (`25200` TCP/UDP), Harmony/VU (`7948` TCP/UDP), and Frostbite RCON
     (`47200` TCP/UDP).

2. **Web Admin & Status Panel (`panel/`)**
   - Built with **FastAPI + SQLite** (`panel/backend/`) and **React + Vite + Tailwind CSS**
     (`panel/frontend/`), packaged into a single Docker image (`panel/Dockerfile`, port `8098`).
   - **Whitelabel & Bilingual (`EN` / `PT-BR`):** configurable via `.env` and SQLite overrides
     (`panel_settings`), with an in-header language toggle (`DEFAULT_LOCALE`).
   - Exposed publicly through Nginx Proxy Manager (TLS + security headers + anti-bot).
   - **Public read-only dashboard:** live match status with official BF3 map artwork banner,
     tickets, map rotation (`MapList`), real-time US vs RU scoreboard with `fun-bots` anti-bot
     separation and live difficulty detection, **Live Kill Feed & In-Game Chat** on the Scoreboard
     tab (`GET /api/live-feed`), **Monthly Ranking** with archived month selector & **Hall of Fame**
     champions (`GET /api/rankings?month=YYYY-MM`), **Server Arsenal** (`GET /api/arsenal`) with
     512×308 Battlelog weapon/vehicle renders and real-world military datasheets, **Battle Reports**
     match history (`GET /api/reports`, `GET /api/reports/{id}`) automatically recorded on
     `server.onRoundOver*` (with optional `BattlePanelTelemetry` v1.3.0 VU mod enrichment via
     `bp.roundStats` for revives, longest kill/headshot distance, multi-kills, roadkills,
     individualized vehicles, kits, and strict `pvp_*` human-vs-human stats), **Server Records**
     (`GET /api/records?mode=pvp|all&month=YYYY-MM`) defaulting to PvP-only records with Top 3
     podiums and direct `#ID` report links, **Server Activity** timeline with Most Played Maps and
     Most Played Modes (`GET /api/activity`), clickable **Battlelog-style Player Combat Dossier** (weapons, headshots, HS %, best killstreak, melee/dogtags, favorite victim &
     nemesis), rules/specs with live VU telemetry (`vu.FrequencyMode`, `vu.Fps`,
     `modList.ListRunning`), and a step-by-step **How To Play / Guia** onboarding tab.
   - **Role-Based Admin mode (`superadmin` vs `admin`):** username/password login
     (`POST /api/auth/login`) with HMAC-signed `HttpOnly` session cookies, login rate limiting, and
     PBKDF2-SHA256 hashed SQLite users (`admin_users`) alongside the primary `.env` superadmin.
     - **`admin`:** map switching, next-map queue, round restart/skip, `admin.say`/`admin.yell` (and
       optional fullscreen Big Yell), player move/kill/kick/ban (`banList.add`), `BanList` unban
       management (`banList.list` / `banList.remove`), `MapList` rotation editing with BF3/VU
       map-to-mode compatibility filtering and shared admin MapList presets, self-service password
       change, and audit log.
     - **`superadmin`:** categorized Admin Panel unlocking **Fun-Bots live control** (1-click
       Easy/Medium/Hard/Insane presets, live spawn/kill/kick, `SpawnMode`, `BotWeapon`, `BotKit`,
       toggles, and `funbots.saveall`), Branding & Rules editor (with live `vars.serverName` sync
       across RCON, `Startup.txt`, and Pelican Client API `SERVER_NAME`, plus auto-versioned
       `/server-banner{N}.jpg` VU browser banner uploads), 1-click Gameplay Presets & Special Mode
       Launchers (Gun Master, TDM, Conquest, CTF), live Frostbite/VU toggles, `modList.*` Mod
       Manager, raw Frostbite RCON console, Admin User Management, complete Superadmin Stats Reset
       (including `server_activity` and autoincrement sequence reset), optional `Startup.txt`
       synchronization (`STARTUP_TXT_PATH`), and an explicit BF3 Server Restart button (Pelican
       Client API or RCON `admin.shutDown`) with online-player confirmation modal.
   - Communicates with the BF3 VU server over the **Frostbite 2 RCON TCP protocol** (`47200/tcp`) on
     the internal network only, using both a 5s status poller (`collector.py`, which also triggers
     `mapList.restartRound` when the first human joins a round idle for ≥90s) and a persistent
     event stream (`event_listener.py`, `admin.eventsEnabled true`) for live `player.onKill`,
     `player.onChat`, and `server.onRoundOver*` telemetry; player IP addresses are stripped before
     reaching the API.

3. **Automation & Operations (Planned)**
   - Periodic health monitoring (container status + RCON responsiveness).
   - Detection and alerting for `EACoreServer` / expired `EA_TOKEN` crashes.
   - Controlled backup of `vu/instance/Admin/` configs and logs (excluding secrets from git).

## Trust boundaries and security

- **External internet:** only BF3 game/VU ports (`25200`, `7948`) and the Nginx Proxy Manager HTTPS
  port (`8443`) are reachable externally.
- **Frostbite RCON (`47200/tcp`):** internal only. The RCON password is stored exclusively in
  environment variables on the host and never sent to the browser.
- **Web Panel auth:** every mutating endpoint requires a valid authenticated session (`admin` for
  match/player moderation; `superadmin` strictly enforced with `403 Forbidden` for RCON console,
  server settings/presets, mods, user management, and server restarts).
- **Timeouts and isolation:** every RCON request uses a short connect/read timeout so an offline or
  restarting game server degrades the UI cleanly without blocking requests.
