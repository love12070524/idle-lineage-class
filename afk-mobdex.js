/* afk-mobdex.js — 怪物圖鑑（擊殺記錄＋收集獎勵：每 50 種傷害 +1，上限 +10） */
(function () {
  'use strict';
  function dex() {
    if (!player) return {};
    if (!player.afkMobDex) player.afkMobDex = {};
    return player.afkMobDex;
  }
  function distinct() { return Object.keys(dex()).length; }
  function bonus() { return Math.min(10, Math.floor(distinct() / 50)); }
  function allMobs() {
    var list = [];
    if (typeof DB !== 'undefined' && DB.mobs) {
      Object.keys(DB.mobs).forEach(function (id) {
        var m = DB.mobs[id];
        if (m && m.n && m.race !== '建築') list.push(m);
      });
    }
    list.sort(function (a, b) { return (a.lv || 0) - (b.lv || 0); });
    return list;
  }
  // 擊殺記錄
  if (typeof killMob === 'function' && !killMob._afkMobDex) {
    var origKill = killMob;
    var wrappedKill = function (idx, opts) {
      var m = null;
      try { m = (typeof mapState !== 'undefined' && mapState.mobs) ? mapState.mobs[idx] : null; } catch (e) {}
      var wasDead = !m || !!m._dead;
      var r = origKill(idx, opts);
      try {
        if (m && !wasDead && m._dead && m.n && player && player.cls && m.race !== '建築') { // 只記真的擊殺，舊版無死亡檢查會虛增
          var d = dex();
          var before = bonus();
          d[m.n] = (d[m.n] || 0) + 1;
          var after = bonus();
          if (after > before && typeof logSys === 'function') {
            logSys('<span class="text-amber-300 font-bold">怪物圖鑑收集 ' + distinct() + ' 種！傷害加成提升為 +' + after + '。</span>');
          }
        }
      } catch (e) {}
      return r;
    };
    wrappedKill._afkMobDex = true;
    window.killMob = wrappedKill;
  }
  // 收集獎勵：calcStats 後處理 extraDmg
  if (typeof calcStats === 'function' && !calcStats._afkMobDex) {
    var origCalc = calcStats;
    var wrappedCalc = function () {
      var r = origCalc();
      try { if (player && player.d) player.d.extraDmg = (player.d.extraDmg || 0) + bonus(); } catch (e) {}
      return r;
    };
    wrappedCalc._afkMobDex = true;
    window.calcStats = wrappedCalc;
  }
  // 面板
  window.__afkMobDexOpen = function () {
    var old = document.getElementById('afk-mobdex-ov');
    if (old) old.remove();
    var d = dex();
    var list = allMobs();
    var got = list.filter(function (m) { return d[m.n]; }).length;
    var rows = list.map(function (m) {
      var c = d[m.n];
      return '<div style="display:flex;justify-content:space-between;padding:3px 8px;border-bottom:1px solid #1e293b;font-size:13px">' +
        '<span style="color:' + (c ? '#e2e8f0' : '#475569') + '">' + (c ? m.n : '？？？') + ' <span style="color:#64748b">Lv' + (m.lv || '?') + '</span></span>' +
        '<span style="color:#fbbf24">' + (c ? '×' + c : '') + '</span></div>';
    }).join('');
    var ov = document.createElement('div');
    ov.id = 'afk-mobdex-ov';
    ov.style.cssText = 'position:fixed;inset:0;z-index:10050;background:rgba(2,6,23,.92);overflow:auto;padding:16px';
    ov.innerHTML = '<div style="max-width:520px;margin:0 auto;background:#0f172a;border:1px solid #334155;border-radius:12px;padding:16px">' +
      '<h3 style="color:#fbbf24;margin:0 0 8px">怪物圖鑑</h3>' +
      '<p style="color:#cbd5e1;font-size:14px;line-height:1.7">已收集 <b style="color:#fbbf24">' + got + '</b> / ' + list.length + ' 種<br>收集獎勵：傷害 +' + bonus() + '（每 50 種 +1，上限 +10）</p>' +
      '<div style="max-height:55vh;overflow:auto;border:1px solid #1e293b;border-radius:8px">' + rows + '</div>' +
      '<button type="button" class="btn" style="display:block;width:92%;margin:12px auto 0" onclick="document.getElementById(\'afk-mobdex-ov\').remove()">關閉</button></div>';
    document.body.appendChild(ov);
  };
  console.log('[AFK-mobdex] hooks OK');
})();
