<p align="center">
  <img src="panel/frontend/public/favicon.svg" alt="BF3 VU BattlePanel Logo" width="84" />
</p>

<h1 align="center">BF3 VU BattlePanel</h1>

<p align="center">
  A lightweight, self-hosted, <strong>whitelabel</strong> Tactical HUD status dashboard, Battlelog-style combat tracker, and Frostbite 2 RCON admin panel for <strong>Battlefield 3: Venice Unleashed (VU)</strong> dedicated servers — built as a companion to <a href="https://pelican.dev/">Pelican Panel</a>.
</p>

Packaged as a **single Docker container** (FastAPI + SQLite + React/Vite/Tailwind) with zero
external database dependencies.

<p align="center">
  <img src="docs/images/dashboard.png" alt="BF3 VU BattlePanel — Tactical HUD Dashboard" width="100%" />
</p>

## Screenshots

### Live Scoreboard, Kill Feed & In-Game Chat

![Live Scoreboard, Kill Feed and In-Game Chat](docs/images/live-scoreboard.png)

### Monthly Human-Only Ranking & 1v1 Head-to-Head Comparator

<table>
  <tr>
    <td><img src="docs/images/monthly-ranking.png" alt="Monthly Ranking and Hall of Fame" /></td>
    <td><img src="docs/images/player-comparator.png" alt="Head-to-Head 1v1 Player Comparator" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Monthly human-only ranking &amp; Hall of Fame</sub></td>
    <td align="center"><sub>Head-to-Head 1v1 Player Comparator</sub></td>
  </tr>
</table>

### Server Arsenal & Technical Military Datasheets

<table>
  <tr>
    <td width="64%"><img src="docs/images/arsenal.png" alt="Server Arsenal Weapon and Vehicle Leaderboard" /></td>
    <td width="36%"><img src="docs/images/arsenal-detail.png" alt="M1 Abrams Technical Datasheet and Top Specialists" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Global weapon &amp; vehicle leaderboard (Overall / PvP Only)</sub></td>
    <td align="center"><sub>Technical datasheet modal &amp; Top Specialists</sub></td>
  </tr>
</table>

### Automatic Battle Reports & Match Detail

<table>
  <tr>
    <td width="62%"><img src="docs/images/battle-reports.png" alt="Battle Reports Match History" /></td>
    <td width="38%"><img src="docs/images/battle-report-detail.png" alt="Battle Report Match Detail Modal" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Automatic round-by-round Battle Reports history</sub></td>
    <td align="center"><sub>Detailed match breakdown with VU Telemetry+ highlights</sub></td>
  </tr>
</table>

### Server Records & All-Time Milestones

![Server Records and All-Time Milestones](docs/images/records.png)

## Features

- **BF3 Tactical HUD UI (Bilingual `EN` / `PT-BR`):** Responsive dark HUD with an in-header
  language switcher and configurable default locale (`DEFAULT_LOCALE`).
- **100% Whitelabel via `.env`:** Customize server title, subtitle, join address, tickrate,
  VU version, active mods list, custom community rules, and footer text without touching code.
- **Public Live Dashboard:**
  - Server online/offline status, live player count, round timer, uptime, and real browser RTT ping.
  - Current match card with US Marines vs Russian Forces live ticket bar.
  - Full `MapList` rotation grouped by game mode, highlighting current and next maps.
  - Real-time US vs RU scoreboard with automatic **`fun-bots` anti-bot separation**.
  - **Monthly Human-Only Ranking & Hall of Fame:** Monthly rankings (Score, K/D, SPM, Wins)
    persisted in SQLite with a month-history selector to browse archived months and an automatic
    **Hall of Fame** showcasing the `#1` champion of every completed month.
  - **Battlelog-Style Player Combat Dossier:** Persistent Frostbite RCON event listener
    (`admin.eventsEnabled true`) captures `player.onKill` in real time — click any player in the
    scoreboard or ranking to view Top Weapons/Vehicles, Headshots & HS %, Best Killstreak,
    Melee/Dogtag kills, Favorite Victim, and Nemesis (human vs. bot kills separated).
  - **Live Kill Feed & In-Game Chat:** Real-time kill feed (weapon, headshot badge, clickable
    players) and in-game chat stream (`ALL` / `US` / `RU` / `SQUAD`) powered by the persistent
    Frostbite RCON event listener.
  - **Server Arsenal & Real-World Technical Datasheets:** Global weapon & vehicle leaderboard
    (`Overall` / `PvP Only`) with local **512×308** Battlelog transparent renders, real-world
    military datasheets (manufacturer, role, caliber/armament, crew, top speed, engine, weight),
    and Top 10 specialists per item.
  - **Server Activity (24h/7d):** Live SVG timeline of human vs bot activity alongside **Most Played
    Maps** and **Most Played Modes** breakdowns.
  - **Automatic Battle Reports (Match History):** Captures every completed round with human players
    (`server.onRoundOver*`) with map artwork, US vs RU final scoreboards, MVP, Top Killer, Best
    Streak, Headshots, and Top Weapons — plus optional enrichment via the bundled server-side
    `mods/BattlePanelTelemetry` v1.3.0 VU Lua mod (`bp.roundStats`) for Revives, Longest Kill &
    Headshot distance (m), Multi-Kills, Roadkills, Individualized Vehicles, and strict PvP stats.
  - **Server Records (`/records`):** Dedicated tab showcasing PvP-only (default) or Overall server
    records (Longest Kill, Longest Headshot, Multi-Kill, Killstreak, Dogtag Hunter, Nemesis,
    Vehicle Ace, Closest Finish, Longest Match, etc.) with Top 3 podiums, date/time, and direct
    links to each Battle Report `#ID`.
