# Release Notes

Timeline of changes for `bf3server`.

## _Unreleased_

- **Whitelabel & i18n:** Prepared the repository for public open-source release (MIT license,
  public `README.md` with Docker/Pelican/NPM quick start, configurable `SERVER_MODS`,
  `SERVER_RULES`, `FOOTER_TEXT`, and `DEFAULT_LOCALE`, bilingual `EN` / `PT-BR` UI with header
  language switcher, dynamic `document.title`, and full removal of personal branding).
- **Web Panel:** Measure real browser-to-server RTT for the header ping display instead of showing
  cumulative multi-command RCON snapshot duration when the server has zero human players.
- **Web Panel:** Built MVP of the BF3 Tactical HUD admin & status panel (`panel/`): FastAPI +
  SQLite backend with Frostbite 2 RCON client, anti-bot filtering (`fun-bots`), monthly ranking
  collector, signed-cookie admin authentication, RCON controls/console, React + Vite + Tailwind
  frontend, unit tests, and single-container Docker packaging.
- **Documentation:** Initialized repository documentation and AI contextualization structure
  (`GEMINI.md`, `CLAUDE.md`, `README.md`, `docs/*`, `.gitignore`, and private `context.md`) based on
  live inspection of the BF3 Venice Unleashed server.
