# BF3 Venice Unleashed — Tactical HUD Admin & Status Panel

A lightweight, self-hosted, **whitelabel** web status dashboard and Frostbite 2 RCON admin panel
for **Battlefield 3: Venice Unleashed (VU)** dedicated servers (works great alongside
[Pelican Panel](https://pelican.dev/), Pterodactyl, Docker/Wine, or standalone Windows/Linux hosts).

Packaged as a **single Docker container** (FastAPI + SQLite + React/Vite/Tailwind) with zero
external database dependencies.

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
  - **Monthly Human-Only Ranking** (Score, K/D, SPM, Wins) persisted in SQLite.
- **Authenticated Admin Mode:**
  - HMAC-signed `HttpOnly` cookie sessions with login rate limiting.
  - Instant map switching, next-map queue, round restart, and skip round.
  - In-game `admin.say` (chat) and `admin.yell` (screen) messaging to all, team, or player.
  - Player moderation (move team, kill, kick) and raw Frostbite RCON console.
  - Categorized Admin Settings: live Branding & Rules editor (persisted in SQLite, with optional
    `vars.serverName` sync), 1-click Gameplay Presets (Normal, Hardcore, Infantry Only, Clean VU),
    Special Mode Launchers (Gun Master, TDM, Conquest, CTF), live Frostbite/VU toggles, live
    VU tickrate/FPS telemetry, `modList.*` mod manager, and optional `Startup.txt` synchronization.
  - Persistent admin action audit log.

## Quick Start (Docker Compose)

1. Clone the repository and enter `panel/`:

   ```bash
   git clone https://github.com/<your-user>/bf3server.git
   cd bf3server/panel
   ```

2. Copy `.env.example` to `.env` and fill in your RCON and branding settings:

   ```bash
   cp .env.example .env
   chmod 600 .env
   ```

   Generate a strong `SESSION_SECRET`:

   ```bash
   openssl rand -hex 32
   ```

3. Build and start the container:

   ```bash
   docker compose up --build -d
   ```

4. Open the panel at `http://<your-server-ip>:8098`.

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
| `SERVER_VU_VERSION` | `VU 1.0.0` | Venice Unleashed version label |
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
- [Deployment & Hosting](docs/deployment.md)
- [Development](docs/development.md)
- [Troubleshooting & Known Problems](docs/troubleshooting.md)
- [Release Notes](docs/release-notes.md)

## License

Released under the [MIT License](LICENSE).
