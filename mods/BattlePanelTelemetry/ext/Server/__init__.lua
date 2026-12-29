-- BattlePanelTelemetry: lightweight server-side VU telemetry bridge for BF3 VU BattlePanel.
-- Exposes `bp.roundStats [last|current]` over Frostbite RCON with zero HTTP/client overhead.

local MOD_VERSION = "1.0.0"

local currentRound = {}
local lastRound = nil
local roundOverCaptured = false

local function getOrCreatePlayer(tbl, name)
	if name == nil or name == "" then
		return nil
	end
	local entry = tbl[name]
	if entry == nil then
		entry = {
			revives = 0,
			roadkills = 0,
			longest_kill_m = 0,
			longest_kill_weapon = "",
			longest_kill_victim = "",
			vehicle_victim_kills = 0,
			kit = "",
		}
		tbl[name] = entry
	end
	return entry
end

local function parseKitName(customization)
	if customization == nil then
		return ""
	end
	local ok, rawName = pcall(function()
		return tostring(customization.name or "")
	end)
	if not ok or rawName == "" then
		return ""
	end
	local lower = string.lower(rawName)
	if string.find(lower, "assault", 1, true) then
		return "Assault"
	elseif string.find(lower, "engineer", 1, true) then
		return "Engineer"
	elseif string.find(lower, "support", 1, true) then
		return "Support"
	elseif string.find(lower, "recon", 1, true) then
		return "Recon"
	end
	return ""
end

local function resetForNewRound()
	if not roundOverCaptured and next(currentRound) ~= nil then
		lastRound = currentRound
	end
	currentRound = {}
	roundOverCaptured = false
end

Events:Subscribe("Level:Loaded", function()
	pcall(resetForNewRound)
end)

Events:Subscribe("Server:RoundOver", function()
	pcall(function()
		lastRound = currentRound
		roundOverCaptured = true
	end)
end)

Events:Subscribe("Player:Respawn", function(player)
	pcall(function()
		if player == nil or player.name == nil or player.name == "" then
			return
		end
		local kit = parseKitName(player.customization)
		if kit ~= "" then
			local entry = getOrCreatePlayer(currentRound, player.name)
			if entry ~= nil then
				entry.kit = kit
			end
		end
	end)
end)

Events:Subscribe("Player:ReviveAccepted", function(player, reviver)
	pcall(function()
		if reviver == nil or reviver.name == nil or reviver.name == "" then
			return
		end
		if player ~= nil and player.name == reviver.name then
			return
		end
		local entry = getOrCreatePlayer(currentRound, reviver.name)
		if entry ~= nil then
			entry.revives = entry.revives + 1
		end
	end)
end)

Events:Subscribe("Player:Killed", function(player, inflictor, position, weapon, isRoadKill, isRemoteKill, victimInVehicle)
	pcall(function()
		if inflictor == nil or inflictor.name == nil or inflictor.name == "" then
			return
		end
		local victimName = (player ~= nil and player.name) or ""
		if victimName ~= "" and inflictor.name == victimName then
			return
		end

		local entry = getOrCreatePlayer(currentRound, inflictor.name)
		if entry == nil then
			return
		end

		if isRoadKill == true then
			entry.roadkills = entry.roadkills + 1
		end

		if victimInVehicle == true then
			entry.vehicle_victim_kills = entry.vehicle_victim_kills + 1
		end

		-- Compute kill distance in meters when killer and victim positions are available
		local killerPos = nil
		if inflictor.soldier ~= nil and inflictor.soldier.worldTransform ~= nil then
			killerPos = inflictor.soldier.worldTransform.trans
		end
		local victimPos = position
		if victimPos == nil and player ~= nil and player.soldier ~= nil and player.soldier.worldTransform ~= nil then
			victimPos = player.soldier.worldTransform.trans
		end

		if killerPos ~= nil and victimPos ~= nil then
			local dist = math.floor(killerPos:Distance(victimPos) + 0.5)
			if dist > entry.longest_kill_m and dist < 5000 then
				entry.longest_kill_m = dist
				entry.longest_kill_weapon = tostring(weapon or "")
				entry.longest_kill_victim = tostring(victimName)
			end
		end
	end)
end)

local function registerRconCommands()
	RCON:RegisterCommand("bp.roundStats", RemoteCommandFlag.RequiresLogin, function(p_Command, p_Args, p_LoggedIn)
		local mode = "last"
		if p_Args ~= nil and p_Args[1] ~= nil and string.lower(tostring(p_Args[1])) == "current" then
			mode = "current"
		end

		local source = currentRound
		local state = "current"
		if mode == "last" and lastRound ~= nil then
			source = lastRound
			state = "last"
		end

		local payload = {
			version = MOD_VERSION,
			round_state = state,
			players = source,
		}

		local ok, encoded = pcall(function()
			return json.encode(payload)
		end)
		if not ok or encoded == nil then
			return { "Error", "Failed to encode telemetry JSON" }
		end
		return { "OK", encoded }
	end)
end

pcall(registerRconCommands)
print("[BattlePanelTelemetry] v" .. MOD_VERSION .. " loaded (RCON command: bp.roundStats)")
