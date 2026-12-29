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

## Known problems

### `EA_TOKEN` expiration causes `EACoreServer` / page fault crash

- **Status:** Operational limitation of BF3/EA license activation under Wine (`WINEARCH=win64`).
- **Behavior:** Periodically, EA tokens expire and the server fails activation or crashes during
  startup with an `EACoreServer` page fault.
- **Workaround:** Renew `EA_TOKEN` in the Pelican Panel Startup variables and restart the container.
- **Planned improvement:** Add automated log monitoring / alerting in this repo to detect the fault
  early and notify the admin.
