/* afk-mobdex.js — 怪物圖鑑（擊殺記錄＋收集獎勵：每 50 種傷害 +1，上限 +10） */
(function () {
  'use strict';
  function dex() {
    if (!player) return {};
    if (!player.afkMobDex) player.afkMobDex = {};
    return player.afkMobDex;
  }
  // 真實怪物名集合(DB.mobs):衍生/改名怪(菁英前綴、支配的、世界王・、PVP 卡名、煉獄分身)
  // 不是新物種,不可計入收集種數/加成;舊存檔已寫入的幻影鍵也一律不計。
  var _nameSet = null, _nameSetSize = -1;
  function mobNames() {
    var mobs = (typeof DB !== 'undefined' && DB.mobs) ? DB.mobs : {};
    var ids = Object.keys(mobs);
    if (!_nameSet || ids.length !== _nameSetSize) {
      _nameSet = {};
      ids.forEach(function (id) { var m = mobs[id]; if (m && m.n && m.race !== '建築') _nameSet[m.n] = true; });
      _nameSetSize = ids.length;
    }
    return _nameSet;
  }
  function distinct() {
    var names = mobNames(), d = dex(), n = 0;
    Object.keys(d).forEach(function (k) { if (names[k] && d[k] > 0) n++; });
    return n;
  }
  function bonus() { return Math.min(10, Math.floor(distinct() / 50)); }
  function allMobs() {
    var list = [], seen = {};
    if (typeof DB !== 'undefined' && DB.mobs) {
      Object.keys(DB.mobs).forEach(function (id) {
        var m = DB.mobs[id];
        // 同名多定義只算一種,面板分母與 distinct() 同口徑
        if (m && m.n && m.race !== '建築' && !seen[m.n]) { seen[m.n] = true; list.push(m); }
      });
    }
    list.sort(function (a, b) { return (a.lv || 0) - (b.lv || 0); });
    return list;
  }
  // 核心不發獎死亡守衛（須在 killMob 前判定：核心結算後地圖/state 已被改掉）：
  // 安塔瑞斯已通關再殺（核心提前 return 不發獎）、軍王之室小怪（核心 _kbNoReward）。
   function coreNoReward(mob) {
   try {
   if (!mob) return false;
   if (mob.noReward || mob._pvpDuelFoe || mob.siegeEnemy || mob.siegeV2 || mob._siegePlayer) return true; // 🚫 決鬥/攻城守軍零獎勵：外掛掉落/進度不發
   var map = (typeof mapState !== 'undefined' && mapState) ? mapState.current : null;
   if (map && typeof KING_ROOMS !== 'undefined' && KING_ROOMS[map] && !mob.boss) return true;
   var name = mob._afkOrigName || mob.n;
   if (map === 'antharas_lair' && name === '被侵蝕的瘋狂安塔瑞斯' &&
   typeof state !== 'undefined' && state && state.antharas) {
   if (typeof antharasPartyUsedToday === 'function') return antharasPartyUsedToday().length > 0;
   if (typeof antharasDayKey === 'function' && typeof player !== 'undefined' && player) {
   return Number(player.antharasClearDay) === antharasDayKey();
   }
   return true; // 最終頭目但查不到通關狀態：保守不掉外掛獎勵
   }
   } catch (e) { return true; }
   return false;
   }
  // 擊殺記錄
  if (typeof killMob === 'function' && !killMob._afkMobDex) {
    var origKill = killMob;
    var wrappedKill = function (idx, opts) {
      var m = null;
      try { m = (typeof mapState !== 'undefined' && mapState.mobs) ? mapState.mobs[idx] : null; } catch (e) {}
      var wasDead = !m || !!m._dead;
      var noReward = coreNoReward(m);
      var r = origKill(idx, opts);
      try {
        // 只記真的擊殺的真實物種:煉獄衍生怪(_infernoNoReward)不計;改名怪以原名計
        // (_afkOrigName),無原名且不在 DB.mobs 的名字(世界王・/支配的/PVP 卡名)不計。
        var _dexName = m && (m._afkOrigName || m.n);
        if (m && !wasDead && m._dead && !noReward && !m._infernoReviveAt && _dexName && player && player.cls && m.race !== '建築' &&
            !m._infernoNoReward && mobNames()[_dexName]) {
          var d = dex();
          var before = bonus();
          d[_dexName] = (d[_dexName] || 0) + 1;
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
