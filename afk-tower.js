/* ============================================================================
* afk-tower.js — 無盡試煉塔：借用新兵修練場地圖做實例化爬塔。
* 每層討伐 5 隻（每 10 層為頭目層，討伐 1 隻頭目），怪物依層數選模板並強化；
* 每過一層回復 20% HP/MP，每 10 層獎勵卷軸＋金幣。離開地圖或死亡即結束，
* 最高層數存 player.afkTowerBest。入口：地圖區域列——地區選「席琳神殿」、地圖選「🗼 無盡試煉塔」即進入（不設 NPC）。
* 掉落表以怪物名稱查表，結算 killMob 前還原原名（同 afk-elite）。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return!window.AFK_TOGGLES || AFK_TOGGLES.enabled('tower');}
if (window.AFK_TOGGLES) AFK_TOGGLES.register({
id: 'tower', name: '無盡試煉塔', def: true, group: '遊戲玩法',
desc: '一層層往上打的無盡挑戰，每10層頭目與獎勵，記錄最高層。入口：地圖區域列（席琳神殿地區）'
});

var TOWER_MAP = 'training';
var SCROLLS = ['scroll_relic_weapon', 'scroll_relic_armor', 'scroll_relic_acc', 'scroll_anc_weapon'];
var pools = null;

function buildPools() {
if (pools) return pools;
pools = { normal: [], boss: []};
try {
Object.keys(DB.mobs).forEach(function (id) {
var m = DB.mobs[id];
if (!m ||!m.n || (m.hp || 0) <= 0 || (m.exp || 0) <= 0) return;
if (m.trollPlayer || m.siegeEnemy || m.pledgeEnemy || m.transformTo) return;
if (['建築', '寶箱', '玩家', '血盟'].indexOf(m.race) >= 0) return;
(m.boss? pools.boss: pools.normal).push(m);
});
} catch (e) {}
return pools;
}

function pickTemplate(floor, boss) {
var p = buildPools();
var list = boss? p.boss: p.normal;
if (!list.length) list = p.normal;
if (!list.length) return null;
var targetLv = Math.min(95, 3 + floor * 2);
var band = list.filter(function (m) { return m.lv >= targetLv - 10 && m.lv <= targetLv + 6;});
if (!band.length) band = list.filter(function (m) { return m.lv >= targetLv - 25 && m.lv <= targetLv + 15;});
if (!band.length) band = list.slice().sort(function (a, b) { return Math.abs(a.lv - targetLv) - Math.abs(b.lv - targetLv); }).slice(0, 10);
return band[Math.floor(Math.random() * band.length)];
}

function makeTowerMob(floor, boss) {
var base = pickTemplate(floor, boss);
if (!base) return null;
var mob = Object.assign({}, base);
mob._afkOrigName = base.n;
mob.n = '\u3010試煉塔 ' + floor + ' 層\u3011' + base.n;
mob._afkTower = floor;
var hpMult = (1 + floor * 0.18) * (boss? 2.5: 1);
var dmgMult = (1 + floor * 0.07) * (boss? 1.4: 1);
mob.hp = Math.max(1, Math.floor(base.hp * hpMult));
mob.curHp = mob.hp;
if (Array.isArray(base.dmg)) mob.dmg = [Math.max(1, Math.floor(base.dmg[0] * dmgMult)), Math.max(1, Math.floor(base.dmg[1] * dmgMult))];
mob.ac = (base.ac || 0) - Math.floor(floor / 5);
mob.hit = (base.hit || 0) + Math.floor(floor / 3);
mob.exp = Math.floor((base.exp || 0) * (2 + floor * 0.15));
mob.beh = '主動';
mob._dead = false;
if (typeof uid === 'function') mob.uid = uid();
if (typeof newMobStatus === 'function') mob.st = newMobStatus();
mob._bornMs = Date.now();
return mob;
}

function inTower() {
return!!(enabled() && player && player.afkTower && typeof mapState!== 'undefined' && mapState.current === TOWER_MAP);
}
function needFor(floor) { return floor % 10 === 0? 1: 5;}

function endRun(reason) {
if (!player ||!player.afkTower) return;
var floor = player.afkTower.floor || 1;
player.afkTowerBest = Math.max(player.afkTowerBest || 0, floor);
player.afkTower = null;
logSys('<span class="text-amber-300 font-bold">🗼 無盡試煉塔挑戰結束（' + reason + '），抵達 ' + floor + ' 層，歷史最高 ' + player.afkTowerBest + ' 層。</span>');
if (typeof saveGame === 'function') saveGame();
}

function shrineHTML() {
var best = (player && player.afkTowerBest) || 0;
var cur = player && player.afkTower;
return '<section class="inf-shrine" style="margin-top:.6em">' +
'<div class="inf-row"><strong>🗼 無盡試煉塔</strong><b>最高 ' + best + ' 層</b></div>' +
'<p class="text-slate-300">塔沒有頂。爬得越高，獎勵越好——前提是你活著回來。</p>' +
'<p>每層討伐 <b>5</b> 隻魔物晉級（每 <b>10</b> 層為頭目層，討伐 1 隻頭目），魔物隨層數強化，經驗加倍成長。</p>' +
'<p>每過一層回復 <b>20%</b> HP/MP；每 10 層獎勵隨機卷軸＋金幣。離開塔或死亡即結束挑戰。</p>' +
(cur ? '<p>目前挑戰中：第 ' + cur.floor + ' 層（' + cur.kills + '/' + needFor(cur.floor) + '）</p>' : '') +
'<button type="button" class="btn inf-switch" onclick="window.__afkTowerEnter()">' + (cur ? '回到試煉塔（第 ' + cur.floor + ' 層）' : '進入無盡試煉塔') + '</button></section>';
}

window.__afkTowerEnter = function () {
if (!enabled() ||!player || player.dead) return;
if (!player.afkTower) player.afkTower = { floor: 1, kills: 0};
try {
if (typeof setMapSelectors === 'function') setMapSelectors(TOWER_MAP);
if (typeof changeMap === 'function') changeMap(true);
// 進塔後把場上怪全換成塔怪
if (typeof mapState!== 'undefined' && mapState.mobs && typeof spawnMob === 'function') {
for (var i = 0; i < mapState.mobs.length; i++) spawnMob(i);
}
logSys('<span class="text-amber-300 font-bold">🗼 進入無盡試煉塔第 ' + player.afkTower.floor + ' 層，討伐 ' + needFor(player.afkTower.floor) + ' 隻魔物晉級。</span>');
if (typeof saveGame === 'function') saveGame();
} catch (e) { logSys('<span class="text-red-400">進入試煉塔失敗。</span>');}
};

function advanceFloor() {
var t = player.afkTower;
var cleared = t.floor;
t.floor++;
t.kills = 0;
player.afkTowerBest = Math.max(player.afkTowerBest || 0, cleared);
if (player.mhp) player.hp = Math.min(player.mhp, (player.hp || 0) + Math.floor(player.mhp * 0.2));
if (player.mmp) player.mp = Math.min(player.mmp, (player.mp || 0) + Math.floor(player.mmp * 0.2));
logSys('<span class="text-amber-300 font-bold">🗼 試煉塔 ' + cleared + ' 層突破！回復 20% HP/MP，進入 ' + t.floor + ' 層' + (t.floor % 10 === 0? '（頭目層）': '') + '。</span>');
if (cleared % 10 === 0) {
var gold = Math.floor(20000 + cleared * cleared * 50);
player.gold = (player.gold || 0) + gold;
var scroll = SCROLLS[Math.floor(Math.random() * SCROLLS.length)];
if (typeof gainItem === 'function' && DB.items[scroll]) gainItem(scroll, 1);
logSys('<span class="text-yellow-300 font-bold">🗼 ' + cleared + ' 層獎勵：金幣 +' + gold.toLocaleString() + '、' + DB.items[scroll].n + ' ×1。</span>');
}
// 換上新層的怪
if (typeof mapState!== 'undefined' && mapState.mobs && typeof spawnMob === 'function') {
for (var i = 0; i < mapState.mobs.length; i++) spawnMob(i);
}
if (typeof saveGame === 'function') saveGame();
}

function addEntrance() {
try {
if (typeof MAP_CATEGORIES !== 'undefined' && Array.isArray(MAP_CATEGORIES.special) &&
!MAP_CATEGORIES.special.some(function (m) { return m.v === 'afk_tower'; })) {
MAP_CATEGORIES.special.push({ v: 'afk_tower', t: '🗼 無盡試煉塔', c: '#fbbf24' });
}
if (typeof MAP_REGIONS !== 'undefined') {
var region = MAP_REGIONS.find(function (r) { return r.key === 'sherine'; });
if (region && !region.maps.some(function (m) { return m.v === 'afk_tower'; })) {
region.maps.push({ v: 'afk_tower', t: '🗼 無盡試煉塔' });
}
}
} catch (e) {}
}

function init() {
addEntrance();
if (typeof window.spawnMob === 'function' &&!window.spawnMob.__afkTower) {
var origSpawn = window.spawnMob;
window.spawnMob = function (idx) {
var r = origSpawn.apply(this, arguments);
try {
if (inTower() && mapState.mobs) {
var floor = player.afkTower.floor || 1;
var bossFloor = floor % 10 === 0;
// 頭目層只有中央格（idx 1）是頭目，其餘格不生怪，避免圍毆
if (bossFloor && idx!== 1) { mapState.mobs[idx] = null;}
else {
var mob = makeTowerMob(floor, bossFloor);
if (mob) mapState.mobs[idx] = mob;
}
if (typeof renderMobs === 'function') renderMobs();
}
} catch (e) {}
return r;
};
window.spawnMob.__afkTower = true;
}
if (typeof window.killMob === 'function' &&!window.killMob.__afkTower) {
var origKill = window.killMob;
window.killMob = function (idx) {
var mob = null, wasDead = true;
try { mob = mapState.mobs[idx]; wasDead =!mob ||!!mob._dead;} catch (e) {}
var isTowerMob =!!(mob && mob._afkTower &&!wasDead);
if (mob && mob._afkOrigName) mob.n = mob._afkOrigName;
var r = origKill.apply(this, arguments);
try {
if (inTower() && isTowerMob && mob._dead) {
player.afkTower.kills++;
if (player.afkTower.kills >= needFor(player.afkTower.floor)) advanceFloor();
else logSys('<span class="text-slate-300">🗼 試煉塔 ' + player.afkTower.floor + ' 層進度 ' + player.afkTower.kills + '/' + needFor(player.afkTower.floor) + '</span>');
}
} catch (e) {}
return r;
};
window.killMob.__afkTower = true;
}
if (typeof window.changeMap === 'function' &&!window.changeMap.__afkTower) {
var origChange = window.changeMap;
window.changeMap = function () {
try {
var sel = document.getElementById('map-select');
if (enabled() && sel && sel.value === 'afk_tower') { window.__afkTowerEnter(); return; }
} catch (e) {}
var r = origChange.apply(this, arguments);
try {
if (enabled() && player && player.afkTower && typeof mapState!== 'undefined' && mapState.current!== TOWER_MAP) {
endRun('離開試煉塔');
}
} catch (e) {}
return r;
};
window.changeMap.__afkTower = true;
}
setInterval(function () {
try {
if (enabled() && player && player.afkTower && player.dead) endRun('陣亡');
} catch (e) {}
}, 1000);
console.log('[AFK-tower] hooks OK — 無盡試煉塔，入口地圖區域列。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
