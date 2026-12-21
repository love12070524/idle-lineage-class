/* ============================================================================
 * afk-morphfx.js — 成長武器專屬變身：武器光芒特效加強（小帆拍板，永久生效）
 * 變身中武器層加金色強光暈（脈動）＋閃光粒子，武器光芒明顯。
 * ========================================================================== */
(function () {
'use strict';
var MORPH_NAME = '成長劍專屬變身';

var css = ''
  + '#player-morph-sprite.afk-morphfx .pm-weapon{filter:drop-shadow(0 0 5px #ffffff) drop-shadow(0 0 12px #fde68a) drop-shadow(0 0 24px #fbbf24) drop-shadow(0 0 40px #f59e0b) brightness(1.35) saturate(1.7);animation:afk-morphfx-pulse 1.1s ease-in-out infinite}'
  + '#player-morph-sprite.afk-morphfx .pm-body{filter:drop-shadow(0 0 10px rgba(251,191,36,.55)) brightness(1.08) saturate(1.2)}'
  + '@keyframes afk-morphfx-pulse{0%,100%{filter:drop-shadow(0 0 5px #ffffff) drop-shadow(0 0 12px #fde68a) drop-shadow(0 0 24px #fbbf24) drop-shadow(0 0 40px #f59e0b) brightness(1.35) saturate(1.7)}50%{filter:drop-shadow(0 0 8px #ffffff) drop-shadow(0 0 20px #fef3c7) drop-shadow(0 0 36px #fbbf24) drop-shadow(0 0 60px #ea580c) brightness(1.55) saturate(1.9)}}'
  + '.afk-morphfx-spark{position:absolute;color:#fde68a;text-shadow:0 0 8px #fbbf24,0 0 16px #f59e0b;pointer-events:none;animation:afk-morphfx-twinkle 1.3s ease-in-out infinite;z-index:5}'
  + '@keyframes afk-morphfx-twinkle{0%,100%{opacity:0;transform:scale(.5) rotate(0deg)}50%{opacity:1;transform:scale(1.25) rotate(35deg)}}';

function isGrowthMorph() {
  try {
    if (typeof _pmState !== 'undefined' && _pmState && _pmState.name === MORPH_NAME) return true;
    if (typeof player !== 'undefined' && player && player.poly && player.poly.n === MORPH_NAME && player.buffs && player.buffs.poly > 0) return true;
  } catch (e) {}
  return false;
}
function ensureSparks(el) {
  if (el.querySelector('.afk-morphfx-spark')) return;
  var spots = [[12, 18], [78, 10], [60, 42], [25, 55], [88, 60], [45, 8], [70, 78], [15, 80]];
  spots.forEach(function (s, i) {
    var sp = document.createElement('span');
    sp.className = 'afk-morphfx-spark';
    sp.textContent = '✦';
    sp.style.left = s[0] + '%';
    sp.style.top = s[1] + '%';
    sp.style.fontSize = (10 + (i % 3) * 4) + 'px';
    sp.style.animationDelay = (i * 0.17) + 's';
    el.appendChild(sp);
  });
}
function tick() {
  var el = document.getElementById('player-morph-sprite');
  if (!el) return;
  if (isGrowthMorph()) {
    el.classList.add('afk-morphfx');
    ensureSparks(el);
  } else {
    el.classList.remove('afk-morphfx');
    el.querySelectorAll('.afk-morphfx-spark').forEach(function (s) { s.remove(); });
  }
}
function init() {
  var st = document.createElement('style');
  st.id = 'afk-morphfx-style';
  st.textContent = css;
  document.head.appendChild(st);
  setInterval(tick, 300);
  tick();
  console.log('[AFK-morphfx] hooks OK — 成長變身武器光芒特效已加強。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
