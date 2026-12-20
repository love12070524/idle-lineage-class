/* afk-relics3.js — 新增遺物 12 件（武器 6／防具 4／飾品 2），小帆 2026-12-20 拍板全做
* 掉落：一般頭目 3%／菁英變異怪 1% 隨機一件；relic:true 自動進黑市與轉蛋遺物池。
* 遺物可強化至 +20（afk-enhcap）、可鑲寶石（afk-gems）。圖示借用現有裝備圖，說明文字齊全。
*/
(function () {
'use strict';
var TAG = '[AFK-relics3]';
function enabled() { return true; } // 永久生效，不設開關
var W = 'assets/icons/weapons/', A = 'assets/icons/armors/', C = 'assets/icons/accessories/';
var ITEMS = {
// ---- 武器 ----
relic3_thunder_sword: { n: '雷霆之劍', type: 'wpn', relic: true, dmgS: 18, dmgL: 16, hit: 10, dmgBonus: 10, ele: 'wind', procStatusSkill: { skId: 'sk_relic_stun', rate: 6 }, img: W + '共鳴鎖鏈劍.png', req: 'knight,royal,warrior', d: '劍身纏繞雷鳴，攻擊時 6% 暈眩敵人。'},
relic3_frost_bow: { n: '寒霜長弓', type: 'wpn', isBow: true, ranged: true, w2h: true, relic: true, dmgS: 15, dmgL: 15, hit: 13, dmgBonus: 10, ele: 'water', procStatusSkill: { skId: 'sk_relic_freeze', rate: 6 }, img: W + '精靈弓.png', req: 'elf', d: '弓弦結著薄霜，攻擊時 6% 冰凍敵人。'},
relic3_star_staff: { n: '星辰法杖', type: 'wpn', relic: true, dmgS: 8, dmgL: 8, hit: 8, mdmg: 12, mpR: 6, img: W + '水晶魔杖.png', req: 'mage,elf', d: '杖頭的水晶映著星光，魔法傷害 +12、MP 回復 +6。'},
relic3_shadow_dagger: { n: '影襲匕首', type: 'wpn', relic: true, dmgS: 13, dmgL: 13, hit: 13, dmgBonus: 9, procStatusSkill: { skId: 'sk_relic_paralyze', rate: 5 }, img: W + '影子短劍.png', req: 'dark,elf', d: '從影子裡刺出的匕首，攻擊時 5% 麻痺敵人。'},
relic3_sky_greatsword: { n: '破天巨劍', type: 'wpn', w2h: true, relic: true, dmgS: 23, dmgL: 21, hit: 7, dmgBonus: 13, img: W + '不死將軍的珍愛巨劍.png', req: 'warrior,knight', d: '據說能劈開天空的巨劍，傷害驚人。'},
relic3_holy_scepter: { n: '聖光權杖', type: 'wpn', relic: true, dmgS: 14, dmgL: 12, hit: 9, mdmg: 8, hpR: 10, img: W + '黃金權杖.png', req: 'royal,mage', d: '沐浴聖光的權杖，魔法傷害 +8、HP 回復 +10。'},
// ---- 防具 ----
relic3_thunder_armor: { n: '雷霆戰甲', type: 'arm', slot: 'armor', relic: true, ac: 11, dr: 4, mhp: 150, img: A + '古代風龍鱗盔甲.png', req: 'knight,royal,warrior,dragon', d: '風龍鱗編成的戰甲，最大 HP +150、減傷 4。'},
relic3_frost_robe: { n: '寒霜法袍', type: 'arm', slot: 'armor', relic: true, ac: 8, mmp: 200, mdmg: 6, img: A + '神官法袍.png', req: 'mage,elf', d: '帶著寒氣的法袍，最大 MP +200、魔法傷害 +6。'},
relic3_star_cloak: { n: '星辰斗篷', type: 'arm', slot: 'cloak', relic: true, ac: 6, mr: 30, mpR: 3, img: A + '幻術士斗篷.png', req: 'all', d: '繡著星圖的斗篷，魔法防禦 +30、MP 回復 +3。'},
relic3_shadow_boots: { n: '影襲之靴', type: 'arm', slot: 'boots', relic: true, ac: 6, atkSpdPct: 4, extraDmg: 3, img: A + '影子長靴.png', req: 'all', d: '踩著影子前進的長靴，攻擊速度 +4%、傷害 +3。'},
// ---- 飾品 ----
relic3_thunder_ring: { n: '雷霆戒指', type: 'acc', slot: 'ring', relic: true, mhp: 200, extraDmg: 4, img: C + '俯瞰大地的雷電.png', req: 'all', d: '雷電凝成的戒指，最大 HP +200、傷害 +4。'},
relic3_star_amulet: { n: '星辰項鍊', type: 'acc', slot: 'amulet', relic: true, mmp: 150, mdmg: 5, img: C + '精神項鍊.png', req: 'all', d: '星光串成的項鍊，最大 MP +150、魔法傷害 +5。'}
};
var POOL = Object.keys(ITEMS);
function registerItems() {
if (typeof DB === 'undefined' || !DB.items) return;
POOL.forEach(function (id) {
if (!DB.items[id]) {
var d = Object.assign({}, ITEMS[id]);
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
}
function drop() {
var id = POOL[Math.floor(Math.random() * POOL.length)];
gainItem(id, 1);
if (typeof logSys === 'function') logSys('<span class="text-yellow-300">✨ 遺物掉落：' + ITEMS[id].n + '！</span>');
}
function init() {
registerItems();
if (typeof killMob === 'function' && !killMob._afkRelics3) {
var origKill = killMob;
var wrapped = function (idx) {
var mob = (typeof mobs !== 'undefined' && mobs[idx]) || (typeof mapState !== 'undefined' && mapState.mobs && mapState.mobs[idx]) || null;
var wasDead = mob && mob._dead;
var r = origKill.apply(this, arguments);
try {
if (enabled() && mob && !wasDead && mob._dead && !mob._infernoNoReward && mob.race !== '建築') {
if (mob._afkElite) { if (Math.random() < 0.01) drop(); }
else if (mob.boss) { if (Math.random() < 0.03) drop(); }
}
} catch (e) {}
return r;
};
wrapped._afkRelics3 = true;
window.killMob = wrapped;
}
console.log(TAG + ' hooks OK — 新增遺物 12 件已註冊。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
