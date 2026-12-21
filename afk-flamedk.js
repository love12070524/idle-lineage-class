/* ⛔ 停用中（2026-12-21 確認）：未載入 index.html／scripts/afk-plugin-block.html，金色光暈目前不生效。
 * 接上會改變戰鬥畫面，啟用前先給玩家看預覽再決定，不要默默接上。
/* ============================================================================
 * afk-flamedk.js — 烈焰的死亡騎士：全身金色光芒（小帆 2026-12-20 指定，永久生效）
 *
 * 變身成「烈焰的死亡騎士」時（變身卷軸／烈焰的死亡騎士之劍裝備變身皆算），
 * 戰鬥 sprite 全身罩上金色光暈＋微金提亮，光暈呼吸脈動。玩家與傭兵都套用。
 * 判定走 sprite 圖路徑（morphanim/烈焰的死亡騎士*），不綁變身來源，換形態自動解除。
 * 光效用 CSS filter drop-shadow 三層疊加；mobileperf 對 pm-body 有 filter:none!important，
 * 本外掛以更高權重的選擇器＋!important 覆寫（僅限烈焰死騎 sprite，其餘不受影響）。
 * ========================================================================== */
(function () {
  'use strict';
  var FORM = '烈焰的死亡騎士';

  var style = document.createElement('style');
  style.textContent =
    '@keyframes afkFlameGlow{' +
    '0%,100%{filter:drop-shadow(0 0 5px rgba(255,200,60,.95)) drop-shadow(0 0 12px rgba(255,175,25,.8)) drop-shadow(0 0 22px rgba(255,150,0,.5)) brightness(1.1) saturate(1.12);}' +
    '50%{filter:drop-shadow(0 0 8px rgba(255,215,80,1)) drop-shadow(0 0 18px rgba(255,185,30,.95)) drop-shadow(0 0 34px rgba(255,155,0,.7)) brightness(1.18) saturate(1.18);}' +
    '}' +
    '#battle-view #player-morph-sprite.afk-flamedk-glow img.pm-body,' +
    '#battle-view .party-sprite.afk-flamedk-glow img.pm-body{' +
    'animation:afkFlameGlow 1.6s ease-in-out infinite !important;' +
    'filter:drop-shadow(0 0 6px rgba(255,200,60,.95)) drop-shadow(0 0 14px rgba(255,175,25,.85)) drop-shadow(0 0 26px rgba(255,150,0,.6)) brightness(1.12) saturate(1.15) !important;' +
    '}';
  (document.head || document.documentElement).appendChild(style);

  function isFlameDkSprite(el) {
    var img = el.querySelector('img.pm-body');
    if (!img) return false;
    var src = img.getAttribute('src') || '';
    try { src = decodeURIComponent(src); } catch (e) { /* 保持原樣 */ }
    return src.indexOf('morphanim/' + FORM) >= 0;
  }

  function tick() {
    var p = document.getElementById('player-morph-sprite');
    if (p) p.classList.toggle('afk-flamedk-glow', isFlameDkSprite(p));
    var allies = document.querySelectorAll('.party-sprite');
    for (var i = 0; i < allies.length; i++) {
      allies[i].classList.toggle('afk-flamedk-glow', isFlameDkSprite(allies[i]));
    }
  }

  function init() {
    setInterval(tick, 200);
    tick();
    console.log('[AFK-flamedk] hooks OK — 烈焰的死亡騎士金色光芒已就緒。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
