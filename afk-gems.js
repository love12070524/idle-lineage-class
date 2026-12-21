/* ============================================================================
* afk-gems.js — 強化石鑲嵌：全怪物掉強化石（一般 0.1%、頭目 2%），鑲進裝備加屬性。
* 核心不發獎的死亡不掉：安塔瑞斯已通關再殺、軍王之室小怪（比照核心掉落排除）。
* 紅強化石：傷害+1/2/4｜藍強化石：命中+1/2/4、魔傷+1/2/3
* 綠強化石：HP+2%/4%/7%｜黃強化石：AC-1/2/3、MR+3/6/10（一/二/三階）
* 孔數：武器 2、防具 2、飾品 1（含遺物）。拆卸收費 10,000 金幣/件，強化石全數返還。
* 入口：席琳神殿 NPC 魯比。強化石存在裝備實體 gems 陣列，隨存檔保存；
* 關閉外掛時加成不套用、強化石仍在裝備上，重新開啟即恢復。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return true; } // 永久生效，不設開關

var DROP_RATE = 0.001, BOSS_DROP_RATE = 0.02, REMOVE_COST = 10000;
var GEM_TYPES = [
{ key: 'ruby', label: '紅強化石', desc: '傷害', vals: [1, 2, 4], apply: function (b, v) { b.dmg += v;}},
{ key: 'sapphire', label: '藍強化石', desc: '命中/魔傷', vals: [1, 2, 4], apply: function (b, v, tier) { b.hit += v; b.mdmg += [1, 2, 3][tier];}},
{ key: 'emerald', label: '綠強化石', desc: 'HP%', vals: [2, 4, 7], apply: function (b, v) { b.hpPct += v;}},
{ key: 'topaz', label: '黃強化石', desc: 'AC/MR', vals: [1, 2, 3], apply: function (b, v, tier) { b.ac -= v; b.mr += [3, 6, 10][tier];}}
];
var TIER_LABEL = ['一階', '二階', '三階'];
var GEM_BY_ID = {};
GEM_TYPES.forEach(function (t) {
t.vals.forEach(function (v, tier) {
GEM_BY_ID['gem_' + t.key + '_' + (tier + 1)] = { type: t, tier: tier, val: v, name: TIER_LABEL[tier] + t.label};
});
});
var GEM_IDS = Object.keys(GEM_BY_ID);

function socketsFor(d) {
if (!d) return 0;
if (d.type === 'wpn' || d.type === 'arm') return 2;
if (d.type === 'acc') return 1;
return 0;
}

function registerGems() {
if (typeof DB === 'undefined' ||!DB.items) return;
GEM_IDS.forEach(function (id) {
if (DB.items[id]) return;
var g = GEM_BY_ID[id];
DB.items[id] = {
n: g.name, type: 'misc', eff: 'gem', p: 0, c: 'c-relic', gachaWeight: 0, noJunk: true,
img: 'assets/icons/items/元素石.png',
d: '鑲嵌強化石（' + g.type.desc + ' +' + g.val + '）。到席琳神殿找魯比鑲進裝備：武器/防具 2 孔、飾品 1 孔。'
};
});
}

function addNpc() {
try {
var town = DB.towns && DB.towns.town_sherine;
if (!town ||!Array.isArray(town.npcs)) return;
if (!town.npcs.some(function (n) { return n.id === 'npc_gems';})) {
town.npcs.push({ id: 'npc_gems', n: '魯比', title: '強化石鑲嵌', type: 'gems', d: '強化石匠魯比，能把強化石鑲進裝備，也能完整拆下返還。'});
}
if (!town.npcs.some(function (n) { return n.id === 'npc_gemfuse';})) {
town.npcs.push({ id: 'npc_gemfuse', n: '熔爐婆婆', title: '強化石合成', type: 'gemfuse', d: '熔爐婆婆能把低階強化石熔合成高階：一階 20 顆合二階、二階 15 顆合三階。'});
}
if (typeof TOWN_NPC_POS_OVERRIDE!== 'undefined') {
var ov = TOWN_NPC_POS_OVERRIDE.town_sherine || (TOWN_NPC_POS_OVERRIDE.town_sherine = {});
ov.npc_gems = [82, 88]; ov.npc_gemfuse = [92, 88];
}
} catch (e) {}
}

function gearList() {
var list = [];
Object.keys(player.eq || {}).forEach(function (k) {
var e = player.eq[k];
if (e && DB.items[e.id] && socketsFor(DB.items[e.id]) > 0) list.push({ it: e, isEq: 1});
});
(player.inv || []).forEach(function (i) {
if (DB.items[i.id] && socketsFor(DB.items[i.id]) > 0) list.push({ it: i, isEq: 0});
});
return list;
}

function npcHTML() {
var gems = (player.inv || []).filter(function (i) { return GEM_BY_ID[i.id] && (i.cnt || 0) > 0;});
var gemBtns = gems.length? gems.map(function (g) {
return '<button type="button" class="btn" style="margin:.2em" onclick="window.__afkGemPick(\'' + g.id + '\')">' +
GEM_BY_ID[g.id].name + ' ×' + g.cnt + '</button>';
}).join(''): '<span class="text-slate-400">背包裡沒有強化石（全怪物 0.1%、頭目 2% 掉落）。</span>';
var gear = gearList();
var gearRows = gear.length? gear.map(function (x) {
var d = DB.items[x.it.id];
var name = (typeof getItemFullName === 'function')? getItemFullName(x.it): d.n;
var socked = (x.it.gems || []).map(function (id) { return GEM_BY_ID[id]? GEM_BY_ID[id].name: '未知強化石';}).join('、') || '無';
var removeBtn = (x.it.gems && x.it.gems.length)
? '<button type="button" class="btn" onclick="window.__afkGemRemove(\'' + String(x.it.uid||'').replace(/[^A-Za-z0-9_-]/g,'') + '\',' + x.isEq + ')">拆下全部（' + REMOVE_COST.toLocaleString() + ' 金幣）</button>': '';
return '<div style="display:flex;justify-content:space-between;align-items:center;gap:.5em;padding:.3em 0;border-bottom:1px solid #1e293b">' +
'<span>' + name + (x.isEq? ' <span class="text-slate-400">裝備中</span>': '') +
'<br><span class="text-slate-400">孔 ' + (x.it.gems || []).length + '/' + socketsFor(d) + '：' + socked + '</span></span>' + removeBtn + '</div>';
}).join(''): '<span class="text-slate-400">沒有可鑲嵌的裝備。</span>';
return '<div style="padding:.5em;line-height:1.7">' +
'<p class="text-slate-300">「好強化石配好裝備。先選一顆強化石，再選要鑲的裝備。」</p>' +
'<p>紅強化石 傷害+1/2/4・藍強化石 命中+1/2/4、魔傷+1/2/3・綠強化石 HP+2%/4%/7%・黃強化石 AC-1/2/3、MR+3/6/10（一/二/三階）</p>' +
'<p><b>1. 選擇強化石</b><br>' + gemBtns + '</p>' +
'<p><b>2. 裝備孔位</b>（武器/防具 2 孔、飾品 1 孔，含遺物）</p>' + gearRows +
'<p><b>3. 強化石合成</b>（一階 20 顆→二階、二階 15 顆→三階）<br>' +
gems.filter(function (g) { return GEM_BY_ID[g.id].tier < 2; }).map(function (g) {
var need = GEM_BY_ID[g.id].tier === 0 ? 20 : 15;
return '<button type="button" class="btn" style="margin:.2em" ' + ((g.cnt || 0) >= need ? '' : 'disabled ') +
'onclick="window.__afkGemFuse(\'' + g.id + '\')">' + GEM_BY_ID[g.id].name + ' ×' + need + ' → 合成</button>';
}).join('') + '</p></div>';
}

window.__afkGemPick = function (gemId) {
if (!enabled() ||!GEM_BY_ID[gemId]) return;
var have = (player.inv || []).some(function (i) { return i.id === gemId && (i.cnt || 0) > 0;});
if (!have) return;
var gear = gearList().filter(function (x) { return (x.it.gems || []).length < socketsFor(DB.items[x.it.id]);});
var el = document.getElementById('interaction-content');
if (!el) return;
if (!gear.length) { logSys('<span class="text-amber-300">沒有還有空孔的裝備。</span>'); return;}
var btns = gear.map(function (x) {
var name = (typeof getItemFullName === 'function')? getItemFullName(x.it): DB.items[x.it.id].n;
return '<button type="button" class="btn" style="display:block;width:100%;margin:.3em 0;text-align:left" ' +
'onclick="window.__afkGemSocket(\'' + gemId + '\',\'' + String(x.it.uid||'').replace(/[^A-Za-z0-9_-]/g,'') + '\',' + x.isEq + ')">' + name +
' <span class="text-slate-400">孔 ' + (x.it.gems || []).length + '/' + socketsFor(DB.items[x.it.id]) + (x.isEq? '・裝備中': '') + '</span></button>';
}).join('');
el.innerHTML = '<div style="padding:.5em;line-height:1.7"><p>把 <b>' + GEM_BY_ID[gemId].name + '</b> 鑲進哪件裝備？</p>' + btns +
'<button type="button" class="btn" style="width:100%;margin-top:.5em" onclick="window.__afkGemBack()">取消</button></div>';
};

function fuseHTML() {
var gems = (player.inv || []).filter(function (i) { return GEM_BY_ID[i.id] && (i.cnt || 0) > 0;});
var btns = gems.filter(function (g) { return GEM_BY_ID[g.id].tier < 2; }).map(function (g) {
var need = GEM_BY_ID[g.id].tier === 0 ? 20 : 15;
return '<button type="button" class="btn" style="margin:.2em" ' + ((g.cnt || 0) >= need ? '' : 'disabled ') +
'onclick="window.__afkGemFuse(\'' + g.id + '\')">' + GEM_BY_ID[g.id].name + ' ×' + g.cnt + '（需 ' + need + '）→ 合成</button>';
}).join('') || '<span class="text-slate-400">背包裡沒有可合成的強化石。</span>';
return '<div style="padding:.5em;line-height:1.7"><p class="text-slate-300">「一階 20 顆熔成二階，二階 15 顆熔成三階。」</p><p>' + btns + '</p></div>';
}
window.__afkGemFuse = function (id) {
var g = GEM_BY_ID[id]; if (!g || g.tier >= 2) return;
var need = g.tier === 0 ? 20 : 15;
var stack = (player.inv || []).find(function (i) { return i.id === id; });
if (!stack || (stack.cnt || 0) < need) return;
stack.cnt -= need;
if (stack.cnt <= 0) player.inv = player.inv.filter(function (i) { return i !== stack; });
var nextId = 'gem_' + g.type.key + '_' + (g.tier + 2);
if (typeof gainItem === 'function') gainItem(nextId, 1, true);
if (typeof logSys === 'function') logSys('<span class="text-cyan-300 font-bold">✦ 合成 ' + GEM_BY_ID[nextId].name + ' ×1</span>');
if (typeof saveGame === 'function') saveGame();
var el = document.getElementById('interaction-content');
if (el) el.innerHTML = fuseHTML();
};
window.__afkGemBack = function () {
var el = document.getElementById('interaction-content');
if (el) el.innerHTML = npcHTML();
};

window.__afkGemSocket = function (gemId, uidv, isEq) {
if (!enabled() ||!GEM_BY_ID[gemId]) return;
var gem = (player.inv || []).find(function (i) { return i.id === gemId && (i.cnt || 0) > 0;});
var target = isEq
? Object.values(player.eq || {}).find(function (e) { return e && e.uid === uidv;})
: (player.inv || []).find(function (i) { return i.uid === uidv;});
if (!gem ||!target ||!DB.items[target.id]) return;
if (!Array.isArray(target.gems)) target.gems = [];
if (target.gems.length >= socketsFor(DB.items[target.id])) { logSys('<span class="text-red-400">這件裝備的孔已經滿了。</span>'); return;}
// 背包內堆疊裝備先拆一件，避免整疊共用強化石
if (!isEq && (target.cnt || 1) > 1) {
target.cnt -= 1;
var single = Object.assign({}, target, { cnt: 1, gems: target.gems.slice()});
if (typeof uid === 'function') single.uid = uid();
player.inv.push(single);
target = single;
}
gem.cnt -= 1;
if (gem.cnt <= 0) player.inv = player.inv.filter(function (i) { return i.uid!== gem.uid;});
target.gems.push(gemId);
var name = (typeof getItemFullName === 'function')? getItemFullName(target): DB.items[target.id].n;
logSys('<span class="text-amber-300 font-bold">✦ ' + GEM_BY_ID[gemId].name + ' 已鑲嵌進 ' + name + '。</span>');
if (typeof calcStats === 'function') calcStats();
if (typeof renderTabs === 'function') renderTabs();
if (typeof saveGame === 'function') saveGame();
window.__afkGemBack();
};

window.__afkGemRemove = function (uidv, isEq) {
if (!enabled()) return;
var target = isEq
? Object.values(player.eq || {}).find(function (e) { return e && e.uid === uidv;})
: (player.inv || []).find(function (i) { return i.uid === uidv;});
if (!target ||!target.gems ||!target.gems.length) return;
if ((player.gold || 0) < REMOVE_COST) { logSys('<span class="text-red-400">金幣不足，拆卸需要 ' + REMOVE_COST.toLocaleString() + ' 金幣。</span>'); return;}
player.gold -= REMOVE_COST;
var back = target.gems.slice();
target.gems = [];
back.forEach(function (id) { if (typeof gainItem === 'function') gainItem(id, 1, true);});
logSys('<span class="text-amber-300">已拆下 ' + back.length + ' 顆強化石並返還背包（-' + REMOVE_COST.toLocaleString() + ' 金幣）。</span>');
if (typeof calcStats === 'function') calcStats();
if (typeof renderTabs === 'function') renderTabs();
if (typeof saveGame === 'function') saveGame();
window.__afkGemBack();
};

function equippedBonuses() {
var b = { dmg: 0, hit: 0, mdmg: 0, hpPct: 0, ac: 0, mr: 0};
Object.values(player.eq || {}).forEach(function (e) {
if (!e ||!Array.isArray(e.gems)) return;
e.gems.forEach(function (id) {
var g = GEM_BY_ID[id];
if (g) g.type.apply(b, g.val, g.tier);
});
});
return b;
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
registerGems();
addNpc();
if (typeof window.killMob === 'function' &&!window.killMob.__afkGems) {
var origKill = window.killMob;
window.killMob = function (idx) {
var mob = null, wasDead = true;
try { mob = mapState.mobs[idx]; wasDead =!mob ||!!mob._dead;} catch (e) {}
var noReward = coreNoReward(mob);
var r = origKill.apply(this, arguments);
try {
if (enabled() && mob &&!wasDead && mob._dead && !noReward && !mob._infernoReviveAt &&!mob._infernoNoReward &&
mob.race!== '建築' && mob.race!== '寶箱' && typeof gainItem === 'function') {
if (Math.random() < (mob.boss? BOSS_DROP_RATE: DROP_RATE)) {
var type = GEM_TYPES[Math.floor(Math.random() * GEM_TYPES.length)];
var roll = Math.random();
var tier = roll < 0.05? 3: (roll < 0.30? 2: 1);
gainItem('gem_' + type.key + '_' + tier, 1);
}
}
} catch (e) {}
return r;
};
window.killMob.__afkGems = true;
}
if (typeof window.calcStats === 'function' &&!window.calcStats.__afkGems) {
var origCalc = window.calcStats;
window.calcStats = function () {
var r = origCalc.apply(this, arguments);
try {
if (enabled() && player && player.d && player.cls) {
var b = equippedBonuses();
if (b.dmg) player.d.extraDmg = (player.d.extraDmg || 0) + b.dmg;
if (b.hit) player.d.extraHit = (player.d.extraHit || 0) + b.hit;
if (b.mdmg) player.d.mdmg = (player.d.mdmg || 0) + b.mdmg;
if (b.ac) player.d.ac = (player.d.ac || 0) + b.ac;
if (b.mr) player.d.mr = (player.d.mr || 0) + b.mr;
if (b.hpPct) {
player.mhp = Math.floor(player.mhp * (1 + b.hpPct / 100));
if (player.hp > player.mhp) player.hp = player.mhp;
}
}
} catch (e) {}
return r;
};
window.calcStats.__afkGems = true;
}
if (typeof window.getItemFullName === 'function' &&!window.getItemFullName.__afkGems) {
var origName = window.getItemFullName;
window.getItemFullName = function (item) {
var r = origName.apply(this, arguments);
try {
if (enabled() && item && Array.isArray(item.gems) && item.gems.length) {
r += ' <span class="text-cyan-300">◆' + item.gems.map(function (id) {
return GEM_BY_ID[id]? GEM_BY_ID[id].name: '未知強化石';
}).join('・') + '</span>';
}
} catch (e) {}
return r;
};
window.getItemFullName.__afkGems = true;
}
if (typeof window.useItem === 'function' &&!window.useItem.__afkGems) {
var origUse = window.useItem;
window.useItem = function (u, silent) {
try {
if (!silent && enabled() && player &&!player.dead) {
var item = player.inv.find(function (i) { return i.uid === u;});
if (item && GEM_BY_ID[item.id]) {
logSys('<span class="text-amber-300">強化石要到席琳神殿找魯比鑲嵌。</span>');
return;
}
}
} catch (e) {}
return origUse.apply(this, arguments);
};
window.useItem.__afkGems = true;
}
if (typeof window.interactNPC === 'function' &&!window.interactNPC.__afkGems) {
var origInteract = window.interactNPC;
window.interactNPC = function (npcId, townId) {
var r = origInteract.apply(this, arguments);
try {
if ((npcId === 'npc_gems' || npcId === 'npc_gemfuse') && enabled()) {
var el = document.getElementById('interaction-content');
if (el) el.innerHTML = npcId === 'npc_gemfuse' ? fuseHTML() : npcHTML();
}
} catch (e) {}
return r;
};
window.interactNPC.__afkGems = true;
}
console.log('[AFK-gems] hooks OK — 強化石鑲嵌，入口席琳神殿魯比。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
