-- BattlePanel patch for vu-mapvote client:
-- 1. Removes the F1 keybind (conflicts with vehicle seat 1 selection).
-- 2. Only shows the votemap UI at end-of-round (hides the "Press F1" banner).
-- 3. Injects a clickable Close button inside the votemap menu.
-- 4. Shortens the open delay (10s -> 4s) and aligns the UI countdown (30s)
--    with server voteTime=34s and BIA EOR vars.endOfRoundTime 35 4 4 (~45s).

local VOTE_OPEN_DELAY_MS = 4000
local VOTE_COUNTDOWN_SEC = 30

local UI_PATCH_JS = [[
(function () {
  if (window.__bpVotemapPatched) return;
  window.__bpVotemapPatched = true;

  window.f1Pressed = function () {};
  window.setBannerStatus = function () {
    var b = document.getElementById('keybanner');
    if (b) b.style.display = 'none';
  };
  window.setBannerStatus(false);

  window.closeVotemap = function () {
    if (typeof setMenuStatus === 'function') setMenuStatus(false);
    window.setBannerStatus(false);
    WebUI.Call('ResetMouse');
  };

  var footerRight = document.getElementById('votemenu-footer-right');
  if (footerRight && !document.getElementById('bp-votemap-close')) {
    footerRight.style.display = 'flex';
    footerRight.style.alignItems = 'center';
    footerRight.style.gap = '8px';

    var btn = document.createElement('div');
    btn.id = 'bp-votemap-close';
    btn.className = 'vote-button';
    btn.innerHTML = 'X CLOSE';
    btn.style.marginLeft = '8px';
    btn.style.padding = '0 14px';
    btn.style.cursor = 'pointer';
    btn.onclick = function () {
      window.closeVotemap();
    };
    footerRight.appendChild(btn);
  }

  window.__bpStartTimer = null;

  window.VotemapStart = function (maps) {
    if (window.__bpStartTimer !== null) {
      clearTimeout(window.__bpStartTimer);
      window.__bpStartTimer = null;
    }
    window.__bpStartTimer = setTimeout(function () {
      window.__bpStartTimer = null;
      window.selectedMap = null;
      window.voteStartAt = 0;
      votemapActive = true;
      if (typeof centerMenu === 'function') centerMenu();
      window.VotemapStatus(maps);
      window.setBannerStatus(false);
      if (typeof setMenuStatus === 'function') setMenuStatus(true);
      WebUI.Call('EnableMouse');
      window.startCountdown(]] .. tostring(VOTE_COUNTDOWN_SEC) .. [[);
    }, ]] .. tostring(VOTE_OPEN_DELAY_MS) .. [[);
  };

  var origEnd = window.VotemapEnd;
  window.VotemapEnd = function (nextMapId) {
    if (window.__bpStartTimer !== null) {
      clearTimeout(window.__bpStartTimer);
      window.__bpStartTimer = null;
    }
    if (typeof origEnd === 'function') {
      origEnd(nextMapId);
    }
    window.setBannerStatus(false);
  };
})();
]]

local function applyUiPatch()
  WebUI:ExecuteJS(UI_PATCH_JS)
end

Events:Subscribe('Extension:Loaded', function()
  WebUI:Init()
  WebUI:Hide()
  applyUiPatch()
end)

Events:Subscribe('MapVote', function(votedMapId)
  NetEvents:Send('MapVote', votedMapId)
end)

Events:Subscribe('Level:Destroy', function()
  WebUI:ExecuteJS('if (window.__bpStartTimer !== null) { clearTimeout(window.__bpStartTimer); window.__bpStartTimer = null; } if (typeof window.closeVotemap === "function") { window.closeVotemap(); }')
  WebUI:ResetMouse()
  WebUI:Hide()
end)

NetEvents:Subscribe('VotemapStart', function(maps)
  WebUI:Show()
  applyUiPatch()
  WebUI:ExecuteJS('VotemapStart(' .. json.encode(maps) .. ');')
end)

NetEvents:Subscribe('VotemapEnd', function(nextMapId)
  WebUI:ExecuteJS('VotemapEnd("' .. tostring(nextMapId) .. '");')
end)

NetEvents:Subscribe('VotemapStatus', function(maps)
  WebUI:ExecuteJS('VotemapStatus(' .. json.encode(maps) .. ');')
end)
