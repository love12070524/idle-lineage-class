/* afk-relics2.js — 新增遺物武器 12 件＋防具 8 件＋深海系列 9 件，掉落綁新系統
* 煉獄頭目 5%（煉獄系列）／試煉塔頭目 5%（登塔系列）／菁英變異怪 1%（菁英系列）／一般頭目 2%（職業系列）
* 深海系列 9 件（2026-12-21 進一般掉落池）：一般頭目 2%／菁英變異怪 1% 獨立判定（照職業/菁英系列基礎率；
*   不進 afk-relicrate ×5 補判定，避免與深海遺跡地圖池 3%/20% 疊成遺物氾濫）；深海遺跡地圖另有專屬池（afk-deepsea）。
* 核心不發獎的死亡不進遺物池：安塔瑞斯已通關再殺、軍王之室小怪（比照核心掉落排除）。
* 全部 relic:true 自動進黑市遺物布告搜尋（js/24 依武/防/飾分類）與轉蛋遺物池（afk-gacha）。
* 遺物可強化至 +20（afk-enhcap）、可鑲寶石（afk-gems）。圖示借用現有裝備圖。
*/
(function () {
'use strict';
var TAG = '[AFK-relics2]';
function enabled() { return true; } // 永久生效，不設開關
var W = 'assets/icons/weapons/', A = 'assets/icons/armors/', C = 'assets/icons/accessories/', I = 'assets/icons/items/';
var ITEMS = {
// ---- 煉獄系列（煉獄頭目）----
relic2_inferno_blade: { n: '煉獄炎刃', type: 'wpn', relic: true, dmgS: 20, dmgL: 18, hit: 10, dmgBonus: 12, ele: 'fire', img: W + '克特之劍.png', req: 'knight,royal,warrior', d: '煉獄深處鍛造的炎刃，揮動時帶著餘燼。'},
relic2_ember_staff: { n: '餘燼法杖', type: 'wpn', relic: true, dmgS: 8, dmgL: 8, hit: 8, mdmg: 10, mpR: 5, img: W + '三頭犬魔杖.png', req: 'mage,elf', d: '杖頭的餘燼永不熄滅，魔力隨之沸騰。'},
relic2_inferno_armor: { n: '煉獄鎧甲', type: 'arm', slot: 'armor', relic: true, ac: 9, dr: 5, resFire: 30, img: A + '克特盔甲.png', req: 'knight,royal,warrior,dragon', d: '以煉獄岩鍛造的鎧甲，火焰難以侵蝕。'},
relic2_inferno_helm: { n: '煉獄頭盔', type: 'arm', slot: 'helm', relic: true, ac: 6, mr: 20, resFire: 20, img: A + '克特頭盔.png', req: 'all', d: '戴上後能聽見煉獄的低語。'},
// ---- 登塔系列（試煉塔頭目）----
relic2_tower_sword: { n: '登塔者之劍', type: 'wpn', relic: true, dmgS: 18, dmgL: 16, hit: 12, dmgBonus: 10, img: W + '侵略者之劍.png', req: 'royal,knight,elf,dark', d: '試煉塔最高層數越高，劍鋒越利（每 10 層傷害 +1，上限 +5）。'},
relic2_endless_bow: { n: '無盡之弓', type: 'wpn', isBow: true, ranged: true, w2h: true, relic: true, dmgS: 14, dmgL: 14, hit: 14, dmgBonus: 11, img: W + '傑克的彈弓.png', req: 'elf', d: '弓弦彷彿沒有盡頭，箭矢永不停歇。'},
relic2_tower_cloak: { n: '登塔者斗篷', type: 'arm', slot: 'cloak', relic: true, ac: 7, dr: 4, hpR: 15, img: A + '保護者斗篷.png', req: 'all', d: '披著它爬塔，傷口恢復得特別快。'},
relic2_tower_boots: { n: '登塔者長靴', type: 'arm', slot: 'boots', relic: true, ac: 5, mhp: 80, img: A + '克特長靴.png', req: 'all', d: '踏遍試煉塔每一層的長靴。'},
// ---- 菁英系列（菁英變異怪）----
relic2_berserk_axe: { n: '狂暴者巨斧', type: 'wpn', w2h: true, relic: true, dmgS: 24, dmgL: 22, hit: 6, dmgBonus: 14, img: W + '侏儒鐵斧.png', req: 'warrior,knight', d: '狂暴菁英的武器，血越少砍得越兇。'},
relic2_vampire_daggers: { n: '吸血鬼雙匕', type: 'wpn', relic: true, dmgS: 12, dmgL: 12, hit: 12, dmgBonus: 10, hpR: 10, spellProc: { skn: '吸血鬼之吻', dice: [2, 10], flat: 10, ele: 'none', heal: 1.0}, img: W + '倫得雙刀.png', req: 'dark,elf', d: '匕首會自己尋找血管。'},
relic2_hunter_gloves: { n: '菁英獵手手套', type: 'arm', slot: 'gloves', relic: true, ac: 5, extraDmg: 4, img: A + '克特手套.png', req: 'all', d: '專門獵殺變異菁英的手套（傷害 +4）。'},
relic2_hunter_shield: { n: '菁英獵手盾', type: 'arm', slot: 'shield', relic: true, ac: 8, dr: 6, mhp: 60, img: A + '克特之盾.png', req: 'knight,royal,warrior', d: '擋下過無數菁英重擊的盾。'},
// ---- 職業系列（一般頭目）----
relic2_summon_whip: { n: '喚獸師長鞭', type: 'wpn', relic: true, dmgS: 10, dmgL: 10, hit: 10, dmgBonus: 8, summonMdmg: 6, img: W + '九尾妖狐的怒火.png', req: 'mage,elf', d: '召喚物魔法傷害 +6。'},
relic2_shape_claw: { n: '幻形之爪', type: 'wpn', relic: true, dmgS: 16, dmgL: 14, hit: 11, dmgBonus: 11, img: W + '上古蜘蛛之爪.png', req: 'dark,dragon,elf', d: '變身時傷害與命中再 +3。'},
relic2_dragon_lance: { n: '龍騎士長槍', type: 'wpn', w2h: true, relic: true, dmgS: 22, dmgL: 20, hit: 9, dmgBonus: 12, img: W + '三叉戟.png', req: 'dragon,knight', d: '龍騎士團代代相傳的長槍。'},
relic2_illusion_orb: { n: '幻術寶珠', type: 'wpn', relic: true, dmgS: 6, dmgL: 6, hit: 10, mdmg: 8, mr: 20, img: W + '共鳴奇古獸.png', req: 'mage', d: '寶珠裡映著不存在的景象。'},
relic2_royal_scepter: { n: '王權權杖', type: 'wpn', relic: true, dmgS: 14, dmgL: 14, hit: 10, dmgBonus: 10, cha: 3, img: W + '亞連.png', req: 'royal', d: '魅力 +3，王者的象徵。'},
relic2_warrior_greatsword: { n: '戰士大劍', type: 'wpn', w2h: true, relic: true, dmgS: 23, dmgL: 21, hit: 8, dmgBonus: 13, img: W + '不死將軍的珍愛巨劍.png', req: 'warrior', d: '只有戰士揮得動的大劍。'},
relic2_element_cloak: { n: '元素抗性斗篷', type: 'arm', slot: 'cloak', relic: true, ac: 6, mr: 30, resFire: 15, resWater: 15, resEarth: 15, resWind: 15, img: A + '侏儒斗篷.png', req: 'all', d: '四種元素抗性 +15。'},
relic2_guardian_tshirt: { n: '守護者T恤', type: 'arm', slot: 'tshirt', relic: true, ac: 6, mhp: 100, hpR: 10, img: A + 'T恤.png', req: 'all', d: '看似普通，穿上卻異常安心。'},
// ---- 深海系列 9 件（本檔為正式定義：afk-deepsea 較晚載入，其同名定義只作本檔缺席時的後備；2026-12-21 起進一般頭目/菁英掉落池＋黑市，見檔頭）----
relic_deepsea_robe: { n: '深海長袍', type: 'arm', slot: 'armor', relic: true, ac: 9, mr: 20, mdmg: 6, mpR: 5, resWater: 30, img: A + '喚獸師長袍.png', req: 'mage,elf,illusion', d: '【遺物】深海水壓織成的長袍，魔力如潮汐般湧動，深海共鳴提升魔法傷害。'},
relic_deepsea_boots: { n: '深海長靴', type: 'arm', slot: 'boots', relic: true, ac: 5, mhp: 80, resWater: 15, img: A + '克特長靴.png', req: 'all', d: '【遺物】踏過深海溝壑的長靴，步伐沉穩不亂。'},
relic_deepsea_crown: { n: '深海皇冠', type: 'arm', slot: 'helm', relic: true, ac: 6, mr: 20, int: 2, resWater: 20, img: A + '冰之女王魅力頭飾.png', req: 'all', d: '【遺物】深海王者的皇冠，智力 +2，深海共鳴提升魔法傷害。'},
relic_deepsea_shield: { n: '深海盾', type: 'arm', slot: 'shield', relic: true, ac: 8, dr: 5, mr: 15, resWater: 20, img: A + '伊娃之盾.png', req: 'all', d: '【遺物】以深海壓力淬鍊的盾，傷害減免 +5。'},
relic_deepsea_scale: { n: '深海鱗斗篷', type: 'arm', slot: 'cloak', relic: true, ac: 7, dr: 4, resWater: 25, img: A + '冥法軍王斗篷.png', req: 'all', d: '【遺物】深海巨獸鱗片編成的斗篷，傷害減免 +4。'},
relic_deepsea_heart: { n: '深海之心', type: 'acc', slot: 'amulet', relic: true, ac: 0, mhp: 100, mpR: 5, mdmg: 4, img: C + '人魚的淚滴.png', req: 'all', d: '【遺物】仍在跳動的深海之心，HP 上限 +100。'},
relic_deepsea_earring: { n: '深海耳環', type: 'acc', slot: 'ear', relic: true, ac: 0, mr: 10, mdmg: 3, resWater: 10, img: C + '冰之女王的耳環 Lv0.png', req: 'all', d: '【遺物】深海珍珠耳環，魔法傷害 +3，深海共鳴再提升魔法傷害。'},
relic_deepsea_trident: { n: '深海三叉戟', type: 'wpn', w2h: true, relic: true, dmgS: 20, dmgL: 18, hit: 10, dmgBonus: 12, ele: 'water', img: W + '三叉戟.png', req: 'knight,royal,warrior,dragon,elf', d: '【遺物】深海王者的三叉戟，揮動時捲起暗流。'},
relic_deepsea_key: { n: '深海鑰匙', type: 'acc', slot: 'amulet', relic: true, ac: 0, mr: 10, resWater: 15, img: I + '軍王的鑰匙.png', req: 'all', d: '【遺物】開啟深海寶庫的鑰匙，魔法防禦 +10、水屬性抗性 +15，裝備時掉寶率提升。'}
};
var POOLS = {
inferno: ['relic2_inferno_blade', 'relic2_ember_staff', 'relic2_inferno_armor', 'relic2_inferno_helm'],
tower: ['relic2_tower_sword', 'relic2_endless_bow', 'relic2_tower_cloak', 'relic2_tower_boots'],
elite: ['relic2_berserk_axe', 'relic2_vampire_daggers', 'relic2_hunter_gloves', 'relic2_hunter_shield'],
boss: ['relic2_summon_whip', 'relic2_shape_claw', 'relic2_dragon_lance', 'relic2_illusion_orb', 'relic2_royal_scepter', 'relic2_warrior_greatsword', 'relic2_element_cloak', 'relic2_guardian_tshirt'],
deepsea: ['relic_deepsea_robe', 'relic_deepsea_boots', 'relic_deepsea_crown', 'relic_deepsea_shield', 'relic_deepsea_scale', 'relic_deepsea_heart', 'relic_deepsea_earring', 'relic_deepsea_trident', 'relic_deepsea_key']
};
function registerItems() {
if (typeof DB === 'undefined' ||!DB.items) return;
Object.keys(ITEMS).forEach(function (id) {
if (!DB.items[id]) {
var d = Object.assign({}, ITEMS[id]);
d.p = 10000; d.gachaWeight = 0; d.noJunk = true;
if (d.safe === undefined) d.safe = 6;
DB.items[id] = d;
} else if (!DB.items[id].img && ITEMS[id].img) {
DB.items[id].img = ITEMS[id].img; // 補舊定義缺圖（深海之心/耳環/鑰匙）
}
// 補登錄遺物收集冊索引（核心索引在外掛載入前已建立，後加的遺物要自己補；
// 先前漏了這段，relic2_* 20 件不在收集冊分母、獲得也不登錄。深海 9 件靠
// afk-deepsea 同名清單補到。比照 afk-relics3/afk-deepsea 寫法）
try {
if (typeof RELIC_CAT_ITEMS !== 'undefined' && typeof RELIC_ITEM_CAT !== 'undefined' && typeof equipCatKey === 'function' && !RELIC_ITEM_CAT[id]) {
var ck = equipCatKey(id, DB.items[id]);
if (ck && RELIC_CAT_ITEMS[ck]) { if (RELIC_CAT_ITEMS[ck].indexOf(id) < 0) RELIC_CAT_ITEMS[ck].push(id); RELIC_ITEM_CAT[id] = ck; }
}
} catch (e) {}
});
}
function drop(pool) {
var id = pool[Math.floor(Math.random() * pool.length)];
gainItem(id, 1);
if (typeof logSys === 'function') logSys('<span class="text-yellow-300">✨ 遺物掉落：' + ITEMS[id].n + '！</span>');
}
// 遺物圖鑑計數：只算現行 ITEMS 的鍵，過濾舊存檔殘留的已移除/改名舊鍵
// （舊鍵若計入會灌水解鎖進度與每 5 件 +1 傷害加成）。
function dexCount() {
if (!player || !player.afkRelicDex) return 0;
return Object.keys(player.afkRelicDex).filter(function (id) { return !!ITEMS[id]; }).length;
}
function equipped(id) {
if (!player ||!player.eq) return false;
return Object.keys(player.eq).some(function (k) { return player.eq[k] && player.eq[k].id === id;});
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
registerItems();
// 已持有遺物補登錄：索引剛補上時，若角色已載入，把背包/已裝備的本檔遺物
// 補進遺物收集冊（ensureRelicDex）與本檔圖鑑；角色未載入時不動，之後
// 讀檔/創角的核心 ensureRelicDex 會用已補好的索引登錄。
try {
if (typeof player !== 'undefined' && player && player.cls) {
if (typeof ensureRelicDex === 'function') ensureRelicDex();
player.afkRelicDex = player.afkRelicDex || {};
(player.inv || []).forEach(function (i) { if (i && ITEMS[i.id]) player.afkRelicDex[i.id] = 1; });
Object.keys(player.eq || {}).forEach(function (k) { var e = player.eq[k]; if (e && ITEMS[e.id]) player.afkRelicDex[e.id] = 1; });
}
} catch (e) {}
if (typeof killMob === 'function' &&!killMob._afkRelics2) {
var origKill = killMob;
var wrapped = function (idx) {
var mob = (typeof mapState !== 'undefined' && mapState.mobs && mapState.mobs[idx]) || null; // ⚠ 全域 mobs 不存在(怪在 mapState.mobs):舊寫法 mob 恆 null,本檔全部掉落池從未觸發(2026-12-21 實測修正,比照 afk-relics3)
var wasDead = mob && mob._dead;
var noReward = coreNoReward(mob);
var r = origKill.apply(this, arguments);
try {
if (enabled() && mob &&!wasDead && mob._dead && !noReward && !mob._infernoReviveAt &&!mob._infernoNoReward && mob.race!== '建築') {
if (mob._afkElite) { if (Math.random() < 0.01) drop(POOLS.elite); if (Math.random() < 0.01) drop(POOLS.deepsea); }
else if (mob.boss) {
if (typeof infernoActive === 'function' && infernoActive()) { if (Math.random() < 0.05) drop(POOLS.inferno);}
else if (player.afkTower) { if (Math.random() < 0.05) drop(POOLS.tower);}
else { if (Math.random() < 0.02) drop(POOLS.boss); if (Math.random() < 0.02) drop(POOLS.deepsea); }
}
}
} catch (e) {}
return r;
};
wrapped._afkRelics2 = true;
window.killMob = wrapped;
}
if (typeof calcStats === 'function' &&!calcStats._afkRelics2) {
var origCalc = calcStats;
var wrappedCalc = function () {
var r = origCalc.apply(this, arguments);
try {
if (enabled() && player && player.d && player.cls) {
if (equipped('relic2_tower_sword')) {
var bonus = Math.min(5, Math.floor((player.afkTowerBest || 0) / 10));
player.d.extraDmg = (player.d.extraDmg || 0) + bonus;
}
if (equipped('relic2_shape_claw') && player.poly) {
player.d.extraDmg = (player.d.extraDmg || 0) + 3;
player.d.extraHit = (player.d.extraHit || 0) + 3;
}
Object.keys(POOLS).forEach(function (k) {
var cnt = POOLS[k].filter(equipped).length;
if (cnt >= 2) player.d.extraDmg = (player.d.extraDmg || 0) + 2;
if (cnt >= 4) { player.d.extraDmg = (player.d.extraDmg || 0) + 3; player.d.extraHit = (player.d.extraHit || 0) + 3; }
});
var dexCnt = dexCount();
player.d.extraDmg = (player.d.extraDmg || 0) + Math.min(4, Math.floor(dexCnt / 5));
}
} catch (e) {}
return r;
};
wrappedCalc._afkRelics2 = true;
window.calcStats = wrappedCalc;
}
if (typeof gainItem === 'function' && !gainItem._afkRelics2) {
var origGain = gainItem;
var wrappedGain = function (id) {
var r = origGain.apply(this, arguments);
try {
if (enabled() && ITEMS[id] && player) {
player.afkRelicDex = player.afkRelicDex || {};
if (!player.afkRelicDex[id]) {
player.afkRelicDex[id] = 1;
if (typeof logSys === 'function') logSys('📖 遺物圖鑑解鎖：' + ITEMS[id].n + '（' + dexCount() + '/' + Object.keys(ITEMS).length + '）');
}
}
} catch (e) {}
return r;
};
wrappedGain._afkRelics2 = true;
window.gainItem = wrappedGain;
}
console.log(TAG + ' hooks OK — 新增遺物 29 件（含深海 9 件）已註冊。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
