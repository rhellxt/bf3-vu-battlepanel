---@class TimeServer
TimeServer = class "TimeServer"

---@type Logger
local m_Logger = Logger("TimeServer", false)

function TimeServer:__init()
	m_Logger:Write('Initializing Time-Server')
	-- Persistent state across rounds / map changes
	self.m_PatchesEnabled = VEM_CONFIG.DN_APPLY_PATCHES == true
	self.m_AutoTime = nil
	self.m_PendingRestartTimer = nil

	self:RegisterVars()
	self:RegisterEvents()
end

function TimeServer:RegisterVars()
	-- Initialise variables
	m_Logger:Write('Registered Vars')
	self.m_ServerDayTime = 0.0
	self.m_TotalServerTime = 0.0
	self.m_EngineUpdateTimer = 0.0
	self.m_TotalDayLength = 0.0
	self.m_IsStatic = nil
	self.m_ServerTickrate = SharedUtils:GetTickrate()
	self.m_SyncTickrate = VEM_CONFIG.SERVER_SYNC_CLIENT_EVERY_TICKS / self.m_ServerTickrate --[Hz]
	self.m_SystemRunning = false
end

function TimeServer:RegisterEvents()
	m_Logger:Write('Registered Events')

	Events:Subscribe('TimeServer:AddTime', self, self.AddTime)
	NetEvents:Subscribe('TimeServer:AddTimeNet', self, self.AddTimeViaNet)

	Events:Subscribe('TimeServer:Pause', self, self.PauseContinue)

	Events:Subscribe('TimeServer:Disable', self, self.DisableDynamicCycle)
	NetEvents:Subscribe('TimeServer:DisableNet', self, self.DisableDynamicCycleViaNet)

	self.m_EngineUpdateEvent = Events:Subscribe('Engine:Update', self, self.Run)
	self.m_LevelLoadedEvent = Events:Subscribe('Level:Loaded', self, self.OnLevelLoaded)
	self.m_LevelDestroyEvent = Events:Subscribe('Level:Destroy', self, self.OnLevelDestroy)
	self.m_PlayerAuthenticatedEvent = Events:Subscribe('Player:Authenticated', self, self.OnPlayerAuthenticated)
	self.m_PlayerRequestEvent = NetEvents:Subscribe('TimeServer:PlayerRequest', self, self.OnPlayerRequest)
end

function TimeServer:SendChatNotice(p_Message)
	pcall(function()
		ChatManager:SendMessage(p_Message)
	end)
end

function TimeServer:OnPlayerAuthenticated(p_Player)
	if p_Player ~= nil then
		NetEvents:SendTo('VEManager:SetDNPatches', p_Player, self.m_PatchesEnabled)
	end
end

function TimeServer:OnLevelLoaded()
	if self.m_AutoTime ~= nil then
		print('[VEManager] Level:Loaded -> auto-applying time (hour=' .. tostring(self.m_AutoTime.startingTime) .. ', duration=' .. tostring(self.m_AutoTime.lengthOfDay) .. ', patches=' .. tostring(self.m_PatchesEnabled) .. ')')
		self:AddTime(self.m_AutoTime.startingTime, self.m_AutoTime.lengthOfDay)
	end
end

function TimeServer:OnLevelDestroy()
	self.m_SystemRunning = false
	self.m_IsStatic = nil
end

function TimeServer:AddTimeViaNet(player, p_StartingTime, p_LengthOfDayInMinutes)
	self:AddTime(p_StartingTime, p_LengthOfDayInMinutes)
end

function TimeServer:AddTime(p_StartingTime, p_LengthOfDayInMinutes)
	if self.m_SystemRunning == true then
		self:RegisterVars()
	end

	if p_LengthOfDayInMinutes ~= nil then
		self.m_TotalDayLength = p_LengthOfDayInMinutes * 60
		self.m_ServerDayTime = p_StartingTime * 3600 * (self.m_TotalDayLength / 86000)
		self.m_IsStatic = false
	else
		self.m_TotalDayLength = 86000
		self.m_ServerDayTime = p_StartingTime * 3600
		self.m_IsStatic = true
	end

	m_Logger:Write('Received new time (Starting Time, Length of Day): ' .. p_StartingTime .. 'h, '.. self.m_TotalDayLength .. 'sec')

	NetEvents:Broadcast('VEManager:AddTimeToClient', self.m_ServerDayTime, self.m_IsStatic, self.m_TotalDayLength)
	self.m_SystemRunning = true
end

function TimeServer:EnableNightMode(p_StartingTime, p_LengthOfDayInMinutes)
	local s_Hour = p_StartingTime or 0
	self.m_AutoTime = {
		startingTime = s_Hour,
		lengthOfDay = p_LengthOfDayInMinutes,
	}

	if not self.m_PatchesEnabled then
		self.m_PatchesEnabled = true
		VEM_CONFIG.DN_APPLY_PATCHES = true
		NetEvents:Broadcast('VEManager:SetDNPatches', true)
		print('[VEManager] Night mode enabled (DN_APPLY_PATCHES = true). Applying night lighting immediately (map patches apply on next map change).')
		self:AddTime(s_Hour, p_LengthOfDayInMinutes)
		self:SendChatNotice('[VEManager] Night mode enabled (dark preset applied; backdrop patches apply on next map change).')
	else
		print('[VEManager] Night mode patches already active. Applying time immediately.')
		self:AddTime(s_Hour, p_LengthOfDayInMinutes)
		self:SendChatNotice('[VEManager] Night mode already active. Time updated.')
	end
end

