/* ============================================================================
 * afk-nopandora.js — 刪除黑市提示（永久生效）
 *
 * 移除潘朵拉黑市的提示：珍稀商品橫幅、日誌標題列「黑市最新上架」、
 * 以及物品系統日誌的黑市上架/收購命中提示。黑市本身功能不受影響。
 * （黑市收購價提示外掛 afk-bmprice 已停載。）
 * ========================================================================== */
(function () {
'use strict';

function killBanner() {
  var el = document.getElementById('pandora-banner');
  if (el) el.remove();
  var sl = document.getElementById('syslog-pandora');
  if (sl) sl.innerHTML = '';
}
function init() {
  var st = document.createElement('style');
  st.textContent = '#pandora-banner{display:none !important}#syslog-pandora{display:none !important}';
  document.head.appendChild(st);

  if (typeof window.renderPandoraBanner === 'function' && !window.renderPandoraBanner.__afkNoPandora) {
    window.renderPandoraBanner = function () { killBanner(); };
    window.renderPandoraBanner.__afkNoPandora = true;
  }
  if (typeof window.renderSyslogPandora === 'function' && !window.renderSyslogPandora.__afkNoPandora) {
    window.renderSyslogPandora = function () { killBanner(); };
    window.renderSyslogPandora.__afkNoPandora = true;
  }
  ['_pandoraLogLatest', '_pandoraLogBuyOrder'].forEach(function (n) {
    if (typeof window[n] === 'function' && !window[n].__afkNoPandora) {
      window[n] = function () {};
      window[n].__afkNoPandora = true;
    }
  });
  killBanner();
  setInterval(killBanner, 3000);
  console.log('[AFK-nopandora] hooks OK — 黑市提示已刪除。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
