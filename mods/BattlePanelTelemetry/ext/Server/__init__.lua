-- BattlePanelTelemetry: lightweight server-side VU telemetry bridge for BF3 VU BattlePanel.
-- Exposes `bp.roundStats [last|current]` over Frostbite RCON with zero HTTP/client overhead.

local MOD_VERSION = "1.4.0"

local currentRound = {}
local lastRound = nil
local roundOverCaptured = false
local vehicleNameCache = {}
local multikillState = {}
local pvpMultikillState = {}
local ammoState = {}
local lastHitTick = {}
local roundElapsed = 0.0
local MULTIKILL_WINDOW_SEC = 5.0

local function getOrCreatePlayer(tbl, name)
	if name == nil or name == "" then
		return nil
	end
	local entry = tbl[name]
	if entry == nil then
		entry = {
			revives = 0,
			pvp_revives = 0,
			roadkills = 0,
			pvp_roadkills = 0,
			longest_kill_m = 0,
			longest_kill_weapon = "",
			longest_kill_victim = "",
			pvp_longest_kill_m = 0,
			pvp_longest_kill_weapon = "",
			pvp_longest_kill_victim = "",
			longest_hs_m = 0,
			longest_hs_weapon = "",
			longest_hs_victim = "",
			pvp_longest_hs_m = 0,
			pvp_longest_hs_weapon = "",
			pvp_longest_hs_victim = "",
			best_multikill = 0,
			pvp_best_multikill = 0,
			objectives = 0,
			vehicle_victim_kills = 0,
			pvp_vehicle_victim_kills = 0,
			kit = "",
			vehicles = {},
			weapon_accuracy = {},
		}
		tbl[name] = entry
	end
	return entry
end

local function isNonBallisticWeapon(rawName)
	if rawName == nil or rawName == "" then
		return true
	end
	local lower = string.lower(tostring(rawName))
	return string.find(lower, "knife", 1, true) ~= nil
		or string.find(lower, "melee", 1, true) ~= nil
		or string.find(lower, "medkit", 1, true) ~= nil
		or string.find(lower, "ammobag", 1, true) ~= nil
		or string.find(lower, "defib", 1, true) ~= nil
		or string.find(lower, "repair", 1, true) ~= nil
		or string.find(lower, "c4", 1, true) ~= nil
		or string.find(lower, "claymore", 1, true) ~= nil
		or string.find(lower, "mine", 1, true) ~= nil
		or string.find(lower, "grenade", 1, true) ~= nil
		or string.find(lower, "m67", 1, true) ~= nil
		or string.find(lower, "mav", 1, true) ~= nil
		or string.find(lower, "eod", 1, true) ~= nil
		or string.find(lower, "beacon", 1, true) ~= nil
		or string.find(lower, "tugs", 1, true) ~= nil
		or string.find(lower, "soflam", 1, true) ~= nil
		or string.find(lower, "mortar", 1, true) ~= nil
		or string.find(lower, "gadget", 1, true) ~= nil
		or string.find(lower, "laserdesignator", 1, true) ~= nil
end

local function getOrCreateWeaponAccuracy(entry, weaponName)
	if entry == nil or weaponName == nil or weaponName == "" then
		return nil
	end
	local wStat = entry.weapon_accuracy[weaponName]
	if wStat == nil then
		wStat = { shots = 0, pvp_hits = 0, bot_hits = 0 }
		entry.weapon_accuracy[weaponName] = wStat
	end
	return wStat
end

local function getActiveWeaponInfo(player)
	if player == nil or player.soldier == nil then
		return nil, nil
	end
	local ok, wName, ammo = pcall(function()
		local soldier = player.soldier
		if soldier == nil or not soldier.isAlive then
			return nil, nil
		end
		-- Skip infantry weapon tracking while controlling/riding a vehicle
		if player.controlledControllable ~= nil and not player.controlledControllable:Is("ServerSoldierEntity") then
			return nil, nil
		end
		local wc = soldier.weaponsComponent
		if wc == nil then
			return nil, nil
		end
		local cw = wc.currentWeapon
		if cw == nil then
			return nil, nil
		end
		local name = tostring(cw.name or "")
		if name == "" or isNonBallisticWeapon(name) then
			return nil, nil
		end
		local primaryAmmo = cw.primaryAmmo
		if type(primaryAmmo) ~= "number" then
			return name, nil
		end
		return name, primaryAmmo
	end)
	if ok then
		return wName, ammo
	end
	return nil, nil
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
	multikillState = {}
	pvpMultikillState = {}
	ammoState = {}
	lastHitTick = {}
	roundElapsed = 0.0
	roundOverCaptured = false