- **Role-Based Admin Mode (`superadmin` vs `admin`):**
  - HMAC-signed `HttpOnly` cookie sessions with login rate limiting and PBKDF2-SHA256 password hashing.
  - **Normal `admin`:** map switching, next-map queue, round restart/skip, in-game `admin.say`/`admin.yell` (plus optional fullscreen **Big Yell** via `BetterIngameAdmin` RCON bridge), player move/kill/kick/ban, `BanList` unban manager, `MapList` rotation editor (add/remove/reorder with BF3 map-mode compatibility filtering and shared admin MapList presets), self-service password change, and audit log.
  - **`superadmin`:** full access to **Fun-Bots live control** (1-click Very Easy/Easy/Medium/Hard/Insane presets, spawn/kill/kick, `SpawnMode`, `AdditionalBotSpawnDelay`, `BotWeapon`, `BotKit`, `funbots.saveall`), **VU-Loading** manager (4K map artwork, rules, and configurable post-load hold delay), Branding & Rules editor (with live `vars.serverName` sync across RCON, `Startup.txt`, and Pelican Client API `SERVER_NAME`, plus auto-versioned `/server-banner{N}.jpg` VU browser banner uploads), 1-click Gameplay Presets & Special Mode Launchers, live Frostbite/VU toggles, `modList.*` Mod Manager, raw Frostbite RCON console, Admin User Management, complete Stats Reset, and an explicit BF3 Server Restart button.

## Supported Optional VU Mods

BattlePanel works out of the box with any stock BF3 VU server over Frostbite 2 RCON. Installing
optional Venice Unleashed mods unlocks additional live integrations (all gracefully optional):

- **`BattlePanelTelemetry`** *(bundled in [`mods/BattlePanelTelemetry/`](mods/BattlePanelTelemetry/))* — Extended Battle Report telemetry (revives, longest kill/headshot distance, multi-kills, objective events, roadkills, individualized vehicles, and player kits).
- **`fun-bots`** — Automatic anti-bot scoreboard/ranking separation + live difficulty presets (`Very Easy` to `Insane`) and bot management.
- **`vu-mapvote`** — End-of-round WebUI map voting controlled from **Admin → AUTO-MSG & MAPVOTE** (patched server script in [`mods/patches/vu-mapvote/`](mods/patches/vu-mapvote/ext/server/__init__.lua)).
- **`VU-Loading` (V10)** — Live 4K loading screen manager (rules + per-map artwork upload/URLs) via RCON bridge ([`mods/patches/vu-loading/`](mods/patches/vu-loading/ext/Server/__init__.lua)).
- **`BetterIngameAdmin`** — Optional fullscreen **Big Yell** overlay via RCON bridge ([`mods/patches/better-ingame-admin/`](mods/patches/better-ingame-admin/bigyell-rcon-snippet.lua)).
- **`gameAdmin`** — Standard in-game admin permissions alongside BattlePanel.

See the step-by-step setup guide in **[Optional VU Mods Integration](docs/mods-integration.md)**.

## Quick Start (Docker Compose)

### Option A — Interactive Setup + Pre-Built GHCR Image (Recommended)

1. Clone the repository and enter `panel/`:

   ```bash
   git clone https://github.com/rhellxt/bf3-vu-battlepanel.git
   cd bf3-vu-battlepanel/panel
   ```

