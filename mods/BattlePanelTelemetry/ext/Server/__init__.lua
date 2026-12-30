-- BattlePanelTelemetry: lightweight server-side VU telemetry bridge for BF3 VU BattlePanel.
-- Exposes `bp.roundStats [last|current]` over Frostbite RCON with zero HTTP/client overhead.

local MOD_VERSION = "1.1.0"

local currentRound = {}
local lastRound = nil
local roundOverCaptured = false
local vehicleNameCache = {}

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
			vehicles = {},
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

local function getVehicleNameOfEntity(entity)
	if entity == nil then
		return ""
	end
	local ok, result = pcall(function()
		if entity:Is("ServerSoldierEntity") then
			return ""
		end
		local data = entity.data
		if data == nil then
			return ""
		end
		local guid = data.instanceGuid
		local key = guid and guid:ToString("D")
		if key ~= nil and vehicleNameCache[key] ~= nil then
			return vehicleNameCache[key]
		end
		local vData = VehicleEntityData(data)
		local cType = vData and vData.controllableType or ""
		local name = ""
		if cType ~= "" then
			name = cType:gsub(".+/.+/", "")
		end
		if key ~= nil then
			vehicleNameCache[key] = name
		end
		return name
	end)
	if ok and type(result) == "string" then
		return result
	end
	return ""
end

local function getPlayerVehicleName(player)
	if player == nil then
		return ""
	end
	local ok, name = pcall(function()
		local controllable = player.controlledControllable
		if controllable ~= nil then
			local vName = getVehicleNameOfEntity(controllable)
			if vName ~= "" then
				return vName
			end
		end
		local attached = player.attachedControllable
		if attached ~= nil then
			local vName = getVehicleNameOfEntity(attached)
			if vName ~= "" then
				return vName
			end
		end
		return ""
	end)
	if ok and type(name) == "string" then
		return name
	end
	return ""
end

local function isGenericVehicleWeapon(weapon)
	if weapon == nil then
		return true
	end
	local lower = string.lower(tostring(weapon))
	return lower == ""
		or lower == "death"
		or lower == "roadkill"
		or lower == "soldiercollision"
		or lower == "damagearea"
		or lower == "vehicle"
end

local function getEntityPosition(player)
	if player == nil then
		return nil
	end
	local ok, pos = pcall(function()
		if player.soldier ~= nil and player.soldier.worldTransform ~= nil then
			return player.soldier.worldTransform.trans
		end
		local controllable = player.controlledControllable or player.attachedControllable
		if controllable ~= nil then
			local spatial = SpatialEntity(controllable)
			if spatial ~= nil and spatial.transform ~= nil then
				return spatial.transform.trans
			end
		end
		return nil
	end)
	if ok then
		return pos
	end
	return nil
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

Events:Subscribe("Player:Killed", function(player, inflictor, position, weapon, isRoadKill, isHeadShot, wasVictimInReviveState, info)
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

		local victimVehicle = getPlayerVehicleName(player)
		if victimVehicle ~= "" then
			entry.vehicle_victim_kills = entry.vehicle_victim_kills + 1
		end

		-- Individualize vehicle kills (Frostbite RCON player.onKill reports "Death"/"RoadKill" for vehicles)
		local killerVehicle = getPlayerVehicleName(inflictor)
		local attributedWeapon = tostring(weapon or "")
		if killerVehicle ~= "" and (isRoadKill == true or isGenericVehicleWeapon(weapon)) then
			local victimIsBot = (player ~= nil and player.onlineId == 0)
			local vStat = entry.vehicles[killerVehicle]
			if vStat == nil then
				vStat = { kills = 0, pvp_kills = 0, bot_kills = 0, headshots = 0, pvp_headshots = 0 }
				entry.vehicles[killerVehicle] = vStat
			end
			vStat.kills = vStat.kills + 1
			if isHeadShot == true then
				vStat.headshots = vStat.headshots + 1
			end
			if victimIsBot then
				vStat.bot_kills = vStat.bot_kills + 1
			else
				vStat.pvp_kills = vStat.pvp_kills + 1
				if isHeadShot == true then
					vStat.pvp_headshots = vStat.pvp_headshots + 1
				end
			end
			attributedWeapon = killerVehicle
		end

		-- Compute kill distance in meters when killer and victim positions are available
		local killerPos = getEntityPosition(inflictor)
		local victimPos = position or getEntityPosition(player)

		if killerPos ~= nil and victimPos ~= nil then
			local dist = math.floor(killerPos:Distance(victimPos) + 0.5)
			if dist > entry.longest_kill_m and dist < 5000 then
				entry.longest_kill_m = dist
				entry.longest_kill_weapon = attributedWeapon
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
