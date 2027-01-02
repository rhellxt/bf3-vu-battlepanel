# Deployment & Hosting

This document covers how the BF3 VU server is hosted via Pelican Panel/Wings and how the planned
web admin panel will be deployed and exposed safely.

## BF3 VU server (Pelican Panel + Wings)

- **Runtime image:** `ghcr.io/parkervcp/yolks:wine_11` (`wine-11.0`)
- **Wine environment:** `WINEARCH=win64`, `WINEDLLOVERRIDES=mscoree,mshtml=`
- **Mounts:**
  - Base BF3 game files mounted read-only at `/bf3`.
  - Server instance volume mounted read-write at `/home/container`.

### Ports

| Port | Protocol | Exposure | Purpose |
| :--- | :--- | :--- | :--- |
| `25200` | TCP / UDP | Public (router forward) | BF3 game server traffic |
| `7948` | TCP / UDP | Public (router forward) | Venice Unleashed / Harmony |
| `47200` | TCP / UDP | Internal only | Frostbite RCON |

### Startup & EA license activation flow

On container startup, Pelican runs the startup script which:

1. Verifies `/bf3/bf3.exe` and `./vu/instance/server.key` exist.
2. Compares `$LIC_PATH/token.txt` with `$EA_TOKEN`. If changed, clears old `$LIC_PATH/*.dlf`
   license files and writes the new token.
3. If no `.dlf` file exists, activates the server via:
   `wine ./vu/client/vu.com -gamepath /bf3 -activate -ea_token "$EA_TOKEN"`
4. Launches the dedicated headless VU server with `-high60`, `-maxPlayers 32`,
   `-listen 0.0.0.0:25200`, `-mHarmonyPort 7948`, `-RemoteAdminPort 0.0.0.0:47200`, and
   `-joinhost <domain>`, wrapped in `script -a -q -f -e -c '...' ./vu/instance/logs/server-YYYYMMDD-HHMMSS.log`
   so Wine's `conhost.exe` receives a real PTY, every line (including Wine page-fault traces) is
   flushed to disk in real time, and the 10 most recent boot logs are retained across Pelican restarts.

## Web Admin Panel (Planned)

- Deployed as a dedicated Docker Compose stack on the same host as Pelican.
- Connects to BF3 RCON (`47200/tcp`) over the local host or Docker network.
- Exposed publicly through **Nginx Proxy Manager** (configured strictly via the NPM Web UI, never
  by hand-editing `proxy_host/*.conf` on disk) with TLS, HSTS, security headers, and anti-bot rules.
- All credentials (`RCON_PASSWORD`, panel admin credentials, session signing secret) live in a
  server-side `.env` file (`chmod 600`), never committed to git.
