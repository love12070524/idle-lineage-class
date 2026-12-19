/* afk-mobileux.js — 手機操作優化（僅手機）：大按鈕、字體放大
 */
(function () {
  'use strict';
  var TAG = '[AFK-mobileux]';
  function isMobile() {
    return (window.matchMedia && matchMedia('(pointer: coarse)').matches) ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth <= 820;
  }
  function init() {
    if (window.AFK_TOGGLES) {
      AFK_TOGGLES.register({
        id: 'mobileux', name: '手機操作優化', group: '系統與其他', defaultOn: true,
        desc: '手機大按鈕、字體放大。'
      });
    }
    var enabled = true;
    try { enabled = !window.AFK_TOGGLES || AFK_TOGGLES.isEnabled('mobileux'); } catch (e) {}
    if (!enabled) { console.log(TAG + ' hooks OK — 開關關閉，略過。'); return; }
    if (!isMobile()) { console.log(TAG + ' hooks OK — 非手機，略過。'); return; }
    var s = document.createElement('style');
    s.id = 'afk-mobileux-style';
    s.textContent =
      '.btn{min-height:44px !important;padding:.65rem 1rem !important;font-size:15px !important}' +
      '.tab-bar .btn{min-height:48px !important;font-size:16px !important}' +
      '#combat-log{font-size:14px !important;line-height:1.55 !important}' +
      '.panel{font-size:15px}' +
      '';
    document.head.appendChild(s);
    console.log(TAG + ' hooks OK — 手機大按鈕/字體放大已啟用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
