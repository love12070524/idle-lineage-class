/* afk-summoncap.js — 法師召喚術 68/72 階上限改 2 隻
 * 核心 SUMMON_TIERS 中 68 階（變形怪首領）與 72 階（巨大牛人/黑豹）原本 fixedCount:1，
 * 執行期改為 fixedCount:2、cap/ringCap:2。cap 同步改 2 使單隻傷害＝整隊基準/2，
 * 總傷害與原本相同，但多一隻分攤仇恨與觸發技能 proc。
 */
(function () {
  'use strict';
  var TAG = '[AFK-summoncap]';
  function enabled() {
    try { return !window.AFK_TOGGLES || AFK_TOGGLES.isEnabled('summoncap'); } catch (e) { return true; }
  }
  function apply() {
    if (!enabled()) return;
    if (typeof SUMMON_TIERS === 'undefined') return;
    SUMMON_TIERS.forEach(function (t) {
      if (t.reqLv >= 68) { t.fixedCount = 2; t.cap = 2; t.ringCap = 2; }
    });
  }
  function init() {
    if (window.AFK_TOGGLES) {
      AFK_TOGGLES.register({
        id: 'summoncap', name: '召喚上限（68/72階2隻）', group: '遊戲玩法', defaultOn: true,
        desc: '法師召喚術 68 階變形怪首領、72 階巨大牛人/黑豹由固定 1 隻改為 2 隻（單隻傷害減半、總傷不變）。'
      });
    }
    apply();
    console.log(TAG + ' hooks OK — 68/72 階召喚上限 2 隻已套用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