2. Run the interactive setup script (generates `.env` with `chmod 600`, creates a secure
   `SESSION_SECRET`, configures optional Pelican Panel integration + `Startup.txt` mount, pulls
   `ghcr.io/rhellxt/bf3-vu-battlepanel:latest`, and starts the container):

   ```bash
   ./setup.sh
   ```

### Option B — Manual Docker Compose

1. Copy `.env.example` to `.env`, set permissions (`chmod 600 .env`), and fill in your RCON,
   admin credentials, and a generated `SESSION_SECRET` (`openssl rand -hex 32`).

2. Pull the pre-built image and start (or build from source with `--build`):

   ```bash
   docker compose pull && docker compose up -d
   # Or build locally:
   # docker compose up --build -d
   ```

3. Open the panel at `http://<your-server-ip>:8098`.

### Using with Pelican Panel / Wings & Nginx Proxy Manager

- **RCON Connection:** Keep Frostbite RCON (`47200/tcp`) **internal only** (never port-forward it
  to the internet). When Pelican Wings runs on the same Docker host, `RCON_HOST=host.docker.internal`
  (already enabled in `docker-compose.yml`) reaches the BF3 VU server cleanly.
- **Public HTTPS Exposure:** Put the panel behind **Nginx Proxy Manager** (or Caddy/Traefik) with
  TLS enabled and set `COOKIE_SECURE=true` in `.env`.

## Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `RCON_HOST` | `127.0.0.1` | Internal IP/hostname of the BF3 VU RCON server (`host.docker.internal` in Docker) |
| `RCON_PORT` | `47200` | Frostbite 2 RCON TCP port |
| `RCON_PASSWORD` | *(required)* | RCON password (`admin.password` in `Startup.txt`) |
| `SERVER_TITLE` | `BF3 VU SERVER` | Main header title |
| `SERVER_SUBTITLE` | `VENICE UNLEASHED · DEDICATED SERVER 60Hz` | Subtitle shown under the header title |
| `SERVER_JOIN_ADDRESS` | `bf3.example.org:7948` | Public join address displayed to players |
| `SERVER_TICKRATE` | `60Hz` | Server tickrate badge |
| `SERVER_VU_VERSION` | `VU` | Offline fallback label (live VU build, e.g. `VU #21102`, is auto-detected from RCON `version`) |
| `SERVER_MODS` | `gameAdmin,BetterIngameAdmin,fun-bots` | Comma-separated active mods shown in Rules & Info |
| `SERVER_RULES` | *(built-in defaults)* | Optional pipe-separated (`\|`) custom community rules |
| `FOOTER_TEXT` | *(auto)* | Optional custom footer line |
| `DEFAULT_LOCALE` | `en` | Default UI language (`en` or `pt-BR`) |
| `BOT_PREFIXES` | `BOT_,[BOT]` | Comma-separated prefixes used to separate bots from humans |
| `BOT_DIFFICULTY` | `Medium` | Label displayed in the bots summary card |
| `ADMIN_USERNAME` | `admin` | Admin login username |
| `ADMIN_PASSWORD` | *(required)* | Admin login password (admin login is disabled if empty) |
| `SESSION_SECRET` | *(random)* | 64-char hex HMAC signing key for session cookies |
| `COOKIE_SECURE` | `false` | Set `true` when serving over HTTPS |
| `STARTUP_TXT_PATH` | *(empty)* | Optional path to mounted `Startup.txt` to persist `vars.*`/`vu.*` changes |
| `PELICAN_URL` | *(empty)* | Optional Pelican Panel base URL for superadmin server restarts |
| `PELICAN_API_KEY` | *(empty)* | Optional Pelican Client API key for superadmin server restarts |
| `PELICAN_SERVER_ID` | *(empty)* | Optional Pelican server short ID (falls back to RCON `admin.shutDown`) |

## Security Notes

- Player IP addresses returned by RCON are stripped in the backend and never exposed to the API.
- Credential commands (`login.*`, `admin.password`) are blocked from the raw RCON console.
- All RCON calls enforce timeouts so an offline or restarting game server degrades gracefully.

## Development & Testing

```bash
# Backend tests
cd panel/backend && .venv/bin/python -m pytest -v

# Frontend typecheck & production build
cd panel/frontend && npm run build
```

## Documentation

- [Architecture](docs/architecture.md)
- [Server Configuration & Mods](docs/server-config.md)
- [Optional VU Mods Integration](docs/mods-integration.md)
- [Deployment & Hosting](docs/deployment.md)
- [Development](docs/development.md)
- [Troubleshooting & Known Problems](docs/troubleshooting.md)
- [Release Notes](docs/release-notes.md)

## License

Released under the [MIT License](LICENSE).
