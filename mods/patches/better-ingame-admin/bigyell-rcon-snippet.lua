-- Optional RCON bridge for BetterIngameAdmin Fullscreen Big Yell (`bia.bigYell`).
-- 1. In `Admin/Mods/BetterIngameAdmin/ext/Server/BiaManager.lua`, call:
--      self:RegisterBigYellRcon()
--    right next to `self:RegisterEorRcon()`.
-- 2. Add the method below before `return BiaManager()`:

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
