/* ============================================================================
* afk-bounty.js — 每日懸賞委託：每天 3 件（種族討伐／頭目或菁英／總討伐），
* 依等級調整數量，逐件領獎（金幣＋卷軸），三件全清有連續天數加成獎勵。
* 入口：席琳神殿 NPC 米拉。進度存 player.afkBounty，跨日自動重置。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return!window.AFK_TOGGLES || AFK_TOGGLES.enabled('bounty');}
if (window.AFK_TOGGLES) AFK_TOGGLES.register({
id: 'bounty', name: '每日懸賞委託', def: true, group: '遊戲玩法',
desc: '每天 3 件懸賞委託（種族討伐/頭目菁英/總討伐），領金幣與卷軸，全清有連續獎勵。入口：席琳神殿米拉'
});

var RACES = ['妖魔', '哥布林', '不死', '動物', '蜥蜴人', '昆蟲', '惡魔', '龍族', '精靈', '人類', '巨人', '魔獸'];
// 🛡️ 存檔欄位（label/got/need/streak/totalDone）拼進 innerHTML/logSys 前一律跳脫/轉型
function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function num(v) { var n = Number(v); return (isFinite(n) && n > 0) ? Math.floor(n) : 0; }
var SCROLLS = ['scroll_relic_weapon', 'scroll_relic_armor', 'scroll_relic_acc', 'scroll_anc_weapon'];

function dayKey(d) {
d = d || new Date();
return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}
function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0; return Math.abs(h);}

function ensure() {
if (!player) return null;
var today = dayKey();
var b = player.afkBounty;
if (b && b.date === today && Array.isArray(b.tasks)) {
b.streak = num(b.streak); b.totalDone = num(b.totalDone); b.allClaimed = !!b.allClaimed;
b.tasks.forEach(function (t) { if (t && typeof t === 'object') { t.got = num(t.got); t.need = Math.max(1, num(t.need)); t.claimed = !!t.claimed; } });
return b;
}
var lv = player.lv || 1;
var seed = hash(today + ':' + (player.name || '') + ':' + (player.cls || ''));
var race = RACES[seed % RACES.length];
var raceNeed = 30 + Math.floor(lv / 2);
var bossNeed = lv >= 65? 3: (lv >= 40? 2: 1);
var totalNeed = 150 + lv * 2;
var streak = 0;
if (b && b.allClaimed) {
var y = new Date(); y.setDate(y.getDate() - 1);
if (b.date === dayKey(y)) streak = num(b.streak);
}
player.afkBounty = {
date: today, streak: streak, allClaimed: false,
totalDone: num(b && b.totalDone),
tasks: [
{ kind: 'race', target: race, label: '討伐「' + race + '」種族魔物', need: raceNeed, got: 0, claimed: false},
{ kind: 'boss', target: '', label: '討伐頭目或菁英變異怪', need: bossNeed, got: 0, claimed: false},
{ kind: 'total', target: '', label: '討伐任意魔物', need: totalNeed, got: 0, claimed: false}
]
};
return player.afkBounty;
}

function addNpc() {
try {
var town = DB.towns && DB.towns.town_sherine;
if (!town ||!Array.isArray(town.npcs)) return;
if (!town.npcs.some(function (n) { return n.id === 'npc_bounty';})) {
town.npcs.push({ id: 'npc_bounty', n: '米拉', title: '懸賞委託', type: 'bounty', d: '獵人公會的接待員米拉，每日發布三件懸賞委託，完成可領金幣與卷軸。'});
}
if (typeof TOWN_NPC_POS_OVERRIDE!== 'undefined') {
var ov = TOWN_NPC_POS_OVERRIDE.town_sherine || (TOWN_NPC_POS_OVERRIDE.town_sherine = {});
ov.npc_bounty = [26, 88];
}
} catch (e) {}
}

function rewardGold() { var lv = player.lv || 1; return Math.floor(3000 + lv * lv * 12);}

function npcHTML() {
var b = ensure();
if (!b) return '<div style="padding:.5em">尚無委託資料。</div>';
var rows = b.tasks.map(function (t, i) {
t = (t && typeof t === 'object') ? t : {};
var got = num(t.got), need = Math.max(1, num(t.need));
var done = got >= need;
var btn = t.claimed? '<span class="text-slate-500">已領取</span>'
: done? '<button type="button" class="btn" onclick="window.__afkBountyClaim(' + i + ')">領取獎勵</button>'
: '<span class="text-slate-400">進行中</span>';
return '<div style="display:flex;justify-content:space-between;align-items:center;gap:.5em;padding:.35em 0;border-bottom:1px solid #1e293b">' +
'<span>' + esc(t.label) + ' <b>' + Math.min(got, need) + '/' + need + '</b></span>' + btn + '</div>';
}).join('');
return '<div style="padding:.5em;line-height:1.7">' +
'<p class="text-slate-300">「今天的委託都在這裡了。全部完成的話，連續獎勵會越來越好喔。」</p>' +
'<p>今日委託（每日重置）・連續全清 <b>' + num(b.streak) + '</b> 天・累計完成 <b>' + num(b.totalDone) + '</b> 件</p>' +
rows +
'<p class="text-slate-400">每件獎勵：金幣 ' + rewardGold().toLocaleString() + '＋隨機卷軸 1 張（遺物武器/盔甲/飾品強化卷軸或賦予卷軸）。三件全清另有連續獎勵。</p></div>';
}

window.__afkBountyClaim = function (i) {
if (!enabled() ||!player) return;
var b = ensure(); if (!b) return;
var t = b.tasks[i];
if (!t || t.claimed || t.got < t.need) return;
t.claimed = true;
b.totalDone = num(b.totalDone) + 1;
var gold = rewardGold();
player.gold = (player.gold || 0) + gold;
var scroll = SCROLLS[Math.floor(Math.random() * SCROLLS.length)];
if (typeof gainItem === 'function' && DB.items[scroll]) gainItem(scroll, 1, true);
logSys('<span class="text-amber-300 font-bold">✦ 懸賞委託完成：' + esc(t.label) + '，金幣 +' + gold.toLocaleString() + '、' + DB.items[scroll].n + ' ×1。</span>');
if (b.tasks.every(function (x) { return x.claimed;}) &&!b.allClaimed) {
b.allClaimed = true;
b.streak = num(b.streak) + 1;
var bonusGold = Math.floor(gold * (0.5 + Math.min(b.streak, 10) * 0.1));
player.gold += bonusGold;
var extra = SCROLLS[Math.floor(Math.random() * SCROLLS.length)];
if (typeof gainItem === 'function' && DB.items[extra]) gainItem(extra, 1, true);
logSys('<span class="text-yellow-300 font-bold">✦ 今日委託全清（連續 ' + b.streak + ' 天）！額外金幣 +' + bonusGold.toLocaleString() + '、' + DB.items[extra].n + ' ×1。</span>');
}
if (typeof renderTabs === 'function') renderTabs();
if (typeof saveGame === 'function') saveGame();
var el = document.getElementById('interaction-content');
if (el) el.innerHTML = npcHTML();
};

// 核心不發獎死亡守衛（須在 killMob 前判定：核心結算後地圖/state 已被改掉）：
// 安塔瑞斯已通關再殺（核心提前 return 不發獎）、軍王之室小怪（核心 _kbNoReward）。
 function coreNoReward(mob) {
 try {
 if (!mob) return false;
 if (mob.noReward || mob._pvpDuelFoe || mob.siegeEnemy || mob.siegeV2 || mob._siegePlayer) return true;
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
if (typeof window.killMob === 'function' &&!window.killMob.__afkBounty) {
var origKill = window.killMob;
window.killMob = function (idx) {
var mob = null, wasDead = true;
try { mob = mapState.mobs[idx]; wasDead =!mob ||!!mob._dead;} catch (e) {}
var noReward = coreNoReward(mob);
var r = origKill.apply(this, arguments);
try {
if (enabled() && mob &&!wasDead && mob._dead && !noReward && !mob._infernoReviveAt &&!mob._infernoNoReward &&
mob.race!== '建築' && mob.race!== '寶箱' && player && player.cls) {
var b = ensure();
if (b) {
var changed = false;
b.tasks.forEach(function (t) {
if (t.claimed || t.got >= t.need) return;
var hit = t.kind === 'total' ||
(t.kind === 'race' && mob.race === t.target) ||
(t.kind === 'boss' && (mob.boss || mob._afkElite));
if (hit) { t.got = num(t.got) + 1; changed = true; if (t.got >= Math.max(1, num(t.need))) logSys('<span class="text-amber-300">✦ 懸賞委託達成：' + esc(t.label) + '，回席琳神殿找米拉領獎。</span>');}
});
if (changed && typeof saveGame === 'function') saveGame();
}
}
} catch (e) {}
return r;
};
window.killMob.__afkBounty = true;
}
if (typeof window.interactNPC === 'function' &&!window.interactNPC.__afkBounty) {
var origInteract = window.interactNPC;
window.interactNPC = function (npcId, townId) {
var r = origInteract.apply(this, arguments);
try {
if (npcId === 'npc_bounty' && enabled()) {
var el = document.getElementById('interaction-content');
if (el) el.innerHTML = npcHTML();
}
} catch (e) {}
return r;
};
window.interactNPC.__afkBounty = true;
}
console.log('[AFK-bounty] hooks OK — 每日懸賞委託，入口席琳神殿米拉。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
