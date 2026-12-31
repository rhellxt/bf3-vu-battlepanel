# Server Configuration & Mods

This document describes the Battlefield 3: Venice Unleashed (BF3 VU) runtime configuration, map
rotation, installed mods, and Frostbite RCON interface.

## Instance directory layout

Inside the Pelican server volume (`/home/container`):

```text
/home/container/vu/
├── client/                  # VU binaries (vu.com, vu.exe, cacert.pem)
└── instance/
    ├── server.key           # Private VU instance key (NEVER commit)
    ├── logs/                # Server and mod logs
    └── Admin/
        ├── Startup.txt      # Startup variables and VU commands
        ├── MapList.txt      # Map and gamemode rotation
        ├── ModList.txt      # Enabled VU mods (one folder name per line)
        ├── BanList.txt      # Active bans
        └── Mods/            # Installed VU mod directories
```

## Runtime parameters

- **Tickrate / Frequency:** `high60` (60Hz)
- **Max Players:** `32`
- **Timezone:** `America/Sao_Paulo`
- **Auto-update:** disabled (`-noUpdate`) for predictable restarts
- **Visibility:** listed (`UNLISTED=0`)

## Startup configuration (`Admin/Startup.txt`)

Panel-managed variables (injected/owned by Pelican — never hardcode real values in git):

- `admin.password <RCON_PASSWORD>`
- `vars.serverName "<SERVER_NAME>"`
- `vars.gamePassword <SERVER_PASSWORD>`

Active gameplay and VU overrides:

| Setting | Value | Effect |
| :--- | :--- | :--- |
| `vars.roundStartPlayerCount` | `1` | Starts rounds immediately with 1+ player |
| `vars.roundRestartPlayerCount` | `0` | Does not reset round when players leave |
| `vars.autoBalance` | `false` | Disables automatic team shuffling |
| `vars.friendlyFire` | `true` | Enables friendly fire |
| `vars.idleTimeout` | `0` | Disables AFK kick |
| `vars.gameModeCounter` | `100` | Default 100% ticket count |
| `vars.vehicleSpawnDelay` | `100` | Default 100% vehicle respawn delay |
| `vu.ColorCorrectionEnabled` | `false` | Removes BF3 blue tint color grading |
| `vu.SunFlareEnabled` | `false` | Disables blinding sun flare |

## Map rotation (`Admin/MapList.txt`)

Format: `<MapID> <GamemodeID> <Rounds>`

Current rotation covers 9 base BF3 maps across 4 gamemodes (`ConquestSmall0`, `ConquestLarge0`,
`RushLarge0`, `TeamDeathMatch0`, 1 round each — 36 entries total):

| Map ID | Map Name |
| :--- | :--- |
| `MP_001` | Grand Bazaar |
| `MP_003` | Tehran Highway |
| `MP_007` | Caspian Border |
| `MP_011` | Seine Crossing |
| `MP_012` | Operation Firestorm |
| `MP_013` | Damavand Peak |
| `MP_017` | Noshahr Canals |
| `MP_018` | Kharg Island |
| `MP_Subway` | Operation Metro |

## Installed VU mods (`Admin/ModList.txt`)

> For step-by-step installation and BattlePanel integration instructions (including server-side
> patches in `mods/patches/`), see [docs/mods-integration.md](mods-integration.md).

1. **`gameAdmin`** — In-game administration commands and permissions.
2. **`BetterIngameAdmin`** — Enhanced in-game admin UI and controls.
3. **`fun-bots`** — AI bots support for filling matches with fewer human players.
4. **`BattlePanelTelemetry`** *(optional, bundled in `mods/BattlePanelTelemetry/`)* — Lightweight
   server-side-only Lua mod (`HasWebUI: false`) exposing `bp.roundStats [last|current]` over
   Frostbite RCON to enrich Battle Reports with revives, longest kill distance (m), roadkills,
   anti-vehicle kills, and player kits.
5. **`VU-Loading`** *(V10, `kaloczikvn/VU-Loading`)* — 4K custom loading screen WebUI mod pulling
   default per-map 4K artwork from jsDelivr CDN, enhanced with an optional RCON bridge
   (`vuloading.getConfig` / `vuloading.setConfig`) for live management of `vars.serverDescription`,
   loading rules, and custom per-map images directly from BattlePanel.
