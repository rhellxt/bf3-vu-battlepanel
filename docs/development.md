# Development

This document describes repository conventions and local development workflow for the BF3 panel.

## Local setup

### Backend (`panel/backend/`)

```bash
cd panel/backend
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python -m pytest -v
```

Run the API locally (pointing to a reachable RCON endpoint via env vars):

```bash
cd panel/backend
RCON_HOST=127.0.0.1 RCON_PORT=47200 RCON_PASSWORD=... ADMIN_PASSWORD=... \
  .venv/bin/uvicorn app.main:app --reload --port 8098
```

### Frontend (`panel/frontend/`)

```bash
cd panel/frontend
npm install
npm run dev      # Vite dev server on :5173 (proxies /api to :8098)
npm run build    # TypeScript check + production bundle into dist/
```

## Repository conventions

- **Language:** English for all committed files (docs, code, comments, commit messages). Private
  host notes live in `context.md` (gitignored, Brazilian Portuguese).
- **Commits:** small, focused conventional commits (`feat(panel):`, `fix(rcon):`, `docs:`,
  `chore:`). Stage files by name; never commit secrets or `context.md`.
- **Documentation parity:** every behavioral or architectural change updates the relevant
  `docs/*.md` file and adds an entry under `_Unreleased_` in
  [docs/release-notes.md](release-notes.md).
- **Secrets hygiene:** always check `git status` and `git diff` before committing to confirm no
  tokens, passwords, `.key`, `.dlf`, or private IP addresses are included.

## Token-efficient AI workflow

To minimize context growth during iterative development and live debugging:

- **Quiet checks:** use `cd panel/backend && .venv/bin/python -m pytest -q` and
  `cd panel/frontend && npx tsc --noEmit` for fast, low-output validation before a Docker build.
- **Quiet deploys:** use `rsync -a` and `docker compose build --quiet` so container rebuilds emit a
  few lines instead of full multi-stage build logs.
- **Targeted file reads:** large files (`panel/backend/app/main.py`, `panel/backend/app/db.py`,
  `panel/frontend/src/components/AdminSettingsPanel.tsx`) should be searched with `grep -n` first
  and read in small line ranges.
- **Key component map (skip broad scans):**
  - Header & nav tabs: `panel/frontend/src/components/Header.tsx`
  - Dashboard layout, notice banner & footer: `panel/frontend/src/App.tsx`
  - Player Combat Dossier modal: `panel/frontend/src/components/PlayerStatsModal.tsx`
  - Discord community widget: `panel/frontend/src/components/DiscordWidgetCard.tsx`
  - Admin settings, Pelican restart & watchdog UI: `panel/frontend/src/components/AdminSettingsPanel.tsx`
  - RCON polling, auto-restart watchdog & ranking loop: `panel/backend/app/collector.py`
  - FastAPI endpoints & live viewer tracking: `panel/backend/app/main.py`
- **Session hygiene:** run `/compact` or start a new conversation when switching from UI work to
  infrastructure/crash debugging (especially after sending screenshots).
