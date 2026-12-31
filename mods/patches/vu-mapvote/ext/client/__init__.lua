-- BattlePanel patch for vu-mapvote client:
-- 1. Removes the F1 keybind (conflicts with vehicle seat 1 selection).
-- 2. Only shows the votemap UI at end-of-round (hides the "Press F1" banner).
-- 3. Injects a clickable Close button inside the votemap menu.
-- 4. Shortens the open delay (10s -> 4s) and aligns the UI countdown (30s)
--    with server voteTime=34s and BIA EOR vars.endOfRoundTime 35 4 4 (~45s).
-- 5. Keeps WebUI mounted (hidden via CSS instead of WebUI:Hide/Show on RoundOver)
--    and staggers fb:// map thumbnail preloading during the 4s delay to prevent
--    end-of-round client stutter/disconnects.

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

  window.__bpPreloadCache = window.__bpPreloadCache || {};
  window.__bpPreloadTimers = window.__bpPreloadTimers || [];

  function clearPreloadTimers() {
    for (var i = 0; i < window.__bpPreloadTimers.length; i++) {
      clearTimeout(window.__bpPreloadTimers[i]);
    }
    window.__bpPreloadTimers = [];
  }

  function staggerPreloadThumbnails(maps) {
    clearPreloadTimers();
    if (!Array.isArray(maps) || typeof window.mapImages !== 'object') return;
    var delay = 200;
    for (var i = 0; i < maps.length; i++) {
      var m = maps[i];
      if (!m || !m.enabled) continue;
      var path = window.mapImages[m.name];
      if (!path) continue;
      var url = 'fb://' + path;
      if (window.__bpPreloadCache[url]) continue;
      (function (imgUrl, waitMs) {
        var t = setTimeout(function () {
          var img = new Image();
          img.src = imgUrl;
          window.__bpPreloadCache[imgUrl] = img;
        }, waitMs);
        window.__bpPreloadTimers.push(t);
      })(url, delay);
      delay += 220;
    }
  }

  // Wrap renderSelections so repeated VotemapStatus updates do not reassign unchanged fb:// background images
  var origRender = window.renderSelections;
  if (typeof origRender === 'function') {
    window.renderSelections = function () {
      if (typeof window.getMapPage !== 'function') {
        return origRender();
      }
      window.getMapPage().forEach(function (map, index) {
        var elem = document.getElementById('votemenu-vote' + (index + 1));
        if (!elem) return;
        elem.classList.remove('active');
        if (map == null) {
          elem.style.opacity = 0;
          return;
        }
        if (window.selectedMap == map.id) elem.classList.add('active');
        elem.style.opacity = 1;
        var expectedBg = 'radial-gradient(transparent, black), url("' + map.image + '")';
        if (elem.dataset.bpBg !== expectedBg) {
          elem.style.backgroundImage = expectedBg;
          elem.dataset.bpBg = expectedBg;
        }
        var html = '';
        if (map.votes > 0) {
          html += '<div class="voteitem-counter">' + map.votes + '</div>';
        }
        html += '<div class="voteitem-footer">';
        html += '<div class="voteitem-footer1">' + map.gameMode + '</div>';
        html += '<div class="voteitem-footer2">' + map.title + '</div>';
        html += '</div>';
        elem.innerHTML = html;
      });

      var pager = document.getElementById('pager');
      if (pager && typeof getCurrentPage === 'function' && typeof getPageCount === 'function') {
        pager.innerHTML = getCurrentPage() + ' / ' + getPageCount();
        var mapRight = document.getElementById('map-right');
        var mapLeft = document.getElementById('map-left');
        var voteButtons = document.getElementById('vote-buttons');
        if (mapRight) {
          if (getCurrentPage() == getPageCount()) mapRight.setAttribute('disabled', '');
          else mapRight.removeAttribute('disabled');
        }
        if (mapLeft) {
          if (getCurrentPage() == 1) mapLeft.setAttribute('disabled', '');
          else mapLeft.removeAttribute('disabled');
        }
        if (voteButtons) {
          voteButtons.style.visibility = getPageCount() == 1 ? 'hidden' : 'visible';
        }
      }
    };
  }

  window.__bpStartTimer = null;

  window.VotemapStart = function (maps) {
    if (window.__bpStartTimer !== null) {
      clearTimeout(window.__bpStartTimer);
      window.__bpStartTimer = null;
    }
    window.selectedMap = null;
    window.voteStartAt = 0;
    votemapActive = true;
    window.setBannerStatus(false);
    // Preload fb:// map thumbnails one-by-one during the 4s delay before showing the menu
    staggerPreloadThumbnails(maps);
    window.VotemapStatus(maps);

    window.__bpStartTimer = setTimeout(function () {
      window.__bpStartTimer = null;
      if (!votemapActive) return;
      if (typeof centerMenu === 'function') centerMenu();
      window.setBannerStatus(false);
      if (typeof setMenuStatus === 'function') setMenuStatus(true);
      WebUI.Call('EnableMouse');
      window.startCountdown(]] .. tostring(VOTE_COUNTDOWN_SEC) .. [[);
    }, ]] .. tostring(VOTE_OPEN_DELAY_MS) .. [[);
  };

  var origEnd = window.VotemapEnd;
  window.VotemapEnd = function (nextMapId) {
    clearPreloadTimers();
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
  WebUI:Show()
  applyUiPatch()
end)

Events:Subscribe('MapVote', function(votedMapId)
  NetEvents:Send('MapVote', votedMapId)
end)

Events:Subscribe('Level:Destroy', function()
  WebUI:ExecuteJS('if (window.__bpStartTimer !== null) { clearTimeout(window.__bpStartTimer); window.__bpStartTimer = null; } if (typeof window.closeVotemap === "function") { window.closeVotemap(); }')
  WebUI:ResetMouse()
end)

NetEvents:Subscribe('VotemapStart', function(maps)
  applyUiPatch()
  WebUI:ExecuteJS('VotemapStart(' .. json.encode(maps) .. ');')
end)

NetEvents:Subscribe('VotemapEnd', function(nextMapId)
  WebUI:ExecuteJS('VotemapEnd("' .. tostring(nextMapId) .. '");')
end)

NetEvents:Subscribe('VotemapStatus', function(maps)
  WebUI:ExecuteJS('VotemapStatus(' .. json.encode(maps) .. ');')
end)
