/* ============================================================================
 * afk-mobhp.js — 怪物血條常駐＋取消怪物負面屬性顯示（小帆拍板，永久生效）
 * 血條用原版小血條（50px 紅條）；負面狀態徽章（中毒/出血/弱點等）與狀態列不再顯示。
 * ========================================================================== */
(function () {
'use strict';

function apply() {
  try {
    _showMobHp = true;
    _showMobStatus = false;
    try { localStorage.setItem('lineage_idle_mob_hp', '1'); localStorage.setItem('lineage_idle_mob_status', '0'); } catch (e) {}
    var hb = document.getElementById('cf-btn-hp'); if (hb) hb.classList.remove('cf-off');
    var sb = document.getElementById('cf-btn-status'); if (sb) sb.classList.add('cf-off');
    if (typeof renderMobs === 'function') renderMobs();
  } catch (e) {}
}
function init() {
  // 切換鈕改為維持拍板狀態（點了也不變）
  if (typeof window.toggleMobHp === 'function' && !window.toggleMobHp.__afkFix) {
    window.toggleMobHp = function () { apply(); };
    window.toggleMobHp.__afkFix = true;
  }
  if (typeof window.toggleMobStatus === 'function' && !window.toggleMobStatus.__afkFix) {
    window.toggleMobStatus = function () { apply(); };
    window.toggleMobStatus.__afkFix = true;
  }
  apply();
  console.log('[AFK-mobhp] hooks OK — 怪物血條常駐、負面屬性顯示已取消。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