end

Events:Subscribe("Engine:Update", function(delta)
	roundElapsed = roundElapsed + delta
	pcall(function()
		local players = PlayerManager:GetPlayers()
		if players == nil then
			return
		end
		for _, player in ipairs(players) do
			if player ~= nil and player.onlineId ~= 0 and player.name ~= nil and player.name ~= "" then
				local wName, ammo = getActiveWeaponInfo(player)
				if wName ~= nil and ammo ~= nil then
					local prev = ammoState[player.name]
					if prev ~= nil and prev.weapon == wName and ammo < prev.ammo then
						local fired = prev.ammo - ammo
						if fired > 0 and fired <= 10 then
							local entry = getOrCreatePlayer(currentRound, player.name)
							local wStat = getOrCreateWeaponAccuracy(entry, wName)
							if wStat ~= nil then
								wStat.shots = wStat.shots + fired
							end
						end
					end
					ammoState[player.name] = { weapon = wName, ammo = ammo }
				else
					ammoState[player.name] = nil
				end
			end
		end
	end)
end)

-- Track infantry weapon hits (PvP vs bots separately), deduplicating same-tick shotgun pellets
pcall(function()
	Hooks:Install("Soldier:Damage", 100, function(hook, soldier, info, giverInfo)
		pcall(function()
			if soldier == nil or info == nil or giverInfo == nil then
				return
			end
			if info.damage == nil or info.damage <= 0 then
				return
			end
			local attacker = giverInfo.giver
			local victim = soldier.player
			if attacker == nil or victim == nil then
				return
			end
			-- Track human attackers only; ignore self-damage and friendly fire
			if attacker.onlineId == 0 or attacker.name == nil or attacker.name == "" then
				return
			end
			if victim.name == nil or victim.name == "" or attacker.name == victim.name then
				return
			end
			if attacker.teamId == victim.teamId then
				return
			end
			-- Ignore vehicle hits (infantry firearm accuracy only)
			if attacker.controlledControllable ~= nil and not attacker.controlledControllable:Is("ServerSoldierEntity") then
				return
			end

			local wName = ""
			if giverInfo.weaponUnlock ~= nil then
				local okUnlock, uName = pcall(function()
					return tostring(giverInfo.weaponUnlock.name or "")
				end)
				if okUnlock and uName ~= "" then
					wName = uName
				end
			end
			if wName == "" then
				local activeName, _ = getActiveWeaponInfo(attacker)
				if activeName ~= nil then
					wName = activeName
				end
			end
			if wName == "" or isNonBallisticWeapon(wName) then
				return
			end

			-- Deduplicate simultaneous shotgun pellets hitting the same target in the same tick
			local dedupeKey = attacker.name .. "|" .. victim.name .. "|" .. wName
			if lastHitTick[dedupeKey] == roundElapsed then
				return
			end
			lastHitTick[dedupeKey] = roundElapsed

			local entry = getOrCreatePlayer(currentRound, attacker.name)
			local wStat = getOrCreateWeaponAccuracy(entry, wName)
			if wStat ~= nil then
				if victim.onlineId == 0 then
					wStat.bot_hits = wStat.bot_hits + 1
				else
					wStat.pvp_hits = wStat.pvp_hits + 1
				end
			end
		end)
	end)
end)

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
		ammoState[player.name] = nil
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
			local reviverIsBot = (reviver.onlineId == 0)
			local targetIsBot = (player ~= nil and player.onlineId == 0)
			if not reviverIsBot and not targetIsBot then
				entry.pvp_revives = entry.pvp_revives + 1
			end
		end
	end)
