/* ============================================================================
* afk-gacha.js — 惡搞幣轉蛋：100 惡搞幣/抽（十連 1,000）。
* 獎池：遺物 5%（隨機既有遺物）、賦予卷軸 10%、強化石 1 級 30%、金幣 55%（5,000–20,000）。
* 入口：黑市（潘朵拉）面板內的「🎰 惡搞幣轉蛋」按鈕。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return true; } // 永久生效，不設開關

var PRICE = 100;
var GEMS = ['gem_ruby_1', 'gem_sapphire_1', 'gem_emerald_1', 'gem_topaz_1'];

function coins() {
try {
if (typeof pandoraGetSharedDiamonds === 'function') return pandoraGetSharedDiamonds() || 0;
var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
if (!raw) return 0;
var un = (typeof _saveUnwrap === 'function') ? _saveUnwrap(raw) : raw;
var txt = (un && typeof un === 'object') ? un.payload : un;
return (JSON.parse(txt) || {}).diamonds || 0;
} catch (e) { return 0; }
}
function addCoins(n) {
try {
if (typeof pandoraAdjustSharedDiamonds === 'function') {
var r = pandoraAdjustSharedDiamonds(n);
return !!(r && r.ok);
}
var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
var un = raw ? ((typeof _saveUnwrap === 'function') ? _saveUnwrap(raw) : raw) : null;
var txt = (un && typeof un === 'object') ? un.payload : un;
var st = txt ? JSON.parse(txt) : { diamonds: 0 };
st.diamonds = (st.diamonds || 0) + n;
if (st.diamonds < 0) return false;
if (typeof _lzSet !== 'function') return false;
return !!_lzSet('fb5_pandora_relic_market_v1', typeof _saveWrap === 'function' ? _saveWrap(JSON.stringify(st)) : JSON.stringify(st)); // 後備寫入失敗不可報成功
} catch (e) { return false; }
}

function relicPool() {
var out = [];
try {
Object.keys(DB.items).forEach(function (id) {
var d = DB.items[id];
if (d && d.relic && !d.afkTrue && !d.afkWB) out.push(id); // 真・進化版與世界王專屬遺物不進轉蛋池
});
} catch (e) {}
return out;
}

function rollOne() {
var r = Math.random();
if (r < 0.05) {
var pool = relicPool();
if (pool.length) {
var id = pool[Math.floor(Math.random() * pool.length)];
gainItem(id, 1, true);
return { kind: 'relic', id: id, label: '✨ 遺物：' + DB.items[id].n };
}
}
if (r < 0.15) {
gainItem('scroll_anc_weapon', 1, true);
return { kind: 'scroll', id: 'scroll_anc_weapon', label: '📜 賦予卷軸 ×1' };
}
if (r < 0.45) {
var gems = GEMS.filter(function (g) { return DB.items[g]; });
if (gems.length) {
var gid = gems[Math.floor(Math.random() * gems.length)];
gainItem(gid, 1, true);
return { kind: 'gem', id: gid, label: '💎 ' + DB.items[gid].n + ' ×1' };
}
}
var gold = 5000 + Math.floor(Math.random() * 15001);
player.gold = (player.gold || 0) + gold;
return { kind: 'gold', gold: gold, label: '🪙 金幣 +' + gold.toLocaleString() };
}

window.__afkGachaRoll = function (n) {
if (!player || !player.cls) return null;
n = n === 10 ? 10 : 1;
var cost = PRICE * n;
if (coins() < cost) {
logSys('<span class="text-red-400">惡搞幣不足（需要 ' + cost + '，目前 ' + coins().toLocaleString() + '）。</span>');
return null;
}
if (!addCoins(-cost)) return null;
var results = [];
for (var i = 0; i < n; i++) results.push(rollOne());
logSys('<span class="text-cyan-300">🎰 轉蛋 ' + n + ' 抽：' + results.map(function (x) { return x.label; }).join('、') + '</span>');
if (typeof saveGame === 'function') saveGame();
refreshPanel(results);
return results;
};

// ---------- 面板 ----------
var overlay = null, lastResults = null;
function buildOverlay() {
if (overlay) return overlay;
overlay = document.createElement('div');
overlay.id = 'afk-gacha-overlay';
overlay.style.cssText = 'display:none;position:fixed;inset:0;z-index:10050;background:rgba(2,6,23,.72);align-items:center;justify-content:center;padding:18px';
overlay.innerHTML =
'<div style="background:#14161f;border:2px solid #8b6a2f;border-radius:12px;max-width:440px;width:100%;max-height:86vh;overflow-y:auto;padding:16px;color:#e2e8f0">' +
'<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">🎰 惡搞幣轉蛋</h3>' +
'<button type="button" class="btn" onclick="window.__afkGachaClose()">關閉</button></div>' +
'<div id="afk-gacha-body" style="line-height:1.8;margin-top:.5em"></div></div>';
overlay.addEventListener('click', function (e) { if (e.target === overlay) window.__afkGachaClose(); });
document.body.appendChild(overlay);
return overlay;
}
function panelHTML() {
var h = '<p>目前惡搞幣：<b>' + coins().toLocaleString() + '</b></p>' +
'<p class="text-slate-300">獎池：遺物 5%・賦予卷軸 10%・強化石 30%・金幣 55%（5,000–20,000）</p>' +
'<div style="display:flex;gap:.5em">' +
'<button type="button" class="btn" style="flex:1" onclick="window.__afkGachaRoll(1)">單抽（100）</button>' +
'<button type="button" class="btn" style="flex:1" onclick="window.__afkGachaRoll(10)">十連抽（1,000）</button></div>';
if (lastResults) {
h += '<div style="margin-top:.6em;border-top:1px solid #1e293b;padding-top:.4em">' +
lastResults.map(function (x) { return '<div>' + x.label + '</div>'; }).join('') + '</div>';
}
return h;
}
function refreshPanel(results) {
if (results) lastResults = results;
if (!overlay || overlay.style.display === 'none') return;
var el = document.getElementById('afk-gacha-body');
if (el) el.innerHTML = panelHTML();
}
window.__afkGachaOpen = function () {
buildOverlay();
overlay.style.display = 'flex';
refreshPanel();
};
window.__afkGachaClose = function () { if (overlay) overlay.style.display = 'none'; };
window.__afkGachaCoins = coins;

// ---------- 黑市入口 ----------
function appendEntry() {
try {
var el = document.getElementById('interaction-content');
if (!el) return;
if (!el.querySelector('#pandora-msg')) return; // 只在黑市面板顯示時
if (document.getElementById('afk-gacha-entry')) return;
var wrap = document.createElement('div');
wrap.id = 'afk-gacha-entry';
wrap.style.cssText = 'margin-top:.6em;border-top:1px solid #334155;padding-top:.6em';
wrap.innerHTML = '<button type="button" class="btn" style="width:100%" onclick="window.__afkGachaOpen()">🎰 惡搞幣轉蛋（100 惡搞幣/抽）</button>';
el.appendChild(wrap);
} catch (e) {}
}

function init() {
if (typeof window.interactNPC === 'function' && !window.interactNPC.__afkGacha) {
var origInteract = window.interactNPC;
window.interactNPC = function (npcId, townId) {
var r = origInteract.apply(this, arguments);
if (npcId === 'npc_pandora' && enabled()) setTimeout(appendEntry, 60);
return r;
};
window.interactNPC.__afkGacha = true;
}
setInterval(appendEntry, 800); // 黑市面板會即時重繪，保底補回入口
console.log('[AFK-gacha] hooks OK — 惡搞幣轉蛋，入口黑市面板。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
