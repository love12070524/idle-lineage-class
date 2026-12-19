/* afk-summonsize.js — 召喚物/寵物體積不比人物大（無開關）
   召喚物/寵物/城堡護衛共用 js/22 寵物圖層 #pet-layer [data-pet]，
   原生像素顯示、無縮放；人物 #player-morph-sprite img 由 afk-attackanim 縮 0.65。
   本外掛把寵物圖層圖片高度上限設為人物目前顯示高度
   （人物圖 naturalHeight × 0.65；量不到時 fallback 98px＝150×0.65），
   寬度等比縮放。小於上限的寵物維持原生尺寸不放大。 */
(function () {
  'use strict';
  var TAG = '[AFK-summonsize]';
  var PLAYER_SCALE = 0.65;   // 與 afk-attackanim 人物/傭兵縮放一致
  var FALLBACK_H = 98;       // 150 × 0.65（多數變身畫布高）
  function playerDisplayH() {
    var img = document.querySelector('#battle-view #player-morph-sprite img.pm-body') ||
              document.querySelector('#battle-view #player-morph-sprite img');
    var nh = img && img.naturalHeight;
    return nh ? Math.round(nh * PLAYER_SCALE) : FALLBACK_H;
  }
  function apply() {
    var h = playerDisplayH();
    var s = document.getElementById('afk-summonsize-style');
    if (!s) {
      s = document.createElement('style');
      s.id = 'afk-summonsize-style';
      document.head.appendChild(s);
    }
    var css = '#battle-view #pet-layer [data-pet] img.pet-body,' +
              '#battle-view #pet-layer [data-pet] img.pet-shadow' +
              '{max-height:' + h + 'px;width:auto;height:auto}';
    if (s.textContent !== css) s.textContent = css;
    return h;
  }
  function init() {
    apply();
    // 人物變身換圖後 naturalHeight 會變，定期重算上限
    setInterval(apply, 1000);
    console.log(TAG + ' hooks OK — 召喚物/寵物高度上限＝人物顯示高度。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  // 供測試/除錯
  window.__afkSummonSize = { apply: apply, playerDisplayH: playerDisplayH, FALLBACK_H: FALLBACK_H };
})();
