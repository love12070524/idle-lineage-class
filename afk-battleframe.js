/* afk-battleframe.js — 戰鬥框高度調整：拖曳下緣（無文字、無開關）
 * 小帆 2026-12-20 指定（方案 1）：戰鬥畫面框下緣可上下拖曳調整框高，不顯示文字。
 * 作法：框底一條拖曳把手（只有把手圖示、無文字），上下拖動即時改變框高；
 * 框高以「高/寬比」保存（localStorage afk_battle_hr，預設 16:9＝0.5625），
 * 套用到 #battle-view 的 inline height＋aspect-ratio:auto；怪物站立帶與角色站位
 * 本就釘在框底，框變高只是多露場景、變矮則裁掉上半，不影響戰鬥位置與大小。
 * 雙擊把手回復預設 16:9。只在狩獵區（area-fit）顯示。 */
(function () {
  'use strict';
  var TAG = '[AFK-battleframe]';
  var KEY = 'afk_battle_hr';
  var DEF = 0.5625, MIN = 0.35, MAX = 1.1;

  function loadRatio() {
    try {
      var v = parseFloat(localStorage.getItem(KEY));
      if (isFinite(v) && v >= MIN && v <= MAX) return v;
    } catch (e) {}
    return DEF;
  }
  function saveRatio(v) {
    try { localStorage.setItem(KEY, String(v)); } catch (e) {}
  }
  var ratio = loadRatio();

  function apply() {
    var bv = document.getElementById('battle-view');
    if (!bv) return;
    if (!bv.classList.contains('area-fit')) {
      bv.style.height = '';
      bv.style.aspectRatio = '';
      return;
    }
    var w = bv.clientWidth || bv.getBoundingClientRect().width;
    if (!w) return;
    bv.style.aspectRatio = 'auto';
    bv.style.height = Math.round(w * ratio) + 'px';
  }
  function setRatio(v) {
    ratio = Math.max(MIN, Math.min(MAX, Math.round(v * 1000) / 1000));
    saveRatio(ratio);
    apply();
  }

  function inject() {
    var bv = document.getElementById('battle-view');
    if (!bv || document.getElementById('afk-battleframe-ui')) return;
    if (!document.getElementById('afk-battleframe-style')) {
      var s = document.createElement('style');
      s.id = 'afk-battleframe-style';
      s.textContent =
        '#battle-view{position:relative}' +
        '#afk-battleframe-ui{position:absolute;left:50%;bottom:0;transform:translateX(-50%);z-index:60;display:none;width:120px;height:20px;align-items:center;justify-content:center;cursor:ns-resize;touch-action:none;-webkit-tap-highlight-color:transparent}' +
        '#battle-view.area-fit:not(.hidden) #afk-battleframe-ui{display:flex}' +
        '#afk-battleframe-ui .afk-bf-grip{width:56px;height:6px;border-radius:3px;background:rgba(255,255,255,.45);box-shadow:0 0 0 1px rgba(0,0,0,.35),0 1px 4px rgba(0,0,0,.5)}' +
        '#afk-battleframe-ui.dragging .afk-bf-grip{background:#f5c542}';
      document.head.appendChild(s);
    }
    var ui = document.createElement('div');
    ui.id = 'afk-battleframe-ui';
    ui.setAttribute('aria-label', '拖曳調整戰鬥框高度');
    var grip = document.createElement('div');
    grip.className = 'afk-bf-grip';
    ui.appendChild(grip);

    var drag = null;
    ui.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      var w = bv.clientWidth || bv.getBoundingClientRect().width;
      if (!w) return;
      drag = { y: e.clientY, r: ratio, w: w };
      ui.classList.add('dragging');
      try { ui.setPointerCapture(e.pointerId); } catch (err) {}
    });
    ui.addEventListener('pointermove', function (e) {
      if (!drag) return;
      e.preventDefault();
      setRatio(drag.r + (e.clientY - drag.y) / drag.w);
    });
    function endDrag() {
      if (!drag) return;
      drag = null;
      ui.classList.remove('dragging');
    }
    ui.addEventListener('pointerup', endDrag);
    ui.addEventListener('pointercancel', endDrag);
    ui.addEventListener('dblclick', function (e) { e.preventDefault(); e.stopPropagation(); setRatio(DEF); });
    ui.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); });
    bv.appendChild(ui);
    apply();
  }

  function init() {
    inject();
    apply();
    var bv = document.getElementById('battle-view');
    if (bv && window.MutationObserver) {
      new MutationObserver(function () { inject(); apply(); }).observe(bv, { attributes: true, attributeFilter: ['class'] });
    }
    window.addEventListener('resize', apply);
    setInterval(function () { inject(); }, 3000);
    console.log(TAG + ' hooks OK — 戰鬥框高度調整已啟用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
