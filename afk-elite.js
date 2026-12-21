/* ============================================================================
* afk-elite.js — 菁英變異怪：一般怪 2% 變異（誘餌期間 6%），帶隨機詞綴
* 狂暴：傷害×1.8、HP×4｜堅硬：AC-15、MR+30、HP×6｜迅捷：攻速+67%、命中+15、HP×3.5
* 吸血：每秒回復 1% HP、HP×5。經驗×5，擊殺必掉遺物強化卷軸或賦予卷軸＋額外金幣。
* 入口：席琳神殿 NPC 凱恩（說明／購買菁英誘餌／戰績）。
* 掉落表 MOB_DROPS 以怪物名稱查表，改名會讓專屬掉落消失——結算 killMob 前
* 先把名字還原成原名，專屬掉落照常，擊殺訊息另行補菁英字樣。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return true; } // 永久生效，不設開關

var BASE_RATE = 0.02, BAIT_RATE = 0.06, BAIT_MS = 30 * 60 * 1000, BAIT_PRICE = 50000;
var AFFIXES = [
{ key: 'fury', label: '狂暴', hp: 4, dmg: 1.8},
{ key: 'hard', label: '堅硬', hp: 6, dmg: 1.2, ac: -15, mr: 30},
{ key: 'swift', label: '迅捷', hp: 3.5, dmg: 1.3, spd: 0.6, hit: 15},
{ key: 'leech', label: '吸血', hp: 5, dmg: 1.4, regenPct: 0.01}
];
var SCROLLS = ['scroll_relic_weapon', 'scroll_relic_armor', 'scroll_relic_acc', 'scroll_anc_weapon'];

function baitActive() { return!!(player && player._afkEliteBaitUntil && player._afkEliteBaitUntil > Date.now());}

function registerBait() {
if (typeof DB === 'undefined' ||!DB.items || DB.items['item_elite_bait']) return;
DB.items['item_elite_bait'] = {
n: '菁英誘餌', type: 'misc', eff: 'elite_bait', p: BAIT_PRICE, gachaWeight: 0, noJunk: true,
img: 'assets/icons/items/對武器施法的卷軸.png',
d: '使用後 30 分鐘內，菁英變異怪出現率由 2% 提升至 6%。向席琳神殿的凱恩購買。'
};
}

function addNpc() {
try {
var town = DB.towns && DB.towns.town_sherine;
if (!town ||!Array.isArray(town.npcs)) return;
if (!town.npcs.some(function (n) { return n.id === 'npc_elite';})) {
town.npcs.push({ id: 'npc_elite', n: '凱恩', title: '菁英獵手', type: 'elite', d: '專獵變異魔物的獵手凱恩。販售菁英誘餌，並記錄你的菁英討伐戰績。'});
}
if (typeof TOWN_NPC_POS_OVERRIDE!== 'undefined') {
var ov = TOWN_NPC_POS_OVERRIDE.town_sherine || (TOWN_NPC_POS_OVERRIDE.town_sherine = {});
ov.npc_elite = [12, 82];
}
} catch (e) {}
}

function npcHTML() {
var kills = (player && player.afkEliteKills) || 0;
var bait = baitActive()? '誘餌生效中（剩約 ' + Math.ceil((player._afkEliteBaitUntil - Date.now()) / 60000) + ' 分鐘，出現率 6%）': '誘餌未生效（出現率 2%）';
return '<div style="padding:.5em;line-height:1.7">' +
'<p class="text-slate-300">「野外的魔物偶爾會變異——更兇、更硬，也更值錢。看到名字帶菁英字樣的，別放過牠。」</p>' +
'<p>一般怪 <b>2%</b> 變異為菁英，隨機詞綴：<span class="text-red-300">狂暴</span>（傷害×1.8）／<span class="text-sky-300">堅硬</span>（AC-15、MR+30）／<span class="text-emerald-300">迅捷</span>（攻速與命中提升）／<span class="text-purple-300">吸血</span>（持續回血）。</p>' +
'<p>菁英經驗 <b>×5</b>，擊殺<b>必掉</b>遺物強化卷軸或賦予武器強化卷軸，並有額外金幣。</p>' +
'<p class="text-slate-300">你的菁英討伐數：<b>' + kills + '</b>・' + bait + '</p>' +
'<button type="button" class="btn" onclick="window.__afkEliteBuyBait()">購買菁英誘餌（' + BAIT_PRICE.toLocaleString() + ' 金幣，使用後 30 分鐘出現率 6%）</button></div>';
}

window.__afkEliteBuyBait = function () {
if (!enabled() ||!player) return;
if ((player.gold || 0) < BAIT_PRICE) { logSys('<span class="text-red-400">金幣不足，菁英誘餌需要 ' + BAIT_PRICE.toLocaleString() + ' 金幣。</span>'); return;}
player.gold -= BAIT_PRICE;
if (typeof gainItem === 'function') gainItem('item_elite_bait', 1, true);
logSys('向凱恩購買了 <span class="text-amber-300">菁英誘餌</span>，在道具欄使用。');
if (typeof renderTabs === 'function') renderTabs();
if (typeof saveGame === 'function') saveGame();
var el = document.getElementById('interaction-content');
if (el) el.innerHTML = npcHTML();
};

function eligible(mob) {
return mob &&!mob.boss &&!mob._dead &&!mob._afkElite &&!mob.trollPlayer &&!mob.siegeEnemy &&
!mob.pledgeEnemy &&!mob.transformTo && mob.race!== '建築' && mob.race!== '寶箱' &&
mob.race!== '玩家' && mob.race!== '血盟' && (mob.exp || 0) > 0 && (mob.hp || 0) > 0;
}

function mutate(mob) {
var a = AFFIXES[Math.floor(Math.random() * AFFIXES.length)];
mob._afkElite = a.key;
mob._afkOrigName = mob.n;
mob.n = '\u3010菁英・' + a.label + '\u3011' + mob.n;
mob.hp = Math.floor(mob.hp * a.hp);
mob.curHp = mob.hp;
if (Array.isArray(mob.dmg)) mob.dmg = [Math.max(1, Math.floor(mob.dmg[0] * a.dmg)), Math.max(1, Math.floor(mob.dmg[1] * a.dmg))];
if (a.ac) mob.ac = (mob.ac || 0) + a.ac;
if (a.mr) mob.mr = (mob.mr || 0) + a.mr;
if (a.spd && mob.atkSpd) mob.atkSpd = Math.max(0.2, mob.atkSpd * a.spd);
if (a.hit) mob.hit = (mob.hit || 0) + a.hit;
if (a.regenPct) mob.regenHp = (mob.regenHp || 0) + Math.max(1, Math.floor(mob.hp * a.regenPct));
mob.exp = Math.floor((mob.exp || 0) * 5);
mob.beh = '主動';
return a;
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
registerBait();
// 圖檔以怪物名稱查表:菁英/試煉塔/支配前綴會讓圖檔抓不到,查圖前先剝前綴
if (typeof window.mobStillImg === 'function' && !window.mobStillImg.__afkElite) {
var origImg = window.mobStillImg;
window.mobStillImg = function (name, staticUrl, preferSpawn) {
var clean = String(name || '').replace(/^【[^】]*】/, '').replace(/^支配的/, '');
return origImg.call(this, clean, staticUrl, preferSpawn);
};
window.mobStillImg.__afkElite = true;
}
addNpc();
if (typeof window.spawnMob === 'function' &&!window.spawnMob.__afkElite) {
var origSpawn = window.spawnMob;
window.spawnMob = function (idx) {
var r = origSpawn.apply(this, arguments);
try {
if (enabled() && typeof mapState!== 'undefined' && mapState.mobs) {
var mob = mapState.mobs[idx];
// 試煉塔內的怪由 afk-tower 全權處理，不疊菁英
var inTower = player && player.afkTower && mapState.current === 'training';
if (!inTower && eligible(mob) && Math.random() < (baitActive()? BAIT_RATE: BASE_RATE)) {
var a = mutate(mob);
logSys('<span class="text-amber-300 font-bold">✦ 菁英變異怪出現了：' + mob._afkOrigName + '！</span>');
if (typeof renderMobs === 'function') renderMobs();
}
}
} catch (e) {}
return r;
};
window.spawnMob.__afkElite = true;
}
if (typeof window.killMob === 'function' &&!window.killMob.__afkElite) {
var origKill = window.killMob;
window.killMob = function (idx) {
var mob = null, wasDead = true;
try { mob = mapState.mobs[idx]; wasDead =!mob ||!!mob._dead;} catch (e) {}
var elite = mob && mob._afkElite &&!wasDead;
var displayName = mob && mob.n;
var noReward = coreNoReward(mob); // 須在還原原名/結算前判定（安塔瑞斯以 _afkOrigName 辨識）
if (mob && mob._afkOrigName) mob.n = mob._afkOrigName; // 還原原名，專屬掉落表才查得到
var r = origKill.apply(this, arguments);
try {
if (enabled() && elite && mob._dead && !noReward && !mob._infernoReviveAt &&!mob._infernoNoReward) {
player.afkEliteKills = (player.afkEliteKills || 0) + 1;
var scroll = SCROLLS[Math.floor(Math.random() * SCROLLS.length)];
if (typeof gainItem === 'function' && DB.items[scroll]) gainItem(scroll, 1);
var bonus = Math.floor(200 + (mob.lv || 1) * (mob.lv || 1) * 3);
player.gold = (player.gold || 0) + bonus;
logSys('<span class="text-amber-300 font-bold">✦ 討伐菁英 ' + displayName + '！額外金幣 +' + bonus.toLocaleString() + '（累計菁英討伐 ' + player.afkEliteKills + '）</span>');
}
} catch (e) {}
return r;
};
window.killMob.__afkElite = true;
}
if (typeof window.useItem === 'function' &&!window.useItem.__afkElite) {
var origUse = window.useItem;
window.useItem = function (u, silent) {
try {
if (!silent && enabled() && player &&!player.dead) {
var item = player.inv.find(function (i) { return i.uid === u;});
if (item && item.id === 'item_elite_bait') {
item.cnt -= 1;
if (item.cnt <= 0) player.inv = player.inv.filter(function (i) { return i.uid!== item.uid;});
player._afkEliteBaitUntil = Date.now() + BAIT_MS;
logSys('<span class="text-amber-300 font-bold">菁英誘餌生效：30 分鐘內菁英變異怪出現率提升至 6%。</span>');
if (typeof renderTabs === 'function') renderTabs();
if (typeof saveGame === 'function') saveGame();
return;
}
}
} catch (e) {}
return origUse.apply(this, arguments);
};
window.useItem.__afkElite = true;
}
if (typeof window.interactNPC === 'function' &&!window.interactNPC.__afkElite) {
var origInteract = window.interactNPC;
window.interactNPC = function (npcId, townId) {
var r = origInteract.apply(this, arguments);
try {
if (npcId === 'npc_elite' && enabled()) {
var el = document.getElementById('interaction-content');
if (el) el.innerHTML = npcHTML();
}
} catch (e) {}
return r;
};
window.interactNPC.__afkElite = true;
}
console.log('[AFK-elite] hooks OK — 菁英變異怪 2%（誘餌 6%），入口席琳神殿凱恩。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
