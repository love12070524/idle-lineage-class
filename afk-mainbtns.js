/* afk-mainbtns.js — 首頁按鈕整理（小帆指定）：
   1) 首頁「怪物/掉落查詢」與「小百科」入口取消（遊戲內自動化分頁的入口保留）
   2) 「⚙ 其他功能」移到左上角「外掛」開關鈕正下方，外框大小與外掛鈕相同
   做法：DOM 搬移＋CSS 覆寫，不動 dex/wiki/storage/toggles 本體；找不到目標就安靜跳過。 */
(function () {
  'use strict';
  var TAG = '[AFK-mainbtns]';

  function injectCSS() {
    if (document.getElementById('afk-mainbtns-css')) return;
    var s = document.createElement('style');
    s.id = 'afk-mainbtns-css';
    s.textContent = [
      /* 其他功能選單在左上角改往下浮出、貼齊左緣 */
      '#afk-stg-wrap.afk-mainbtns-moved #afk-stg-menu{bottom:auto;top:100%;left:0;transform:none;margin-bottom:0;margin-top:4px;}',
      '#afk-stg-wrap.afk-mainbtns-moved{align-items:flex-start;margin-top:0;}'
    ].join('');
    document.head.appendChild(s);
  }

  function removeMainEntries() {
    var removed = 0;
    ['.m-dex-entry-row', '.m-wiki-entry-row'].forEach(function (sel) {
      document.querySelectorAll('#main-menu ' + sel).forEach(function (el) { el.remove(); removed++; });
    });
    return removed;
  }

  function inStandaloneView() { try { return !!new URLSearchParams(location.search).get('view'); } catch (e) { return false; } }

  var lastSig = '';
  function sync() {
    removeMainEntries();
    var wrap = document.getElementById('afk-stg-wrap');
    var gear = document.getElementById('afk-stg-gear');
    var tg = document.getElementById('afk-toggles-entry');
    if (!wrap || !gear) return;
    if (wrap.parentNode !== document.body) document.body.appendChild(wrap);
    wrap.classList.add('afk-mainbtns-moved');
    // 只有在外掛鈕位置/大小或顯示狀態真的變了才重套樣式，避免每秒重置造成閃爍跳動
    var gs0 = document.getElementById('game-screen');
    var inGame0 = gs0 && !gs0.classList.contains('hidden');
    var r0 = tg ? tg.getBoundingClientRect() : null;
    var sig = [r0 ? Math.round(r0.bottom) + 'x' + Math.round(r0.width) + 'x' + Math.round(r0.height) : 'notg', inGame0 ? 'g' : 'h', inStandaloneView() ? 's' : ''].join('|');
    if (sig === lastSig && gear.style.width) return;
    lastSig = sig;
    // 位置：外掛鈕正下方；按鈕恢復原版樣式（深藍底/灰邊/圓角8），外框大小與外掛鈕相同
    var top = 26, w = 0, h = 0;
    if (tg) {
      var r = tg.getBoundingClientRect();
      if (r.height > 0) { top = Math.round(r.bottom + 2); w = Math.round(r.width); h = Math.round(r.height); }
    }
    wrap.style.cssText = 'position:fixed;left:2px;top:' + top + 'px;z-index:100001;display:flex;flex-direction:column;align-items:flex-start;';
    gear.style.cssText = 'background:#1e293b;border:1px solid #334155;color:#cbd5e1;border-radius:8px;font-weight:bold;padding:0;cursor:pointer;font-family:inherit;line-height:1.2;white-space:nowrap;box-sizing:border-box;display:flex;align-items:center;justify-content:center;transition:none !important;animation:none !important;' + (w ? 'width:' + w + 'px;height:' + h + 'px;' : 'padding:5px 14px;font-size:13px;');
    // 皮膚外掛（afk-skin）以 !important 覆寫主頁按鈕，關鍵屬性也要用 !important 才壓得過
    ['background', 'border', 'border-radius', 'color', 'padding'].forEach(function (prop) {
      gear.style.setProperty(prop, gear.style.getPropertyValue(prop), 'important');
    });
    if (w) {
      gear.style.setProperty('width', w + 'px', 'important');
      gear.style.setProperty('height', h + 'px', 'important');
    }
    // 字體自動縮放（原版 13px 起往下找，最小 7px；外框寬度固定與外掛鈕相同）
    if (w) {
      var fs = 13;
      gear.style.setProperty('font-size', fs + 'px', 'important');
      var guard = 0;
      while (fs > 7 && guard++ < 8) {
        var range = document.createRange();
        range.selectNodeContents(gear);
        if (range.getBoundingClientRect().width <= w - 4) break;
        fs -= 1; gear.style.setProperty('font-size', fs + 'px', 'important');
      }
    }
    // 只在首頁顯示（比照外掛鈕：進遊戲或獨立查詢頁就藏）
    var gs = document.getElementById('game-screen');
    var inGame = gs && !gs.classList.contains('hidden');
    wrap.style.display = (inGame || inStandaloneView()) ? 'none' : 'flex';
  }

  function init() {
    injectCSS();
    sync();
    setInterval(function () { if (!document.hidden) sync(); }, 1000);
    console.log(TAG + ' hooks OK — 首頁查詢/小百科入口已移除，其他功能已移至外掛鈕下方。');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
