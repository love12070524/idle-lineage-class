/* afk-bossfx.js — 頭目出場特效（畫面震動＋紅光警告＋橫幅；世界王加強版） */
(function () {
  'use strict';
  var seen = {};
  var scans = 0;
  var st = document.createElement('style');
  st.textContent = [
    '#afk-bossfx-vig{position:absolute;inset:0;pointer-events:none;z-index:40;opacity:0;background:radial-gradient(ellipse at center,transparent 45%,rgba(220,38,38,.55) 100%)}',
    '#afk-bossfx-banner{position:absolute;top:12%;left:50%;transform:translateX(-50%);z-index:41;pointer-events:none;opacity:0;font-weight:900;letter-spacing:.35em;color:#fca5a5;text-shadow:0 0 12px rgba(220,38,38,.9),0 2px 4px #000;font-size:22px;white-space:nowrap}',
    '#afk-bossfx-banner.gold{color:#fde68a;text-shadow:0 0 14px rgba(250,204,21,.95),0 2px 4px #000}'
  ].join('');
  document.head.appendChild(st);
  function fx(m) {
    var bv = document.getElementById('battle-view');
    if (!bv) return;
    var world = !!m._afkWeeklyBoss;
    if (bv.animate) {
      var amp = world ? 10 : 6;
      bv.animate([
        { transform: 'translate(0,0)' }, { transform: 'translate(' + amp + 'px,' + (-amp / 2) + 'px)' },
        { transform: 'translate(' + (-amp) + 'px,' + (amp / 2) + 'px)' }, { transform: 'translate(' + (amp / 2) + 'px,0)' },
        { transform: 'translate(0,0)' }
      ], { duration: world ? 550 : 400, easing: 'ease-out' });
    }
    var vig = document.getElementById('afk-bossfx-vig');
    if (!vig) { vig = document.createElement('div'); vig.id = 'afk-bossfx-vig'; bv.appendChild(vig); }
    if (vig.animate) vig.animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], { duration: world ? 1100 : 800 });
    var ban = document.getElementById('afk-bossfx-banner');
    if (!ban) { ban = document.createElement('div'); ban.id = 'afk-bossfx-banner'; bv.appendChild(ban); }
    ban.textContent = world ? (m.n || '世界王') : '頭目出現';
    ban.className = world ? 'gold' : '';
    if (ban.animate) ban.animate([{ opacity: 0, transform: 'translateX(-50%) scale(1.25)' }, { opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 0.2 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: world ? 2200 : 1600 });
  }
  setInterval(function () {
    scans++;
    if (typeof mapState === 'undefined' || !mapState.mobs) return;
    var alive = {};
    mapState.mobs.forEach(function (m) {
      if (!m) return;
      alive[m.uid] = 1;
      if (m.boss && !seen[m.uid]) {
        seen[m.uid] = 1;
        if (scans > 2) fx(m);
      }
    });
    Object.keys(seen).forEach(function (u) { if (!alive[u]) delete seen[u]; });
  }, 300);
  console.log('[AFK-bossfx] hooks OK');
})();
