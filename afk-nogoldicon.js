/* afk-nogoldicon.js — 戰鬥畫面掉落金幣黃點不顯示（永久，無開關）
 * 黃點來源：afk-battlefx.js 擊殺粒子（position:fixed、7×7px、border-radius:50%、
 * background:#f5c542、z-index:100003、直接掛在 body 下、無 id/class/文字）。
 * 以完整特徵比對後隱藏，只擋這顆金色粒子，不影響傷害飄字、頭目橫幅、
 * 狀態列金幣、vfx-particle 等其他元素。 */
(function () {
  'use strict';
  var TAG = '[AFK-nogoldicon]';

  function isGoldDot(el) {
    if (!el || el.tagName !== 'DIV') return false;
    if (el.id || el.className) return false;
    if (el.textContent) return false;
    var s = el.style;
    if (!s) return false;
    return s.position === 'fixed' &&
      s.width === '7px' && s.height === '7px' &&
      (s.borderRadius === '50%' || s.borderRadius === '50% 50% 50% 50%') &&
      (s.backgroundColor === 'rgb(245, 197, 66)' || s.background === '#f5c542' ||
       (s.backgroundColor || '').toLowerCase() === '#f5c542') &&
      String(s.zIndex) === '100003' &&
      s.pointerEvents === 'none';
  }

  function hide(el) {
    if (isGoldDot(el)) {
      el.style.display = 'none';
      return true;
    }
    return false;
  }

  function scan(root) {
    if (!root || !root.children) return;
    for (var i = 0; i < root.children.length; i++) hide(root.children[i]);
  }

  function init() {
    // CSS 兜底：粒子一插入就先不顯示，避免 observer 執行前閃一幀。
    // style 屬性序列化在各瀏覽器間有空白差異，兩種寫法都列。
    if (!document.getElementById('afk-nogoldicon-style')) {
      var st = document.createElement('style');
      st.id = 'afk-nogoldicon-style';
      st.textContent =
        'body>div[style*="z-index:100003"][style*="border-radius:50%"],' +
        'body>div[style*="z-index: 100003"][style*="border-radius: 50%"]' +
        '{display:none !important}';
      (document.head || document.documentElement).appendChild(st);
    }
    if (!document.body) return;
    scan(document.body);
    if (typeof MutationObserver === 'function' && !document.body.__afkNoGoldIcon) {
      var mo = new MutationObserver(function (records) {
        for (var i = 0; i < records.length; i++) {
          var added = records[i].addedNodes;
          for (var j = 0; j < added.length; j++) hide(added[j]);
        }
      });
      mo.observe(document.body, { childList: true });
      document.body.__afkNoGoldIcon = mo;
    }
    console.log(TAG + ' hooks OK — 掉落金幣黃點已隱藏。');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
