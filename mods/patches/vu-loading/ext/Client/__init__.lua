class "VuLoadingClient"

require "__shared/config"

function VuLoadingClient:__init()
    -- Extension events
    self.m_ExtensionLoadedEvent = nil
    self.m_ExtensionUnloadedEvent = nil

    -- These are the specific events that are required to kick everything else off
    self.m_ExtensionLoadedEvent = Events:Subscribe("Extension:Loaded", self, self.OnExtensionLoaded)
    self.m_ExtensionUnloadedEvent = Events:Subscribe("Extension:Unloaded", self, self.OnExtensionUnloaded)

    self.m_MapName = nil
    self.m_MapCustom = nil
    self.m_GameMode = nil
    self.m_GameModeCustom = nil
    self.m_ServerName = nil
    self.m_ServerDesc = nil
    self.m_TickRate = nil
    self.m_Info = (CONFIG and CONFIG.INFO) or {}
    self.m_Rules = (CONFIG and CONFIG.RULES) or {}
    self.m_Maps = (CONFIG and CONFIG.MAPS) or {}
    self.m_HoldSeconds = math.max(0, math.min(30, tonumber(CONFIG and CONFIG.HOLD_SECONDS) or 0))

    self.m_NeedUIUpdate = false

    self.m_Loading = false
    self.m_LoadUpdateDeltaTime = 0.0
    self.m_PendingHide = false
    self.m_HideDelayRemaining = 0.0
end

-- ==========
-- Extensions
-- ==========

function VuLoadingClient:OnExtensionLoaded()
    -- Register all of the events
    self:RegisterEvents()

    -- Initialize the WebUI
    WebUI:Init()

    -- Show the WebUI
    WebUI:Show()
end

function VuLoadingClient:OnExtensionUnloaded()
    self:UnregisterEvents()
end

-- ==========
-- Events
-- ==========
function VuLoadingClient:RegisterEvents()
    self.m_LevelLoadedEvent = Events:Subscribe('Level:Loaded', self, self.OnLevelLoaded)
    self.m_LevelDestroyEvent = Events:Subscribe('Level:Destroy', self, self.OnLevelDestroy)
    self.m_EngineUpdateEvent = Events:Subscribe('Engine:Update', self, self.OnEngineUpdate)

    NetEvents:Subscribe('VuLoadingInfo', self, self.OnVuLoadingInfo)
end

function VuLoadingClient:UnregisterEvents()

end

function VuLoadingClient:OnLevelDestroy()
    self.m_Loading = true
    self.m_PendingHide = false
    self.m_HideDelayRemaining = 0.0
end

function VuLoadingClient:OnLevelLoaded()
    self.m_Loading = false
    if self.m_HoldSeconds > 0 then
        self.m_PendingHide = true
        self.m_HideDelayRemaining = self.m_HoldSeconds
    else
        self.m_PendingHide = false
        self.m_HideDelayRemaining = 0.0
        WebUI:ExecuteJS("HideLoading();")
    end
end

function VuLoadingClient:OnVuLoadingInfo(p_Args)
    if p_Args[1] ~= nil and self.m_MapName ~= p_Args[1] then
        self.m_MapName = p_Args[1]
        self.m_NeedUIUpdate = true
    end

    if self.m_MapCustom ~= p_Args[2] then
        self.m_MapCustom = p_Args[2]
        self.m_NeedUIUpdate = true
    end

    if p_Args[3] ~= nil and self.m_GameMode ~= p_Args[3] then
        self.m_GameMode = p_Args[3]
        self.m_NeedUIUpdate = true
    end

    if self.m_GameModeCustom ~= p_Args[4] then
        self.m_GameModeCustom = p_Args[4]
        self.m_NeedUIUpdate = true
    end

    if p_Args[5] ~= nil and self.m_ServerName ~= p_Args[5] then
        self.m_ServerName = p_Args[5]
        self.m_NeedUIUpdate = true
    end

    if p_Args[6] ~= nil and self.m_ServerDesc ~= p_Args[6] then
        self.m_ServerDesc = p_Args[6]
        self.m_NeedUIUpdate = true
    end

    if p_Args[7] ~= nil and self.m_TickRate ~= p_Args[7] then
        self.m_TickRate = p_Args[7]
        self.m_NeedUIUpdate = true
    end

    if p_Args[8] ~= nil then
        self.m_Rules = p_Args[8]
        self.m_NeedUIUpdate = true
    end

    if p_Args[9] ~= nil then
        self.m_Maps = p_Args[9]
        self.m_NeedUIUpdate = true
    end

    if p_Args[10] ~= nil then
        self.m_HoldSeconds = math.max(0, math.min(30, tonumber(p_Args[10]) or 0))
    end

    if p_Args[11] ~= nil then
        self.m_Info = p_Args[11]
        self.m_NeedUIUpdate = true
    end
end

function VuLoadingClient:OnEngineUpdate(p_DeltaTime)
    if self.m_PendingHide then
        self.m_HideDelayRemaining = self.m_HideDelayRemaining - p_DeltaTime
        if self.m_HideDelayRemaining <= 0.0 then
            self.m_PendingHide = false
            self.m_HideDelayRemaining = 0.0
            WebUI:ExecuteJS("HideLoading();")
        end
    end

    if self.m_Loading and
    self.m_LoadUpdateDeltaTime == 0.0 and
    self.m_NeedUIUpdate == true then
        local s_Data = {
            m_MapName = tostring(self.m_MapName),
            m_GameMode = tostring(self.m_GameMode),
            m_ServerName = tostring(self.m_ServerName),
            m_ServerDesc = tostring(self.m_ServerDesc),
            m_MapCustom = tostring(self.m_MapCustom),
            m_GameModeCustom = tostring(self.m_GameModeCustom),
            m_Info = self.m_Info,
            m_Rules = self.m_Rules,
            m_TickRate = self.m_TickRate,
            m_Maps = self.m_Maps,
        }
        local s_DataJson = json.encode(s_Data)
        WebUI:ExecuteJS('SetInfo('.. s_DataJson ..');')

        self.m_NeedUIUpdate = false
    end

    self.m_LoadUpdateDeltaTime = self.m_LoadUpdateDeltaTime + p_DeltaTime

    if self.m_LoadUpdateDeltaTime >= 1.5 then
        self.m_LoadUpdateDeltaTime = 0.0
    end
end

return VuLoadingClient()
