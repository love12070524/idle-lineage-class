/* ============================================================================
 * afk-awaken.js — 武器覺醒（永久生效）
 *
 * +15 以上武器可覺醒：300 惡搞幣隨機獲得一條詞綴（已覺醒可重洗）。
 * 詞綴只在武器已裝備時生效（calcStats 加成；吸血在 playerAttack 結算）。
 * 詞綴存物品實例 it.awaken = { id, n }。
 * ========================================================================== */
(function () {
'use strict';
function enabled() { return true; }

var COST = 300;
var POOL = [
{ id: 'dmg', n: '傷害 +4%' },
{ id: 'crit', n: '暴擊率 +2%' },
{ id: 'spd', n: '攻擊速度 +3%' },
{ id: 'lifesteal', n: '吸血 +1%' },
{ id: 'manasteal', n: '吸魔 +50%' },
{ id: 'hit', n: '命中 +5' },
{ id: 'mdmg', n: '魔法傷害 +4%' }
];

function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
function enNum(it) { var n = Number(it && it.en); return Number.isFinite(n) ? Math.max(-1, Math.min(99, Math.floor(n))) : 0; }
function coins() {
try { return (typeof window.pandoraGetSharedDiamonds === 'function') ? (window.pandoraGetSharedDiamonds() || 0) : 0; } catch (e) { return 0; }
}
function isWpn(it) {
try { return !!(it && typeof DB !== 'undefined' && DB.items[it.id] && DB.items[it.id].type === 'wpn'); } catch (e) { return false; }
}
function wpnName(it) {
try { return (DB.items[it.id] && DB.items[it.id].n) || it.id; } catch (e) { return it.id; }
}
function listWeapons() {
var out = [];
try {
if (!player) return out;
if (player.eq && player.eq.wpn && isWpn(player.eq.wpn) && (player.eq.wpn.en || 0) >= 15) out.push(player.eq.wpn);
(player.inv || []).forEach(function (it) {
if (isWpn(it) && (it.en || 0) >= 15) out.push(it);
});
} catch (e) {}
return out;
}
function findWeapon(uid) {
try {
if (!player) return null;
if (player.eq && player.eq.wpn && String(player.eq.wpn.uid) === String(uid)) return player.eq.wpn;
var inv = player.inv || [];
for (var i = 0; i < inv.length; i++) if (String(inv[i].uid) === String(uid)) return inv[i];
} catch (e) {}
return null;
}

window.__afkAwaken = function (uid) {
try {
if (!enabled() || !player || !player.cls) return;
try { uid = decodeURIComponent(String(uid == null ? '' : uid)); } catch (e) {}
var it = findWeapon(uid);
if (!it || !isWpn(it) || (it.en || 0) < 15) return;
if (coins() < COST) {
if (typeof logSys === 'function') logSys('<span class="text-red-400">惡搞幣不足（需要 300）</span>');
return;
}
// 扣幣成功才給詞綴：幣桶損壞/忙碌/API 不在時 pandoraAdjustSharedDiamonds 回非 ok，
// 舊寫法不查回傳 → 幣沒扣到也免費覺醒/重洗。
var pay = (typeof window.pandoraAdjustSharedDiamonds === 'function') ? window.pandoraAdjustSharedDiamonds(-COST) : null;
if (!pay || !pay.ok) {
if (typeof logSys === 'function') logSys('<span class="text-red-400">覺醒失敗：惡搞幣扣款未成功（' + (pay && pay.busy ? '資料忙碌，請稍後再試' : '惡搞幣資料異常或不足') + '），未給予詞綴。</span>');
refresh();
return;
}
var pick = POOL[Math.floor(Math.random() * POOL.length)];
var prevAwaken = it.awaken;
it.awaken = { id: pick.id, n: pick.n };
// 🚨 扣幣(共用桶已落盤)後立即存檔:不存的話當機/回滾匯入舊檔=幣扣了、詞綴沒了(或舊詞綴回來免費重洗的對帳洞)。
//    存檔失敗 → 詞綴退回原樣並退幣,退幣也查結果,不假裝已退。
var saved = false;
try { saved = (typeof saveGame === 'function') && saveGame() === true; } catch (e) { saved = false; }
if (!saved) {
if (prevAwaken) it.awaken = prevAwaken; else delete it.awaken;
var refund = window.pandoraAdjustSharedDiamonds(COST);
if (typeof logSys === 'function') logSys('<span class="text-red-400">覺醒失敗：進度存檔未成功，詞綴未變更' + ((refund && refund.ok) ? '，惡搞幣已退回。' : '，且惡搞幣退回失敗，請截圖回報。') + '</span>');
refresh();
return;
}
if (typeof logSys === 'function') logSys('<span class="text-amber-300 font-bold">⚔ 覺醒：' + esc(wpnName(it)) + ' +' + enNum(it) + ' 獲得「' + esc(pick.n) + '」</span>');
if (typeof calcStats === 'function') calcStats();
refresh();
} catch (e) {}
};

// ---------- 效果 ----------
function applyCalc() {
try {
if (!enabled() || !player || !player.d || !player.eq || !player.eq.wpn || !player.eq.wpn.awaken) return;
var d = player.d, id = player.eq.wpn.awaken.id;
if (id === 'dmg') {
if (typeof d.meleeDmg === 'number') d.meleeDmg = Math.floor(d.meleeDmg * 1.04);
if (typeof d.rangedDmg === 'number') d.rangedDmg = Math.floor(d.rangedDmg * 1.04);
} else if (id === 'crit') {
if (typeof d.meleeCrit === 'number') d.meleeCrit += 2;
if (typeof d.rangedCrit === 'number') d.rangedCrit += 2;
if (typeof d.magicCrit === 'number') d.magicCrit += 2;
} else if (id === 'spd') {
if (typeof d.atkSpdPct === 'number') d.atkSpdPct += 3;
} else if (id === 'hit') {
if (typeof d.meleeHit === 'number') d.meleeHit += 5;
if (typeof d.rangedHit === 'number') d.rangedHit += 5;
} else if (id === 'mdmg') {
if (typeof d.magicDmg === 'number') d.magicDmg = Math.floor(d.magicDmg * 1.04);
}
// lifesteal 在 playerAttack 結算，不在 calcStats 處理
} catch (e) {}
}

function mobHpSnapshot() {
var m = new Map();
try { ((typeof mapState !== 'undefined' && mapState.mobs) || []).forEach(function (mob) { if (mob) m.set(mob, mob.curHp); }); } catch (e) {}
return m;
}
function dealtSince(snap) {
var total = 0;
try {
((typeof mapState !== 'undefined' && mapState.mobs) || []).forEach(function (mob) {
if (!mob || !snap.has(mob)) return;
var delta = snap.get(mob) - mob.curHp;
if (delta > 0) total += delta;
});
} catch (e) {}
return total;
}
function awakenId() {
try { return (player && player.eq && player.eq.wpn && player.eq.wpn.awaken && player.eq.wpn.awaken.id) || null; } catch (e) { return null; }
}

// ---------- 面板 ----------
var overlay = null;
function buildOverlay() {
if (overlay) return overlay;
overlay = document.createElement('div');
overlay.id = 'afk-awaken-overlay';
overlay.style.cssText = 'display:none;position:fixed;inset:0;z-index:10050;background:rgba(2,6,23,.72);align-items:center;justify-content:center;padding:18px';
overlay.innerHTML =
'<div style="background:#14161f;border:2px solid #8b6a2f;border-radius:12px;max-width:460px;width:100%;max-height:86vh;overflow-y:auto;padding:16px;color:#e2e8f0">' +
'<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">武器覺醒</h3>' +
'<button type="button" class="btn" onclick="window.__afkAwakenClose()">關閉</button></div>' +
'<div id="afk-awaken-body" style="line-height:1.8;margin-top:.5em"></div></div>';
overlay.addEventListener('click', function (e) { if (e.target === overlay) window.__afkAwakenClose(); });
document.body.appendChild(overlay);
return overlay;
}
function panelHTML() {
var head = '<p>+15 以上武器可覺醒，300 惡搞幣隨機一條詞綴（目前惡搞幣 <b>' + coins().toLocaleString() + '</b>）</p>';
var list = listWeapons();
if (!list.length) return head + '<p>沒有 +15 以上的武器</p>';
var rows = list.map(function (it) {
var cur = it.awaken ? it.awaken.n : '未覺醒';
var btn = it.awaken ? '重洗' : '覺醒';
// awaken.n/uid/en 可能來自 raw 容器（完整還原）：渲染一律跳脫、uid 編碼傳遞
return '<div style="display:flex;justify-content:space-between;align-items:center;padding:.3em 0;border-bottom:1px solid #1e293b">' +
'<span><b>' + esc(wpnName(it)) + '</b> +' + enNum(it) + ' <span style="font-size:12px;color:#fcd34d">' + esc(cur) + '</span></span>' +
'<button type="button" class="btn" onclick="window.__afkAwaken(\'' + encodeURIComponent(String(it.uid == null ? '' : it.uid)) + '\')">' + btn + '</button></div>';
}).join('');
return head + rows;
}
function refresh() { var el = document.getElementById('afk-awaken-body'); if (el) el.innerHTML = panelHTML(); }
window.__afkAwakenOpen = function () { buildOverlay(); overlay.style.display = 'flex'; refresh(); };
window.__afkAwakenClose = function () { if (overlay) overlay.style.display = 'none'; };

function tryWrap() {
var done = true;
if (typeof window.calcStats === 'function') {
if (!window.calcStats.__afkAwaken) {
var origCalc = window.calcStats;
window.calcStats = function () { var r = origCalc.apply(this, arguments); applyCalc(); return r; };
window.calcStats.__afkAwaken = true;
}
} else done = false;
if (typeof window.playerAttack === 'function') {
if (!window.playerAttack.__afkAwakenAtk) {
var origAtk = window.playerAttack;
window.playerAttack = function () {
var aid = awakenId();
var snap = (aid === 'lifesteal' || aid === 'manasteal') ? mobHpSnapshot() : null;
var r = origAtk.apply(this, arguments);
try {
if (snap && player && player.cls) {
var dealt = dealtSince(snap);
if (aid === 'lifesteal') {
var heal = Math.floor(dealt * 0.01);
if (heal > 0) player.hp = Math.min(player.mhp || player.hp, player.hp + heal);
} else if (aid === 'manasteal') {
var mana = Math.floor(dealt * 0.5);
if (mana > 0) player.mp = Math.min(player.mmp || player.mp, player.mp + mana);
}
}
} catch (e) {}
return r;
};
window.playerAttack.__afkAwakenAtk = true;
}
} else done = false;
return done;
}

function init() {
if (!tryWrap()) {
var iv = setInterval(function () { if (tryWrap()) clearInterval(iv); }, 1000);
}
console.log('[AFK-awaken] hooks OK — 武器覺醒已就緒。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
