/* afk-exprate.js — 全模式經驗 ×10（永久生效，無開關）
 * 路徑：killMob 入帳走 getExpGainMult（玩家/傭兵共用，滿等 Lv100 回 0 不入帳）；
 * 寵物走 petsGainExp（不經 getExpGainMult）另包一層 ×10。
 * 與其他倍率照疊：席琳×5/瘋狂×10、煉獄×18（afk-inferno mob.exp）→ 煉獄合計 ×180。
 * 統計 auditTrackKill 不乘 getExpGainMult（核心刻意），統計頁經驗為參考值、不含本 ×10。
 */
(function () {
'use strict';
var MULT = 10;
function init() {
if (typeof window.getExpGainMult === 'function' && !window.getExpGainMult.__afkExprate) {
var origExp = window.getExpGainMult;
window.getExpGainMult = function (lv) {
var r = origExp.apply(this, arguments);
return r > 0 ? r * MULT : r;
};
window.getExpGainMult.__afkExprate = true;
}
if (typeof window.petsGainExp === 'function' && !window.petsGainExp.__afkExprate) {
var origPet = window.petsGainExp;
window.petsGainExp = function (amt) {
return origPet.call(this, (amt || 0) * MULT);
};
window.petsGainExp.__afkExprate = true;
}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
