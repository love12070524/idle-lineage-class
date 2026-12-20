/* ============================================================================
 * afk-hub.js — 新功能總覽頁（小帆 2026-12-20 指定：入口做新頁面、依歸類分區）
 *
 * 入口：分頁列下方「🎮 新功能」按鈕，開啟總覽頁，依歸類分區列出新功能入口：
 * 每日（每日任務）／黑市（惡搞幣轉蛋、離線沙漏）／地圖（競技場、深海遺跡）／
 * 收集（套裝收集）／轉生（技能樹）。點任一項直接開啟對應功能。
 * ========================================================================== */
(function () {
'use strict';
function enabled() { return true; }

var CATS = [
{ n: '📅 每日', items: [
{ n: '📋 每日任務', d: '殺怪/強化/頭目，每日領惡搞幣', go: function () { if (window.__afkDailyOpen) window.__afkDailyOpen(); } }
] },
{ n: '🛒 黑市', items: [
{ n: '🎰 惡搞幣轉蛋', d: '100 惡搞幣抽遺物/賦予卷/強化石', go: function () { if (window.__afkGachaOpen) window.__afkGachaOpen(); } },
{ n: '⏳ 離線沙漏', d: '黑市販售，離線收益時間 ×2', go: function () { openMarket(); } }
] },
{ n: '🗺 地圖', items: [
{ n: '🏟 競技場', d: '連戰 10 隻頭目，通關領 500 惡搞幣＋稱號', go: function () { goMap('afk_arena'); } },
{ n: '🌊 深海遺跡', d: '65 級新地圖，新怪與新遺物', go: function () { goMap('afk_deepsea'); } }
] },
{ n: '🧩 收集', items: [
{ n: '🧩 套裝收集', d: '集齊套裝給永久加成', go: function () { if (window.__afkSetBonusOpen) window.__afkSetBonusOpen(); } }
] },
{ n: '🌳 轉生', items: [
{ n: '🌳 技能樹', d: '1 轉後每升 1 級 1 點，10 系自由配', go: function () { if (window.__afkSkillOpen) window.__afkSkillOpen(); } }
] }
];

function openMarket() {
try { if (typeof interactNPC === 'function') interactNPC('npc_pandora'); } catch (e) {}
}
function goMap(id) {
try {
window.__afkHubClose();
if (typeof changeMap === 'function') changeMap(id);
} catch (e) {}
}

var overlay = null;
function buildOverlay() {
if (overlay) return overlay;
overlay = document.createElement('div');
overlay.id = 'afk-hub-overlay';
overlay.style.cssText = 'display:none;position:fixed;inset:0;z-index:10050;background:rgba(2,6,23,.72);align-items:center;justify-content:center;padding:18px';
overlay.innerHTML =
'<div style="background:#14161f;border:2px solid #8b6a2f;border-radius:12px;max-width:460px;width:100%;max-height:86vh;overflow-y:auto;padding:16px;color:#e2e8f0">' +
'<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">🎮 新功能總覽</h3>' +
'<button type="button" class="btn" onclick="window.__afkHubClose()">關閉</button></div>' +
'<div id="afk-hub-body" style="margin-top:.5em"></div></div>';
overlay.addEventListener('click', function (e) { if (e.target === overlay) window.__afkHubClose(); });
document.body.appendChild(overlay);
return overlay;
}
function panelHTML() {
return CATS.map(function (cat, ci) {
var items = cat.items.map(function (it, ii) {
return '<button type="button" onclick="window.__afkHubGo(' + ci + ',' + ii + ')" style="display:block;width:100%;text-align:left;margin:.35em 0;padding:.6em .8em;border-radius:10px;border:1px solid #475569;background:linear-gradient(180deg,#1e293b,#0f172a);color:#e2e8f0;cursor:pointer">' +
'<b>' + it.n + '</b><br><span style="font-size:12px;color:#94a3b8">' + it.d + '</span></button>';
}).join('');
return '<h4 style="margin:.7em 0 .2em;color:#fcd34d">' + cat.n + '</h4>' + items;
}).join('');
}
window.__afkHubGo = function (ci, ii) {
try { CATS[ci].items[ii].go(); } catch (e) {}
};
window.__afkHubOpen = function () {
buildOverlay();
overlay.style.display = 'flex';
var el = document.getElementById('afk-hub-body');
if (el) el.innerHTML = panelHTML();
};
window.__afkHubClose = function () { if (overlay) overlay.style.display = 'none'; };

function addEntry() {
try {
var panel = document.getElementById('tab-content-panel');
if (!panel || !panel.parentNode) return;
if (document.getElementById('afk-hub-entry')) return;
var row = document.getElementById('afk-daily-row');
if (!row) {
row = document.createElement('div');
row.id = 'afk-daily-row';
row.style.cssText = 'display:flex;gap:6px;margin:6px 0';
panel.parentNode.insertBefore(row, panel);
}
var b = document.createElement('button');
b.id = 'afk-hub-entry';
b.type = 'button';
b.textContent = '🎮 新功能';
b.style.cssText = 'flex:1 1 0;min-width:0;margin:0;padding:.6em;border-radius:10px;border:1px solid #b45309;background:linear-gradient(180deg,#451a03,#78350f);color:#fde68a;font-size:14px;font-weight:bold;cursor:pointer;white-space:nowrap';
b.addEventListener('click', function () { window.__afkHubOpen(); });
row.insertBefore(b, row.firstChild);
} catch (e) {}
}

function init() {
addEntry();
setInterval(addEntry, 2000);
console.log('[AFK-hub] hooks OK — 新功能總覽頁已就緒。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
