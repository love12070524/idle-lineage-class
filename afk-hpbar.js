/* afk-hpbar.js — HP/MP 水晶條樣式（斜切水晶面，套角色與怪物血條，無開關） */
(function () {
  'use strict';
  function init() {
    var s = document.createElement('style');
    s.id = 'afk-hpbar-style';
    s.textContent =
      '.bar-bg,.mv-bar{transform:skewX(-12deg) !important;border-radius:3px !important;border:1px solid #7dd3fc !important;background:#082f49 !important;overflow:hidden}' +
      '#bar-hp,#mv-hp-fill{background:linear-gradient(90deg,#f43f5e,#fb7185,#fecdd3) !important}' +
      '#bar-mp,#mv-mp-fill{background:linear-gradient(90deg,#0284c7,#38bdf8,#e0f2fe) !important}' +
      '.bar-text{transform:skewX(12deg)}' +
      '.mob-hp-bar>div{transform:skewX(-12deg);border:1px solid #7dd3fc !important;border-radius:3px !important}' +
      '.mob-hp-bar>div>div{background:linear-gradient(90deg,#f43f5e,#fb7185,#fecdd3) !important}';
    document.head.appendChild(s);
    console.log('[AFK-hpbar] hooks OK — HP/MP 水晶條已啟用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