end)

Events:Subscribe("Player:Killed", function(player, inflictor, position, weapon, isRoadKill, isHeadShot, wasVictimInReviveState, info)
	pcall(function()
		if player ~= nil and player.name ~= nil and player.name ~= "" then
			ammoState[player.name] = nil
		end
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

		local killerIsBot = (inflictor.onlineId == 0)
		local victimIsBot = (player ~= nil and player.onlineId == 0)
		local isPvp = (not killerIsBot) and (not victimIsBot)

		if isRoadKill == true then
			entry.roadkills = entry.roadkills + 1
			if isPvp then
				entry.pvp_roadkills = entry.pvp_roadkills + 1
			end
		end

		local victimVehicle = getPlayerVehicleName(player)
		if victimVehicle ~= "" then
			entry.vehicle_victim_kills = entry.vehicle_victim_kills + 1
			if isPvp then
				entry.pvp_vehicle_victim_kills = entry.pvp_vehicle_victim_kills + 1
			end
		end

		-- Individualize vehicle kills (Frostbite RCON player.onKill reports "Death"/"RoadKill" for vehicles)
		local killerVehicle = getPlayerVehicleName(inflictor)
		local attributedWeapon = tostring(weapon or "")
		if killerVehicle ~= "" and (isRoadKill == true or isGenericVehicleWeapon(weapon)) then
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

		-- Track rapid multi-kills within MULTIKILL_WINDOW_SEC (overall & PvP-only)
		local mk = multikillState[inflictor.name]
		if mk == nil or (roundElapsed - mk.last_time) > MULTIKILL_WINDOW_SEC then
			mk = { count = 1, last_time = roundElapsed }
			multikillState[inflictor.name] = mk
		else
			mk.count = mk.count + 1
			mk.last_time = roundElapsed
		end
		if mk.count > entry.best_multikill then
			entry.best_multikill = mk.count
		end

		if isPvp then
			local pmk = pvpMultikillState[inflictor.name]
			if pmk == nil or (roundElapsed - pmk.last_time) > MULTIKILL_WINDOW_SEC then
				pmk = { count = 1, last_time = roundElapsed }
				pvpMultikillState[inflictor.name] = pmk
			else
				pmk.count = pmk.count + 1
				pmk.last_time = roundElapsed
			end
			if pmk.count > entry.pvp_best_multikill then
				entry.pvp_best_multikill = pmk.count
			end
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
			if isHeadShot == true and dist > entry.longest_hs_m and dist < 5000 then
				entry.longest_hs_m = dist
				entry.longest_hs_weapon = attributedWeapon
				entry.longest_hs_victim = tostring(victimName)
			end
			if isPvp then
				if dist > entry.pvp_longest_kill_m and dist < 5000 then
					entry.pvp_longest_kill_m = dist
					entry.pvp_longest_kill_weapon = attributedWeapon
					entry.pvp_longest_kill_victim = tostring(victimName)
				end
				if isHeadShot == true and dist > entry.pvp_longest_hs_m and dist < 5000 then
					entry.pvp_longest_hs_m = dist
					entry.pvp_longest_hs_weapon = attributedWeapon
					entry.pvp_longest_hs_victim = tostring(victimName)
				end
			end
		end
	end)
end)

-- Track objective / flag capture score events when supported by the VU runtime
pcall(function()
	Events:Subscribe("ScoringSystem:StatEvent", function(player, statType)
		pcall(function()
			if player == nil or player.name == nil or player.name == "" then
				return
			end
			local s = string.lower(tostring(statType or ""))
			if
				string.find(s, "capture", 1, true)
				or string.find(s, "flag", 1, true)
				or string.find(s, "mcom", 1, true)
				or string.find(s, "arm", 1, true)
				or string.find(s, "disarm", 1, true)
				or string.find(s, "objective", 1, true)
			then
				local entry = getOrCreatePlayer(currentRound, player.name)
				if entry ~= nil then
					entry.objectives = entry.objectives + 1
				end
			end
		end)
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
