# Troubleshooting & Known Problems

Checked on: **2026-12-27**

## Symptom table

| Symptom | Likely cause | Remedy |
| :--- | :--- | :--- |
| Crash on startup with `EACoreServer` or Wine page fault | Expired or invalid `EA_TOKEN` / stale `.dlf` license file | Generate a fresh `EA_TOKEN`, update it in Pelican Panel **Startup**, and restart the server (startup script clears old `.dlf` files when `EA_TOKEN` changes) |
| Startup exits with `BF3 is not mounted properly!` | Read-only `/bf3` mount missing or broken in Pelican | Verify the `/bf3` mount in Pelican Panel/Wings configuration |
| Startup exits with `Missing 'vu/instance/server.key'!` | VU server key not present in `/home/container/vu/instance/` | Place the valid Venice Unleashed `server.key` in `vu/instance/` |
| RCON connection refused or timeout on `:47200` | Server still booting, crashed, or wrong `RCON_PORT`/network path | Check container status and logs in Pelican; verify `47200/tcp` is reachable from the panel network |
| RCON `InvalidPassword` error | Mismatch between panel `.env` `RCON_PASSWORD` and Pelican `RCON_PASSWORD` / `Startup.txt` `admin.password` | Sync the password in the panel `.env` with Pelican's `RCON_PASSWORD` |
| Panel flickers offline during matches with `player.onKill` / unexpected response in RCON logs | Server-initiated Frostbite events interleaved on ephemeral RCON connections while `admin.eventsEnabled true` is active | Fixed in `rcon.py` (`read_response_packet` skips `FROM_SERVER_BIT` packets and matches sequence numbers); update/rebuild `bf3-panel` |
| `fun-bots` logs `ERROR: Failed to create bot` on `ConquestLarge0` / map transitions | `MaxBotsPerTeam*` in `fun-bots` exceeds half of `-maxPlayers` (e.g., 32 bots/team on a 32-slot server) | Keep `MaxBotsPerTeamCl`, `MaxBotsPerTeamCal`, `MaxBotsPerTeamCs`, `MaxBotsPerTeamCas`, `MaxBotsPerTeamTdm`, and `MaxBotsPerTeamRl` at or below `floor(maxPlayers / 2) - 1` (e.g., `15` for 32 slots) |
| Duplicate players in Monthly Ranking | Legacy `monthly_stats` rows keyed by `lower(player_name)` mixed with GUID-keyed rows after switching to `admin.listPlayers` (or `record_kill_event` inserting name-keyed rows before polling) | Fixed in `collector.py` and `db.py`: `monthly_stats.player_key` is standardized to `lower(player_name)` with an idempotent startup migration (`_migrate_monthly_player_keys`) that merges duplicates automatically |
| Brief client freeze or disconnect when `vu-mapvote` opens at end-of-round | Toggling `WebUI:Hide()`/`WebUI:Show()` on `RoundOver` and loading all `fb://` map thumbnails simultaneously on menu open while BF3 transitions to End-of-Round | Apply the updated `mods/patches/vu-mapvote/` client & server patches (keeps WebUI mounted, staggers `fb://` thumbnail preloading during the 4s delay, and broadcasts only enabled maps) |
| Server freezes on `wine: Unhandled page fault` with `WineDbg attached` and container stays `Up` | Wine's automatic `AeDebug` (`winedbg --auto`) attaches alongside VU's `-crashserver` and hangs headless, preventing Pelican/Wings from detecting the crash and auto-restarting | Disable `AeDebug` (`Auto=0`, `Debugger=false` in both 64-bit and 32-bit `HKLM\Software\...\AeDebug`) and set `HKCU\Software\Wine\WineDbg\ShowCrashDialog=0` in the Wine prefix; enable the panel's **Auto-Restart Watchdog** (`collector.py`) so Pelican restarts the container if VU's `-crashserver` still hangs with RCON unreachable |
| `bf3.exe` crashes with `Unhandled page fault on read access to 0000000C at address 00404CE5` when spawning bots on `MP_017 TeamDeathMatch0` (Noshahr Canals TDM) | Native engine null-pointer fault in `bf3.exe` under Wine/VU when `fun-bots` spawns AI soldiers on `MP_017 TeamDeathMatch0` (occurs both with `UseGameSpawn=true` and direct waypoint spawns; does not affect `MP_017` Conquest/Rush) | Remove `MP_017 TeamDeathMatch0` from `MapList.txt` (keep `MP_017` Conquest Small/Large and Rush) |

## Known problems

### `MP_017 TeamDeathMatch0` (Noshahr Canals TDM) crashes `bf3.exe` (`00404CE5`) with `fun-bots`

- **Status:** Open upstream engine/VU issue — reported at
  [VeniceUnleashed/VeniceUnleashed#950](https://github.com/VeniceUnleashed/VeniceUnleashed/issues/950)
  (verified on **2027-01-01** with `Wine 10.0` and re-verified on **2027-01-02** with **`Wine 11.0`** /
  `ghcr.io/parkervcp/yolks:wine_11`, alongside `VU #21102` / `VeniceEXT v1.16.0` and `fun-bots 3.6.0`).
- **Behavior & root cause:** Spawning AI bots on `MP_017 TeamDeathMatch0` triggers a deterministic
  native `wine: Unhandled page fault on read access to 0000000C at address 00404CE5` (even with only
  `gameAdmin`, `BetterIngameAdmin`, and `fun-bots` loaded, and both with `UseGameSpawn=true` and
  waypoint-only spawning). Live `winedbg` disassembly at crash time shows `vu.com+0x4ce0` calling
  `vu.com+0xe901e0` to read `TLS + 0x23c`, which returns `NULL` on the crashing thread and is
  immediately dereferenced at `vu.com+0x4ce5` (`movl 0xc(%eax), %ecx`), with stack frames passing
  through `vu-core+0xa9346` → `vu.com+0x58a052` → `vu.com+0xa5eeb`. `MP_017` `ConquestSmall0`,
  `ConquestLarge0`, and `RushLarge0` are unaffected.
- **Workaround:** `MP_017 TeamDeathMatch0` is excluded from `MapList.txt` (no documented VU startup
  flag or `Startup.txt` command avoids the null-TLS fault), and the panel's **Auto-Restart Watchdog**
  automatically recovers the server via Pelican if any Wine/VU hang leaves RCON unreachable.
- **Follow-up:** Track [VeniceUnleashed#950](https://github.com/VeniceUnleashed/VeniceUnleashed/issues/950)
  and periodically check for newer **Venice Unleashed** (`> #21102` / `VeniceEXT > 1.16.0`),
  **`fun-bots`** (`> 3.6.0`), or **Pelican Wine** (`> wine-11.0`) releases and re-test
  `MP_017 TeamDeathMatch0` with bots once updates land.

### `EA_TOKEN` expiration causes `EACoreServer` / page fault crash

- **Status:** Operational limitation of BF3/EA license activation under Wine (`WINEARCH=win64`).
- **Behavior:** Periodically, EA tokens expire and the server fails activation or crashes during
  startup with an `EACoreServer` page fault.
- **Workaround:** Renew `EA_TOKEN` in the Pelican Panel Startup variables and restart the container.
- **Planned improvement:** Add automated log monitoring / alerting in this repo to detect the fault
  early and notify the admin.
