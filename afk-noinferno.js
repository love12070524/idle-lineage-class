/* ============================================================================
 * afk-noinferno.js — 刪除席琳的煉獄系統（永久生效）
 *
 * 移除煉獄模式：神殿祈禱不再顯示煉獄區塊、無法開啟煉獄、煉獄 HUD 隱藏、
 * 讀檔時清除煉獄狀態（模式旗標/進度/戰利品錢包）。席琳的世界與瘋狂的
 * 席琳世界不受影響；已取得的席琳結晶等物品保留。煉獄助手外掛已停載。
 * ========================================================================== */
(function () {
'use strict';

function clearInfernoState() {
  try {
    if (typeof player === 'undefined' || !player) return;
    if (player.sherineInferno) player.sherineInferno = false;
    if (player.infernoKills) player.infernoKills = 0;
    if (player.infernoLoot) player.infernoLoot = {};
  } catch (e) {}
}
function hideHud() {
  var bar = document.getElementById('inferno-hud');
  if (bar) bar.style.display = 'none';
}
function init() {
  var st = document.createElement('style');
  st.textContent = '#inferno-hud{display:none !important}';
  document.head.appendChild(st);

  if (typeof window.infernoEnabled === 'function' && !window.infernoEnabled.__afkNoInferno) {
    window.infernoEnabled = function () { return false; };
    window.infernoEnabled.__afkNoInferno = true;
  }
  if (typeof window.toggleSherineInferno === 'function' && !window.toggleSherineInferno.__afkNoInferno) {
    window.toggleSherineInferno = function () { clearInfernoState(); };
    window.toggleSherineInferno.__afkNoInferno = true;
  }
  if (typeof window.infernoShrineHTML === 'function' && !window.infernoShrineHTML.__afkNoInferno) {
    window.infernoShrineHTML = function () { return ''; };
    window.infernoShrineHTML.__afkNoInferno = true;
  }
  if (typeof window.infernoUpdateHUD === 'function' && !window.infernoUpdateHUD.__afkNoInferno) {
    window.infernoUpdateHUD = function () { hideHud(); };
    window.infernoUpdateHUD.__afkNoInferno = true;
  }
  if (typeof window.renderSherinePray === 'function' && !window.renderSherinePray.__afkNoInferno) {
    var origPray = window.renderSherinePray;
    window.renderSherinePray = function (div) {
      var r = origPray.apply(this, arguments);
      try { if (div) div.innerHTML = div.innerHTML.replace('；煉獄需 65 級，三種模式互斥', '，兩種模式互斥'); } catch (e) {}
      return r;
    };
    window.renderSherinePray.__afkNoInferno = true;
  }
  if (typeof window.infernoLoad === 'function' && !window.infernoLoad.__afkNoInferno) {
    var origLoad = window.infernoLoad;
    window.infernoLoad = function () { try { origLoad.apply(this, arguments); } catch (e) {} clearInfernoState(); hideHud(); };
    window.infernoLoad.__afkNoInferno = true;
  }
  clearInfernoState();
  hideHud();
  setInterval(function () { clearInfernoState(); hideHud(); }, 5000);
  console.log('[AFK-noinferno] hooks OK — 席琳的煉獄已刪除。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