function TimeServer:Run(p_DeltaTime, p_SimulationDeltaTime)
	if self.m_PendingRestartTimer ~= nil then
		self.m_PendingRestartTimer = self.m_PendingRestartTimer - p_DeltaTime
		if self.m_PendingRestartTimer <= 0 then
			self.m_PendingRestartTimer = nil
			print('[VEManager] Executing mapList.restartRound (DN_APPLY_PATCHES = ' .. tostring(self.m_PatchesEnabled) .. ')')
			RCON:SendCommand('mapList.restartRound')
		end
	end

	if self.m_SystemRunning == true and self.m_IsStatic == false then
		self.m_ServerDayTime = self.m_ServerDayTime + p_DeltaTime
		self.m_EngineUpdateTimer = self.m_EngineUpdateTimer + p_DeltaTime

		if self.m_TotalServerTime == 0.0 then
			self.m_TotalServerTime = self.m_TotalServerTime + self.m_ServerDayTime
		end
		self.m_TotalServerTime = self.m_TotalServerTime + p_DeltaTime

		if self.m_EngineUpdateTimer <= self.m_SyncTickrate then
			return
		end

		self.m_EngineUpdateTimer = 0
		self:Broadcast(self.m_ServerDayTime, self.m_TotalServerTime)

		if self.m_ServerDayTime >= self.m_TotalDayLength then
			m_Logger:Write('New day cycle')
			self.m_ServerDayTime = 0
		end
	end
end

function TimeServer:OnPlayerRequest(player)
	if self.m_SystemRunning == true or self.m_IsStatic == true then
		m_Logger:Write('Received Request by Player')
		m_Logger:Write('Calling Sync Broadcast')
		NetEvents:SendTo('VEManager:AddTimeToClient', player, self.m_ServerDayTime, self.m_IsStatic, self.m_TotalDayLength)
	end
end

function TimeServer:Broadcast(p_ServerDayTime, p_TotalServerTime)
	--m_Logger:Write('Syncing Players')
	NetEvents:BroadcastUnreliableOrdered('TimeServer:Sync', p_ServerDayTime, p_TotalServerTime)
end

function TimeServer:PauseContinue()
	-- Pause or Continue time
	self.m_SystemRunning = not self.m_SystemRunning
	m_Logger:Write('Time system running: ' .. tostring(self.m_SystemRunning))
	NetEvents:Broadcast('ClientTime:Pause', self.m_SystemRunning)
end

function TimeServer:DisableDynamicCycle()
	self.m_SystemRunning = false
	self.m_IsStatic = nil
	self.m_AutoTime = nil
	NetEvents:Broadcast('ClientTime:Disable')

	if self.m_PatchesEnabled then
		self.m_PatchesEnabled = false
		VEM_CONFIG.DN_APPLY_PATCHES = false
		NetEvents:Broadcast('VEManager:SetDNPatches', false)
		print('[VEManager] Night mode disabled (DN_APPLY_PATCHES = false). Restored daylight immediately.')
		self:SendChatNotice('[VEManager] Night mode disabled (daylight restored; backdrop patches cleared on next map change).')
	end
end

function TimeServer:DisableDynamicCycleViaNet()
	self:DisableDynamicCycle()
end

-- Chat Commands
---@param p_PlayerName string
---@param p_RecipientMask integer
---@param p_Message string
function TimeServer:ChatCommands(p_PlayerName, p_RecipientMask, p_Message)
	if p_Message:match('^!settime') then
		local hour, duration = p_Message:match('^!settime (%d+%.*%d*) (%d+%.*%d*)')

		if hour == nil then
			hour = p_Message:match('^!settime (%d+%.*%d*)') or 9
		end

		if duration == nil then
			duration = 0.5
		end

		print('[VEManager] ' .. p_PlayerName .. ' -> !settime ' .. tostring(hour) .. ' ' .. tostring(duration))
		m_Logger:Write('Time Event called by ' .. p_PlayerName)
		self:AddTime(tonumber(hour), tonumber(duration))

	elseif p_Message:match('^!nightmode') then
		local hour, duration = p_Message:match('^!nightmode (%d+%.*%d*) (%d+%.*%d*)')
		if hour ~= nil and duration ~= nil then
			print('[VEManager] ' .. p_PlayerName .. ' -> !nightmode ' .. tostring(hour) .. ' ' .. tostring(duration))
			self:EnableNightMode(tonumber(hour), tonumber(duration))
		else
			local singleHour = p_Message:match('^!nightmode (%d+%.*%d*)')
			print('[VEManager] ' .. p_PlayerName .. ' -> !nightmode ' .. tostring(singleHour or 0))
			self:EnableNightMode(tonumber(singleHour) or 0, nil)
		end

	elseif p_Message == '!setnight' then
		print('[VEManager] ' .. p_PlayerName .. ' -> !setnight')
		m_Logger:Write('Time Event called by ' .. p_PlayerName)
		self:AddTime(0, nil)

	elseif p_Message == '!setmorning' then
		m_Logger:Write('Time Event called by ' .. p_PlayerName)
		self:AddTime(9, nil)

	elseif p_Message == '!setnoon' then
		m_Logger:Write('Time Event called by ' .. p_PlayerName)
		self:AddTime(12, nil)

	elseif p_Message == '!setafternoon' then
		m_Logger:Write('Time Event called by ' .. p_PlayerName)
		self:AddTime(15, nil)

	elseif p_Message == '!pausetime' then
		m_Logger:Write('Time Pause called by ' .. p_PlayerName)
		self:PauseContinue()

	elseif p_Message == '!disabletime' then
		print('[VEManager] ' .. p_PlayerName .. ' -> !disabletime')
		m_Logger:Write('Time Disable called by ' .. p_PlayerName)
		self:DisableDynamicCycle()
	end
end

return TimeServer()
