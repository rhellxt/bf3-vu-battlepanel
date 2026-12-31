# Optional VU Mods Integration Guide

**BF3 VU BattlePanel** works out of the box with any stock Battlefield 3: Venice Unleashed (VU)
server over Frostbite 2 RCON — **none of the mods below are required**. When an optional mod is
not installed, BattlePanel degrades gracefully without crashing or blocking any core feature.

However, installing the supported VU mods below unlocks live bot management, extended Battle Report
telemetry, 4K custom loading screens, end-of-round map voting, and fullscreen admin announcements
directly from the web UI.

> **Why third-party mods are not bundled:** Only our first-party `BattlePanelTelemetry` mod is
> bundled in `mods/`. Third-party community mods are installed from their upstream repositories;
> small server-side compatibility patches and RCON bridges maintained for BattlePanel are provided
> in [`mods/patches/`](../mods/patches/).

## Supported Mods Matrix

| Mod | Upstream Source | What It Unlocks in BattlePanel | Patch Included? |
| :--- | :--- | :--- | :--- |
| **`BattlePanelTelemetry`** | Bundled in [`mods/BattlePanelTelemetry/`](../mods/BattlePanelTelemetry/) | Extended Battle Report awards (revives, longest kill & headshot distance in meters, multi-kills, objective events, roadkills, anti-vehicle kills, individualized vehicle telemetry, and player kits) via `bp.roundStats` | Bundled (no patch needed) |
| **`fun-bots`** | [Joe91/fun-bots](https://github.com/Joe91/fun-bots) | Anti-bot scoreboard/ranking separation + live **Admin → Fun-Bots** control (Very Easy / Easy / Medium / Hard / Insane 1-click presets, spawn/kill/kick, `SpawnMode`, `BotWeapon`, `BotKit`, `funbots.saveall`) | No patch needed |
| **`vu-mapvote`** | [muppet99/BF3-Mods-Votemap](https://github.com/muppet99/BF3-Mods-Votemap) *(based on `n4gi0s/vu-mapvote`)* | End-of-round WebUI map voting controllable from **Admin → AUTO-MSG & MAPVOTE** (`mapvote.limit`, `mapvote.randomize`, `mapvote.excludecurrentmap`, `mapvote.start`) | Yes — [`mods/patches/vu-mapvote/`](../mods/patches/vu-mapvote/ext/server/__init__.lua) |
| **`VU-Loading`** *(V10)* | [kaloczikvn/VU-Loading](https://github.com/kaloczikvn/VU-Loading) | Live **Admin → VU-LOADING** manager for `vars.serverDescription`, loading screen rules, and custom per-map 4K artwork (default CDN preview, image upload, or custom URLs) with live RCON apply + `config.lua` persistence | Yes — [`mods/patches/vu-loading/`](../mods/patches/vu-loading/ext/Server/__init__.lua) |
| **`BetterIngameAdmin`** | Community VU mod (`BetterIngameAdmin`) | Optional **Fullscreen (Big Yell)** option in the admin messaging bar via `bia.bigYell` | Yes — [`mods/patches/better-ingame-admin/`](../mods/patches/better-ingame-admin/bigyell-rcon-snippet.lua) |
| **`gameAdmin`** | Community VU mod (`gameAdmin`) | In-game admin permissions (`permissions.add` / `gameAdmin.*`) alongside BattlePanel | No patch needed |
| **`VEManager` + `BetterBF3VisualMod`** | [VU Forums #3804](https://community.veniceunleashed.net/t/better-bf3-visual-mod-better-looking-maps/3804) / [BF3RM/VEManager](https://github.com/BF3RM/VEManager) | Custom per-map Visual Environment presets (`HasWebUI: false`) + optional `!nightmode` / `!disabletime` runtime `DN_APPLY_PATCHES` toggle patch; auto-listed in BattlePanel status & Admin Mods tab (requires `vu.ColorCorrectionEnabled false`) | Optional — [`mods/patches/vemanager/`](../mods/patches/vemanager/ext/Server/TimeServer.lua) |
| **`VU-More-Gore`** | [lywit/VU-More-Gore](https://github.com/lywit/VU-More-Gore) | Enhanced blood effects, blood pools, and dismemberment (`HasWebUI: false`); auto-listed in BattlePanel status & Admin Mods tab | No patch needed |

---

## General Installation Steps (VU Dedicated Server)

All VU mods live in your server's `Admin/Mods/` directory and are enabled by adding their exact
folder name (one per line) to `Admin/ModList.txt`, then restarting the BF3 VU server:

```text
/home/container/vu/instance/Admin/
├── ModList.txt
├── Startup.txt
└── Mods/
    ├── gameAdmin/
    ├── BetterIngameAdmin/
    ├── fun-bots/
    ├── BattlePanelTelemetry/
    ├── VU-Loading/
    └── vu-mapvote/
```

---

## 1. `BattlePanelTelemetry` (First-Party, Bundled)

Lightweight server-side-only Lua mod (`HasWebUI: false`) that tracks round telemetry not exposed by
stock Frostbite 2 RCON and returns JSON via `bp.roundStats [last|current]`.

### Install

1. Copy `mods/BattlePanelTelemetry` from this repository into `Admin/Mods/BattlePanelTelemetry/`.
2. Add `BattlePanelTelemetry` to `Admin/ModList.txt`.
3. Restart the BF3 VU server.
4. Verify in server logs:
   ```text
   [VeniceEXT][battlepaneltelemetry] [BattlePanelTelemetry] v1.3.0 loaded (RCON command: bp.roundStats)
   ```

BattlePanel automatically detects `bp.roundStats` at round end and enriches saved Battle Reports,
PvP-only Server Records (`pvp_*` human-vs-human telemetry), and player vehicle/weapon stats.

---

## 2. `fun-bots`

### Install

1. Download the latest release from [Joe91/fun-bots](https://github.com/Joe91/fun-bots) into
   `Admin/Mods/fun-bots/`.
2. Add `fun-bots` to `Admin/ModList.txt` and restart the server.
3. In BattlePanel's `.env`, make sure `BOT_PREFIXES` matches your bot naming convention (default:
   `BOT_,[BOT]`).

### Features in BattlePanel

- **Public UI:** Automatically separates AI bots from human players on the live scoreboard,
  monthly rankings, Hall of Fame, and Player Dossier (PvP vs Overall K/D).
- **Superadmin UI (`Admin → Fun-Bots`):** 1-click difficulty presets (`Very Easy`, `Easy`,
  `Medium`, `Hard`, `Insane`), `SpawnMode`, bot count, `BotWeapon`, `BotKit`, spawn/kill/kick
  actions, and `funbots.saveall`.

---

## 3. `vu-mapvote` (End-of-Round Map Voting)

### Install

1. Download `vu-mapvote` from
   [muppet99/BF3-Mods-Votemap](https://github.com/muppet99/BF3-Mods-Votemap) into
   `Admin/Mods/vu-mapvote/`.
2. **Apply the BattlePanel server & client patches** by replacing:
   - `Admin/Mods/vu-mapvote/ext/server/__init__.lua` with
     [`mods/patches/vu-mapvote/ext/server/__init__.lua`](../mods/patches/vu-mapvote/ext/server/__init__.lua)
   - `Admin/Mods/vu-mapvote/ext/client/__init__.lua` with
     [`mods/patches/vu-mapvote/ext/client/__init__.lua`](../mods/patches/vu-mapvote/ext/client/__init__.lua)
   - **Why these patches are strongly recommended:**
     - Fixes `RCON:SendCommand('mapList.setNextMapIndex', ...)` to pass a positional Lua array
       (`{ tostring(mapId - 1) }`) instead of a keyed table (`{ ['index'] = ... }`).
     - Applies the leading map immediately on every player vote so votes are honored even if the
       server transitions to the next map quickly.
     - Sets server `voteTime` to `34s`, reduces the client UI open delay from `10s` to `4s`, and
       aligns the on-screen countdown to `30s` (pair with `vars.endOfRoundTime 35 4 4` in
       `Startup.txt` when running `BetterIngameAdmin`, whose default `15 4 4` EOR cuts the window
       to ~26s).
     - Removes the `F1` keybind (prevents conflicts with vehicle seat 1 selection), hides the
       `"Press F1 to open"` banner, shows the vote menu only at end-of-round, and injects a
       clickable **`X CLOSE`** button inside the menu footer.
     - Keeps the WebUI mounted (hidden via CSS instead of toggling `WebUI:Hide()`/`WebUI:Show()`
       during `Server:RoundOver`), staggers `fb://` map thumbnail preloading during the 4s delay,
       avoids reassigning unchanged `background-image` styles on vote updates, and broadcasts only
       the enabled candidate maps (`mapvote.limit`) instead of the entire rotation to prevent
       end-of-round client stutter/disconnects.
     - Resets voting state cleanly on `Level:Destroy`.
3. Add `vu-mapvote` to `Admin/ModList.txt`.
4. *(Optional)* Add defaults to `Admin/Startup.txt` (BattlePanel can also change these live):
   ```text
   mapvote.limit 6
   mapvote.randomize true
   mapvote.excludecurrentmap true
   vars.endOfRoundTime 35 4 4
   ```
5. Restart the BF3 VU server and verify in logs:
   ```text
   [VeniceEXT][vu-mapvote] MapVote server loaded (voteTime=34s)
   ```

### Features in BattlePanel

- **Admin → AUTO-MSG & MAPVOTE:** Configure `mapvote.limit`, `mapvote.randomize`,
  `mapvote.excludecurrentmap`, and trigger `mapvote.start` manually via RCON.

---

## 4. `VU-Loading` (4K Custom Loading Screens)

### Install

1. Download `VU-Loading` (V10) from
   [kaloczikvn/VU-Loading](https://github.com/kaloczikvn/VU-Loading) into
   `Admin/Mods/VU-Loading/`.
2. **Apply the BattlePanel RCON bridge & hold-delay patches** by replacing:
   - `Admin/Mods/VU-Loading/ext/Server/__init__.lua` with
     [`mods/patches/vu-loading/ext/Server/__init__.lua`](../mods/patches/vu-loading/ext/Server/__init__.lua)
   - `Admin/Mods/VU-Loading/ext/Client/__init__.lua` with
     [`mods/patches/vu-loading/ext/Client/__init__.lua`](../mods/patches/vu-loading/ext/Client/__init__.lua)
   - Registers `vuloading.getConfig` and `vuloading.setConfig <json>` so BattlePanel can update
     loading screen rules, per-map images, and optional post-load hold delay (`HOLD_SECONDS`,
     `0`–`30s`) live without restarting the BF3 server.
3. Add `VU-Loading` to `Admin/ModList.txt` and restart the BF3 VU server.
4. **Enable disk persistence in BattlePanel (recommended):** Mount your BF3 `Admin/` directory into
   the `bf3-panel` container (e.g. `- /path/to/vu/instance/Admin:/bf3-admin`) and set
   `STARTUP_TXT_PATH=/bf3-admin/Startup.txt` in `panel/.env`. BattlePanel automatically resolves
   `/bf3-admin/Mods/VU-Loading/ext/Shared/config.lua` from `STARTUP_TXT_PATH` to read and persist
   loading rules and custom map images across server restarts.

### Features in BattlePanel

- **Superadmin UI (`Admin → VU-LOADING`):** Edit `vars.serverDescription`, manage loading screen
  rules (including 1-click import from BattlePanel rules), preview default 4K CDN artwork, and
  upload custom per-map images (up to 5 MB, served publicly at `/loading-images/<map_id>/<file>`)
  or set external image URLs.

---

## 5. `BetterIngameAdmin` (Fullscreen Big Yell Bridge)

BattlePanel's standard in-game announcements (`admin.say` and `admin.yell`) work without any mod.
If you run `BetterIngameAdmin`, you can also unlock its fullscreen **Big Yell** overlay from
BattlePanel's admin messaging bar.

### Install Patch

1. Open `Admin/Mods/BetterIngameAdmin/ext/Server/BiaManager.lua`.
2. Call `self:RegisterBigYellRcon()` right next to `self:RegisterEorRcon()`.
3. Paste the `BiaManager:RegisterBigYellRcon()` method from
   [`mods/patches/better-ingame-admin/bigyell-rcon-snippet.lua`](../mods/patches/better-ingame-admin/bigyell-rcon-snippet.lua)
   before `return BiaManager()`.
4. Restart the BF3 VU server.

---

## 6. `gameAdmin`

Standard VU in-game admin permission mod. No patch is required — add `gameAdmin` to
`Admin/ModList.txt` and list it in `SERVER_MODS` in `panel/.env` if you want it displayed in the
public **Guide / Rules** tab.

---

## 7. `VEManager` + `BetterBF3VisualMod`

Custom Visual Environment presets for all 29 BF3 maps removing vanilla blue tinting, plus modular
client tweaks (`FlashlightSettings.lua`, `ReduceBlueHUDSettings.lua`,
`MenuAndOutOfBoundsEffectSettings.lua`, `RemoveBlueFxFromMaps.lua`).

### Install

1. Download `BetterBF3VisualMod & VEManager.zip` from
   [VU Community Forums #3804](https://community.veniceunleashed.net/t/better-bf3-visual-mod-better-looking-maps/3804).
2. Extract both `VEManager/` and `BetterBF3VisualMod/` into `Admin/Mods/`.
3. Add `VEManager` and `BetterBF3VisualMod` (in that order) to `Admin/ModList.txt`.
4. Set `vu.ColorCorrectionEnabled false` in `Admin/Startup.txt` (required so DICE's default color
   grading does not override the custom presets).
5. *(Optional — Dynamic Night Mode patch)* To allow admins to toggle `DN_APPLY_PATCHES` at runtime
   with `!nightmode` (enables dark-map mesh/light patches, restarts the round, and auto-applies
   night on `Level:Loaded`) and revert cleanly with `!disabletime` (disables patches and restarts
   the round), replace:
   - `Admin/Mods/VEManager/ext/Server/TimeServer.lua` with
     [`mods/patches/vemanager/ext/Server/TimeServer.lua`](../mods/patches/vemanager/ext/Server/TimeServer.lua)
   - `Admin/Mods/VEManager/ext/Client/Modules/Time.lua` with
     [`mods/patches/vemanager/ext/Client/Modules/Time.lua`](../mods/patches/vemanager/ext/Client/Modules/Time.lua)
   Make sure `DEV_ENABLE_CHAT_COMMANDS = true` and your admin soldier name is listed in `ADMINS`
   inside `Admin/Mods/VEManager/ext/Shared/Config.lua`.
6. Restart the BF3 VU server. BattlePanel auto-detects both mods via `modList.ListRunning` and
   allows toggling them in **Admin → Mods**.

---

## 8. `VU-More-Gore`

Adds enhanced blood splatter effects, scaled blood pools, dismemberment, and configurable
corpse/wreck/tree decay timers (`HasWebUI: false`).

### Install

1. Download `VU-More-Gore.zip` from
   [lywit/VU-More-Gore releases](https://github.com/lywit/VU-More-Gore/releases) into
   `Admin/Mods/VU-More-Gore/`.
2. Add `VU-More-Gore` to `Admin/ModList.txt` and restart the BF3 VU server.
3. *(Optional)* Customize parameters in `Admin/Mods/VU-More-Gore/ext/shared/config.lua`.
4. **Note when using `fun-bots`:** By default, `fun-bots` despawns bot corpses after `0.5s`. To
   keep bot corpses and blood pools visible longer, raise `AdditionalBotSpawnDelay` in `fun-bots`.
