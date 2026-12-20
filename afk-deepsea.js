/* ============================================================================
* afk-deepsea.js — 新地圖「深海遺跡」（65 級開啟）：新怪 6 種（借既有海系怪物圖、
* 數值比照 65 級帶略強）＋新遺物 3 件（深海之心 HP+300／珊瑚王冠 MP+150、
* 魔法傷害+5%／沉船寶鑰 掉寶率+10%）。入口：地圖選項「深海遺跡」。
* 遺物掉落：深海怪 0.5%、深海祭司（頭目）5%；遺物同時進黑市/轉蛋遺物池。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return true;} // 永久生效，不設開關

var MAP_ID = 'afk_deepsea';
var REQ_LV = 65;
var RELICS = ['relic_deepsea_heart', 'relic_deepsea_crown', 'relic_deepsea_key', 'relic_deepsea_trident', 'relic_deepsea_scale', 'relic_deepsea_earring', 'relic_deepsea_shield', 'relic_deepsea_boots', 'relic_deepsea_robe'];

// name, lv, hp, ac, mr, exp, gold[min,max], dmg[min,max], db, hit, imgBase(借圖), boss
var MOBS = [
{ id: 'afk_ds_guard', n: '深海守衛', lv: 65, hp: 4200, ac: -62, mr: 40, exp: 3200, gold: [300, 900], dmg: [3, 72], db: 24, hit: 62, img: '奎斯坦修', race: '寄居蟹'},
{ id: 'afk_ds_crab', n: '珊瑚巨蟹', lv: 66, hp: 4800, ac: -66, mr: 30, exp: 3500, gold: [320, 960], dmg: [3, 76], db: 25, hit: 64, img: '蟹人', race: '螃蟹'},
{ id: 'afk_ds_jelly', n: '深淵水母', lv: 67, hp: 3600, ac: -58, mr: 55, exp: 3600, gold: [330, 990], dmg: [3, 70], db: 26, hit: 66, img: '海星', race: '海星'},
{ id: 'afk_ds_wraith', n: '沉船亡靈', lv: 68, hp: 4000, ac: -60, mr: 60, exp: 3900, gold: [350, 1050], dmg: [3, 80], db: 27, hit: 68, img: '希爾黛斯', race: '不死'},
{ id: 'afk_ds_eel', n: '海溝巨鰻', lv: 70, hp: 5200, ac: -64, mr: 50, exp: 4300, gold: [380, 1140], dmg: [3, 88], db: 28, hit: 70, img: '伊萊克頓', race: '鮟鱇'},
{ id: 'afk_ds_priest', n: '深海祭司', lv: 72, hp: 15000, ac: -72, mr: 85, exp: 9000, gold: [800, 2400], dmg: [4, 105], db: 32, hit: 78, img: '人魚', race: '人魚', boss: true}
];

function registerMobs() {
try {
MOBS.forEach(function (m) {
if (DB.mobs[m.id]) return;
DB.mobs[m.id] = {
n: m.n, lv: m.lv, s: 'L', beh: '主動', race: m.race, e: 'water', boss:!!m.boss,
hp: m.hp, ac: m.ac, mr: m.mr, exp: m.exp, goldMin: m.gold[0], goldMax: m.gold[1],
atkSpd: 2, dmg: m.dmg, db: m.db, hit: m.hit,
img: 'assets/anim/' + m.img + '/idle_0.png'
};
// 借用既有怪的動畫資料夾（共用 alias）：自身名進動畫總閘＋影子名單，戰鬥才有圖
try {
if (typeof MOB_ANIM_NAMES !== 'undefined') MOB_ANIM_NAMES.add(m.n);
if (typeof MOB_ANIM_ALIAS !== 'undefined') MOB_ANIM_ALIAS[m.n] = m.img;
if (typeof MOB_ANIM_SPRITE_SHADOW !== 'undefined' && MOB_ANIM_SPRITE_SHADOW.has(m.img)) MOB_ANIM_SPRITE_SHADOW.add(m.n);
if (typeof MOB_ANIM_8DIR !== 'undefined' && MOB_ANIM_8DIR.has(m.img)) MOB_ANIM_8DIR.add(m.n);
} catch (e) {}
});
if (!DB.maps[MAP_ID]) DB.maps[MAP_ID] = MOBS.map(function (m) { return m.id;});
} catch (e) {}
}

function registerRelics() {
try {
var W = 'assets/icons/weapons/', A = 'assets/icons/armors/', C = 'assets/icons/accessories/';
var items = {
relic_deepsea_heart: { n: '深海之心', type: 'acc', slot: 'ring', relic: true, noEnhance: true, ac: 0, mhp: 300, img: C + '人魚的淚滴.png', req: 'all', d: '深海遺跡的心臟寶石，最大 HP +300。'},
relic_deepsea_crown: { n: '珊瑚王冠', type: 'arm', slot: 'helm', relic: true, ac: 6, mr: 25, mmp: 150, img: A + '克特頭盔.png', req: 'all', d: '珊瑚編成的王冠，最大 MP +150、魔法傷害 +5%。'},
relic_deepsea_key: { n: '沉船寶鑰', type: 'acc', slot: 'amulet', relic: true, noEnhance: true, ac: 0, img: C + '食屍鬼的手環.png', req: 'all', d: '沉船寶藏的鑰匙，掉寶率 +10%。'},
relic_deepsea_trident: { n: '深淵三叉戟', type: 'wpn', relic: true, noEnhance: true, dmgS: 12, dmgL: 10, hit: 5, ele: 'water', procStatusSkill: { skId: 'sk_relic_freeze', rate: 8 }, img: W + '三叉戟.png', req: 'all', d: '【遺物】深海守衛的長戟，攻擊時 8% 冰凍敵人。'},
relic_deepsea_scale: { n: '深海龍鱗甲', type: 'arm', slot: 'armor', relic: true, noEnhance: true, ac: 12, mhp: 200, resWater: 15, img: A + '古代水龍鱗盔甲.png', req: 'all', d: '【遺物】深海巨龍的鱗片編成的鎧甲，最大 HP +200、水屬性抗性 +15。'},
relic_deepsea_earring: { n: '潮汐耳環', type: 'acc', slot: 'ear', relic: true, noEnhance: true, ac: 0, mpR: 3, img: C + '不死耳環.png', req: 'all', d: '【遺物】潮汐凝成的耳環，MP 回復 +3、魔法傷害 +3%。'},
relic_deepsea_shield: { n: '珊瑚巨盾', type: 'arm', slot: 'shield', relic: true, noEnhance: true, ac: 8, block: 20, img: A + '伊娃之盾.png', req: 'all', d: '【遺物】千年珊瑚打磨的巨盾，格擋 +20%。'},
relic_deepsea_boots: { n: '海溝之靴', type: 'arm', slot: 'boots', relic: true, noEnhance: true, ac: 5, atkSpdPct: 3, img: A + '克特長靴.png', req: 'all', d: '【遺物】踏浪而行的長靴，攻擊速度 +3%。'},
relic_deepsea_robe: { n: '深海祭司袍', type: 'arm', slot: 'armor', relic: true, noEnhance: true, ac: 8, mmp: 200, img: A + '司祭的腐爛長袍.png', req: 'all', d: '【遺物】深海祭司的法袍，最大 MP +200、魔法傷害 +5%。'}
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
if (typeof RELIC_CAT_ITEMS !== 'undefined' && typeof RELIC_ITEM_CAT !== 'undefined' && typeof equipCatKey === 'function' && !RELIC_ITEM_CAT[id]) {
var ck = equipCatKey(id, DB.items[id]);
if (ck && RELIC_CAT_ITEMS[ck]) { RELIC_CAT_ITEMS[ck].push(id); RELIC_ITEM_CAT[id] = ck; }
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
MAP_CATEGORIES.dungeon.push({ v: MAP_ID, t: '深海遺跡', c: '#38bdf8'});
}
if (typeof MAP_REGIONS!== 'undefined' &&!MAP_REGIONS.some(function (r) { return r.key === 'afk_deepsea_region';})) {
MAP_REGIONS.push({ key: 'afk_deepsea_region', label: '深海遺跡', maps: [{ v: MAP_ID, t: '深海遺跡'}]});
}
} catch (e) {}
}

function init() {
registerMobs();
registerRelics();
addEntrance();
if (typeof window.changeMap === 'function' &&!window.changeMap.__afkDeepsea) {
var origChange = window.changeMap;
window.changeMap = function () {
try {
var sel = document.getElementById('map-select');
if (enabled() && sel && sel.value === MAP_ID && player && player.cls && (player.lv || 1) < REQ_LV) {
logSys('<span class="text-red-400">深海遺跡需要 ' + REQ_LV + ' 級才能進入（目前 ' + player.lv + ' 級）。</span>');
if (typeof setMapSelectors === 'function' && typeof mapState!== 'undefined') setMapSelectors(mapState.current);
return;
}
} catch (e) {}
return origChange.apply(this, arguments);
};
window.changeMap.__afkDeepsea = true;
}
if (typeof window.killMob === 'function' &&!window.killMob.__afkDeepsea) {
var origKill = window.killMob;
window.killMob = function (idx) {
var mob = null, wasDead = true;
try { mob = mapState.mobs[idx]; wasDead =!mob ||!!mob._dead;} catch (e) {}
var r = origKill.apply(this, arguments);
try {
if (enabled() && mob &&!wasDead && mob._dead &&!mob._infernoNoReward &&
typeof mapState!== 'undefined' && mapState.current === MAP_ID) {
var rate = mob.boss? 0.05: 0.005;
if (Math.random() < rate) {
var id = RELICS[Math.floor(Math.random() * RELICS.length)];
gainItem(id, 1);
logSys('<span class="text-cyan-300">🌊 深海遺物掉落：' + DB.items[id].n + '！</span>');
}
}
} catch (e) {}
return r;
};
window.killMob.__afkDeepsea = true;
}
if (typeof window.calcStats === 'function' &&!window.calcStats.__afkDeepsea) {
var origCalc = window.calcStats;
window.calcStats = function () {
var r = origCalc.apply(this, arguments);
try {
if (enabled() && player && player.cls && player.d) {
var mul = 1;
if (equipped('relic_deepsea_crown')) mul *= 1.05;
if (equipped('relic_deepsea_robe')) mul *= 1.05;
if (equipped('relic_deepsea_earring')) mul *= 1.03;
if (mul !== 1) player.d.magicDmg = Math.floor((player.d.magicDmg || 0) * mul);
}
} catch (e) {}
return r;
};
window.calcStats.__afkDeepsea = true;
}
if (typeof window.partyDropRate === 'function' &&!window.partyDropRate.__afkDeepsea) {
var origDrop = window.partyDropRate;
window.partyDropRate = function (rate) {
var r = origDrop.apply(this, arguments);
try { if (enabled() && equipped('relic_deepsea_key')) r = Math.min(1, r * 1.10);} catch (e) {}
return r;
};
window.partyDropRate.__afkDeepsea = true;
}
window.__afkDeepseaMobs = MOBS.map(function (m) { return m.id;});
console.log('[AFK-deepsea] hooks OK — 深海遺跡（' + REQ_LV + ' 級），入口地圖選項。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
