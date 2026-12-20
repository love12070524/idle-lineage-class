/* ============================================================================
* afk-setbonus.js — 套裝收集獎勵：曾取得套裝全部件（背包/裝備/倉庫掃描＋取得記錄）
* 即永久加成 HP+150、MP+50、傷害+2（每套各一份、可疊加），經 calcStats 注入。
* 入口：遊戲內分頁列下方「🧩 套裝收集」按鈕。記錄存 player.afkSetOwned。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return true; } // 永久生效，不設開關

var BONUS = { hp: 150, mp: 50, dmg: 2 };
var SET_CN = { orin: '歐林西瑪套裝', icequeen_charm: '冰之女王魅力套裝', frost: '寒冰套裝', bluepirate: '藍海賊套裝', deepbluepirate: '深藍海賊套裝', lizard: '蜥蜴人套裝', emperor: '真．冥皇套裝', priest: '司祭苦行套裝' };
var groups = null; // setId -> { name, items:[ids] }
var lastWhScan = 0;

function buildGroups() {
if (groups) return groups;
groups = {};
try {
Object.keys(DB.items).forEach(function (id) {
var d = DB.items[id];
if (!d || !d.set) return;
if (!groups[d.set]) groups[d.set] = { name: d.set, items: [] };
groups[d.set].items.push(id);
});
if (DB.sets) Object.keys(DB.sets).forEach(function (sid) {
var s = DB.sets[sid];
if (groups[sid]) groups[sid].name = s.n || groups[sid].name;
// DB.sets 的 key 是 set_0…，物品的 set 標籤是 oasis/gnome…：用部件反查中文名
if (s && s.items) s.items.forEach(function (iid) {
var d = DB.items[iid];
if (d && d.set && groups[d.set] && groups[d.set].name === d.set) groups[d.set].name = s.n;
});
});
Object.keys(groups).forEach(function (sid) {
if (groups[sid].name === sid) {
var s2 = DB.sets && DB.sets[sid];
groups[sid].name = (s2 && s2.n) || SET_CN[sid] || sid;
}
});
} catch (e) {}
return groups;
}

function owned() {
if (!player.afkSetOwned) player.afkSetOwned = {};
return player.afkSetOwned;
}
function record(id) {
if (!id) return;
var d = DB.items[id];
if (d && d.set) owned()[id] = true;
}
function scan() {
if (!player || !player.cls) return;
try {
(player.inv || []).forEach(function (i) { record(i.id); });
Object.values(player.eq || {}).forEach(function (e) { if (e) record(e.id); });
var now = Date.now();
if (now - lastWhScan > 10000 && typeof loadWarehouse === 'function') {
lastWhScan = now;
var wh = loadWarehouse();
if (wh && Array.isArray(wh.items)) wh.items.forEach(function (i) { record(i.id); });
}
} catch (e) {}
}

function completedSets() {
var g = buildGroups(), o = owned(), out = [];
Object.keys(g).forEach(function (sid) {
var items = g[sid].items;
if (items.length && items.every(function (id) { return o[id]; })) out.push(sid);
});
return out;
}
window.__afkSetBonusInfo = function () {
scan();
var g = buildGroups(), o = owned();
var sets = Object.keys(g).map(function (sid) {
var items = g[sid].items;
var got = items.filter(function (id) { return o[id]; }).length;
return { id: sid, name: g[sid].name, got: got, total: items.length, done: got >= items.length };
});
var doneCount = sets.filter(function (s) { return s.done; }).length;
return { sets: sets, doneCount: doneCount, bonus: { hp: BONUS.hp * doneCount, mp: BONUS.mp * doneCount, dmg: BONUS.dmg * doneCount } };
};

// ---------- 面板 ----------
var overlay = null;
function buildOverlay() {
if (overlay) return overlay;
overlay = document.createElement('div');
overlay.id = 'afk-setbonus-overlay';
overlay.style.cssText = 'display:none;position:fixed;inset:0;z-index:10050;background:rgba(2,6,23,.72);align-items:center;justify-content:center;padding:18px';
overlay.innerHTML =
'<div style="background:#14161f;border:2px solid #8b6a2f;border-radius:12px;max-width:460px;width:100%;max-height:86vh;overflow-y:auto;padding:16px;color:#e2e8f0">' +
'<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">🧩 套裝收集</h3>' +
'<button type="button" class="btn" onclick="window.__afkSetBonusClose()">關閉</button></div>' +
'<div id="afk-setbonus-body" style="line-height:1.8;margin-top:.5em"></div></div>';
overlay.addEventListener('click', function (e) { if (e.target === overlay) window.__afkSetBonusClose(); });
document.body.appendChild(overlay);
return overlay;
}
function panelHTML() {
if (!player || !player.cls) return '<p>請先進入遊戲再查看套裝收集。</p>';
var info = window.__afkSetBonusInfo();
var g = buildGroups(), o = owned();
var rows = info.sets.map(function (s) {
var items = (g[s.id] ? g[s.id].items : []).map(function (id) {
var nm = (DB.items[id] && DB.items[id].n) || id;
return o[id] ? '<span style="color:#86efac">✓' + nm + '</span>' : '<span style="color:#64748b">' + nm + '</span>';
}).join('、');
return '<div style="padding:.3em 0;border-bottom:1px solid #1e293b">' +
'<div style="display:flex;justify-content:space-between"><span>' + (s.done ? '✅ ' : '') + s.name + '</span><b>' + s.got + '/' + s.total + '</b></div>' +
'<div style="font-size:12px;line-height:1.6">' + items + '</div></div>';
}).join('');
return '<p>已集齊 <b>' + info.doneCount + '</b> 套・永久加成：HP +' + info.bonus.hp + '、MP +' + info.bonus.mp + '、傷害 +' + info.bonus.dmg + '</p>' +
'<p class="text-slate-400">每集齊一套：HP+150、MP+50、傷害+2（曾取得即算，不必穿著）。</p>' + rows;
}
window.__afkSetBonusOpen = function () {
buildOverlay();
overlay.style.display = 'flex';
var el = document.getElementById('afk-setbonus-body');
if (el) el.innerHTML = panelHTML();
};
window.__afkSetBonusClose = function () { if (overlay) overlay.style.display = 'none'; };

function addEntry() {
try {
// 入口歸類在「收藏」面板內（小帆 2026-12-20）；總覽頁收集區也可進入
var panel = document.getElementById('collection-panel');
if (!panel || document.getElementById('afk-setbonus-entry')) return;
var col = panel.querySelector('.flex.flex-col.gap-3');
if (!col) return;
var b = document.createElement('button');
b.id = 'afk-setbonus-entry';
b.type = 'button';
b.className = 'btn py-5 text-xl font-bold';
b.style.cssText = 'background:linear-gradient(135deg,#3b0764,#7c3aed);color:#ddd6fe;border-color:#8b5cf6';
b.textContent = '🧩 套裝收集';
b.addEventListener('click', function () {
try { if (typeof closeCollectionPanel === 'function') closeCollectionPanel(); } catch (e) {}
window.__afkSetBonusOpen();
});
col.appendChild(b);
} catch (e) {}
}

function init() {
buildGroups();
addEntry();
setInterval(addEntry, 2000);
if (typeof window.gainItem === 'function' && !window.gainItem.__afkSetBonus) {
var origGain = window.gainItem;
window.gainItem = function (id) {
var r = origGain.apply(this, arguments);
try { if (player && player.cls) record(id); } catch (e) {}
return r;
};
window.gainItem.__afkSetBonus = true;
}
if (typeof window.calcStats === 'function' && !window.calcStats.__afkSetBonus) {
var origCalc = window.calcStats;
window.calcStats = function () {
var r = origCalc.apply(this, arguments);
try {
if (enabled() && player && player.cls && player.d) {
scan();
var n = completedSets().length;
if (n > 0) {
player.mhp = (player.mhp || 0) + BONUS.hp * n;
player.mmp = (player.mmp || 0) + BONUS.mp * n;
player.d.extraDmg = (player.d.extraDmg || 0) + BONUS.dmg * n;
if (player.hp > player.mhp) player.hp = player.mhp;
if (player.mp > player.mmp) player.mp = player.mmp;
}
}
} catch (e) {}
return r;
};
window.calcStats.__afkSetBonus = true;
}
console.log('[AFK-setbonus] hooks OK — 套裝收集獎勵，入口分頁列下方。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
