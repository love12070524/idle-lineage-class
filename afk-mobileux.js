/* afk-mobileux.js — 手機操作優化（僅手機）：大按鈕、字體放大、底部快捷列
 * 快捷列：回村 / 喝水（自動找背包治療藥水）/ 道具 / 技能 / 裝備。
 */
(function () {
  'use strict';
  var TAG = '[AFK-mobileux]';
  function isMobile() {
    return (window.matchMedia && matchMedia('(pointer: coarse)').matches) ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth <= 820;
  }
  window.__afkQuick = function (act) {
    try {
      if (act === 'town' && typeof returnToTown === 'function') returnToTown();
      else if (act === 'potion') {
        var inv = (typeof player !== 'undefined' && player.inv) || [];
        var it = inv.find(function (i) { return i && (String(i.id).indexOf('potion_heal') === 0 || i.id === 'potion_strong' || i.id === 'potion_ult'); });
        if (it && typeof useItem === 'function') useItem(it.uid || it);
        else if (typeof logSys === 'function') logSys('🧪 背包裡沒有治療藥水。');
      } else if (typeof switchTab === 'function') switchTab(act);
    } catch (e) {}
  };
  function init() {
    if (window.AFK_TOGGLES) {
      AFK_TOGGLES.register({
        id: 'mobileux', name: '手機操作優化', group: '系統與其他', defaultOn: true,
        desc: '手機大按鈕、字體放大、底部快捷列（回村/喝水/道具/技能/裝備）。'
      });
    }
    if (!isMobile()) { console.log(TAG + ' hooks OK — 非手機，略過。'); return; }
    var s = document.createElement('style');
    s.id = 'afk-mobileux-style';
    s.textContent =
      '.btn{min-height:44px !important;padding:.65rem 1rem !important;font-size:15px !important}' +
      '.tab-bar .btn{min-height:48px !important;font-size:16px !important}' +
      '#combat-log{font-size:14px !important;line-height:1.55 !important}' +
      '.panel{font-size:15px}' +
      '#afk-quickbar{position:fixed;left:0;right:0;bottom:0;z-index:9000;display:flex;gap:6px;padding:8px calc(8px + env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom)) calc(8px + env(safe-area-inset-left));background:rgba(10,10,16,.92);border-top:1px solid #475569}' +
      '#afk-quickbar button{flex:1;min-height:52px;border-radius:12px;border:1px solid #b8860b;background:linear-gradient(180deg,#3a2c1e,#211a12);color:#f5d7a1;font-size:15px;font-weight:bold}' +
      'body{padding-bottom:76px}';
    document.head.appendChild(s);
    var bar = document.createElement('div');
    bar.id = 'afk-quickbar';
    bar.innerHTML =
      '<button type="button" onclick="window.__afkQuick(\'town\')">🏠 回村</button>' +
      '<button type="button" onclick="window.__afkQuick(\'potion\')">🧪 喝水</button>' +
      '<button type="button" onclick="window.__afkQuick(\'items\')">🎒 道具</button>' +
      '<button type="button" onclick="window.__afkQuick(\'skill\')">✨ 技能</button>' +
      '<button type="button" onclick="window.__afkQuick(\'equip\')">🛡️ 裝備</button>';
    document.body.appendChild(bar);
    console.log(TAG + ' hooks OK — 手機大按鈕/字體放大/底部快捷列已啟用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
