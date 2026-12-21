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
    // 大列表分批渲染：畫面外的格子先不畫，開背包/圖鑑/選單不頓（3.4.21）
    s.textContent += '#tab-content-panel [data-tip-uid],#poly-modal-list button,#interaction-content button{content-visibility:auto;contain-intrinsic-size:auto 64px}';
    // sprite 圖非同步解碼：換幀不卡主執行緒（3.4.21）
    setInterval(function () {
      if (document.hidden) return;
      document.querySelectorAll('#battle-view img:not([data-afk-dec])').forEach(function (im) { im.dataset.afkDec = '1'; try { im.decoding = 'async'; } catch (e) {} });
    }, 3000);
    // 動畫幀快取瘦身（3.4.21）：只保留每位角色當前朝向±1 的解碼幀，其餘釋放省記憶體；
    // 轉向需要時會重探測，afk-attackanim 備援渲染保證不凍結。
    setInterval(function () {
      try {
        if (document.hidden || typeof _morphBattleCache === 'undefined' || typeof player === 'undefined' || !player) return;
        var keep = {};
        var actors = [{ a: player, g: false }];
        (player.allies || []).forEach(function (al, i) { actors.push({ a: al, g: i > 0 }); });
        actors.forEach(function (x) {
          var f = (typeof _actorBattleForm === 'function') ? _actorBattleForm(x.a, x.g) : null;
          if (!f) return;
          if (f.key.indexOf('morph:') === 0) { keep[f.key] = 1; return; }
          var cur = (x.a._faceD != null) ? x.a._faceD : 2;
          var save = x.a._faceD;
          [-1, 0, 1].forEach(function (off) {
            x.a._faceD = (cur + off + 8) % 8;
            var f2 = _actorBattleForm(x.a, x.g);
            if (f2) keep[f2.key] = 1;
          });
          x.a._faceD = save;
        });
        Object.keys(_morphBattleCache).forEach(function (k) {
          if (k.indexOf('class:') !== 0) return;
          if (!keep[k] && _morphBattleCache[k] !== 'probing') delete _morphBattleCache[k];
        });
      } catch (e) {}
    }, 8000);
    // ===== v2（2026-12-22 蘋果手機卡頓優化）=====
    // 怪物列/主 UI 實作層節流 200ms：核心 flushTickRender 直呼 impl 繞過上面的 updateUI 節流，
    // 每 tick 重建怪物列是 iPhone 主要卡頓源；尾隨執行保證不掉更新，傷害數字最多延遲 200ms。
    ['_renderMobsImpl', '_updateUIImpl'].forEach(function (name) {
      var orig = window[name];
      if (typeof orig !== 'function' || orig._afkMobilePerf2) return;
      var last = 0, timer = null, pArgs = null, pThis = null;
      var wrapped = function () {
        var now = Date.now();
        if (now - last >= 200) { last = now; return orig.apply(this, arguments); }
        pArgs = arguments; pThis = this;
        if (!timer) timer = setTimeout(function () { timer = null; last = Date.now(); orig.apply(pThis, pArgs); }, 200 - (now - last));
      };
      wrapped._afkMobilePerf2 = true;
      window[name] = wrapped;
    });
    // 傭兵 sprite 動畫 8fps→4fps（怪物維持 8fps）
    if (typeof window._allySpritesApply === 'function' && !window._allySpritesApply._afkMobilePerf2) {
      var origAlly = window._allySpritesApply, allyTick = 0;
      var wrappedAlly = function () { allyTick++; if (allyTick % 2 === 0) return origAlly.apply(this, arguments); };
      wrappedAlly._afkMobilePerf2 = true;
      window._allySpritesApply = wrappedAlly;
    }
    // 怪物動畫 8fps→4fps（受擊/攻擊觸發仍即時，僅待機幀推進減半）
    if (typeof window._mobAnimApply === 'function' && !window._mobAnimApply._afkMobilePerf2) {
      var origMobAnim = window._mobAnimApply, mobTick = 0;
      var wrappedMobAnim = function () { mobTick++; if (mobTick % 2 === 0) return origMobAnim.apply(this, arguments); };
      wrappedMobAnim._afkMobilePerf2 = true;
      window._mobAnimApply = wrappedMobAnim;
    }
    // 傷害數字佇列上限：同幀超過 8 個非爆擊數字只留最後 8 個（爆擊/重擊全保留）
    if (typeof window._vfxFlush === 'function' && !window._vfxFlush._afkMobilePerf2) {
      var origFlush = window._vfxFlush;
      var wrappedFlush = function () {
        try {
          if (typeof _vfxPending !== 'undefined' && _vfxPending.length > 10) {
            var big = _vfxPending.filter(function (p) { return p.big; });
            var normal = _vfxPending.filter(function (p) { return !p.big; }).slice(-8);
            _vfxPending = big.concat(normal);
          }
        } catch (e) {}
        return origFlush.apply(this, arguments);
      };
      wrappedFlush._afkMobilePerf2 = true;
      window._vfxFlush = wrappedFlush;
    }
    // 版面隔離＋陰影瘦身：怪物卡與戰鬥區子元素 layout/paint 隔離，減少整頁重排重繪
    s.textContent += '.mob-target{contain:layout paint}';
    s.textContent += '#battle-view .party-sprite,#battle-view #player-morph-sprite{contain:layout paint}';
    s.textContent += '#battle-view *{box-shadow:none !important}';
    s.textContent += '#combat-log .log-entry{contain:layout style}';
    // 戰鬥日誌上限再降至 30 則（手機）
    setInterval(function () {
      if (document.hidden) return;
      var log = document.getElementById('combat-log');
      if (log) while (log.children.length > 30) log.removeChild(log.firstChild);
    }, 3000);
    // 換地圖後預解碼怪物待機幀，避免出怪當下解碼卡頓
    if (typeof window.changeMap === 'function' && !window.changeMap._afkMobilePerf2) {
      var origChange = window.changeMap;
      var wrappedChange = function () {
        var r = origChange.apply(this, arguments);
        setTimeout(function () {
          try {
            if (typeof mapState === 'undefined' || !mapState.current || mapState.current.indexOf('town_') === 0) return;
            var names = {};
            (mapState.mobs || []).forEach(function (m) { if (m && m.n) names[m.n] = 1; });
            Object.keys(names).forEach(function (n) {
              ['idle_0.png', 'idle_1.png', 'hurt_0.png'].forEach(function (f) {
                var im = new Image(); im.src = 'assets/anim/' + n + '/' + f;
                if (im.decode) im.decode().catch(function () {});
              });
            });
          } catch (e) {}
        }, 600);
        return r;
      };
      wrappedChange._afkMobilePerf2 = true;
      window.changeMap = wrappedChange;
    }
    // iOS 畫面跳動修正：Safari 工具列收合會改變 dvh 高度使整頁跳動；
    // 改用 svh（工具列顯示時的穩定高度）鎖定遊戲高度，並禁止頁面彈性捲動。
    s.textContent += 'html,body{overscroll-behavior:none !important}';
    s.textContent += '#game-screen,#creation-screen{height:100svh !important;max-height:100svh !important}';
    s.textContent += 'body{position:fixed !important;inset:0 !important;width:100% !important}';
    // 蘋果手機專屬優化（3.4.76）：
    // 點擊即時反應（去掉雙擊縮放等待與藍色高亮）、輸入框不自動放大畫面、
    // 底部導覽避開 iPhone 底部橫條、避免長按跳出選字選單、戰鬥圖層 GPU 加速。
    s.textContent += '*{-webkit-tap-highlight-color:transparent !important}';
    s.textContent += 'body,button,.list-item{touch-action:manipulation !important}';
    s.textContent += 'html{-webkit-text-size-adjust:100% !important}';
    s.textContent += 'input,select,textarea{font-size:16px !important}';
    s.textContent += '#game-screen{-webkit-touch-callout:none !important;-webkit-user-select:none !important;user-select:none !important}';
    s.textContent += 'input,textarea{-webkit-user-select:text !important;user-select:text !important}';
    s.textContent += '.mob-target,.party-sprite,.player-morph-sprite{transform:translateZ(0)}';
    s.textContent += 'nav,footer,#bottom-nav,.bottom-nav{padding-bottom:env(safe-area-inset-bottom,0px) !important}';
    console.log(TAG + ' hooks OK — 手機效能優化已套用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
