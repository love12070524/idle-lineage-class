/* afk-statcap.js — 單一能力值（六屬性自然值）上限 60 → 100 */
(function () {
  'use strict';
  var CAP = 100;
  if (typeof adjBonusStat === 'function' && !adjBonusStat._afkStatCap) {
    var wrappedBonus = function (s) {
      if (player.bonus > 0 && naturalStat(s) < CAP) {
        player.alloc[s]++; player.bonus--;
        calcStats();
      }
    };
    wrappedBonus._afkStatCap = true;
    window.adjBonusStat = wrappedBonus;
  }
  if (typeof adjAlloc === 'function' && !adjAlloc._afkStatCap) {
    var wrappedAlloc = function (s, dir) {
      if (typeof _respec !== 'undefined' && _respec) {
        var b = createBase[player.cls];
        if (dir > 0) { if (respecPtsLeft() > 0 && (b[s] + _respec.draft[s]) < CAP) _respec.draft[s]++; }
        else { if (_respec.draft[s] > 0) _respec.draft[s]--; }
        updateUI();
      } else if (dir > 0 && (player.bonus || 0) > 0) {
        adjBonusStat(s); updateUI();
      }
    };
    wrappedAlloc._afkStatCap = true;
    window.adjAlloc = wrappedAlloc;
  }
  console.log('[AFK-statcap] hooks OK — 單能力值上限 100');
})();
