/* afk-extras2.js - 小百科補充/背包篩選/每日世界王討伐/惡搞幣商店/轉生被動/寵物傭兵強化/紀錄（永久） */
(function () {
'use strict';
var TAG = '[AFK-extras2]';
function coins() {
try {
var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
var st = raw ? JSON.parse(typeof _saveUnwrap === 'function' ? _saveUnwrap(raw) : raw) : { diamonds: 0 };
return st.diamonds || 0;
} catch (e) { return 0; }
}
function addCoins(n) {
try {
var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
var st = raw ? JSON.parse(typeof _saveUnwrap === 'function' ? _saveUnwrap(raw) : raw) : { diamonds: 0 };
st.diamonds = (st.diamonds || 0) + n;
if (st.diamonds < 0) return false;
if (typeof _lzSet === 'function') _lzSet('fb5_pandora_relic_market_v1', typeof _saveWrap === 'function' ? _saveWrap(JSON.stringify(st)) : JSON.stringify(st));
return true;
} catch (e) { return false; }
}
function weekKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
var SHOP = [
{ id: 'scroll_relic_weapon', price: 50000 },
{ id: 'scroll_relic_armor', price: 30000 },
{ id: 'scroll_relic_acc', price: 30000 },
{ id: 'gem_red_1', price: 20000 },
{ id: 'gem_blue_1', price: 20000 },
{ id: 'gem_green_1', price: 20000 },
{ id: 'gem_yellow_1', price: 20000 },
{ id: 'panacea_str', price: 100000 },
{ id: 'panacea_dex', price: 100000 },
{ id: 'panacea_con', price: 100000 },
{ id: 'panacea_int', price: 100000 },
{ id: 'panacea_wis', price: 100000 },
{ id: 'panacea_cha', price: 100000 }
];
function shopHTML() {
var h = '<div style="padding:1em;line-height:1.8"><h3>惡搞幣商店</h3><p>目前惡搞幣：<b>' + coins().toLocaleString() + '</b></p>';
SHOP.forEach(function (s, i) {
var d = DB.items[s.id];
h += '<button type="button" class="btn" style="display:block;width:100%;margin:.3em 0;text-align:left" onclick="window.__afkCoinShop(' + i + ')">' + (d ? d.n : s.id) + ' - ' + s.price.toLocaleString() + ' 惡搞幣</button>';
});
return h + '</div>';
}
window.__afkCoinShop = function (i) {
var s = SHOP[i]; if (!s) return;
if (coins() < s.price) { if (typeof logSys === 'function') logSys('<span class="text-red-400">惡搞幣不足。</span>'); return; }
if (!addCoins(-s.price)) return;
if (typeof gainItem === 'function') gainItem(s.id, 1);
if (typeof logSys === 'function') logSys('<span class="text-cyan-300">購買 ' + (DB.items[s.id] ? DB.items[s.id].n : s.id) + '，剩餘惡搞幣 ' + coins().toLocaleString() + '</span>');
var el = document.getElementById('interaction-content'); if (el) el.innerHTML = shopHTML();
if (typeof saveGame === 'function') saveGame();
};
function recordsHTML() {
var p = (typeof player !== 'undefined' && player) ? player : {};
return '<div style="padding:1em;line-height:2"><h3>本機紀錄</h3>' +
'<p>試煉塔最高層：' + (p.afkTowerBest || 0) + '</p>' +
'<p>菁英討伐：' + (p.afkEliteKills || 0) + '</p>' +
'<p>惡搞幣：' + coins().toLocaleString() + '</p>' +
'<p>轉生次數：' + (p.rebirth || 0) + ' / 10</p>' +
'<p>寵物強化 Lv.' + (p.afkPetEnh || 0) + '／傭兵強化 Lv.' + (p.afkAllyEnh || 0) + '</p></div>';
}
function petHTML() {
var p = player || {};
var pc = 50000 * ((p.afkPetEnh || 0) + 1), ac = 50000 * ((p.afkAllyEnh || 0) + 1);
return '<div style="padding:1em;line-height:1.9"><h3>寵物／傭兵強化</h3>' +
'<p>寵物強化 Lv.' + (p.afkPetEnh || 0) + '（每級傷害/命中 +1，上限 20）</p>' +
'<button type="button" class="btn" onclick="window.__afkPetEnh(1)">強化寵物（' + pc.toLocaleString() + ' 金幣）</button>' +
'<p>傭兵強化 Lv.' + (p.afkAllyEnh || 0) + '（每級傷害/命中 +1，上限 20）</p>' +
'<button type="button" class="btn" onclick="window.__afkPetEnh(2)">強化傭兵（' + ac.toLocaleString() + ' 金幣）</button></div>';
}
window.__afkPetEnh = function (kind) {
if (!player) return;
var key = kind === 1 ? 'afkPetEnh' : 'afkAllyEnh';
var lv = player[key] || 0;
if (lv >= 20) { if (typeof logSys === 'function') logSys('<span class="text-red-400">已達強化上限 20。</span>'); return; }
var cost = 50000 * (lv + 1);
if ((player.gold || 0) < cost) { if (typeof logSys === 'function') logSys('<span class="text-red-400">金幣不足。</span>'); return; }
player.gold -= cost; player[key] = lv + 1;
if (typeof logSys === 'function') logSys('<span class="text-amber-300">' + (kind === 1 ? '寵物' : '傭兵') + '強化成功 Lv.' + player[key] + '</span>');
var el = document.getElementById('interaction-content'); if (el) el.innerHTML = petHTML();
if (typeof calcStats === 'function') calcStats();
if (typeof saveGame === 'function') saveGame();
if (typeof updateUI === 'function') updateUI();
};
function bossHTML() {
var done = player && player.afkWeeklyBoss === weekKey();
return '<div style="padding:1em;line-height:1.9"><h3>每日世界王討伐</h3>' +
'<p>每日可挑戰一次強化頭目，勝利獎勵惡搞幣 150,000～300,000（依當日世界王種類）＋遺物卷軸隨機一張，每日更新種類與獎勵、每日重置挑戰次數。</p>' +
(done ? '<p class="text-slate-400">今日已挑戰，明天再來。</p>' :
'<button type="button" class="btn" onclick="window.__afkWeeklyBoss()">挑戰世界王</button>') + '</div>';
}
window.__afkWeeklyBoss = function () {
try {
if (!player || player.afkWeeklyBoss === weekKey()) return;
player.afkWeeklyBoss = weekKey();
if (typeof changeMap === 'function') changeMap('training');
setTimeout(function () {
try {
if (typeof mapState !== 'undefined' && mapState.mobs && typeof spawnMob === 'function') {
for (var i = 0; i < mapState.mobs.length; i++) spawnMob(i);
var mob = mapState.mobs[0];
if (mob) {
var variants = ['惡搞魔龍','煉獄炎魔','深淵海妖','亡靈君王','雷霆巨獸','暗影刺客','冰霜女王']; var vi = new Date().getDate() % variants.length; mob.n = '世界王・' + variants[vi]; mob._afkBossReward = 150000 + vi * 25000; mob._afkWeeklyBoss = true; mob.boss = true;
mob.hp = mob.mhp = Math.floor((mob.mhp || mob.hp || 1000) * 20);
if (mob.dmg) mob.dmg = Math.floor(mob.dmg * 2);
}
if (typeof renderMobs === 'function') renderMobs();
}
} catch (e) {}
}, 600);
if (typeof logSys === 'function') logSys('<span class="text-red-400 font-bold">每日世界王討伐出現了！</span>');
if (typeof saveGame === 'function') saveGame();
} catch (e) {}
};
function init() {
// 1 小百科補充：注入說明到小百科面板（開啟時附加）
setInterval(function () {
try {
var panels = document.querySelectorAll('[id*="wiki"],[class*="wiki"]');
panels.forEach(function (el) {
if (el.dataset.afkExtra || el.offsetParent === null || el.tagName === 'BUTTON' || el.offsetHeight < 300) return;
el.dataset.afkExtra = '1';
var div = document.createElement('div');
div.style.cssText = 'padding:1em;line-height:1.8;border-top:1px solid #334155';
div.innerHTML = '<h3>煉獄／新套裝／惡搞幣</h3>' +
'<p>煉獄：65 級非經典模式可開，五種難度，討伐目標 1500，神殿可兌換獎勵；低血自動撤退可在外掛清單開。</p>' +
'<p>新套裝與雙匕首：上游 v4.0 新增，套裝件數達標有額外加成，詳見裝備說明。</p>' +
'<p>惡搞幣：打怪掉落（一般怪 0.1%、頭目 1%），黑市遺物用惡搞幣購買，販售遺物給惡搞幣比照金幣金額；席琳神殿惡搞幣商店可買遺物卷軸、強化石、萬能藥。</p>';
el.appendChild(div);
});
} catch (e) {}
}, 2000);
// 4 背包篩選
setInterval(function () {
try {
var panel = document.getElementById('tab-content-panel');
if (!panel || document.getElementById('afk-inv-filter')) return;
var bar = document.createElement('div');
bar.id = 'afk-inv-filter';
bar.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;margin:4px 0';
['全部', '遺物', '卷軸', '強化石'].forEach(function (label) {
var b = document.createElement('button');
b.type = 'button'; b.textContent = label; b.className = 'btn';
b.style.cssText = 'padding:.3em .7em;font-size:13px';
b.onclick = function () {
panel.querySelectorAll(':scope > *').forEach(function (row) {
if (row === bar) return;
var t = row.textContent || '';
var show = label === '全部' || t.indexOf(label) >= 0 || (label === '卷軸' && t.indexOf('卷軸') >= 0);
row.style.display = show ? '' : 'none';
});
};
bar.appendChild(b);
});
panel.insertBefore(bar, panel.firstChild);
} catch (e) {}
}, 2000);
// 7 轉生被動 + 8 寵物傭兵加成（calcStats 後處理）
if (typeof window.calcStats === 'function' && !window.calcStats.__afkExtras2) {
var origCalc = window.calcStats;
window.calcStats = function () {
var r = origCalc.apply(this, arguments);
try {
if (player && player.d) {
var rb = Math.min(10, player.rebirth || 0);
if (rb >= 1) player.d.extraDmg = (player.d.extraDmg || 0) + rb * 2;
if (rb >= 3) player.d.extraHit = (player.d.extraHit || 0) + rb;
if (rb >= 5) player.d.mdmg = (player.d.mdmg || 0) + rb;
if (rb >= 10) { player.d.extraDmg += 10; player.d.extraHit += 10; }
var pet = player.afkPetEnh || 0, ally = player.afkAllyEnh || 0;
if (player._allyName && ally) { player.d.extraDmg = (player.d.extraDmg || 0) + ally; player.d.extraHit = (player.d.extraHit || 0) + ally; }
}
} catch (e) {}
return r;
};
window.calcStats.__afkExtras2 = true;
}
// 5 世界王獎勵（killMob 後處理）
if (typeof window.killMob === 'function' && !window.killMob.__afkExtras2) {
var origKill = window.killMob;
window.killMob = function (idx) {
var mob = null;
try { mob = (typeof mapState !== 'undefined' && mapState.mobs) ? mapState.mobs[idx] : null; } catch (e) {}
var isBoss = mob && mob._afkWeeklyBoss;
var r = origKill.apply(this, arguments);
if (isBoss) {
addCoins(mob && mob._afkBossReward ? mob._afkBossReward : 200000);
var ids = ['scroll_relic_weapon', 'scroll_relic_armor', 'scroll_relic_acc'];
if (typeof gainItem === 'function') gainItem(ids[Math.floor(Math.random() * 3)], 1);
if (typeof logSys === 'function') logSys('<span class="text-amber-300 font-bold">討伐世界王！惡搞幣 +' + (mob && mob._afkBossReward ? mob._afkBossReward : 200000).toLocaleString() + '（目前 ' + coins().toLocaleString() + '）</span>');
if (typeof saveGame === 'function') saveGame();
}
return r;
};
window.killMob.__afkExtras2 = true;
}
// NPC 註冊（席琳神殿）
try {
var town = DB.towns && DB.towns.town_sherine;
if (town) {
[['npc_coinshop', '金幣婆婆', '惡搞幣商店', '用惡搞幣購買遺物卷軸、強化石與萬能藥。'],
['npc_petenh', '馴獸師阿滿', '寵物傭兵強化', '花金幣強化寵物與傭兵。'],
['npc_records', '紀錄員', '本機紀錄', '查看試煉塔、菁英討伐、惡搞幣與轉生紀錄。']].forEach(function (n) {
if (!town.npcs.some(function (x) { return x.id === n[0]; })) {
town.npcs.push({ id: n[0], n: n[1], title: n[2], type: n[0], d: n[3] });
}
});
}
} catch (e) {}
if (typeof window.interactNPC === 'function' && !window.interactNPC.__afkExtras2) {
var origInteract = window.interactNPC;
window.interactNPC = function (npcId, townId) {
var r = origInteract.apply(this, arguments);
var el = document.getElementById('interaction-content');
if (el) {
if (npcId === 'npc_coinshop') el.innerHTML = shopHTML();
else if (npcId === 'npc_worldboss') el.innerHTML = bossHTML();
else if (npcId === 'npc_petenh') el.innerHTML = petHTML();
else if (npcId === 'npc_records') el.innerHTML = recordsHTML();
}
return r;
};
window.interactNPC.__afkExtras2 = true;
}
// 每日世界王討伐入口：地圖列左邊按鈕（不設 NPC）
setInterval(function () {
try {
var sel = document.getElementById('map-category');
if (!sel || document.getElementById('afk-worldboss-btn')) return;
var b = document.createElement('button');
b.id = 'afk-worldboss-btn'; b.type = 'button'; b.textContent = '每日世界王討伐';
b.className = 'bg-red-950 hover:bg-red-900 px-3 py-1 text-red-200 font-bold border border-red-700 rounded text-sm shadow-md whitespace-nowrap';
b.onclick = function () {
var ov = document.createElement('div');
ov.id = 'afk-worldboss-ov';
ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9999;display:flex;align-items:center;justify-content:center';
ov.innerHTML = '<div style="background:#0f172a;border:1px solid #7f1d1d;border-radius:12px;max-width:420px;width:92%">' + bossHTML() +
'<button type="button" class="btn" style="display:block;width:92%;margin:0 auto 1em" onclick="document.getElementById(\'afk-worldboss-ov\').remove()">關閉</button></div>';
document.body.appendChild(ov);
};
sel.parentNode.insertBefore(b, sel);
} catch (e) {}
}, 1500);
console.log(TAG + ' hooks OK');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