6. **`vu-mapvote`** *(`muppet99/BF3-Mods-Votemap`, based on `n4gi0s/vu-mapvote`, patched locally)*
   — Lightweight end-of-round WebUI map voting mod (`mapvote.limit`, `mapvote.randomize`,
   `mapvote.excludecurrentmap`, `mapvote.start`) allowing players to vote for the next map from
   `MapList.txt`, controllable from BattlePanel's **Admin → AUTO-MSG & MAPVOTE** tab. Local server
   patch (`ext/server/__init__.lua`): fixes `mapList.setNextMapIndex` positional RCON argument,
   applies the leading map immediately on every vote, resets vote state on `Level:Destroy`, and
   reduces `voteTime` from `52s` to `28s` so votes finalize before BF3's ~37s end-of-round
   transition.
7. **`VEManager`** *(v0.2.7, `BF3RM/VEManager`)* — Visual Environment manager backend required to
   load custom map lighting/color presets (dependency of `BetterBF3VisualMod`).
8. **`BetterBF3VisualMod`** *(v1.0, VU Community Forums)* — Custom Visual Environment presets for
   all 29 BF3 maps removing the heavy vanilla blue tint, plus optional client tweaks (flashlights,
   blue HUD reduction, out-of-bounds filter). Requires `VEManager` and
   `vu.ColorCorrectionEnabled false` in `Startup.txt`.
9. **`VU-More-Gore`** *(v1.4.0, `lywit/VU-More-Gore`)* — Enhanced blood splatters, blood pools,
   dismemberment, and corpse/wreck decay timers configurable via `ext/shared/config.lua`.

## Frostbite 2 RCON protocol overview

BF3 VU exposes the standard Frostbite 2 binary TCP protocol on port `47200/tcp`:

- **Framing:** 4-byte little-endian `sequence` (bit 30 = from server, bit 31 = is response), 4-byte
  total packet size, 4-byte word count, followed by length-prefixed null-terminated UTF-8 strings.
- **Authentication:** challenge-response via `login.hashed` (MD5 of salt + RCON password) or
  `login.plainText` over trusted local/Docker network.
- **Common commands used by the web panel:**
  - `serverInfo` — server name, player count, max players, gamemode, map, rounds, scores, uptime.
  - `listPlayers all` — connected players with team, squad, kills, deaths, score, ping, GUID.
  - `mapList.list` / `mapList.getMapIndices` / `mapList.setNextMapIndex` / `mapList.runNextRound` /
    `mapList.restartRound` — map control.
  - `admin.say <message> <players>` / `admin.yell <message> [duration] [players]` — in-game chat and
    center-screen announcements.
  - `bia.bigYell <message> [duration] [from]` *(optional `BetterIngameAdmin` RCON bridge)* — triggers
    the mod's fullscreen `BiaBigYell` WebUI overlay from the web panel.
  - `bp.roundStats [last|current]` *(optional `BattlePanelTelemetry` VU mod)* — returns JSON round
    telemetry (revives, longest kill distance in meters, roadkills, anti-vehicle kills, and kits)
    to enrich saved Battle Reports with automatic fallback to pure RCON when not installed.
  - `vuloading.getConfig` / `vuloading.setConfig <json>` *(optional `VU-Loading` RCON bridge)* —
    reads and updates loading screen rules and per-map custom image URLs live without restarting
    the BF3 server (also persisted to `Admin/Mods/VU-Loading/ext/Shared/config.lua`).
  - `admin.kickPlayer` / `admin.movePlayer` / `admin.killPlayer` / `banList.add` — player moderation.

### Optional `BetterIngameAdmin` Fullscreen Big Yell RCON Bridge

To enable the **Fullscreen (Big Yell)** option in BattlePanel, add `self:RegisterBigYellRcon()` next
to `self:RegisterEorRcon()` in `Admin/Mods/BetterIngameAdmin/ext/Server/BiaManager.lua` and define
the method before `return BiaManager()`:

```lua
function BiaManager:RegisterBigYellRcon()
	pcall(function()
		RCON:RegisterCommand('bia.bigYell', RemoteCommandFlag.RequiresLogin, function(p_Command, p_Args, p_LoggedIn)
			if p_Args == nil or p_Args[1] == nil or p_Args[1] == '' then
				return { 'InvalidArguments' }
			end
			local s_Text = tostring(p_Args[1])
			local s_Seconds = math.max(1, math.min(30, tonumber(p_Args[2]) or BIGYELL_SECONDS))
			local s_From = (p_Args[3] ~= nil and p_Args[3] ~= '') and tostring(p_Args[3]) or 'Admin'
			NetEvents:Broadcast('BiaBigYell', { text = s_Text, from = s_From, seconds = s_Seconds })
			self:Log(s_From, s_From .. ' BIG-yelled (RCON): ' .. s_Text)
			return { 'OK' }
		end)
	end)
end
```
