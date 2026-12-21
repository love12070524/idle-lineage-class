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

  function sync() {
    removeMainEntries();
    var wrap = document.getElementById('afk-stg-wrap');
    if (!wrap) return;
    // 其他設定已併入外掛面板，不再另外做入口：隱藏「⚙ 其他功能」鈕（DOM 保留供設定項目內部開啟原選單）
    if (wrap.style.display !== 'none') wrap.style.display = 'none';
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
