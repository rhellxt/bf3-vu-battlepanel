# BF3 Server: project guide for AI models

The main instruction file for this repository. It holds only the essentials; details live in
`docs/*.md` and should be read **only when the task calls for them** (see the
[index](#documentation-index)).

## What it is

Infrastructure, server configuration, Venice Unleashed (VU) mods management, operational automation,
and a public web admin/status panel (exposed behind Nginx Proxy Manager with username/password
authentication) for a self-hosted **Battlefield 3: Venice Unleashed (BF3 VU)** dedicated server.

Core goals:

- **Server config and mods:** versioned, sanitized `Startup.txt`, `MapList.txt`, `ModList.txt`, and
  VU mod configurations (`gameAdmin`, `BetterIngameAdmin`, `fun-bots`).
- **Admin and status web panel:** authenticated web UI for server admins to view live match status,
  connected players, change maps/modes, send in-game messages/announcements, and run Frostbite RCON
  commands over TCP.
- **Automation:** health monitoring, controlled restarts, `EA_TOKEN` / license failure detection and
  alerting, and automated backups.

## Commands

| Goal | Command |
| :--- | :--- |
| Backend unit tests | `cd panel/backend && .venv/bin/python -m pytest -v` |
| Frontend typecheck & build | `cd panel/frontend && npm run build` |
| Run panel locally (Docker) | `cd panel && docker compose up --build -d` |
| Check `GEMINI.md` size cap | `wc -m GEMINI.md` |
| Verify no secrets or `context.md` are staged | `git status` |

## Code map

| Path | Role |
| :--- | :--- |
| `GEMINI.md` | Main AI instruction file, invariants, working rules, and doc index |
| `CLAUDE.md` | Pointer to `GEMINI.md` |
| `context.md` | Gitignored private local infrastructure notes (host IP, container UUID, paths) |
| `docs/` | Modular technical documentation (architecture, server config, deployment, troubleshooting) |
| `mods/BattlePanelTelemetry/` | Optional server-side VU Lua mod exposing `bp.roundStats` over RCON for Battle Reports |
| `mods/patches/` | Optional server-side Lua patches/RCON bridges for third-party VU mods (`vu-mapvote`, `VU-Loading`, `BetterIngameAdmin`) |
| `panel/backend/` | FastAPI + SQLite backend, Frostbite 2 RCON client, anti-bot filter, monthly ranking collector, admin auth |
| `panel/frontend/` | React + Vite + Tailwind CSS BF3 Tactical HUD frontend |
| `panel/Dockerfile` | Multi-stage Docker build (React SPA + FastAPI runtime on `:8098`) |
| `panel/docker-compose.yml` | Single-container deployment connecting to internal BF3 RCON (`47200/tcp`) |
| `panel/.env.example` | Sanitized environment variables template |

## Invariants

1. **Private notes and secrets never enter git.** `context.md` is gitignored and holds local IPs,
   domains, container UUIDs, and host paths. Never copy `EA_TOKEN`, `RCON_PASSWORD`,
   `SERVER_PASSWORD`, `server.key`, `.dlf` licenses, or private host addresses into commits, docs,
   or logs.
2. **Pelican Panel owns panel-managed startup variables.** `admin.password`, `vars.serverName`, and
   `vars.gamePassword` in `Startup.txt` are managed by Pelican; config templates in this repo must
   keep placeholders and never hardcode live credentials.
3. **Frostbite RCON is never exposed directly to the internet.** The web panel talks to RCON
   (`47200/tcp`) over the local host or private Docker network only; public access goes exclusively
   through Nginx Proxy Manager with authentication and rate limiting.
4. **Never edit Nginx Proxy Manager `.conf` files on disk alone.** NPM overwrites `proxy_host/*.conf`
   from its database whenever a host is saved in the UI. Always apply NPM changes through the UI.
5. **Every network/RCON call has a timeout and graceful degradation.** If the BF3 server is offline,
   restarting, or RCON times out, the panel must surface a clear offline/degraded state rather than
   hanging or crashing.
6. **Verify live infrastructure changes safely.** Never restart or alter the running BF3 container
   during an active match without checking player count or getting developer approval.
7. **Keep the Superadmin stats reset button complete.** Whenever a new statistics, telemetry,
   activity, ranking, or records SQLite table (or in-memory runtime tracker) is added to the panel,
   update `RankingStore.reset_stats(scope="all")` (including `sqlite_sequence` when autoincrement
   IDs should restart at `#1`) and `RconEventListener.reset_runtime_tracking()` — while preserving
   `admin_users`, `panel_settings`, `maplist_presets`, `admin_audit`, and `player_countries`.

## Working rules

### Test before committing

When fixing a reported issue or changing server configs/panel behavior, test against the running
environment (or local dev stack) and confirm it works before committing.

### Token efficiency

Keep context lean so every turn stays fast and cheap:

1. **Locate before reading:** run `grep -n` first and read only the needed `StartLine`/`EndLine`
   slice (~50–120 lines) instead of full large files (`main.py`, `db.py`, `AdminSettingsPanel.tsx`,
   `PlayerStatsModal.tsx`, `types.ts`).
2. **Quiet, bounded command output:** prefer `pytest -q`, `npx tsc --noEmit` (zero output on
   success), `rsync -a` (not `-av`), `docker compose build --quiet`, and `docker logs --tail 30`
   (or `| grep ... | tail -n 30`). Never dump unbounded logs or full build traces into context.
3. **Batch small UI tweaks:** group related edits into a single build/deploy cycle rather than
   rebuilding Docker for each micro-adjustment; skip redundant local `vite build` immediately
   before a Docker build that already runs `tsc -b && vite build`.
4. **Reset context on topic switches:** when a session grows long (especially after screenshots or
   log debugging) and switches to an unrelated task, recommend `/compact` or a new conversation.

### Commits and documentation

1. Run checks in proportion to the change.
2. Update affected docs (`docs/*.md`, `GEMINI.md`, `README.md`) and `docs/release-notes.md` in the
   same batch.
3. Make small, focused commits using conventional style (`feat(...):`, `fix(...):`, `docs(...):`,
   `chore(...):`). Stage files by name; do not use `git add -A`.
4. Do not add AI co-author trailers or AI credits to commits.

### After fixing a problem

A fix is not finished until the documentation matches it:

1. Update or remove the entry in [Known problems](docs/troubleshooting.md#known-problems).
2. Update symptom tables in `docs/troubleshooting.md` if the cause or remedy changed.
3. Update the relevant `docs/*.md` page; update `GEMINI.md` only if a rule, command, path, or
   invariant changed.

### Release notes

`docs/release-notes.md` is the project's timeline. With each change, add a concise bullet under
`_Unreleased_` with the area in bold.

### When to ask

Ask the developer (with options and a recommendation) only when there is a real decision to make:
product/UI behavior, tech stack choices, breaking changes, data loss, or actions affecting a live
match on the server.

### Limits

- Never force-push `main`, never discard uncommitted user work, and never leak credentials or
  private network addresses.

## Language

Everything committed to the repository is in **English**: documentation, code, comments, log
messages, and commit messages. Private local notes (`context.md`) and chat with the developer are
in **Brazilian Portuguese**.

## Keeping this documentation

- This file **must not exceed 40,000 characters** (`wc -m GEMINI.md`). Move detail to `docs/` and
  keep one line and a link here.
- Every new file in `docs/` must be added to the index below.
- Document what is actually verified in code or live infrastructure, not assumptions.
- `CLAUDE.md` only points here; never duplicate rules there.

## Documentation index

| Document | Read it to |
| :--- | :--- |
| [docs/architecture.md](docs/architecture.md) | Understand system topology, RCON integration, web panel design, and auth boundaries |
| [docs/server-config.md](docs/server-config.md) | Review BF3 VU `Startup.txt`, `MapList.txt`, `ModList.txt`, and installed VU mods |
| [docs/mods-integration.md](docs/mods-integration.md) | Install and integrate optional VU mods (`BattlePanelTelemetry`, `fun-bots`, `vu-mapvote`, `VU-Loading`, `BetterIngameAdmin`, `gameAdmin`) |
| [docs/deployment.md](docs/deployment.md) | Understand Pelican/Wine hosting, ports, `EA_TOKEN` activation, and NPM exposure |
| [docs/development.md](docs/development.md) | Follow local development, testing, and repository conventions |
| [docs/troubleshooting.md](docs/troubleshooting.md) | Diagnose crashes, `EACoreServer` / `EA_TOKEN` faults, RCON issues, and known problems |
| [docs/release-notes.md](docs/release-notes.md) | View or record the project's change timeline |
