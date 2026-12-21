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
    var eq = Object.values(player.eq || {}).find(function (e) { return e && String(e.uid) === String(uid); });
    if (src === 'eq') return eq;
    var inv = (player.inv || []).find(function (i) { return String(i.uid) === String(uid); });
    if (src === 'inv') return inv;
    if (src === 'wh' && typeof loadWarehouse === 'function') {
      var w = loadWarehouse();
      var wh = w && w.items && w.items.find(function (i) { return String(i.uid) === String(uid); });
      if (wh) return wh;
    }
    return inv || eq || null;
  } catch (e) { return null; }
}
function scan() {
  try {
    if (typeof player === 'undefined' || !player) return;
    document.querySelectorAll('[data-tip-uid]').forEach(function (row) {
      var it = findItem(row.getAttribute('data-tip-uid'), row.getAttribute('data-tip-src'));
      var on = isThreeAffix(it);
      var img = row.querySelector('img');
      if (img) img.classList.toggle('afk-rainbow-icon', on);
      row.classList.toggle('afk-rainbow-name', on);
    });
    /* 傭兵裝備管理：列無 data-tip-uid，改由穿戴鈕 onclick 的 uid 解析 */
    document.querySelectorAll('button[onclick*="allyEquipItem"]').forEach(function (b) {
      var m = /allyEquipItem\('[^']*','([^']*)'\)/.exec(b.getAttribute('onclick') || '');
      if (!m) return;
      var uid = m[1];
      try { uid = decodeURIComponent(uid); } catch (e) {}
      var it = findItem(uid, 'inv');
      var row = b.parentElement;
      if (row) row.classList.toggle('afk-rainbow-name', isThreeAffix(it));
    });
    /* 道具詳情視窗圖示 */
    var modal = document.getElementById('item-modal');
    if (modal && !modal.classList.contains('hidden') && window.__afkRainbowModalItem) {
      var on2 = isThreeAffix(window.__afkRainbowModalItem);
      var mimg = modal.querySelector('#modal-item-name img');
      if (mimg) mimg.classList.toggle('afk-rainbow-icon', on2);
      var mname = document.getElementById('modal-item-name');
      if (mname) mname.classList.toggle('afk-rainbow-name', on2);
    }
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
  if (typeof window.openModal === 'function' && !window.openModal.__afkRainbow) {
    var origModal = window.openModal;
    window.openModal = function (item) {
      var r = origModal.apply(this, arguments);
      try { window.__afkRainbowModalItem = item; scan(); } catch (e) {}
      return r;
    };
    window.openModal.__afkRainbow = true;
  }
  setInterval(scan, 1200);
  console.log('[AFK-rainbow] hooks OK — 賦予三詞道具七彩霓虹閃爍已啟用。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
