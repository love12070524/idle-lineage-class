/* afk-castles.js — 開放亞丁/奇岩/妖魔堡/侏儒城攻城 + 統一城堡加成
 * 四城照肯特舊制流程（攻破城門→守護塔，30分、無冷卻），數值遞增：
 * 妖魔堡×1.5、侏儒城×2、奇岩城×2.5、亞丁城×3.5（城門/守護塔 HP 與減傷）。
 * 統一城堡：曾佔領全部七城（肯特/風木/海音/妖魔堡/侏儒/奇岩/亞丁）永久加成：
 * 全屬性+10、HP上限+1000、MP上限+500、AC-20、MR+50、ER+30、減傷+20、
 * 近/遠/魔法傷害+30、命中+30、爆擊率+10%、爆擊傷害+50%、攻速+20%、
 * 全屬性抗性+30、HP恢復+30、MP恢復+20。進度存 player.afkConquered + localStorage。 */
(function () {
  'use strict';
  var CITIES = [
    { id:'orc_fortress', name:'妖魔堡', mult:1.5, drAdd:5 },
    { id:'dwarf_castle', name:'侏儒城', mult:2, drAdd:10 },
    { id:'giran', name:'奇岩城', mult:2.5, drAdd:15 },
    { id:'aden', name:'亞丁城', mult:3.5, drAdd:25 }
  ];
  var ALL = ['kent','windwood','heine','orc_fortress','dwarf_castle','giran','aden'];
  var NAMES = { kent:'肯特城', windwood:'風木城', heine:'海音城', orc_fortress:'妖魔堡', dwarf_castle:'侏儒城', giran:'奇岩城', aden:'亞丁城' };
  var BONUS_TEXT = '全屬性+10、HP上限+1000、MP上限+500、AC-20、MR+50、ER+30、減傷+20、近/遠/魔法傷害+30、命中+30、爆擊率+10%、爆擊傷害+50%、攻速+20%、全屬性抗性+30、HP恢復+30、MP恢復+20';

  function conquered() {
    var set = {};
    try { (JSON.parse(localStorage.getItem('afkConqueredCastles') || '[]') || []).forEach(function (c) { set[c] = 1; }); } catch (e) {}
    if (typeof player !== 'undefined' && player) {
      (player.afkConquered || []).forEach(function (c) { set[c] = 1; });
      var held = (typeof clanGetCastleCity === 'function') ? clanGetCastleCity(player) : null;
      if (held) set[held] = 1;
    }
    return Object.keys(set).filter(function (c) { return ALL.indexOf(c) >= 0; });
  }
  function unified() { return conquered().length >= ALL.length; }
  function record(city) {
    if (ALL.indexOf(city) < 0) return;
    var list = conquered();
    if (list.indexOf(city) < 0) list.push(city);
    try { localStorage.setItem('afkConqueredCastles', JSON.stringify(list)); } catch (e) {}
    if (typeof player !== 'undefined' && player) player.afkConquered = list;
    if (typeof logSys === 'function') {
      logSys('<span class="text-amber-200 font-bold">城堡征服進度 ' + list.length + '/7</span>（' + list.map(function (c) { return NAMES[c]; }).join('、') + '）');
      if (list.length >= ALL.length) logSys('<span class="text-yellow-300 font-bold">統一城堡達成！</span>永久加成：' + BONUS_TEXT);
    }
    if (typeof calcStats === 'function') calcStats();
  }

  function register() {
    if (typeof DB === 'undefined' || typeof SIEGE_CITY === 'undefined') return false;
    CITIES.forEach(function (c) {
      if (typeof CLAN_CASTLE_NAMES !== 'undefined') CLAN_CASTLE_NAMES[c.id] = c.name;
      var outer = c.id + '_outer', inner = c.id + '_inner', castle = 'town_' + c.id + '_castle';
      SIEGE_CITY[c.id] = { key:c.id, name:c.name, outer:outer, outerName:c.name + '外門區', inner:inner, innerName:c.name + '內城', castle:castle, castleName:c.name, gate:c.name + '城門', tower:c.name + '守護塔' };
      if (typeof SIEGE_OUTER_INNER !== 'undefined' && SIEGE_OUTER_INNER.indexOf(outer) < 0) SIEGE_OUTER_INNER.push(outer, inner);
      if (typeof SIEGE_CASTLES !== 'undefined' && SIEGE_CASTLES.indexOf(castle) < 0) SIEGE_CASTLES.push(castle);
      var gateId = 'siege_gate_' + c.id, towerId = 'siege_tower_' + c.id;
      DB.mobs[gateId] = { hard:true, n:c.name + '城門', img:'assets/anim/肯特城門/idle_0.png', lv:1, s:'L', beh:'被動', race:'建築', siegeEnemy:true, noAttack:true, e:'none', boss:true, hp:Math.round(10000 * c.mult), ac:10, mr:0, dr:20 + c.drAdd, exp:0, goldMin:0, goldMax:0, atkSpd:2, dmg:[0,0], db:0, hit:0, siege:{ fixed:true, hpPerLv:Math.round(300 * c.mult), ac:10, mr:0, dr:20 + c.drAdd } };
      DB.mobs[towerId] = { hard:true, n:c.name + '守護塔', img:'assets/anim/肯特守護塔/idle_0.png', lv:1, s:'L', beh:'被動', race:'建築', siegeEnemy:true, noAttack:true, e:'none', boss:true, hp:Math.round(15000 * c.mult), ac:10, mr:0, dr:10 + c.drAdd, exp:0, goldMin:0, goldMax:0, atkSpd:2, dmg:[0,0], db:0, hit:0, siege:{ fixed:true, hpPerLv:Math.round(500 * c.mult), ac:10, mr:0, dr:10 + c.drAdd } };
      // 圖檔對照：四城城門/守護塔借肯特圖（登記動畫名單+alias，否則名稱查不到圖只剩破圖）
      if (typeof MOB_ANIM_NAMES !== 'undefined') { MOB_ANIM_NAMES.add(c.name + '城門'); MOB_ANIM_NAMES.add(c.name + '守護塔'); }
      if (typeof MOB_ANIM_ALIAS !== 'undefined') { MOB_ANIM_ALIAS[c.name + '城門'] = '肯特城門'; MOB_ANIM_ALIAS[c.name + '守護塔'] = '肯特守護塔'; }
      if (typeof MOB_ANIM_BAKED_SHADOW !== 'undefined') MOB_ANIM_BAKED_SHADOW.add(c.name + '城門');
      if (typeof SIEGE_BUILD_POS !== 'undefined') { SIEGE_BUILD_POS[c.name + '城門'] = { left:40, top:33 }; SIEGE_BUILD_POS[c.name + '守護塔'] = { left:50, top:48 }; }
      DB.maps[outer] = [gateId];
      DB.maps[inner] = [towerId];
      if (!DB.towns[castle]) {
        var src = DB.towns.town_kent_castle;
        DB.towns[castle] = { n:c.name, npcs:(src ? src.npcs.filter(function (n) { return n.type !== 'castleguard'; }) : []) };
      }
      if (typeof SPECIAL_AREA_BG !== 'undefined') {
        SPECIAL_AREA_BG[outer] = 'assets/area/1920x1080/肯特外門區.jpg';
        SPECIAL_AREA_BG[inner] = 'assets/area/1920x1080/肯特內城.jpg';
      }
      if (typeof SiegeV2 !== 'undefined' && SiegeV2.castles) {
        var sc = SiegeV2.castles.find(function (x) { return x.id === c.id; });
        if (sc) { sc.enabled = true; sc.legacy = true; }
      }
    });
    if (typeof MAP_REGIONS !== 'undefined') {
      MAP_REGIONS.forEach(function (r) {
        if (r.key === 'giran') { r.castleCity = 'giran'; r.castleAt = 0; }
        if (r.key === 'aden') { r.castleCity = 'aden'; r.castleAt = 0; }
      });
      if (!MAP_REGIONS.some(function (r) { return r.key === 'orc_fortress'; }))
        MAP_REGIONS.push({ key:'orc_fortress', label:'妖魔堡', castleCity:'orc_fortress', castleAt:0, maps:[] });
      if (!MAP_REGIONS.some(function (r) { return r.key === 'dwarf_castle'; }))
        MAP_REGIONS.push({ key:'dwarf_castle', label:'侏儒城', castleCity:'dwarf_castle', castleAt:0, maps:[] });
    }
    return true;
  }
  register();

  // 統一加成：包裝 recomputeStats（暫加 base 全屬性+10，後加 flat）
  if (typeof window !== 'undefined' && typeof recomputeStats === 'function' && !window.__afkCastlesWrapped) {
    window.__afkCastlesWrapped = true;
    var _recompute = recomputeStats;
    window.recomputeStats = function () {
      if (!unified() || typeof player === 'undefined' || !player.base) return _recompute.apply(this, arguments);
      var STATS = ['str','dex','con','int','wis','cha'];
      STATS.forEach(function (k) { player.base[k] = (player.base[k] || 0) + 10; });
      var r;
      try { r = _recompute.apply(this, arguments); }
      finally { STATS.forEach(function (k) { player.base[k] -= 10; }); }
      var d = player.d;
      player.mhp += 1000; player.mmp += 500;
      d.ac -= 20; d.mr += 50; d.er += 30; d.dr += 20;
      d.meleeDmg += 30; d.rangedDmg += 30; d.magicDmg += 30;
      d.meleeHit += 30; d.rangedHit += 30; d.magicHit += 30;
      d.meleeCrit += 10; d.rangedCrit += 10; d.magicCrit += 10;
      d.meleeCritDmg += 50; d.rangedCritDmg += 50; d.magicCritDmg += 50;
      d.atkSpdPct = (d.atkSpdPct || 0) + 20; if (d.aspd) d.aspd = d.aspd / 1.2;
      d.resFire += 30; d.resWater += 30; d.resEarth += 30; d.resWind += 30; d.resNone = (d.resNone || 0) + 30;
      d.hpR = (d.hpR || 0) + 30; d.mpR = (d.mpR || 0) + 20;
      return r;
    };
    // 攻速管線在 recompute 內已算完，atkSpdPct 後加需同步間隔倍率欄位（若有）
    var _calc = (typeof calcStats === 'function') ? calcStats : null;
    if (_calc) window.calcStats = function () { return _calc.apply(this, arguments); };
  }

  // 記錄征服：包裝 endSiege
  if (typeof window !== 'undefined' && typeof endSiege === 'function' && !window.__afkCastlesEndWrapped) {
    window.__afkCastlesEndWrapped = true;
    var _end = endSiege;
    window.endSiege = function (result) {
      var city = (typeof player !== 'undefined' && player.siege) ? player.siege.city : null;
      var r = _end.apply(this, arguments);
      if (result === 'win' && city) record(city);
      return r;
    };
  }

  window.afkCastles = { cities:CITIES, all:ALL, conquered:conquered, unified:unified, bonusText:BONUS_TEXT, record:record };
})();
