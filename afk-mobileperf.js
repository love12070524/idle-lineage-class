/* afk-mobileperf.js — 手機效能優化（僅手機生效）
 * 依 docs/perf-battery.md 熱點：關閉常駐濾鏡/光暈、血條 transition、modal 模糊、
 * 日誌色字濾鏡；updateUI/renderMobs 節流合併；戰鬥日誌 DOM 上限；首次自動開省電光暈選項。
 */
(function () {
  'use strict';
  var TAG = '[AFK-mobileperf]';
  function isMobile() {
    try {
      return (window.matchMedia && matchMedia('(pointer:coarse)').matches) ||
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
        (window.innerWidth || 9999) <= 820;
    } catch (e) { return false; }
  }
  function enabled() {
    try { return !window.AFK_TOGGLES || AFK_TOGGLES.isEnabled('mobileperf'); } catch (e) { return true; }
  }
  function init() {
    if (window.AFK_TOGGLES) {
      AFK_TOGGLES.register({
        id: 'mobileperf', name: '手機效能優化', group: '系統與其他', defaultOn: true,
        desc: '手機自動關閉耗電濾鏡/光暈、節流畫面更新、日誌瘦身，掛機更順不發熱。'
      });
    }
    if (!isMobile() || !enabled()) { console.log(TAG + ' hooks OK — 非手機或已關閉，跳過。'); return; }
    // 首次自動開啟省電模式的「關閉光暈與濾鏡」（實測省 22~25%），使用者改過就尊重
    try {
      if (localStorage.getItem('afk_ps_nofx') === null) localStorage.setItem('afk_ps_nofx', '1');
    } catch (e) {}
    var s = document.createElement('style');
    s.id = 'afk-mobileperf-style';
    s.textContent = [
      '#game-screen img:not(.pm-body):not([data-afk-tint]){filter:none !important}',
      '.hp-bar-fill,.mp-bar-fill,.exp-bar-fill,[class*="bar-fill"]{transition:none !important}',
      '*{backdrop-filter:none !important;-webkit-backdrop-filter:none !important}',
      '#combat-log [style*="color:"]{filter:none !important}',
      '.mob-target,.mob-img-wrap{filter:none !important}',
      '[class*="glow"]{animation:none !important}',
      '#game-screen *{will-change:auto !important}'
    ].join('');
    s.textContent += '#battle-view .pm-body{animation:none !important}';
    // 效能優化不得藏主角:變身本體/保底圖/頭上名稱稱號強制可見(只救 visibility/opacity/filter,不改尺寸位置)
    s.textContent += '#battle-view #player-morph-sprite,#battle-view #player-morph-sprite img.pm-body,#battle-view #afk-dk-fallback,#afk-overhead{visibility:visible !important;opacity:1 !important;filter:none !important}';
    document.head.appendChild(s);
    // updateUI / renderMobs 節流：150ms 內合併成一次（尾隨執行，畫面不掉更新）
    ['updateUI', 'renderMobs'].forEach(function (name) {
      var orig = window[name];
      if (typeof orig !== 'function' || orig._afkMobilePerf) return;
      var last = 0, timer = null, pendingArgs = null, pendingThis = null;
      var wrapped = function () {
        var now = Date.now();
        if (now - last >= 150) { last = now; return orig.apply(this, arguments); }
        pendingArgs = arguments; pendingThis = this;
        if (!timer) {
          timer = setTimeout(function () {
            timer = null; last = Date.now();
            orig.apply(pendingThis, pendingArgs);
          }, 150 - (now - last));
        }
      };
      wrapped._afkMobilePerf = true;
      window[name] = wrapped;
    });
    // 戰鬥日誌 DOM 瘦身：超過 80 則裁掉舊的
    setInterval(function () {
      if (document.hidden) return;
      var log = document.getElementById('combat-log');
      if (log) while (log.children.length > 50) log.removeChild(log.firstChild);
    }, 5000);
    // 怪物圖片預載：目前地圖怪圖先載入，減少出怪卡頓
    setInterval(function () {
      try {
        if (document.hidden || typeof mapState === 'undefined' || !mapState.mobs) return;
        mapState.mobs.forEach(function (m) {
          if (m && m.n && !m._afkPreloaded) { m._afkPreloaded = true; var im = new Image(); im.src = 'assets/anim/' + m.n + '/idle_0.png'; }
        });
      } catch (e) {}
    }, 3000);
    console.log(TAG + ' hooks OK — 手機效能優化已套用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
