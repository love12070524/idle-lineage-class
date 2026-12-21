/* ============================================================================
* afk-arena.js — 競技場連戰：連續討伐 10 隻頭目（依玩家等級帶抽模板、逐輪強化），
* 計時挑戰；全通關獎勵 500 惡搞幣＋稱號「競技場王者」（名字旁顯示）。
* 入口：地圖區域列「🏟 競技場」。死亡或離開地圖即結束。沿用核心出怪/戰鬥流程。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return true;} // 永久生效，不設開關

var ARENA_MAP = 'afk_arena';
var ROUNDS = 10, REWARD = 500;
var bossPool = null;

function coins() {
try {
if (typeof pandoraGetSharedDiamonds === 'function') return pandoraGetSharedDiamonds() || 0;
var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
if (!raw) return 0;
var un = (typeof _saveUnwrap === 'function') ? _saveUnwrap(raw) : raw;
var txt = (un && typeof un === 'object') ? un.payload : un;
return (JSON.parse(txt) || {}).diamonds || 0;
} catch (e) { return 0; }
}
function addCoins(n) {
try {
if (typeof pandoraAdjustSharedDiamonds === 'function') {
var r = pandoraAdjustSharedDiamonds(n);
return !!(r && r.ok);
}
var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
var un = raw ? ((typeof _saveUnwrap === 'function') ? _saveUnwrap(raw) : raw) : null;
var txt = (un && typeof un === 'object') ? un.payload : un;
var st = txt ? JSON.parse(txt) : { diamonds: 0 };
st.diamonds = (st.diamonds || 0) + n;
if (st.diamonds < 0) return false;
if (typeof _lzSet === 'function') _lzSet('fb5_pandora_relic_market_v1', typeof _saveWrap === 'function' ? _saveWrap(JSON.stringify(st)) : JSON.stringify(st));
return true;
} catch (e) { return false; }
}

function buildPool() {
if (bossPool) return bossPool;
bossPool = [];
try {
Object.keys(DB.mobs).forEach(function (id) {
var m = DB.mobs[id];
if (!m ||!m.boss ||!m.n || (m.hp || 0) <= 0 || (m.exp || 0) <= 0) return;
if (m.trollPlayer || m.siegeEnemy || m.pledgeEnemy || m.transformTo) return;
if (['建築', '寶箱', '玩家', '血盟'].indexOf(m.race) >= 0) return;
bossPool.push(m);
});
} catch (e) {}
return bossPool;
}
function pickBoss(round) {
var pool = buildPool();
if (!pool.length) return null;
var lv = (player && player.lv) || 1;
var band = pool.filter(function (m) { return m.lv >= lv - 12 && m.lv <= lv + 8;});
if (!band.length) band = pool.slice().sort(function (a, b) { return Math.abs(a.lv - lv) - Math.abs(b.lv - lv);}).slice(0, 12);
return band[Math.floor(Math.random() * band.length)];
}
function makeArenaMob(round) {
var base = pickBoss(round);
if (!base) return null;
var mob = Object.assign({}, base);
mob._afkOrigName = base.n;
mob.n = '' + base.n;
mob._afkArena = round;
var mult = 1 + (round - 1) * 0.12;
mob.hp = Math.max(1, Math.floor(base.hp * mult));
mob.curHp = mob.hp;
if (Array.isArray(base.dmg)) mob.dmg = [Math.max(1, Math.floor(base.dmg[0] * mult)), Math.max(1, Math.floor(base.dmg[1] * mult))];
mob.beh = '主動';
mob._dead = false;
if (typeof uid === 'function') mob.uid = uid();
if (typeof newMobStatus === 'function') mob.st = newMobStatus();
mob._bornMs = Date.now();
mob._born = mob._born || 1;
mob._magCd = {};
return mob;
}
function inArena() {
return!!(enabled() && player && player.afkArena && typeof mapState!== 'undefined' && mapState.current === ARENA_MAP);
}
function elapsed() { return player.afkArena? Math.floor((Date.now() - player.afkArena.startTs) / 1000): 0;}
function fmtTime(s) { return Math.floor(s / 60) + ' 分 ' + (s % 60) + ' 秒';}

function endRun(reason, won) {
if (!player ||!player.afkArena) return;
var t = elapsed();
player.afkArena = null;
if (won) {
addCoins(REWARD);
player.afkArenaTitle = true;
if (!player.afkArenaBest || t < player.afkArenaBest) player.afkArenaBest = t;
logSys('<span class="text-yellow-300 font-bold">🏟 競技場 10 連戰全通關！用時 ' + fmtTime(t) + '，惡搞幣 +' + REWARD + '，獲得稱號！</span>');
} else {
logSys('<span class="text-amber-300 font-bold">🏟 競技場挑戰結束（' + reason + '），用時 ' + fmtTime(t) + '。</span>');
}
if (typeof saveGame === 'function') saveGame();
ensureTitle();
}
function respawnAll() {
if (typeof mapState!== 'undefined' && mapState.mobs && typeof spawnMob === 'function') {
for (var i = 0; i < mapState.mobs.length; i++) spawnMob(i);
}
}

window.__afkArenaEnter = function () {
if (!enabled() ||!player ||!player.cls || player.dead) return;
if (!player.afkArena) player.afkArena = { round: 1, kills: 0, startTs: Date.now()};
try {
if (typeof setMapSelectors === 'function') setMapSelectors(ARENA_MAP);
if (typeof changeMap === 'function') changeMap(true);
respawnAll();
logSys('<span class="text-amber-300 font-bold">🏟 競技場開戰！連續討伐 ' + ROUNDS + ' 隻頭目，第 1 隻登場。</span>');
if (typeof saveGame === 'function') saveGame();
} catch (e) { logSys('<span class="text-red-400">進入競技場失敗。</span>');}
};
window.__afkArenaState = function () { return player? player.afkArena: null;};

function ensureTitle() {
try {
if (!player ||!player.afkArenaTitle) return;
var nameRow = document.getElementById('afk-oh-name');
if (!nameRow) return;
var el = document.getElementById('afk-arena-title');
if (!el) {
el = document.createElement('span');
el.id = 'afk-arena-title';
el.style.cssText = 'line-height:1.15;color:#f59e0b;font-size:8px;font-weight:900;letter-spacing:0;white-space:nowrap';
nameRow.insertBefore(el, nameRow.firstChild);
}
el.textContent = '競技場王者';
} catch (e) {}
}

function addEntrance() {
try {
if (typeof SPECIAL_AREA_BG!== 'undefined') SPECIAL_AREA_BG[ARENA_MAP] = 'assets/area/1920x1080/決鬥競技場.jpg';   // 🏟 競技場背景借決鬥競技場圖
if (typeof DB!== 'undefined' && DB.maps &&!DB.maps[ARENA_MAP]) {
DB.maps[ARENA_MAP] = buildPool().map(function (m) { return Object.keys(DB.mobs).find(function (id) { return DB.mobs[id] === m;});}).filter(Boolean);
}
if (typeof MAP_CATEGORIES!== 'undefined' && Array.isArray(MAP_CATEGORIES.special) &&
!MAP_CATEGORIES.special.some(function (m) { return m.v === ARENA_MAP;})) {
MAP_CATEGORIES.special.push({ v: ARENA_MAP, t: '🏟 競技場', c: '#f59e0b'});
}
if (typeof MAP_REGIONS!== 'undefined' &&!MAP_REGIONS.some(function (r) { return r.key === 'afk_arena_region';})) {
MAP_REGIONS.push({ key: 'afk_arena_region', label: '競技場', maps: [{ v: ARENA_MAP, t: '🏟 競技場'}]});
}
} catch (e) {}
}

function init() {
addEntrance();
setInterval(ensureTitle, 1500);
if (typeof window.spawnMob === 'function' &&!window.spawnMob.__afkArena) {
var origSpawn = window.spawnMob;
window.spawnMob = function (idx) {
var r = origSpawn.apply(this, arguments);
try {
if (inArena() && mapState.mobs) {
if (idx!== 1) mapState.mobs[idx] = null;
else {
var mob = makeArenaMob(player.afkArena.round || 1);
if (mob) mapState.mobs[idx] = mob;
}
if (typeof renderMobs === 'function') renderMobs();
}
} catch (e) {}
return r;
};
window.spawnMob.__afkArena = true;
}
if (typeof window.killMob === 'function' &&!window.killMob.__afkArena) {
var origKill = window.killMob;
window.killMob = function (idx) {
var mob = null, wasDead = true;
try { mob = mapState.mobs[idx]; wasDead =!mob ||!!mob._dead;} catch (e) {}
var isArenaMob =!!(mob && mob._afkArena &&!wasDead);
if (mob && mob._afkOrigName) mob.n = mob._afkOrigName;
var r = origKill.apply(this, arguments);
try {
if (inArena() && isArenaMob && mob._dead) {
player.afkArena.kills++;
if (player.afkArena.kills >= ROUNDS) {
endRun('全通關', true);
try {
if (typeof setMapSelectors === 'function') setMapSelectors('town_sherine');
if (typeof changeMap === 'function') changeMap(true);
} catch (e) {}
} else {
player.afkArena.round = player.afkArena.kills + 1;
logSys('<span class="text-slate-300">🏟 競技場進度 ' + player.afkArena.kills + '/' + ROUNDS + '（用時 ' + fmtTime(elapsed()) + '），下一隻頭目登場。</span>');
respawnAll();
}
if (typeof saveGame === 'function') saveGame();
}
} catch (e) {}
return r;
};
window.killMob.__afkArena = true;
}
if (typeof window.changeMap === 'function' &&!window.changeMap.__afkArena) {
var origChange = window.changeMap;
window.changeMap = function () {
try {
var sel = document.getElementById('map-select');
if (enabled() && sel && sel.value === ARENA_MAP &&!(player && player.afkArena)) {
window.__afkArenaEnter();
return;
}
} catch (e) {}
var r = origChange.apply(this, arguments);
try {
if (enabled() && player && player.afkArena && typeof mapState!== 'undefined' && mapState.current!== ARENA_MAP) {
endRun('離開競技場', false);
}
} catch (e) {}
return r;
};
window.changeMap.__afkArena = true;
}
setInterval(function () {
try { if (enabled() && player && player.afkArena && player.dead) endRun('陣亡', false);} catch (e) {}
}, 1000);
console.log('[AFK-arena] hooks OK — 競技場連戰，入口地圖區域列。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
