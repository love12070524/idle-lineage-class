/* afk-tabresize.js — 背包頁分頁按鈕框(能力/裝備/技能...12格)上下拖曳縮放高度
   拖曳條在框正下方(同戰鬥框做法),高度存 localStorage afkTabBarH,雙擊拖曳條還原預設。
   按鈕以 grid 1fr 列等比縮放、字體隨列高縮放,不裁切。 */
(function () {
  var KEY = 'afkTabBarH';
  function bar() { return document.querySelector('#col-right > .tab-bar'); }
  function apply(px) {
    var b = bar(); if (!b) return;
    px = Math.max(96, Math.min(window.innerHeight * 0.6, Math.round(px)));
    b.style.setProperty('height', px + 'px', 'important');
    b.style.setProperty('grid-template-rows', 'repeat(4, minmax(0,1fr))', 'important');
    b.style.setProperty('box-sizing', 'border-box', 'important');
    var cs = getComputedStyle(b);
    var pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    var gap = parseFloat(cs.rowGap) || 0;
    var rowH = Math.max(14, (px - pad - gap * 3) / 4);
    var fs = Math.max(10, Math.min(22, rowH * 0.4));
    var btns = b.querySelectorAll('.btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].style.setProperty('min-height', '0', 'important');
      btns[i].style.setProperty('height', '100%', 'important');
      btns[i].style.setProperty('padding-top', '0', 'important');
      btns[i].style.setProperty('padding-bottom', '0', 'important');
      btns[i].style.setProperty('font-size', fs.toFixed(1) + 'px', 'important');
      btns[i].style.setProperty('line-height', '1.15', 'important');
      btns[i].style.setProperty('overflow', 'hidden', 'important');
    }
    return px;
  }
  function reset() {
    var b = bar(); if (!b) return;
    ['height', 'grid-template-rows', 'box-sizing'].forEach(function (p) { b.style.removeProperty(p); });
    var btns = b.querySelectorAll('.btn');
    for (var i = 0; i < btns.length; i++) {
      ['min-height', 'height', 'padding-top', 'padding-bottom', 'font-size', 'line-height', 'overflow']
        .forEach(function (p) { btns[i].style.removeProperty(p); });
    }
    try { localStorage.removeItem(KEY); } catch (e) {}
  }
  function init() {
    var b = bar();
    if (!b || document.getElementById('afk-tabbar-handle')) return;
    var h = 0;
    try { h = parseInt(localStorage.getItem(KEY) || '0', 10); } catch (e) {}
    if (h >= 96) apply(h);
    var hd = document.createElement('div');
    hd.id = 'afk-tabbar-handle';
    hd.textContent = '↕ 拖曳調整分頁框';
    hd.style.cssText = 'text-align:center;font-size:11px;color:#c9b896;padding:4px 0;cursor:ns-resize;touch-action:none;user-select:none;-webkit-user-select:none';
    b.parentNode.insertBefore(hd, b.nextSibling);
    var sy = 0, sh = 0, drag = false;
    hd.addEventListener('pointerdown', function (e) {
      drag = true; sy = e.clientY; sh = b.getBoundingClientRect().height;
      try { hd.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    });
    hd.addEventListener('pointermove', function (e) {
      if (!drag) return;
      apply(sh + (e.clientY - sy));
    });
    function end() {
      if (!drag) return;
      drag = false;
      try { localStorage.setItem(KEY, String(Math.round(b.getBoundingClientRect().height))); } catch (e) {}
    }
    hd.addEventListener('pointerup', end);
    hd.addEventListener('pointercancel', end);
    hd.addEventListener('dblclick', reset);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 800); });
  else setTimeout(init, 800);
  setInterval(init, 3000);
})();
