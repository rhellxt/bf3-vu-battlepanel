# Release Notes

Timeline of changes for `bf3-vu-battlepanel`.

## _Unreleased_

- **Wine 11.0 Runtime, Persistent Crash Logs & `MP_017 TDM` Root-Cause Report (`docs/deployment.md`, `docs/troubleshooting.md`):**
  Upgraded the BF3 VU Pelican container runtime from `ghcr.io/parkervcp/yolks:wine_10` (`wine-10.0`)
  to `ghcr.io/parkervcp/yolks:wine_11` (`wine-11.0`), added persistent per-boot Wine/VU console
  logging (`vu/instance/logs/server-*.log`, 10-file rotation via PTY `script -a -q -f -e`) in the
  Pelican startup command so crash traces survive auto-restarts, captured live `winedbg` disassembly
  and backtrace for the `MP_017 TeamDeathMatch0` bot-spawn crash (null `TLS + 0x23c` dereference at
  `vu.com+0x4ce5` via `vu-core+0xa9346`), and filed upstream issue
  [VeniceUnleashed/VeniceUnleashed#950](https://github.com/VeniceUnleashed/VeniceUnleashed/issues/950).

## v0.9.0 — Pre-Release (2027-01-01)

- **Pre-Release Docker Packaging & Setup (`release.yml`, `panel/setup.sh`, `panel/docker-compose.yml`, `README.md`):**
  Added GitHub Actions CI + automated GHCR Docker image publishing
  (`ghcr.io/rhellxt/bf3-vu-battlepanel:0.9.0` / `:latest`) on `v*` tags, an interactive
  `panel/setup.sh` helper (with automatic `SESSION_SECRET` generation and optional Pelican Panel
  `Startup.txt` mount detection), and removed the temporary development/reset notice banner from
  public builds.
- **Documentation Screenshots (`README.md`, `docs/images/`):** Added 9 sanitized, whitelabel
  `BF3 VU BattlePanel` screenshots to `docs/images/` (Dashboard, Live Scoreboard + Kill Feed &
  Chat, Monthly Ranking + 1v1 Comparator, Server Arsenal + Technical Datasheet, Battle Reports +
  Match Detail, and Server Records) and embedded a full `Screenshots` showcase in `README.md`.
- **Overall vs. PvP Headshots & Killstreak (`db.py`, `event_listener.py`, `types.ts`,
  `PlayerStatsModal.tsx`):** Added `bot_headshots` (in `player_combat_profile` and
  `player_weapon_stats`) and `overall_best_killstreak` (in `player_combat_profile` with live
  overall streak tracking in `RconEventListener`), so toggling **Geral (c/ bots) / Apenas PvP** in
  the Combat Dossier now switches Headshots, HS % (both KPI card and per-weapon Arsenal rows), and
  Best Streak accurately instead of showing PvP-only values in overall mode.
- **Live & Disconnected-Player Vehicle Telemetry Sync (`battle_reports.py`, `event_listener.py`,
  `collector.py`, `main.py`):** Added incremental mid-round `bp.roundStats current` synchronization
  (every 30s during active rounds and immediately on human `player.onLeave`) plus round-end
  reconciliation of disconnected human players present in `bp.roundStats`, preventing vehicle kills
  from remaining stuck as generic `Environment / Vehicle` (`Death`) when rounds end early, players
  leave mid-match, or stats are viewed mid-round (with high-water-mark delta tracking to prevent
  double counting).
- **Pelican Auto-Restart Watchdog (`collector.py`, `main.py`, `types.ts`, `api.ts`,
  `AdminSettingsPanel.tsx`):** Added an automatic RCON watchdog (enabled by default when Pelican
  API credentials are configured, toggleable with a 2/3/5 min threshold in Admin Settings) that
  triggers a Pelican server restart if RCON stays continuously unreachable (e.g., Wine/VU
  `-crashserver` hang), with a 5-minute cooldown, 3-restarts/hour anti-loop guard, and audit
  logging (`watchdog` / `server.auto_restart`).
- **Footer Separator & Live Site Viewers Counter (`main.py`, `api.ts`, `types.ts`, `i18n.ts`, `App.tsx`):**
  Replaced `·` separators with `|` in the default footer text and added a live active website
  viewers indicator below the footer line, tracked in-memory via `X-Viewer-Id` heartbeats on
  `/api/status` (20s sliding window).
- **Discord Header & Voice Counter (`Header.tsx`, `DiscordWidgetCard.tsx`):** Removed the
  redundant `DISCORD` link pill from the top navigation bar (now served by the Dashboard Discord
  card) and updated the Discord widget card's online pill to count only users actively connected in
  voice channels.
- **Player Dossier PvP / Overall Toggle (`PlayerStatsModal.tsx`):** Added a sticky
  **Geral (c/ bots) / Apenas PvP** (`Overall (w/ bots) / PvP Only`) mode toggle at the top of the
  Combat Dossier controlling the entire modal — switching KPI cards (`K/D`, `Kills`, `Deaths`),
  overall accuracy badge, and the Arsenal weapon table (removing the separate `BOTS` column and
  stacked `+X bots` hit lines so each cell shows a single clean value for the active mode).
- **Player Enlistment Date (`db.py`, `event_listener.py`, `types.ts`, `PlayerStatsModal.tsx`):**
  Added `player_first_seen` tracking (recorded on `player.onJoin` / `player.onAuthenticated`,
  polling samples, and kill events, with automatic idempotent backfill from existing stats,
  countries, dogtags, and Battle Reports, and integrated into `reset_stats(scope="all")`),
  displaying the player's enlistment date (**Alistado em / Enlisted**) in the Combat Dossier header.
- **Native Discord Community Widget Card (`discord_gateway.py`, `main.py`, `collector.py`,
  `config.py`, `AdminSettingsPanel.tsx`, `DiscordWidgetCard.tsx`, `App.tsx`, `types.ts`, `api.ts`):**
  Added optional `discord_server_id` setting in Admin Panel Settings, a cached `/api/discord-widget`
  proxy to Discord's public Server Widget JSON, and an optional `DISCORD_BOT_TOKEN` Gateway
  WebSocket tracker (`DiscordGatewayTracker`) for full member nicknames, real avatars, and live
  voice channel occupancy, rendering a BF3 HUD-styled Discord card below the Hall of Fame on the
  Dashboard showing voice channels with live occupants and an HTTPS invite CTA (with `discord://`
  deep-links for voice channels and fallback).
- **Per-Weapon Accuracy Telemetry — Shots, PvP Hits & Bot Hits (`mods/BattlePanelTelemetry` v1.4.0,
  `db.py`, `battle_reports.py`, `types.ts`, `PlayerStatsModal.tsx`):** Extended
  `BattlePanelTelemetry` to track per-weapon shots fired (`primaryAmmo` delta) and infantry hits
  split into PvP (`pvp_hits`) vs bots (`bot_hits`) via `Soldier:Damage` (with same-tick shotgun
  pellet deduplication and non-ballistic exclusion); added `shots_fired`, `shots_hit`, and
  `bot_shots_hit` columns to `player_weapon_stats`; and displayed **Shots**, **Hits** (PvP + bots),
  **Accuracy %**, and overall player accuracy in the Player Dossier.
- **Player Comparator All-Time / Monthly Toggle (`db.py`, `types.ts`, `PlayerCompareCard.tsx`, `App.tsx`):**
  Added an **All-Time / Month** (`Total / Mês`) toggle to the 1v1 Player Comparator so head-to-head
  rivalries (`monthly_player_rivalries` / `head_to_head_monthly`, integrated with `reset_stats`),
  K/D, Kills, Score, SPM, and Wins switch cleanly between all-time `totals` and the selected month
  without mixing scopes or falling back to all-time kills on empty months; linked Top Weapon cards
  straight to the Arsenal detail modal; and kept `0 × 0` comparison bars neutral.
- **Configurable Ranking Rollover Timezone (`db.py`, `config.py`, `collector.py`, `main.py`,
  `requirements.txt`, `.env.example`):** Added `RANKING_TIMEZONE` (with `TZ` fallback and `UTC`
  default) and `tzdata` support so monthly ranking rollovers, PvP monthly stats, and Hall of Fame
  month cutoffs follow the server's configured IANA timezone (e.g. `America/Sao_Paulo`) instead of
  rolling over at `00:00 UTC`.
- **BF3 Engraved Steel Dogtags & Cross-View Navigation (`db.py`, `PlayerStatsModal.tsx`,
  `BattleReportModal.tsx`, `ArsenalView.tsx`, `RecordsView.tsx`, `App.tsx`, `dogtag-blank.webp`):**
  - Replaced generic dogtag cards with a custom BF3 brushed-steel dogtag plate (`dogtag-blank.webp`)
    and scratched/engraved typography (`Rock Salt` + `Special Elite` + SVG turbulence filter) with
    auto-sizing for long player nicknames.
  - Restricted `player_dogtags` tracking and the Dossier **Dogtags** KPI card to true `Melee`
    takedowns only (ignoring regular `Combat Knife` / `ACB-90 Knife` slash kills, with an idempotent
    startup cleanup of legacy non-`Melee` rows).
  - Linked collected dogtags to their corresponding Battle Report (`report_id` column with automatic
    round-end linking and startup backfill) so clicking a dogtag opens that Battle Report directly.
  - Added a collapsible **Dogtags Perdidas / Lost Dogtags** section inside Battle Reports grouping
    repeated captures (`2x`, `3x`, …) with victim and collector Dossier links.
  - Added direct cross-navigation links from Battle Report **Top Weapons** and Player Dossier
    **Weapons** straight into the Arsenal detail modal, from **Favorite Victim / Nemesis** into the
    rival's Dossier, and from Records match-context bars into their Battle Reports.
- **`VU-Loading` Info/Links Block & Right-Side Rules Card (`mods/patches/vu-loading/`, `vu_loading.py`,
  `main.py`, `AdminVuLoadingManager.tsx`):** Split loading-screen text into a bottom-left **Info &
  Links** list (`CONFIG.INFO` / `m_Info`) and a right-centered **Server Rules** card (`CONFIG.RULES`
  / `m_Rules`) with updated `ui.vuic`, RCON bridge (`vuloading.getConfig` / `vuloading.setConfig`),
  disk sync, and BattlePanel editor support.
- **`VEManager` Runtime Night Mode Patch & Pitch-Black Tactical Night Preset
  (`mods/patches/vemanager/`):** Added `!nightmode` (and optional `!nightmode <hour> [duration_min]`)
  admin chat command to toggle `DN_APPLY_PATCHES` in memory across connected and joining clients
  (`VEManager:SetDNPatches` + `Player:Authenticated` sync) and auto-apply night/time on
  `Level:Loaded`; updated `!disabletime` to restore daylight and clear `DN_APPLY_PATCHES`; and tuned
  `DefaultNight.lua` to pitch-black tactical darkness (`MaxExposure` `1.15`, `MiddleGray` `0.025`,
  `CharacterLighting` disabled, near-zero moonlight/sky/envmaps/fog).
- **Pelican `SERVER_NAME` Startup Sync (`main.py`, `AdminSettingsPanel.tsx`):** Extended
  `PUT /api/admin/panel-settings` so changing `vars.serverName` also syncs the `SERVER_NAME`
  startup variable via Pelican's Client API (`PUT /api/client/servers/{id}/startup/variable`) when
  `PELICAN_URL`, `PELICAN_API_KEY`, and `PELICAN_SERVER_ID` are configured, keeping server name
  changes persistent across Pelican container restarts.
- **Versioned VU Server Banner URLs (`main.py`, `AdminSettingsPanel.tsx`):** Added auto-incrementing
  banner URL versioning (`server-banner2.jpg`, `server-banner3.jpg`, … via `server_banner_version`
  in `panel_settings` and `/server-banner{version}.jpg` route) so every new banner upload busts the
  Venice Unleashed client image cache automatically while keeping `/server-banner.jpg` compatible.
- **Most Played Game Modes in Activity Card (`db.py`, `ActivityChartCard.tsx`):** Added
  `top_modes` aggregation to `GET /api/activity` and a **Modos Mais Jogados / Most Played Modes**
  column next to **Most Played Maps** in the Dashboard activity panel.
- **Full Stats Reset Completeness (`db.py`, `test_reports.py`, `GEMINI.md`):** Updated Superadmin
  `reset_stats(scope="all")` to also clear `server_activity` (24h/7d activity chart & most-played
  maps) and reset SQLite `AUTOINCREMENT` sequences (`battle_reports`, `player_dogtags`,
  `server_activity`) so new Battle Reports restart at `#1`, and documented the reset-compatibility
  invariant in `GEMINI.md` for all future features.
- **PvP-Only Records Filtering & Auto-Restart on Idle Round (`BattlePanelTelemetry` v1.3.0,
  `event_listener.py`, `battle_reports.py`, `collector.py`, `db.py`, `RecordsView.tsx`):** Added
  dedicated human-vs-human (`pvp_*`) telemetry tracking across `BattlePanelTelemetry` v1.3.0,
  `RconEventListener`, and saved Battle Reports; defaulted **Recordes / Records** to **PvP Only**
  (excluding bot kills, single-human vs bots rounds, and >2h idle rounds, with an optional
  *Overall* toggle); and added automatic `mapList.restartRound` in `ServerCollector` when the first
  human joins a server that has been idle for ≥90s so round duration timers start cleanly at 00:00.
- **Server Records Tab (`db.py`, `main.py`, `RecordsView.tsx`, `/records`):** Added a dedicated
  **Recordes / Records** navigation tab next to Battle Reports (`GET /api/records?month=YYYY-MM`)
  computing all-time and monthly server records retroactively across persisted Battle Reports
  (longest kill, longest headshot, multi-kill, killstreak, most headshots, dogtag hunter, match
  nemesis, highest score, most kills, best K/D, vehicle ace, anti-vehicle, explosives, roadkills,
  revives, longest match, closest finish, and all-time rivalry) with watermark highlight cards,
  Top 3 podiums, date/time, map/mode context, player dossier links, and direct `#ID` links to each
  Battle Report.
- **Complete Vehicle & Stationary Weapon Technical Datasheets (`weaponSpecs.ts`,
  `ArsenalView.tsx`):** Added full bilingual technical datasheets (manufacturer, primary role,
  armament, crew, top speed, engine/powerplant, weight, and tactical summary) for all 46 BF3
  vehicles and stationary weapons — eliminating the generic fallback on vehicles such as `M1114
  HMMWV`, `GAZ-3937 Vodnik`, `Growler ITV`, `M1128 Stryker`, `M142 HIMARS`, `M220 TOW`, and
  `Centurion C-RAM` — and upgraded the Arsenal hover card and detail modal to display all new
  specifications.
- **HD Arsenal Renders (512×308) & Weapon Alias Fixes (`weapons_catalog.py`, `weaponImages.ts`,
  `public/weapons/`):** Upgraded 126 local Battlelog weapon & vehicle PNG renders from `147×88` to
  `512×308` (~12× more pixels) and added missing Frostbite/DICE aliases (`Siaga20k` → `Saiga20K` /
  `SAIGA 12K`, `AN-94 Abakan` → `AN94`) so existing SQLite weapon rows auto-normalize and display
  their artwork and category properly.
- **Monthly Ranking Duplicate Fix (`collector.py`, `db.py`, `test_collector.py`):** Standardized
  `monthly_stats.player_key` to `lower(player_name)` (matching all other player tables and
  `record_kill_event`) instead of mixing EA GUIDs from `admin.listPlayers` with legacy name keys,
  and added an idempotent startup migration (`_migrate_monthly_player_keys`) that merges existing
  duplicate rows without losing stats.
- **VU-MapVote End-of-Round Stutter Fix (`mods/patches/vu-mapvote/`):** Kept the `vu-mapvote`
  WebUI mounted (hidden via CSS instead of toggling `WebUI:Hide()`/`WebUI:Show()` on
  `Server:RoundOver`), staggered `fb://` map thumbnail preloading during the 4s open delay, avoided
  reassigning unchanged `background-image` styles on vote updates, and filtered server
  `VotemapStart`/`VotemapStatus` broadcasts to only enabled candidate maps.
- **VU-Loading Configurable Hold Delay (`mods/patches/vu-loading/`, `vu_loading.py`, `main.py`,
  `AdminVuLoadingManager.tsx`):** Added an optional post-load hold delay (`HOLD_SECONDS`, `0`–`30s`,
  configured to `5s` on the server) to the `VU-Loading` client/server patch, `config.lua`
  parser/writer, RCON bridge (`vuloading.getConfig` / `vuloading.setConfig`), and **Admin →
  VU-LOADING** UI so players have time to view 4K map artwork and read server rules on fast SSDs.
- **Fun-Bots Respawn Delay in Admin UI (`main.py`, `AdminFunBotsManager.tsx`):** Added
  `AdditionalBotSpawnDelay` (`funbots.config.AdditionalBotSpawnDelay`) to the Superadmin
  **Admin → Fun-Bots** fine-tuning form so admins can tune bot corpse/respawn duration live
  (useful alongside `VU-More-Gore`).
- **Server Mods (`VEManager`, `BetterBF3VisualMod`, `VU-More-Gore`):** Installed `VEManager`
  v0.2.7, `BetterBF3VisualMod` v1.0 (with `vu.ColorCorrectionEnabled false` in `Startup.txt`), and
  `VU-More-Gore` v1.4.0 on the dedicated server, verified live auto-detection in BattlePanel via
  `modList.ListRunning`, and documented installation and `fun-bots` corpse-delay notes in
  `docs/server-config.md` and `docs/mods-integration.md`.
- **VU Version Fallback Cleanup (`README.md`, `.env.example`, `config.py`, `Header.tsx`):**
  Replaced the fictitious `VU 1.0.0` default with neutral `VU` and clarified in the docs that
  `SERVER_VU_VERSION` is only an offline fallback since the live VU build (e.g. `VU #21102`) is
  auto-detected via RCON `version`.

- **Anti-Vehicle Highlight Copy (`BattleReportModal.tsx`):** Clarified the `anti_vehicle`
  highlight subtitle in both locales (`N inimigos em veículos` / `N enemies in vehicles`, with
  proper singular/plural) so it accurately describes killing enemies inside vehicles rather than
  ambiguous `"vehicle kills"`.
- **GeoIP Country Flag Fix (`rcon.py`, `geoip.py`, `collector.py`):** Switched the RCON snapshot
  query from public `listPlayers all` (which omits player IPs on Frostbite 2 / VU) to authenticated
  `admin.listPlayers all`, normalized IPv4-mapped IPv6 addresses in `extract_ip`, and added warning
  diagnostics if player IPs are missing or GeoIP lookups fail.

- **Battle Reports Month Filter & Pagination (`db.py`, `main.py`, `BattleReportsView.tsx`):**
  Added server-side month filtering (`GET /api/reports?month=YYYY-MM&page=1&limit=15`, returning
  `available_months`, `total`, and `total_pages`) and a 15-per-page paginated UI with a month
  dropdown selector in the Battle Reports view.
- **Left-to-Right Section Transitions (`index.css`, `App.tsx`, `AdminSettingsPanel.tsx`):** Added
  smooth left-to-right slide-and-fade entrance animations (`bp-section-enter`, respecting
  `prefers-reduced-motion`) across all top-level navigation tabs and Admin Panel sub-sections.
- **Full-Width Dynamic Activity Chart & Map Play Counts (`ActivityChartCard.tsx`, `db.py`):**
  Made the Server Activity SVG chart dynamically resize to fill 100% of its card width via
  `ResizeObserver`, and updated **Most Played Maps** to count distinct map runs (`plays`) and
  display the simple play count (`N vezes` / `N plays`) instead of peak/average player figures.
- **Crisp SVG Team Flags & Player Country GeoIP Flags (`CountryFlag.tsx`, `geoip.py`,
  `player_countries`):** Replaced the broken CSS gradient US/RU faction badges in `ScoreboardCard`
  with crisp inline SVG flags (`US` and `RU`). Added non-blocking backend GeoIP country resolution
  (`GeoIpResolver` via `ip-api.com` with 24h cache and LAN/server-country fallback) from Frostbite
  `listPlayers` IPs — raw IPs are never stored or exposed in any API response; only the 2-letter
  ISO `country_code` is persisted in SQLite (`player_countries`) and rendered as crisp SVG flags
  next to player names in the Live Scoreboard, Monthly Ranking, and Player Dossier.
- **VU-MapVote EOR Timing & Client UI Patch (`mods/patches/vu-mapvote/`):** Resolved end-of-round
  voting cutoffs caused by `BetterIngameAdmin`'s default `15 4 4` (~26s) EOR window combined with
  `vu-mapvote`'s `10s` UI open delay: added `vars.endOfRoundTime 35 4 4` (~45s EOR) and set server
  `voteTime = 34s`. Added a client patch (`ext/client/__init__.lua`) that removes the `F1` keybind
  (avoiding vehicle seat conflicts), hides the `"Press F1 to open"` banner, opens the UI 4s after
  round end with a synchronized `30s` countdown, and injects a clickable **`X CLOSE`** button.
- **Collected Dogtags Tracker & Dossier Drawer (`player_dogtags`):** Added real-time SQLite
  dogtag collection history (`victim_name`, `weapon_name`, `map_id`, `map_name`, `collected_at`)
  for human-vs-human melee kills in `RconEventListener` / `RankingStore`, exposed in
  `GET /api/players/{name}`. Clicking the **Melee / Tags** KPI card in `PlayerStatsModal` toggles
  a military dogtag drawer showing each collected tag with victim name, date/time, map, and knife
  used. Also moved **Total K/D** next to **PvP K/D** in the Dossier KPI row and redesigned the
  **Current Month**, **Favorite Victim**, and **Nemesis** cards with watermark icons.
- **Optional VU Mods Integration Guide & Server Patches (`docs/mods-integration.md`,
  `mods/patches/`):** Added a complete integration guide documenting all optional VU mods supported
  by BattlePanel (`BattlePanelTelemetry`, `fun-bots`, `vu-mapvote`, `VU-Loading`,
  `BetterIngameAdmin`, `gameAdmin`) alongside versioned server-side Lua patches/RCON bridges in
  `mods/patches/` (without bundling third-party mod distributions).
- **VU-MapVote End-of-Round Fix:** Patched `vu-mapvote/ext/server/__init__.lua` on the BF3 server
  to fix the `mapList.setNextMapIndex` positional RCON argument (`{ tostring(mapId - 1) }` instead
  of `{ ['index'] = ... }`), apply the leading map immediately on each vote, clear vote state on
  `Level:Destroy`, and lower `voteTime` from `52s` to `28s` so voting finishes before BF3's ~37s
  end-of-round map transition.
- **Server Arsenal Leaderboard Tab (`/arsenal`):** Added a global weapon & vehicle leaderboard
  (`GET /api/arsenal?mode=all|pvp`, `ArsenalView.tsx`) featuring category filters, search,
  Overall/PvP toggle, Battlelog weapon/vehicle renders, Top 3 clickable specialists per card,
  hover technical datasheets (`weaponSpecs.ts`, bilingual PT-BR/EN with caliber, fire rate,
  velocity, origin, and historical summary), and a click-to-open Top 10 specialists modal.
- **Battlelog Weapon & Vehicle Renders (Local Assets):** Bundled 127 transparent BF3 Battlelog
  PNG renders (`panel/frontend/public/weapons/`, ~323 KB total) covering all primary/secondary
  weapons, gadgets, explosives, melee, stationary weapons, and vehicles, with a canonical ID/alias
  resolver (`weaponImages.ts`) rendered in Battle Report **Top Weapons** cards and the **Player
  Dossier** arsenal table.
- **Expanded Battle Report Awards & Watermark Cards:** Expanded `BattlePanelTelemetry` to v1.2.0
  (longest headshot distance, 5-second rapid multi-kills, and objective events) and added 11 new
  Battle Report highlight awards (`best_kd`, `longest_headshot`, `multi_kill`, `vehicle_ace`,
  `anti_vehicle`, `explosives_master`, `melee_king`, `roadkills`, `nemesis`, `objective_hero`, and
  `survivor`) with automatic legacy-report backfill on read. Redesigned all highlight cards in
  `BattleReportModal` with large background watermark icons, larger clickable player names, and
  accent gradients.
- **Scheduled In-Game Auto-Messages & VU-MapVote Integration:** Added a configurable rotating
  announcement scheduler (`GET/PUT /api/admin/auto-messages`, `POST /api/admin/auto-messages/test`)
  in `ServerCollector` supporting `admin.say` and `admin.yell`, interval in minutes, and minimum
  human-player threshold. Installed `vu-mapvote` (`muppet99/BF3-Mods-Votemap`) for end-of-round
  in-game map voting with live BattlePanel controls (`POST /api/admin/mapvote/start`,
  `mapvote.limit`, `mapvote.randomize`, `mapvote.excludecurrentmap`) in **Admin → AUTO-MSG & MAPVOTE**.
- **Server Activity Charts (24h/7d), 1v1 Player Comparator & Community Links:** Added periodic
  SQLite activity sampling (`server_activity` table, `GET /api/activity?hours=24|168`) with an
  interactive SVG timeline + most-played maps card on the Dashboard (`ActivityChartCard`), a
  head-to-head 1v1 Player Comparator (`GET /api/players/list`, `GET /api/players/compare`,
  `PlayerCompareCard`) on the Ranking tab using direct `player_rivalries` scores and combat metrics,
  and optional Discord/WhatsApp/Website community link buttons in the Header configurable via
  **Admin → Branding & Text**.
- **VU-Loading 4K Loading Screen Integration:** Installed `VU-Loading` (V10) with an optional live
  RCON bridge (`vuloading.getConfig` / `vuloading.setConfig`), added backend `vu_loading.py`
  (`ext/Shared/config.lua` parser/writer + `GET/PUT /api/admin/vu-loading` +
  `POST/DELETE /api/admin/vu-loading/upload-image` + public `/loading-images/{map_id}/{filename}`),
  and added a Superadmin **Admin → VU-LOADING** tab to manage `vars.serverDescription`, loading
  rules (with 1-click import from panel rules), and per-map artwork (default 4K CDN preview, custom
  image upload up to 5 MB, or external URLs) with live RCON apply and disk persistence.
- **Fun-Bots "Very Easy" Hardcore-Friendly Preset:** Added a 1-click **Very Easy** difficulty preset
  (`BotAimError=18.0`, `ReactionTime=1.0s`, `BotMaxHealth=60.0`, `DamageFactor=0.5`, weak recoil
  control, no head-aim) and corresponding `Very Easy` tier detection in `derive_bot_difficulty_label`.
- **VU Server Browser Banner Uploader (`vu.ServerBanner`):** Added a Superadmin banner uploader in
  **Admin → Branding & Text** that accepts any image (PNG/JPG/WebP), auto-crops and converts it in
  the browser to VU's official **1378×162 px JPEG** spec, hosts it publicly at
  `GET /server-banner.jpg` (persisted in `/data/server-banner.jpg`), applies `vu.ServerBanner` via
  RCON / `Startup.txt`, and provides a 1-click copyable `Startup.txt` line for Pelican setups.
- **Separate Site Title and In-Game Server Name:** Split the Branding & Text form into independent
  **Site Title (Panel)** (`panel.title`), **Subtitle** (`panel.subtitle`), and **In-Game Server
  Name (`vars.serverName`)** fields (with `server_name` support in `PUT /api/admin/panel-settings`)
  so admins can brand the web panel separately from the VU server browser name without touching
  RCON when only panel text changes.
- **Expanded Live Gameplay & VU Controls:** Added 5 live ON/OFF toggles (`vars.miniMapSpotting`,
  `vars.3pCam`, `vars.nameTag`, `vars.onlySquadLeaderSpawn`, `vu.VehicleDisablingEnabled`) and 9
  live match parameters (`vars.bulletDamage`, `vu.SuppressionMultiplier`, `vars.vehicleSpawnDelay`,
  `vars.playerRespawnTime`, `vars.playerManDownTime`, `vu.SquadSize`, `vars.idleTimeout`,
  `vars.teamKillCountForKick`, `vu.TimeScale`) to the Superadmin Gameplay tab, synced over RCON and
  `Startup.txt`.
- **Superadmin Stats & Ranking Reset (Double Confirmation):** Added `POST /api/admin/stats/reset`
  (superadmin-only, enforced with `confirm=true` + `"RESET"` phrase) and a Danger Zone UI card in
  **Admin → Actions & Console** allowing superadmins to reset either the current month's ranking or
  all statistics/rankings/Battle Reports via a double-confirmation modal (type `RESET` + checkbox)
  while preserving admin users, settings, MapList presets, and audit logs.
- **Smart Admin Messaging Selectors:** Replaced the raw `1 or 2` team text input and manual player
  name input in `AdminBar` with a 1-click team dropdown (`US Marines` / `Russian Forces (RU)`) and
  a live online-player dropdown (`[US]` / `[RU]` tagged) synced with the active server roster.
- **Individualized Vehicle Telemetry & Complete BF3 Weapon Normalization:** Upgraded
  `BattlePanelTelemetry` (`v1.1.0`) to resolve the killer's exact vehicle (`VehicleEntityData`
  `controllableType`, e.g., `M1 Abrams`, `T-90A`, `AH-1Z Viper`, `LAV-25`, `F/A-18E Super Hornet`)
  with per-vehicle kills, PvP/bot splits, and headshots on `Player:Killed` (fixing Frostbite 2
  RCON's generic `"Death"` grouping). Expanded `weapons_catalog.py` with all BF3 + DLC Frostbite
  weapon/gadget/vehicle/stationary aliases (`Model98B`, `Taurus .44`, `870MCS`, `M15 AT Mine`,
  `SoldierCollision`, `MagpulPDR`, `HK417`, `QBZ-95B`, `MTAR`, etc.), added idempotent SQLite
  weapon-ID consolidation and per-player vehicle reconciliation, and re-normalized legacy Battle
  Reports on read.
- **Live VU Server Build in Header:** Exposed the live Frostbite/VU server build number from the
  RCON `version` response (`meta.server_build`, e.g. `VU #21102`) in the header status bar with
  fallback to `SERVER_VU_VERSION` when offline.
- **Dual K/D Tracking (PvP vs Overall with Bots):** Added `pvp_kills` and `pvp_deaths` columns
  to `monthly_stats` (auto-migrated from `player.onKill` human-vs-human events) and displayed both
  **PvP K/D (no bots)** and **Overall K/D (with bots)** consistently across the Monthly Ranking
  table, Dashboard Hall of Fame card, and Player Combat Dossier modal.
- **Dynamic Open Graph & Page Titles:** Injected route-aware `<title>` and Open Graph / Twitter
  meta tags server-side in `serve_spa()` (plus matching client-side `document.title`) so shared
  links in WhatsApp/Discord/Telegram render rich previews for Player Combat Dossiers
  (`/players/:name`), Battle Reports (`/reports/:id`, including map artwork and score), and every
  panel section.
- **Richer Admin Audit Log:** Displayed the acting admin username, color-coded action category
  badges, and full date+time timestamps in the Admin Actions History panel, and enriched backend
  audit entries (`map.switch`, `map.next`, `round.restart`, `round.next`, `maplist.*`,
  `player.move`) with human-readable map names, gamemode labels, and team names.
- **Deep-Linking & Shareable URLs:** Added client-side History API routing (`router.ts`) so every
  section (`/`, `/scoreboard`, `/maps`, `/ranking?month=YYYY-MM`, `/reports`, `/rules`, `/guide`,
  `/admin`) and shareable detail modal (`/reports/:id`, `/players/:name`) has its own URL with
  browser Back/Forward support, dynamic page titles, and 1-click **Share** (copy link) buttons on
  Battle Reports and Player Combat Dossiers.
- **PvP Combat Dossier & Weapon Normalization:** Excluded bot-inflicted deaths from PvP `deaths`
  in `player_combat_profile` so the Combat Dossier K/D reflects human-vs-human encounters
  consistently while keeping bot kills tracked separately; added hyphen/space-insensitive weapon
  catalog matching (`AEK-971` → `Assault Rifle`, etc.).
- **RCON Stability & Battle Reports Reliability:** Fixed Frostbite 2 RCON request/response
  framing (`read_response_packet` in `rcon.py` and `event_listener.py`) to acknowledge and skip
  interleaved server-initiated events (`FROM_SERVER_BIT`, e.g., `player.onKill`) and verify
  sequence numbers, preventing false "Server Offline" flickers during active matches; added
  single-retry and transient-failure tolerance to `ServerCollector.poll_once()`. Filtered out
  zero-activity warmup/initial-restart Battle Reports and added 90-second deduplication +
  event-listener coordination to eliminate duplicate Battle Reports.
- **MapList Compatibility Filtering & Shared Presets:** Added the full BF3/VU map-to-gamemode
  compatibility matrix (`maps_catalog.py`), bidirectional Map ↔ Mode filtering in the Admin
  MapList editor (with backend validation against invalid combinations), and shared SQLite-backed
  MapList presets (`GET/POST/DELETE /api/admin/maplist/presets`, `POST .../apply`) with 1-click
  style generators (TDM, Gun Master, Conquest Large, Rush, CTF) so any admin can save, apply, or
  delete playlists.
- **Fun-Bots Superadmin Control:** Added a superadmin-only `FUN-BOTS` admin tab and RCON endpoints
  (`/api/admin/funbots`, `/api/admin/funbots/config`, `/api/admin/funbots/preset/{id}`,
  `/api/admin/funbots/action`) with 1-click difficulty presets (`Easy`, `Medium`, `Hard`, `Insane`),
  live spawn/kill/kick actions, fine-tuning for `SpawnMode`, `BotWeapon`, `BotKit`, aim/reaction,
  and vehicle/objective toggles, `funbots.saveall` persistence, and live bot difficulty detection
  in `/api/status`.
- **Dashboard Layout & Mobile Responsiveness:** Moved Live Kill Feed & Chat exclusively to the
  Scoreboard tab, replaced the Dashboard's monthly ranking table with a clickable **Hall of Fame**
  summary card (opening Monthly Ranking on click and Player Combat Dossier when clicking a
  nickname), and fixed mobile horizontal overflow/clipping in the Dashboard grid.
- **Live Kill Feed & Chat + Admin BanList & MapList Manager:** Added `player.onChat` capture to the
  persistent RCON event listener, a unified `GET /api/live-feed` endpoint, and a live Kill Feed &
  Chat card on Dashboard and Scoreboard. Added full admin UI and RCON endpoints for listing/unbanning
  `BanList` entries (`banList.list` / `banList.remove` / `banList.save`) and adding, removing, or
  reordering `MapList` rotation entries (`mapList.add` / `mapList.remove` / `mapList.save`) via
  `GET /api/maps/catalog`.
- **Monthly Ranking Archive & Hall of Fame:** Added a month selector (`<` / dropdown / `>`) to
  browse archived monthly rankings (`GET /api/rankings?month=YYYY-MM`, returning
  `available_months` and `current_month`) and a **Hall of Fame — Monthly Champions** sidebar on the
  Ranking tab automatically showcasing the `#1` champion of each completed month.
- **Battle Reports & Optional VU Telemetry Mod (Phase 2):** Added automatic end-of-round Battle
  Reports (`battle_reports` SQLite table, `GET /api/reports`, `GET /api/reports/{id}`, and bilingual
  `Battle Reports` / `Relatórios` tab + Battlelog-style detail modal) captured via Frostbite RCON
  `server.onRoundOver*` events with collector fallback. Bundled the lightweight server-side
  `BattlePanelTelemetry` VU Lua mod (`mods/BattlePanelTelemetry/`, RCON command `bp.roundStats`)
  for optional enrichment with revives, longest kill distance (m), roadkills, anti-vehicle kills,
  and player kits.
- **Branding & UI Polish:** Added a custom tactical Dog Tag SVG emblem (`BattlePanelLogo` and
  `/favicon.svg`), reorganized the header (match KPIs centered; server online status, uptime,
  locale, and auth controls on the right), formatted round timers as `HH:MM:SS` when exceeding 1
  hour, and prevented K/D line wrapping in the Monthly Ranking table.
- **Public Privacy:** Restricted server join address (`join_address`) and `vu.Fps` server engine
  telemetry to authenticated admin sessions in both `/api/status` and the UI.
- **Admin Self-Service & Big Yell:** Added a `POST /api/auth/change-password` endpoint and
  `Change Password` tab for all admins (`admin` and `superadmin`), plus support for fullscreen
  **Big Yell** (`bia.bigYell`) announcements with configurable duration alongside `admin.say` and
  `admin.yell`.
- **Map Artwork Banner:** Display official BF3 map artwork (WebP via GameTools CDN with automatic
  tactical gradient fallback) inside the Current Match card.
- **Player Onboarding Guide:** Added a bilingual (`EN` / `PT-BR`) `GUIA` / `HOW TO PLAY` tab
  walking players step-by-step through installing BF3 via EA App/Steam, creating a Venice
  Unleashed account, installing the VU client, and joining the server with 1-click copy buttons.
- **Battlelog-Style Player Stats (Phase 1):** Added a persistent Frostbite 2 RCON event listener
  (`admin.eventsEnabled true`) capturing live `player.onKill` events into SQLite (`weapons_catalog`,
  weapon/vehicle kills & headshots, HS %, best killstreak, melee/dogtag kills, favorite victim &
  nemesis rivalries) with a clickable Player Combat Dossier modal from both Scoreboard and Ranking.
- **RBAC, User Management & Server Restart:** Added `superadmin` vs `admin` role separation,
  SQLite-backed admin user management with PBKDF2-SHA256 password hashing, permanent player ban
  (`banList.add`), and a superadmin-only BF3 server restart button with online-player confirmation
  modal (supporting Pelican Client API or RCON `admin.shutDown` fallback).
- **Admin Panel & VU Controls:** Added categorized Admin Panel sections (`Actions & Console`,
  `Branding & Text`, `Gameplay & Presets`, `Mods & Specs`) with SQLite-backed customizable rules,
  ranking description, and branding, live `vars.serverName` sync, 1-click gameplay presets (Normal,
  Hardcore, Infantry, Clean VU) and special mode launchers (Gun Master, TDM, Conquest, CTF), live
  Frostbite/VU toggles, `vu.FrequencyMode` / `vu.Fps` telemetry, `modList.*` mod manager, and
  optional `STARTUP_TXT_PATH` synchronization.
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
