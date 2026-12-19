/* afk-allycap.js — 傭兵組隊上限 7（不看魅力、不限職業） */
(function () {
  'use strict';
  function init() {
    if (typeof window.allyActiveCap === 'function' && !window.allyActiveCap.__afkAllyCap) {
      window.allyActiveCap = function () { return 7; };
      window.allyActiveCap.__afkAllyCap = true;
    }
    console.log('[AFK-allycap] hooks OK — 傭兵組隊上限 7（不看魅力）。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
