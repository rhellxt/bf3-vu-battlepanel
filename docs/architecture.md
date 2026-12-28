# Architecture

This document describes the system topology, trust boundaries, and planned design for the BF3
Venice Unleashed (VU) server stack, automation, and web admin panel.

## System topology

```mermaid
flowchart LR
    Admin["Admin / Player Browser"] -->|HTTPS :8443| NPM["Nginx Proxy Manager"]
    NPM -->|HTTP internal| Panel["BF3 Web Admin Panel\n(Auth + API + UI)"]
    Panel -->|Frostbite RCON TCP :47200\n(internal only)| BF3["BF3 VU Dedicated Server\n(Pelican Wings / Wine 10)"]
    Pelican["Pelican Panel\n(internal)"] -->|Wings API| BF3
    Players["BF3 VU Clients"] -->|Game :25200 + Harmony :7948| BF3
    Auto["Automation Scripts\n(Health / Backups / Alerts)"] -->|RCON & Docker inspect| BF3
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
   - Exposed publicly through Nginx Proxy Manager (TLS + security headers + anti-bot).
   - **Public read-only dashboard:** live match status, tickets, map rotation (`MapList`), real-time
     US vs RU scoreboard with `fun-bots` anti-bot separation, monthly human-only ranking, and rules.
   - **Authenticated Admin mode:** username/password login (`POST /api/auth/login`) with HMAC-signed
     `HttpOnly` session cookies and login rate limiting, unlocking map switching, next-map selection,
     round restart/skip, `admin.say`/`admin.yell` messaging, player kick/kill/move, raw Frostbite
     RCON console, and an admin audit log.
   - Communicates with the BF3 VU server over the **Frostbite 2 RCON TCP protocol** (`47200/tcp`) on
     the internal network only; player IP addresses are stripped before reaching the API.

3. **Automation & Operations (Planned)**
   - Periodic health monitoring (container status + RCON responsiveness).
   - Detection and alerting for `EACoreServer` / expired `EA_TOKEN` crashes.
   - Controlled backup of `vu/instance/Admin/` configs and logs (excluding secrets from git).

## Trust boundaries and security

- **External internet:** only BF3 game/VU ports (`25200`, `7948`) and the Nginx Proxy Manager HTTPS
  port (`8443`) are reachable externally.
- **Frostbite RCON (`47200/tcp`):** internal only. The RCON password is stored exclusively in
  environment variables on the host and never sent to the browser.
- **Web Panel auth:** every mutating endpoint (map change, kick/ban, say/yell, restart) requires a
  valid authenticated admin session. Read-only status visibility (public vs. login-only) will be
  configurable.
- **Timeouts and isolation:** every RCON request uses a short connect/read timeout so an offline or
  restarting game server degrades the UI cleanly without blocking requests.
