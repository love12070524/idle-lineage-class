/* afk-mobimgfix.js — 缺圖怪物補圖：老虎→黑虎、被侵蝕的狂怒/瘋狂安塔瑞斯→被侵蝕的安塔瑞斯、白目玩家→玩家圖 */
(function () {
  'use strict';
  var MAP = [
    ['assets/anim/%E8%80%81%E8%99%8E/', 'assets/anim/%E9%BB%91%E8%99%8E/'],
    ['assets/anim/老虎/', 'assets/anim/黑虎/'],
    ['狂怒安塔瑞斯', '安塔瑞斯'],
    ['瘋狂安塔瑞斯', '安塔瑞斯'],
    ['%E7%8B%82%E6%80%92%E5%AE%89%E5%A1%94%E7%91%9E%E6%96%AF', '%E5%AE%89%E5%A1%94%E7%91%9E%E6%96%AF'],
    ['%E7%98%8B%E7%8B%82%E5%AE%89%E5%A1%94%E7%91%9E%E6%96%AF', '%E5%AE%89%E5%A1%94%E7%91%9E%E6%96%AF']
  ];
  function fix(img) {
    if (!img || img.dataset.afkImgFixed) return;
    var src = img.getAttribute('src') || '';
    for (var i = 0; i < MAP.length; i++) {
      if (src.indexOf(MAP[i][0]) >= 0) {
        img.dataset.afkImgFixed = '1';
        img.src = src.replace(MAP[i][0], MAP[i][1]);
        return;
      }
    }
    if (src.indexOf('白目玩家') >= 0 || src.indexOf('%E7%99%BD%E7%9B%AE%E7%8E%A9%E5%AE%B6') >= 0) {
      img.dataset.afkImgFixed = '1';
      img.src = 'assets/anim/' + encodeURIComponent('玩家男騎士') + '/idle_0.png';
    }
  }
  function init() {
    document.addEventListener('error', function (e) {
      if (e.target && e.target.tagName === 'IMG') fix(e.target);
    }, true);
    setInterval(function () {
      document.querySelectorAll('#battle-view img').forEach(function (img) {
        if (img.complete && img.naturalWidth === 0) fix(img);
      });
    }, 1200);
    console.log('[AFK-mobimgfix] hooks OK — 缺圖怪物補圖已啟用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
