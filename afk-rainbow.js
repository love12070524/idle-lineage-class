/* ============================================================================
 * afk-rainbow.js — 賦予三詞道具七彩霓虹閃爍（小帆拍板，永久生效）
 * 同時擁有屬性詞綴＋遠古系詞綴＋祝福/詛咒詞綴（三詞）的道具，
 * 在背包/裝備欄的圖示與名稱會七彩霓虹閃爍。
 * ========================================================================== */
(function () {
'use strict';

var css = ''
  + '.afk-rainbow-icon{animation:afk-rainbow-glow 1.6s linear infinite;border-radius:6px}'
  + '@keyframes afk-rainbow-glow{'
  + '0%{filter:drop-shadow(0 0 6px #f87171) drop-shadow(0 0 12px #f87171) brightness(1.25)}'
  + '17%{filter:drop-shadow(0 0 6px #fb923c) drop-shadow(0 0 12px #fb923c) brightness(1.25)}'
  + '33%{filter:drop-shadow(0 0 6px #facc15) drop-shadow(0 0 12px #facc15) brightness(1.3)}'
  + '50%{filter:drop-shadow(0 0 6px #4ade80) drop-shadow(0 0 12px #4ade80) brightness(1.25)}'
  + '67%{filter:drop-shadow(0 0 6px #38bdf8) drop-shadow(0 0 12px #38bdf8) brightness(1.25)}'
  + '83%{filter:drop-shadow(0 0 6px #a78bfa) drop-shadow(0 0 12px #a78bfa) brightness(1.3)}'
  + '100%{filter:drop-shadow(0 0 6px #f472b6) drop-shadow(0 0 12px #f472b6) brightness(1.25)}}'
  + '.afk-rainbow-name{animation:afk-rainbow-text 1.6s linear infinite}'
  + '@keyframes afk-rainbow-text{'
  + '0%{color:#f87171;text-shadow:0 0 8px #f87171}'
  + '17%{color:#fb923c;text-shadow:0 0 8px #fb923c}'
  + '33%{color:#facc15;text-shadow:0 0 8px #facc15}'
  + '50%{color:#4ade80;text-shadow:0 0 8px #4ade80}'
  + '67%{color:#38bdf8;text-shadow:0 0 8px #38bdf8}'
  + '83%{color:#a78bfa;text-shadow:0 0 8px #a78bfa}'
  + '100%{color:#f472b6;text-shadow:0 0 8px #f472b6}}';

function isThreeAffix(it) {
  return !!(it && it.attr && it.anc && it.bless);
}
function findItem(uid, src) {
  try {
    if (src === 'eq') return Object.values(player.eq || {}).find(function (e) { return e && String(e.uid) === String(uid); });
    return (player.inv || []).find(function (i) { return String(i.uid) === String(uid); });
  } catch (e) { return null; }
}
function scan() {
  try {
    if (typeof player === 'undefined' || !player) return;
    document.querySelectorAll('#tab-content-panel [data-tip-uid], #equipment-window [data-tip-uid]').forEach(function (row) {
      var it = findItem(row.getAttribute('data-tip-uid'), row.getAttribute('data-tip-src'));
      var on = isThreeAffix(it);
      var img = row.querySelector('img');
      if (img) img.classList.toggle('afk-rainbow-icon', on);
      row.classList.toggle('afk-rainbow-name', on);
    });
  } catch (e) {}
}
function init() {
  var st = document.createElement('style');
  st.id = 'afk-rainbow-style';
  st.textContent = css;
  document.head.appendChild(st);
  if (typeof window.renderTabs === 'function' && !window.renderTabs.__afkRainbow) {
    var orig = window.renderTabs;
    window.renderTabs = function () { var r = orig.apply(this, arguments); scan(); return r; };
    window.renderTabs.__afkRainbow = true;
  }
  setInterval(scan, 1200);
  console.log('[AFK-rainbow] hooks OK — 賦予三詞道具七彩霓虹閃爍已啟用。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
