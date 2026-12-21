/* ============================================================================
 * afk-dye.js — 裝備染色（永久生效）
 *
 * 已裝備的武器/盔甲/盾/頭盔/靴/手套/斗篷可染色：50 惡搞幣（原色免費）。
 * 顏色存物品實例 it.dye（colorId）；戰鬥 sprite 依盔甲顏色套 filter，
 * 背包/裝備欄圖示依 data-tip-uid 對應物品套 filter。
 * ========================================================================== */
(function () {
'use strict';
function enabled() { return true; }

var COST = 50;
var COLORS = [
{ id: 'none', n: '原色', f: '' },
{ id: 'red', n: '紅', f: 'hue-rotate(-30deg) saturate(1.6)' },
{ id: 'blue', n: '藍', f: 'hue-rotate(180deg)' },
{ id: 'green', n: '綠', f: 'hue-rotate(90deg)' },
{ id: 'purple', n: '紫', f: 'hue-rotate(260deg)' },
{ id: 'gold', n: '金', f: 'hue-rotate(20deg) saturate(1.8) brightness(1.1)' },
{ id: 'black', n: '黑', f: 'brightness(.55) saturate(.4)' },
{ id: 'white', n: '白', f: 'brightness(1.5) saturate(.3)' }
];
// player.eq 實際 slot key（js/13-shop-save.js 初始化與 js/02-stats-recompute.js 使用處確認）
var SLOTS = [
{ k: 'wpn', n: '武器' },
{ k: 'armor', n: '盔甲' },
{ k: 'shield', n: '盾' },
{ k: 'helm', n: '頭盔' },
{ k: 'boots', n: '靴' },
{ k: 'gloves', n: '手套' },
{ k: 'cloak', n: '斗篷' }
];

function coins() {
try { return (typeof window.pandoraGetSharedDiamonds === 'function') ? (window.pandoraGetSharedDiamonds() || 0) : 0; } catch (e) { return 0; }
}
function colorOf(id) {
for (var i = 0; i < COLORS.length; i++) if (COLORS[i].id === id) return COLORS[i];
return COLORS[0];
}
function filterOf(it) {
try { return (it && it.dye) ? colorOf(it.dye).f : ''; } catch (e) { return ''; }
}
function itemName(it) {
try { return (DB.items[it.id] && DB.items[it.id].n) || it.id; } catch (e) { return it.id; }
}
function iconUrl(it) {
try {
var d = DB.items[it.id];
if (!d) return '';
if (typeof getIconUrl === 'function') return getIconUrl(d) || '';
return d.img || '';
} catch (e) { return ''; }
}

window.__afkDyeSet = function (slotKey, colorId) {
try {
if (!enabled() || !player || !player.eq) return;
var it = player.eq[slotKey];
if (!it) return;
var c = colorOf(colorId);
if (c.id !== 'none') {
if (coins() < COST) {
if (typeof logSys === 'function') logSys('<span class="text-red-400">惡搞幣不足（需要 50）</span>');
return;
}
// 扣幣成功才染色：幣桶損壞/忙碌/API 不在時回非 ok，舊寫法不查回傳 → 免費染色。
var pay = (typeof window.pandoraAdjustSharedDiamonds === 'function') ? window.pandoraAdjustSharedDiamonds(-COST) : null;
if (!pay || !pay.ok) {
if (typeof logSys === 'function') logSys('<span class="text-red-400">染色失敗：惡搞幣扣款未成功（' + (pay && pay.busy ? '資料忙碌，請稍後再試' : '惡搞幣資料異常或不足') + '），未變更顏色。</span>');
refresh();
return;
}
var prevDye = it.dye;
it.dye = c.id;
// 🚨 扣幣(共用桶已落盤)後立即存檔:不存的話當機/回滾匯入舊檔=幣扣了、顏色沒了。存檔失敗 → 顏色退回並退幣(退幣查結果)。
var saved = false;
try { saved = (typeof saveGame === 'function') && saveGame() === true; } catch (e) { saved = false; }
if (!saved) {
if (prevDye) it.dye = prevDye; else delete it.dye;
var refund = window.pandoraAdjustSharedDiamonds(COST);
if (typeof logSys === 'function') logSys('<span class="text-red-400">染色失敗：進度存檔未成功，顏色未變更' + ((refund && refund.ok) ? '，惡搞幣已退回。' : '，且惡搞幣退回失敗，請截圖回報。') + '</span>');
refresh();
return;
}
} else {
var prevDye0 = it.dye;
delete it.dye;
var saved0 = false;   // 原色免費也要立即存檔,否則回滾/當機後舊染色回來、狀態不一致
try { saved0 = (typeof saveGame === 'function') && saveGame() === true; } catch (e) { saved0 = false; }
if (!saved0) {
if (prevDye0) it.dye = prevDye0;
if (typeof logSys === 'function') logSys('<span class="text-red-400">還原原色失敗：進度存檔未成功，顏色未變更。</span>');
refresh();
return;
}
}
applySprite();
applyIcons();
refresh();
} catch (e) {}
};

// ---------- 效果 ----------
function applySprite() {
try {
var el = document.getElementById('player-morph-sprite');
if (!el) return;
var armor = (player && player.eq) ? player.eq.armor : null;
el.style.filter = filterOf(armor);
} catch (e) {}
}
function applyIcons() {
try {
if (!player) return;
// 背包/裝備欄每列外層帶 data-tip-uid（js/10-ui-tabs.js），以 uid 對應物品
var byUid = {};
(player.inv || []).forEach(function (it) { if (it && it.uid != null) byUid[String(it.uid)] = it; });
if (player.eq) Object.keys(player.eq).forEach(function (k) {
var it = player.eq[k];
if (it && it.uid != null) byUid[String(it.uid)] = it;
});
document.querySelectorAll('[data-tip-uid]').forEach(function (row) {
var img = row.querySelector('img');
if (!img) return;
var it = byUid[String(row.getAttribute('data-tip-uid'))];
var f = it ? filterOf(it) : '';
if (f) { img.style.filter = f; img.dataset.afkDye = '1'; }
else if (img.dataset.afkDye) { img.style.filter = ''; delete img.dataset.afkDye; }
});
} catch (e) {}
}

// ---------- 面板 ----------
var overlay = null;
function buildOverlay() {
if (overlay) return overlay;
overlay = document.createElement('div');
overlay.id = 'afk-dye-overlay';
overlay.style.cssText = 'display:none;position:fixed;inset:0;z-index:10050;background:rgba(2,6,23,.72);align-items:center;justify-content:center;padding:18px';
overlay.innerHTML =
'<div style="background:#14161f;border:2px solid #8b6a2f;border-radius:12px;max-width:460px;width:100%;max-height:86vh;overflow-y:auto;padding:16px;color:#e2e8f0">' +
'<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">裝備染色</h3>' +
'<button type="button" class="btn" onclick="window.__afkDyeClose()">關閉</button></div>' +
'<div id="afk-dye-body" style="line-height:1.8;margin-top:.5em"></div></div>';
overlay.addEventListener('click', function (e) { if (e.target === overlay) window.__afkDyeClose(); });
document.body.appendChild(overlay);
return overlay;
}
function panelHTML() {
var head = '<p>染色 50 惡搞幣（原色免費，目前惡搞幣 <b>' + coins().toLocaleString() + '</b>）</p>';
if (!player || !player.eq) return head + '<p>沒有可染色的裝備</p>';
var rows = SLOTS.filter(function (s) { return !!player.eq[s.k]; }).map(function (s) {
var it = player.eq[s.k];
var cur = colorOf(it.dye || 'none');
var f = filterOf(it);
var btns = COLORS.map(function (c) {
var on = c.id === cur.id;
return '<button type="button" class="btn" style="padding:.1em .45em;margin:.1em' + (on ? ';border-color:#fcd34d;color:#fcd34d' : '') + '" onclick="window.__afkDyeSet(\'' + s.k + '\',\'' + c.id + '\')">' + c.n + '</button>';
}).join('');
return '<div style="padding:.4em 0;border-bottom:1px solid #1e293b">' +
'<div style="display:flex;align-items:center;gap:.5em">' +
'<img src="' + iconUrl(it) + '" onerror="this.style.display=\'none\'" style="width:28px;height:28px;object-fit:contain' + (f ? ';filter:' + f : '') + '">' +
'<span><b>' + s.n + '</b> ' + itemName(it) + ' <span style="font-size:12px;color:#fcd34d">' + cur.n + '</span></span></div>' +
'<div style="margin-top:.2em">' + btns + '</div></div>';
}).join('');
return head + (rows || '<p>沒有可染色的裝備</p>');
}
function refresh() { var el = document.getElementById('afk-dye-body'); if (el) el.innerHTML = panelHTML(); }
window.__afkDyeOpen = function () { buildOverlay(); overlay.style.display = 'flex'; refresh(); };
window.__afkDyeClose = function () { if (overlay) overlay.style.display = 'none'; };

function init() {
setInterval(function () { if (enabled()) { applySprite(); applyIcons(); } }, 300);
console.log('[AFK-dye] hooks OK — 裝備染色已就緒。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
