/* ============================================================================
* afk-lava.js — 新地圖「熔岩地獄」（75 級開啟）：新怪 6 種（借既有火系怪物圖、
* 數值比照 75 級帶略強）＋新遺物 9 件（熔岩之心 HP+350／炎魔王冠 MP+180、
* 魔法傷害+5%／熔岩腰帶 掉寶率+10% 等）。入口：地圖選項「熔岩地獄」。
* 遺物掉落：熔岩怪 1%、熔岩魔王（頭目）10%；遺物同時進黑市/轉蛋遺物池。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return true;} // 永久生效，不設開關

var MAP_ID = 'afk_lava';
var REQ_LV = 75;
var RELICS = ['relic_lava_heart', 'relic_lava_crown', 'relic_lava_belt', 'relic_lava_sword', 'relic_lava_scale', 'relic_lava_earring', 'relic_lava_shield', 'relic_lava_boots', 'relic_lava_robe'];

// name, lv, hp, ac, mr, exp, gold[min,max], dmg[min,max], db, hit, imgBase(借圖), boss
var MOBS = [
{ id: 'afk_lv_lizard', n: '熔岩蜥蜴', lv: 75, hp: 5600, ac: -72, mr: 45, exp: 4300, gold: [400, 1200], dmg: [3, 95], db: 28, hit: 70, img: '火蜥蜴', race: '蜥蜴'},
{ id: 'afk_lv_warrior', n: '火焰戰魂', lv: 76, hp: 6400, ac: -76, mr: 35, exp: 4700, gold: [430, 1290], dmg: [3, 100], db: 29, hit: 72, img: '火焰戰士', race: '不死'},
{ id: 'afk_lv_archer', n: '烈焰弓手', lv: 77, hp: 5000, ac: -68, mr: 60, exp: 4800, gold: [450, 1350], dmg: [3, 98], db: 30, hit: 74, img: '火焰弓箭手', race: '人類'},
{ id: 'afk_lv_mage', n: '熔火法師', lv: 78, hp: 5400, ac: -70, mr: 70, exp: 5200, gold: [470, 1410], dmg: [3, 105], db: 31, hit: 76, img: '火焰之魔法師', race: '人類'},
{ id: 'afk_lv_beast', n: '熔岩巨獸', lv: 80, hp: 7000, ac: -78, mr: 55, exp: 5800, gold: [510, 1530], dmg: [3, 115], db: 33, hit: 79, img: '火焰烈炎獸', race: '野獸'},
{ id: 'afk_lv_king', n: '熔岩魔王', lv: 82, hp: 20000, ac: -86, mr: 95, exp: 12000, gold: [1100, 3300], dmg: [4, 140], db: 38, hit: 86, img: '火精靈王', race: '惡魔', boss: true}
];

function registerMobs() {
try {
MOBS.forEach(function (m) {
if (DB.mobs[m.id]) return;
DB.mobs[m.id] = {
n: m.n, lv: m.lv, s: 'L', beh: '主動', race: m.race, e: 'fire', boss:!!m.boss,
hp: m.hp, ac: m.ac, mr: m.mr, exp: m.exp, goldMin: m.gold[0], goldMax: m.gold[1],
atkSpd: 2, dmg: m.dmg, db: m.db, hit: m.hit,
img: 'assets/anim/' + m.img + '/idle_0.png'
};
// 借用既有怪的動畫資料夾（共用 alias）：自身名進動畫總閘＋影子名單，戰鬥才有圖
try {
if (typeof MOB_ANIM_NAMES!== 'undefined') MOB_ANIM_NAMES.add(m.n);
if (typeof MOB_ANIM_ALIAS!== 'undefined') MOB_ANIM_ALIAS[m.n] = m.img;
if (typeof MOB_ANIM_SPRITE_SHADOW!== 'undefined' && MOB_ANIM_SPRITE_SHADOW.has(m.img)) MOB_ANIM_SPRITE_SHADOW.add(m.n);
if (typeof MOB_ANIM_8DIR!== 'undefined' && MOB_ANIM_8DIR.has(m.img)) MOB_ANIM_8DIR.add(m.n);
} catch (e) {}
});
if (!DB.maps[MAP_ID]) DB.maps[MAP_ID] = MOBS.map(function (m) { return m.id;});
} catch (e) {}
}

function registerRelics() {
try {
var W = 'assets/icons/weapons/', A = 'assets/icons/armors/', C = 'assets/icons/accessories/';
var items = {
relic_lava_heart: { n: '熔岩之心', type: 'acc', slot: 'ring', relic: true, noEnhance: true, ac: 0, mhp: 350, img: C + '火靈戒指.png', req: 'all', d: '熔岩凝聚的心臟寶石，最大 HP +350。'},
relic_lava_crown: { n: '炎魔王冠', type: 'arm', slot: 'helm', relic: true, noEnhance: true, ac: 7, mr: 25, mmp: 180, img: A + '火之牙的餘燼.png', req: 'all', d: '炎魔的王冠，最大 MP +180、魔法傷害 +5%。'},
relic_lava_belt: { n: '熔岩腰帶', type: 'acc', slot: 'belt', relic: true, noEnhance: true, ac: 2, img: C + '火焰環繞的腰帶.png', req: 'all', d: '熔岩編成的腰帶，掉寶率 +10%。'},
relic_lava_sword: { n: '熔火巨劍', type: 'wpn', relic: true, noEnhance: true, dmgS: 14, dmgL: 12, hit: 5, ele: 'fire', procStatusSkill: { skId: 'sk_relic_stun', rate: 6}, img: W + '九尾妖狐的怒火.png', req: 'all', d: '熔火淬鍊的巨劍，攻擊時 6% 暈眩敵人。'},
relic_lava_scale: { n: '火龍鱗甲', type: 'arm', slot: 'armor', relic: true, noEnhance: true, ac: 13, mhp: 250, resFire: 15, img: A + '古代火龍鱗盔甲.png', req: 'all', d: '火龍鱗片編成的鎧甲，最大 HP +250、火屬性抗性 +15。'},
relic_lava_earring: { n: '烈焰耳環', type: 'acc', slot: 'ear', relic: true, noEnhance: true, ac: 0, mpR: 4, img: C + '憤怒耳環.png', req: 'all', d: '烈焰凝成的耳環，MP 回復 +4、魔法傷害 +3%。'},
relic_lava_shield: { n: '熔岩巨盾', type: 'arm', slot: 'shield', relic: true, noEnhance: true, ac: 9, block: 25, img: A + '火元素屏障.png', req: 'all', d: '熔岩冷卻的巨盾，格擋 +25%。'},
relic_lava_boots: { n: '疾焰之靴', type: 'arm', slot: 'boots', relic: true, noEnhance: true, ac: 6, atkSpdPct: 4, img: A + '克特長靴.png', req: 'all', d: '踏火而行的長靴，攻擊速度 +4%。'},
relic_lava_robe: { n: '炎魔長袍', type: 'arm', slot: 'armor', relic: true, noEnhance: true, ac: 9, mmp: 250, img: A + '炎魔的血光斗篷.png', req: 'all', d: '炎魔的法袍，最大 MP +250、魔法傷害 +5%。'}
};
Object.keys(items).forEach(function (id) {
if (!DB.items[id]) {
var d = Object.assign({}, items[id]);
d.p = 10000; d.gachaWeight = 0; d.noJunk = true;
if (d.safe === undefined) d.safe = 6;
DB.items[id] = d;
}
// 補登錄遺物收集冊索引（核心索引在外掛載入前已建立，後加的遺物要自己補）
try {
if (typeof RELIC_CAT_ITEMS!== 'undefined' && typeof RELIC_ITEM_CAT!== 'undefined' && typeof equipCatKey === 'function' &&!RELIC_ITEM_CAT[id]) {
var ck = equipCatKey(id, DB.items[id]);
if (ck && RELIC_CAT_ITEMS[ck]) { RELIC_CAT_ITEMS[ck].push(id); RELIC_ITEM_CAT[id] = ck;}
}
} catch (e) {}
});
} catch (e) {}
}

function equipped(id) {
if (!player ||!player.eq) return false;
return Object.keys(player.eq).some(function (k) { return player.eq[k] && player.eq[k].id === id;});
}

function addEntrance() {
try {
if (typeof MAP_CATEGORIES!== 'undefined' && Array.isArray(MAP_CATEGORIES.dungeon) &&
!MAP_CATEGORIES.dungeon.some(function (m) { return m.v === MAP_ID;})) {
MAP_CATEGORIES.dungeon.push({ v: MAP_ID, t: '熔岩地獄', c: '#f97316'});
}
if (typeof MAP_REGIONS!== 'undefined' &&!MAP_REGIONS.some(function (r) { return r.key === 'afk_lava_region';})) {
MAP_REGIONS.push({ key: 'afk_lava_region', label: '熔岩地獄', maps: [{ v: MAP_ID, t: '熔岩地獄'}]});
}
} catch (e) {}
}

function init() {
registerMobs();
registerRelics();
addEntrance();
if (typeof window.changeMap === 'function' &&!window.changeMap.__afkLava) {
var origChange = window.changeMap;
window.changeMap = function () {
try {
var sel = document.getElementById('map-select');
if (enabled() && sel && sel.value === MAP_ID && player && player.cls && (player.lv || 1) < REQ_LV) {
logSys('<span class="text-red-400">熔岩地獄需要 ' + REQ_LV + ' 級才能進入（目前 ' + player.lv + ' 級）。</span>');
if (typeof setMapSelectors === 'function' && typeof mapState!== 'undefined') setMapSelectors(mapState.current);
return;
}
} catch (e) {}
return origChange.apply(this, arguments);
};
window.changeMap.__afkLava = true;
}
if (typeof window.killMob === 'function' &&!window.killMob.__afkLava) {
var origKill = window.killMob;
window.killMob = function (idx) {
var mob = null, wasDead = true;
try { mob = mapState.mobs[idx]; wasDead =!mob ||!!mob._dead;} catch (e) {}
var r = origKill.apply(this, arguments);
try {
if (enabled() && mob &&!wasDead && mob._dead &&!mob._infernoNoReward &&
typeof mapState!== 'undefined' && mapState.current === MAP_ID) {
var rate = mob.boss? 0.10: 0.01;
if (Math.random() < rate) {
var id = RELICS[Math.floor(Math.random() * RELICS.length)];
gainItem(id, 1);
logSys('<span class="text-orange-300">🔥 熔岩遺物掉落：' + DB.items[id].n + '！</span>');
}
}
} catch (e) {}
return r;
};
window.killMob.__afkLava = true;
}
if (typeof window.calcStats === 'function' &&!window.calcStats.__afkLava) {
var origCalc = window.calcStats;
window.calcStats = function () {
var r = origCalc.apply(this, arguments);
try {
if (enabled() && player && player.cls && player.d) {
var mul = 1;
if (equipped('relic_lava_crown')) mul *= 1.05;
if (equipped('relic_lava_robe')) mul *= 1.05;
if (equipped('relic_lava_earring')) mul *= 1.03;
if (mul!== 1) player.d.magicDmg = Math.floor((player.d.magicDmg || 0) * mul);
}
} catch (e) {}
return r;
};
window.calcStats.__afkLava = true;
}
if (typeof window.partyDropRate === 'function' &&!window.partyDropRate.__afkLava) {
var origDrop = window.partyDropRate;
window.partyDropRate = function (rate) {
var r = origDrop.apply(this, arguments);
try { if (enabled() && equipped('relic_lava_belt')) r = Math.min(1, r * 1.10);} catch (e) {}
return r;
};
window.partyDropRate.__afkLava = true;
}
window.__afkLavaMobs = MOBS.map(function (m) { return m.id;});
console.log('[AFK-lava] hooks OK — 熔岩地獄（' + REQ_LV + ' 級），入口地圖選項。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
