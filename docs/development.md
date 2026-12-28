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
