/* ============================================================================
 * afk-relicattr.js — 所有武器遺物都可以賦予屬性（小帆拍板，永久生效）
 * 原版碧恩「賦予屬性」擋下遺物（doBianAttr 的 isRelic 檢查）。
 * 本外掛包裝 doBianAttr：目標為遺物武器時，呼叫期間暫時解除遺物旗標，
 * 其餘規則（成功率 7%、階級門檻、5 階附加魔法限制）全照原版。
 * ========================================================================== */
(function () {
'use strict';
function init() {
  if (typeof window.doBianAttr === 'function' && !window.doBianAttr.__afkRelicAttr) {
    var orig = window.doBianAttr;
    window.doBianAttr = function (slotKey, ele) {
      var d = null, was = false;
      try {
        var item = player && player.eq && player.eq[slotKey];
        d = item && DB.items[item.id];
        if (d && d.relic === true) { was = true; d.relic = false; }
      } catch (e) {}
      try { return orig.apply(this, arguments); }
      finally { if (was && d) d.relic = true; }
    };
    window.doBianAttr.__afkRelicAttr = true;
  }
  console.log('[AFK-relicattr] hooks OK — 武器遺物可賦予屬性已啟用。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
