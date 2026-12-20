/* ============================================================================
* afk-daily.js — 每日任務：擊殺 500 隻／強化 5 次／擊殺頭目 1 隻，
* 每項獎勵 30 惡搞幣，三項全領再 +50。跨日自動重置。
* 入口：首頁「📋 每日任務」按鈕＋遊戲內分頁列下方同名按鈕。進度存 player.afkDaily。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return true; } // 永久生效，不設開關

var NEED = { kills: 500, enh: 5, boss: 1 };
var REWARD = 30, ALL_BONUS = 50;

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
if (typeof _lzSet === 'function') _lzSet('fb5_pandora_relic_market_v1', typeof _saveWrap === 'function' ? _saveWrap(JSON.stringify(st)) : JSON.stringify(st));
return true;
} catch (e) { return false; }
}

function dayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function ensure() {
if (!player || !player.cls) return null;
var today = dayKey();
var s = player.afkDaily;
if (!s || s.date !== today) {
player.afkDaily = { date: today, kills: 0, enh: 0, boss: 0, claimed: {}, allClaimed: false };
}
return player.afkDaily;
}
function save() { try { if (typeof saveGame === 'function' && player && player.cls) saveGame(); } catch (e) {} }

function bump(kind, n) {
var s = ensure(); if (!s) return;
s[kind] = (s[kind] || 0) + (n || 1);
save();
refreshPanel();
}

// ---------- 面板 ----------
var overlay = null;
function buildOverlay() {
if (overlay) return overlay;
overlay = document.createElement('div');
overlay.id = 'afk-daily-overlay';
overlay.style.cssText = 'display:none;position:fixed;inset:0;z-index:10050;background:rgba(2,6,23,.72);align-items:center;justify-content:center;padding:18px';
overlay.innerHTML =
'<div style="background:#14161f;border:2px solid #8b6a2f;border-radius:12px;max-width:440px;width:100%;max-height:86vh;overflow-y:auto;padding:16px;color:#e2e8f0">' +
'<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">📋 每日任務</h3>' +
'<button type="button" class="btn" onclick="window.__afkDailyClose()">關閉</button></div>' +
'<div id="afk-daily-body" style="line-height:1.8;margin-top:.5em"></div></div>';
overlay.addEventListener('click', function (e) { if (e.target === overlay) window.__afkDailyClose(); });
document.body.appendChild(overlay);
return overlay;
}
function rowHTML(label, got, need, key, s) {
var done = got >= need;
var btn = s.claimed[key] ? '<span class="text-slate-500">已領取</span>'
: done ? '<button type="button" class="btn" onclick="window.__afkDailyClaim(\'' + key + '\')">領取 ' + REWARD + ' 惡搞幣</button>'
: '<span class="text-slate-400">進行中</span>';
return '<div style="display:flex;justify-content:space-between;align-items:center;gap:.5em;padding:.4em 0;border-bottom:1px solid #1e293b">' +
'<span>' + label + ' <b>' + Math.min(got, need) + '/' + need + '</b></span>' + btn + '</div>';
}
function panelHTML() {
var s = ensure();
if (!s) return '<p>請先進入遊戲再查看每日任務。</p>';
return '<p>目前惡搞幣：<b>' + coins().toLocaleString() + '</b>・每日重置</p>' +
rowHTML('擊殺魔物', s.kills, NEED.kills, 'kills', s) +
rowHTML('強化裝備', s.enh, NEED.enh, 'enh', s) +
rowHTML('擊殺頭目', s.boss, NEED.boss, 'boss', s) +
'<p class="text-slate-400">三項全領額外 +' + ALL_BONUS + ' 惡搞幣' + (s.allClaimed ? '（已領取）' : '') + '。</p>';
}
function refreshPanel() {
if (!overlay || overlay.style.display === 'none') return;
var el = document.getElementById('afk-daily-body');
if (el) el.innerHTML = panelHTML();
}
window.__afkDailyOpen = function () {
buildOverlay();
overlay.style.display = 'flex';
refreshPanel();
};
window.__afkDailyClose = function () { if (overlay) overlay.style.display = 'none'; };
window.__afkDailyClaim = function (key) {
var s = ensure(); if (!s) return;
if (s.claimed[key] || (s[key] || 0) < NEED[key]) return;
s.claimed[key] = true;
addCoins(REWARD);
logSys('<span class="text-cyan-300 font-bold">📋 每日任務完成，惡搞幣 +' + REWARD + '（目前 ' + coins().toLocaleString() + '）。</span>');
if (s.claimed.kills && s.claimed.enh && s.claimed.boss && !s.allClaimed) {
s.allClaimed = true;
addCoins(ALL_BONUS);
logSys('<span class="text-yellow-300 font-bold">📋 每日任務全清！額外惡搞幣 +' + ALL_BONUS + '。</span>');
}
save();
refreshPanel();
};
window.__afkDailyState = function () { return ensure(); };

// ---------- 入口 ----------
function addEntries() {
try {
// 首頁（主選單）按鈕
var menu = document.getElementById('main-menu');
if (menu && !document.getElementById('afk-daily-home-btn')) {
var b = document.createElement('button');
b.id = 'afk-daily-home-btn';
b.type = 'button';
b.className = 'btn';
b.textContent = '📋 每日任務';
b.addEventListener('click', function () { window.__afkDailyOpen(); });
menu.appendChild(b);
}
// 遊戲內：分頁列下方按鈕列
var panel = document.getElementById('tab-content-panel');
if (panel && panel.parentNode && !document.getElementById('afk-daily-ingame-btn')) {
var row = document.createElement('div');
row.id = 'afk-daily-row';
row.style.cssText = 'display:flex;gap:6px;margin:6px 0';
var b2 = document.createElement('button');
b2.id = 'afk-daily-ingame-btn';
b2.type = 'button';
b2.textContent = '📋 每日任務';
b2.style.cssText = 'flex:1 1 0;min-width:0;margin:0;padding:.6em;border-radius:10px;border:1px solid #0e7490;background:linear-gradient(180deg,#164e63,#0c2a3a);color:#a5f3fc;font-size:14px;font-weight:bold;cursor:pointer;white-space:nowrap';
b2.addEventListener('click', function () { window.__afkDailyOpen(); });
row.appendChild(b2);
panel.parentNode.insertBefore(row, panel);
}
} catch (e) {}
}

function init() {
addEntries();
setInterval(addEntries, 2000);
if (typeof window.killMob === 'function' && !window.killMob.__afkDaily) {
var origKill = window.killMob;
window.killMob = function (idx) {
var mob = null, wasDead = true;
try { mob = mapState.mobs[idx]; wasDead = !mob || !!mob._dead; } catch (e) {}
var r = origKill.apply(this, arguments);
try {
if (enabled() && mob && !wasDead && mob._dead && !mob._infernoNoReward &&
mob.race !== '建築' && mob.race !== '寶箱' && player && player.cls) {
bump('kills');
if (mob.boss) bump('boss');
}
} catch (e) {}
return r;
};
window.killMob.__afkDaily = true;
}
if (typeof window.doEnhance === 'function' && !window.doEnhance.__afkDaily) {
var origEnh = window.doEnhance;
window.doEnhance = function (targetUid, isEq) {
var scrollUid = null, before = 0;
try {
if (typeof activeScroll !== 'undefined' && activeScroll) {
scrollUid = activeScroll.uid;
var sc = (player.inv || []).find(function (i) { return i.uid === scrollUid; });
before = sc ? (sc.cnt || 1) : 0;
}
} catch (e) {}
var r = origEnh.apply(this, arguments);
try {
if (scrollUid && player && player.cls) {
var sc2 = (player.inv || []).find(function (i) { return i.uid === scrollUid; });
var after = sc2 ? (sc2.cnt || 1) : 0;
if (after < before) bump('enh');
}
} catch (e) {}
return r;
};
window.doEnhance.__afkDaily = true;
}
if (typeof window._quickEnhanceUnit === 'function' && !window._quickEnhanceUnit.__afkDaily) {
var origQuick = window._quickEnhanceUnit;
window._quickEnhanceUnit = function () {
var r = origQuick.apply(this, arguments);
try {
var used = (r && typeof r.used === 'number') ? r.used : 0;
if (used > 0 && player && player.cls) bump('enh', used);
} catch (e) {}
return r;
};
window._quickEnhanceUnit.__afkDaily = true;
}
console.log('[AFK-daily] hooks OK — 每日任務，入口首頁與遊戲內按鈕。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
