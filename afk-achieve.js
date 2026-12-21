/* ============================================================================
* afk-achieve.js — 成就稱號系統：里程碑成就給成就點數，點數換永久加成與稱號。
* 每 20 點：傷害/命中 +1（上限 +8）；每 10 點：HP +1%（上限 +15%）。
* 入口：席琳神殿 NPC 賽拉。計數存 player.afkAch，領取存
* player.afkAchClaimed；達成時即時提示，獎勵需回 NPC 領取才計點。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return true; } // 永久生效，不設開關

function ctr() {
if (!player.afkAch) player.afkAch = { kills: 0, boss: 0, elite: 0};
return player.afkAch;
}
function maxEnh() {
var m = 0;
try {
Object.values(player.eq || {}).forEach(function (e) { if (e) m = Math.max(m, Number(e.en) || 0);});
(player.inv || []).forEach(function (i) { m = Math.max(m, Number(i.en) || 0);});
} catch (e) {}
return m;
}

var ACHS = [
{ id: 'lv30', label: '等級達到 30', pts: 10, val: function () { return player.lv || 1;}, need: 30},
{ id: 'lv50', label: '等級達到 50', pts: 10, val: function () { return player.lv || 1;}, need: 50},
{ id: 'lv70', label: '等級達到 70', pts: 15, val: function () { return player.lv || 1;}, need: 70},
{ id: 'lv90', label: '等級達到 90', pts: 20, val: function () { return player.lv || 1;}, need: 90},
{ id: 'lv100', label: '等級達到 100', pts: 30, val: function () { return player.lv || 1;}, need: 100},
{ id: 'rb1', label: '完成第 1 次轉生', pts: 20, val: function () { return player.rebirth || 0;}, need: 1},
{ id: 'rb3', label: '完成第 3 次轉生', pts: 25, val: function () { return player.rebirth || 0;}, need: 3},
{ id: 'rb5', label: '完成第 5 次轉生', pts: 30, val: function () { return player.rebirth || 0;}, need: 5},
{ id: 'rb10', label: '完成第 10 次轉生（超越者）', pts: 50, val: function () { return player.rebirth || 0;}, need: 10},
{ id: 'k1k', label: '累計討伐 1,000 隻魔物', pts: 10, val: function () { return ctr().kills;}, need: 1000},
{ id: 'k10k', label: '累計討伐 10,000 隻魔物', pts: 15, val: function () { return ctr().kills;}, need: 10000},
{ id: 'k50k', label: '累計討伐 50,000 隻魔物', pts: 25, val: function () { return ctr().kills;}, need: 50000},
{ id: 'k200k', label: '累計討伐 200,000 隻魔物', pts: 40, val: function () { return ctr().kills;}, need: 200000},
{ id: 'b10', label: '討伐頭目 10 隻', pts: 10, val: function () { return ctr().boss;}, need: 10},
{ id: 'b100', label: '討伐頭目 100 隻', pts: 20, val: function () { return ctr().boss;}, need: 100},
{ id: 'b500', label: '討伐頭目 500 隻', pts: 35, val: function () { return ctr().boss;}, need: 500},
{ id: 'e1', label: '討伐第 1 隻菁英變異怪', pts: 10, val: function () { return ctr().elite;}, need: 1},
{ id: 'e20', label: '討伐菁英變異怪 20 隻', pts: 15, val: function () { return ctr().elite;}, need: 20},
{ id: 'e100', label: '討伐菁英變異怪 100 隻', pts: 30, val: function () { return ctr().elite;}, need: 100},
{ id: 't10', label: '無盡試煉塔抵達 10 層', pts: 15, val: function () { return player.afkTowerBest || 0;}, need: 10},
{ id: 't25', label: '無盡試煉塔抵達 25 層', pts: 25, val: function () { return player.afkTowerBest || 0;}, need: 25},
{ id: 't50', label: '無盡試煉塔抵達 50 層', pts: 40, val: function () { return player.afkTowerBest || 0;}, need: 50},
{ id: 'q10', label: '完成懸賞委託 10 件', pts: 10, val: function () { return (player.afkBounty && player.afkBounty.totalDone) || 0;}, need: 10},
{ id: 'q50', label: '完成懸賞委託 50 件', pts: 20, val: function () { return (player.afkBounty && player.afkBounty.totalDone) || 0;}, need: 50},
{ id: 'enh10', label: '持有 +10 以上裝備', pts: 10, val: maxEnh, need: 10},
{ id: 'enh15', label: '持有 +15 以上裝備', pts: 20, val: maxEnh, need: 15},
{ id: 'enh20', label: '持有 +20 裝備', pts: 40, val: maxEnh, need: 20},
{ id: 'g1m', label: '持有金幣 100 萬', pts: 10, val: function () { return player.gold || 0;}, need: 1000000},
{ id: 'g10m', label: '持有金幣 1,000 萬', pts: 20, val: function () { return player.gold || 0;}, need: 10000000},
{ id: 'g100m', label: '持有金幣 1 億', pts: 35, val: function () { return player.gold || 0;}, need: 100000000}
];

function points() {
var claimed = player.afkAchClaimed || {};
return ACHS.reduce(function (s, a) { return s + (claimed[a.id]? a.pts: 0);}, 0);
}
function title(pts) {
if (pts >= 400) return '神話';
if (pts >= 250) return '傳說';
if (pts >= 150) return '千錘百鍊';
if (pts >= 80) return '百戰';
if (pts >= 30) return '初露鋒芒';
return '無名冒險者';
}
function bonuses() {
var pts = points();
return { pts: pts, dmgHit: Math.min(8, Math.floor(pts / 20)), hpPct: Math.min(15, Math.floor(pts / 10))};
}

function addNpc() {
try {
var town = DB.towns && DB.towns.town_sherine;
if (!town ||!Array.isArray(town.npcs)) return;
if (!town.npcs.some(function (n) { return n.id === 'npc_achieve';})) {
town.npcs.push({ id: 'npc_achieve', n: '賽拉', title: '成就紀錄', type: 'achieve', d: '記錄冒險者功績的書記官賽拉。達成里程碑可在此領取成就點數與稱號。'});
}
if (typeof TOWN_NPC_POS_OVERRIDE!== 'undefined') {
var ov = TOWN_NPC_POS_OVERRIDE.town_sherine || (TOWN_NPC_POS_OVERRIDE.town_sherine = {});
ov.npc_achieve = [54, 88];
}
} catch (e) {}
}

function npcHTML() {
var claimed = player.afkAchClaimed || {};
var b = bonuses();
var rows = ACHS.map(function (a) {
var v = 0; try { v = a.val();} catch (e) {}
var done = v >= a.need;
var btn = claimed[a.id]? '<span class="text-slate-500">已領取</span>'
: done? '<button type="button" class="btn" onclick="window.__afkAchClaim(\'' + a.id + '\')">領取 ' + a.pts + ' 點</button>'
: '<span class="text-slate-400">' + Math.min(v, a.need).toLocaleString() + '/' + a.need.toLocaleString() + '</span>';
return '<div style="display:flex;justify-content:space-between;align-items:center;gap:.5em;padding:.3em 0;border-bottom:1px solid #1e293b">' +
'<span>' + (done? '🏆 ': '') + a.label + ' <span class="text-slate-500">(' + a.pts + ' 點)</span></span>' + btn + '</div>';
}).join('');
return '<div style="padding:.5em;line-height:1.7">' +
'<p class="text-slate-300">「你的功績，我都記在這本冊子裡。」</p>' +
'<p>稱號：<b class="text-yellow-300">\u3010' + title(b.pts) + '\u3011</b>・成就點數 <b>' + b.pts + '</b>（傷害/命中 +' + b.dmgHit + '、HP +' + b.hpPct + '%）</p>' +
'<p class="text-slate-400">每 20 點傷害/命中 +1（上限 +8）；每 10 點 HP +1%（上限 +15%）。稱號：30 初露鋒芒／80 百戰／150 千錘百鍊／250 傳說／400 神話。</p>' +
rows + '</div>';
}

window.__afkAchClaim = function (id) {
if (!enabled() ||!player) return;
var a = ACHS.find(function (x) { return x.id === id;});
if (!a) return;
if (!player.afkAchClaimed) player.afkAchClaimed = {};
if (player.afkAchClaimed[id]) return;
var v = 0; try { v = a.val();} catch (e) {}
if (v < a.need) return;
player.afkAchClaimed[id] = true;
var b = bonuses();
logSys('<span class="text-yellow-300 font-bold">🏆 成就達成：' + a.label + '（+' + a.pts + ' 點，累計 ' + b.pts + ' 點，稱號\u3010' + title(b.pts) + '\u3011）</span>');
if (typeof calcStats === 'function') calcStats();
if (typeof saveGame === 'function') saveGame();
var el = document.getElementById('interaction-content');
if (el) el.innerHTML = npcHTML();
};

var notified = {};
function checkNotify() {
if (!player ||!player.cls) return;
var claimed = player.afkAchClaimed || {};
ACHS.forEach(function (a) {
if (claimed[a.id] || notified[a.id]) return;
var v = 0; try { v = a.val();} catch (e) {}
if (v >= a.need) {
notified[a.id] = true;
logSys('<span class="text-yellow-300">🏆 成就可領取：' + a.label + '（' + a.pts + ' 點），回席琳神殿找賽拉。</span>');
}
});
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
function init() {
addNpc();
if (typeof window.killMob === 'function' &&!window.killMob.__afkAchieve) {
var origKill = window.killMob;
window.killMob = function (idx) {
var mob = null, wasDead = true;
try { mob = mapState.mobs[idx]; wasDead =!mob ||!!mob._dead;} catch (e) {}
var noReward = coreNoReward(mob);
var r = origKill.apply(this, arguments);
try {
if (enabled() && mob &&!wasDead && mob._dead && !noReward && !mob._infernoReviveAt &&!mob._infernoNoReward &&
mob.race!== '建築' && mob.race!== '寶箱' && player && player.cls) {
var c = ctr();
c.kills++;
if (mob.boss) c.boss++;
if (mob._afkElite) c.elite++;
checkNotify();
}
} catch (e) {}
return r;
};
window.killMob.__afkAchieve = true;
}
if (typeof window.calcStats === 'function' &&!window.calcStats.__afkAchieve) {
var origCalc = window.calcStats;
window.calcStats = function () {
var r = origCalc.apply(this, arguments);
try {
if (enabled() && player && player.d && player.cls) {
var b = bonuses();
if (b.dmgHit > 0) {
player.d.extraDmg = (player.d.extraDmg || 0) + b.dmgHit;
player.d.extraHit = (player.d.extraHit || 0) + b.dmgHit;
}
if (b.hpPct > 0) {
player.mhp = Math.floor(player.mhp * (1 + b.hpPct / 100));
if (player.hp > player.mhp) player.hp = player.mhp;
}
}
} catch (e) {}
return r;
};
window.calcStats.__afkAchieve = true;
}
if (typeof window.interactNPC === 'function' &&!window.interactNPC.__afkAchieve) {
var origInteract = window.interactNPC;
window.interactNPC = function (npcId, townId) {
var r = origInteract.apply(this, arguments);
try {
if (npcId === 'npc_achieve' && enabled()) {
var el = document.getElementById('interaction-content');
if (el) el.innerHTML = npcHTML();
}
} catch (e) {}
return r;
};
window.interactNPC.__afkAchieve = true;
}
console.log('[AFK-achieve] hooks OK — 成就稱號系統，入口席琳神殿賽拉。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
