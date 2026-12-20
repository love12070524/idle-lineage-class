/* ============================================================================
 * afk-skilltree.js — 轉生技能樹（小帆 2026-12-20 拍板，永久生效）
 *
 * 點數：1 轉之後每升 1 級 +1 點（總點數 = (轉生次數-1)*99 + (等級-1)，1 轉前 0 點）。
 * 10 系自由分配、可洗點：攻擊/防禦/掉寶/經驗/暴擊/速度/吸血/魔法/傭兵/吸魔。
 * 入口：分頁列下方「技能樹」按鈕。分配存 player.afkSkillTree。
 * ========================================================================== */
(function () {
'use strict';
function enabled() { return true; }

var LINES = [
{ id: 'atk', n: '攻擊', desc: '傷害 +0.5%/點' },
{ id: 'def', n: '防禦', desc: '受傷 -0.5%/點（AC）' },
{ id: 'drop', n: '掉寶', desc: '掉率 +1%/點' },
{ id: 'exp', n: '經驗', desc: '經驗值 +1%/點' },
{ id: 'crit', n: '暴擊', desc: '爆擊率 +0.3%/點' },
{ id: 'spd', n: '速度', desc: '攻擊速度 +0.5%/點' },
{ id: 'leech', n: '吸血', desc: '攻擊回復生命 +0.2%/點' },
{ id: 'magic', n: '魔法', desc: '魔法傷害 +0.5%/點' },
{ id: 'ally', n: '傭兵', desc: '傭兵傷害 +1%/點' },
{ id: 'mana', n: '吸魔', desc: '攻擊回覆魔力 +1%/點' }
];

function rb() { try { return Math.min(10, Math.max(0, (player && player.rebirth) | 0)); } catch (e) { return 0; } }
function totalPts() {
try {
if (!player) return 0;
var base = rb() < 1 ? 0 : (rb() - 1) * 99 + Math.max(0, (player.lv | 0) - 1);
return base + ((player.afkSkillBonus | 0) || 0); // 管理員額外點數
} catch (e) { return 0; }
}
function alloc() { if (!player.afkSkillTree) player.afkSkillTree = {}; return player.afkSkillTree; }
function pts(id) { try { return Math.max(0, (alloc()[id] | 0)); } catch (e) { return 0; } }
function spent() { var s = 0; LINES.forEach(function (l) { s += pts(l.id); }); return s; }
function avail() { return Math.max(0, totalPts() - spent()); }

window.__afkSkillTreeInfo = function () {
return { total: totalPts(), spent: spent(), avail: avail(), alloc: Object.assign({}, alloc()) };
};
window.__afkSkillAdd = function (id, n) {
try {
if (!player || !player.cls) return;
n = n | 0;
if (n > 0) n = Math.min(n, avail());
if (n < 0) n = -Math.min(-n, pts(id));
if (!n) return;
alloc()[id] = pts(id) + n;
if (typeof calcStats === 'function') calcStats();
if (typeof saveGame === 'function') saveGame();
refresh();
} catch (e) {}
};
window.__afkSkillReset = function () {
try {
player.afkSkillTree = {};
if (typeof calcStats === 'function') calcStats();
if (typeof saveGame === 'function') saveGame();
refresh();
} catch (e) {}
};

// ---------- 效果 ----------
function applyCalc() {
try {
if (!enabled() || !player || !player.cls || !player.d) return;
var d = player.d;
var atk = pts('atk'), def = pts('def'), crit = pts('crit'), spd = pts('spd'), magic = pts('magic');
if (atk) {
var m = 1 + 0.005 * atk;
d.meleeDmg = Math.round((d.meleeDmg || 0) * m);
d.rangedDmg = Math.round((d.rangedDmg || 0) * m);
d.extraDmg = Math.round((d.extraDmg || 0) * m) + Math.round(atk * 0.5);
}
if (def) d.ac = (d.ac || 0) - Math.round(def * 0.5);
if (crit) { d.meleeCrit = (d.meleeCrit || 0) + 0.3 * crit; d.rangedCrit = (d.rangedCrit || 0) + 0.3 * crit; d.magicCrit = (d.magicCrit || 0) + 0.3 * crit; }
if (spd) d.atkSpdPct = (d.atkSpdPct || 0) + 0.5 * spd;
if (magic) d.magicDmg = Math.round((d.magicDmg || 0) * (1 + 0.005 * magic)) + Math.round(magic * 0.5);
} catch (e) {}
}

function mobHpSnapshot() {
var m = new Map();
try { (window.mobs || []).forEach(function (mob) { if (mob) m.set(mob, mob.curHp); }); } catch (e) {}
return m;
}
function dealtSince(snap) {
var total = 0, hitMob = null, best = 0;
try {
(window.mobs || []).forEach(function (mob) {
if (!mob || !snap.has(mob)) return;
var delta = snap.get(mob) - mob.curHp;
if (delta > 0) { total += delta; if (delta > best) { best = delta; hitMob = mob; } }
});
} catch (e) {}
return { total: total, mob: hitMob };
}

// ---------- 面板 ----------
var overlay = null;
function buildOverlay() {
if (overlay) return overlay;
overlay = document.createElement('div');
overlay.id = 'afk-skilltree-overlay';
overlay.style.cssText = 'display:none;position:fixed;inset:0;z-index:10050;background:rgba(2,6,23,.72);align-items:center;justify-content:center;padding:18px';
overlay.innerHTML =
'<div style="background:#14161f;border:2px solid #8b6a2f;border-radius:12px;max-width:460px;width:100%;max-height:86vh;overflow-y:auto;padding:16px;color:#e2e8f0">' +
'<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">轉生技能樹</h3>' +
'<button type="button" class="btn" onclick="window.__afkSkillClose()">關閉</button></div>' +
'<div id="afk-skilltree-body" style="line-height:1.8;margin-top:.5em"></div></div>';
overlay.addEventListener('click', function (e) { if (e.target === overlay) window.__afkSkillClose(); });
document.body.appendChild(overlay);
return overlay;
}
function panelHTML() {
if (!player || !player.cls) return '<p>請先進入遊戲再查看技能樹。</p>';
var info = window.__afkSkillTreeInfo();
var rows = LINES.map(function (l) {
var p = pts(l.id);
return '<div style="display:flex;justify-content:space-between;align-items:center;padding:.3em 0;border-bottom:1px solid #1e293b">' +
'<span><b>' + l.n + '</b> <span class="text-slate-400" style="font-size:12px">' + l.desc + '</span></span>' +
'<span><button type="button" class="btn" onclick="window.__afkSkillAdd(\'' + l.id + '\',-1)">−</button> <b>' + p + '</b> ' +
'<button type="button" class="btn" onclick="window.__afkSkillAdd(\'' + l.id + '\',1)">＋</button> ' +
'<button type="button" class="btn" onclick="window.__afkSkillAdd(\'' + l.id + '\',10)">＋10</button></span></div>';
}).join('');
return '<p>可用點數 <b>' + info.avail + '</b>（總 ' + info.total + '・已配 ' + info.spent + '）</p>' +
'<p class="text-slate-400">1 轉後每升 1 級 +1 點，自由分配。</p>' + rows +
'<p style="margin-top:.6em"><button type="button" class="btn" onclick="window.__afkSkillReset()">洗點重配</button></p>';
}
function refresh() { var el = document.getElementById('afk-skilltree-body'); if (el) el.innerHTML = panelHTML(); }
window.__afkSkillOpen = function () { buildOverlay(); overlay.style.display = 'flex'; refresh(); };
window.__afkSkillClose = function () { if (overlay) overlay.style.display = 'none'; };

function addEntry() {
try {
var panel = document.getElementById('tab-content-panel');
if (!panel || !panel.parentNode) return;
if (document.getElementById('afk-skilltree-entry')) return;
var row = document.getElementById('afk-daily-row');
if (!row) {
row = document.createElement('div');
row.id = 'afk-daily-row';
row.style.cssText = 'display:flex;gap:6px;margin:6px 0';
panel.parentNode.insertBefore(row, panel);
}
var b = document.createElement('button');
b.id = 'afk-skilltree-entry';
b.type = 'button';
b.textContent = '技能樹';
b.style.cssText = 'flex:1 1 0;min-width:0;margin:0;padding:.6em;border-radius:10px;border:1px solid #166534;background:linear-gradient(180deg,#052e16,#14532d);color:#bbf7d0;font-size:14px;font-weight:bold;cursor:pointer;white-space:nowrap';
b.addEventListener('click', function () { window.__afkSkillOpen(); });
row.appendChild(b);
} catch (e) {}
}

function init() {
addEntry();
setInterval(addEntry, 2000);
if (typeof window.calcStats === 'function' && !window.calcStats.__afkSkillTree) {
var origCalc = window.calcStats;
window.calcStats = function () { var r = origCalc.apply(this, arguments); applyCalc(); return r; };
window.calcStats.__afkSkillTree = true;
}
if (typeof window.partyDropRate === 'function' && !window.partyDropRate.__afkSkillTree) {
var origDrop = window.partyDropRate;
window.partyDropRate = function () { var r = origDrop.apply(this, arguments); try { return r * (1 + 0.01 * pts('drop')); } catch (e) { return r; } };
window.partyDropRate.__afkSkillTree = true;
}
if (typeof window.getExpReq === 'function' && !window.getExpReq.__afkSkillTree) {
var origExp = window.getExpReq;
window.getExpReq = function () { var r = origExp.apply(this, arguments); try { return Math.max(1, Math.floor(r / (1 + 0.01 * pts('exp')))); } catch (e) { return r; } };
window.getExpReq.__afkSkillTree = true;
}
if (typeof window.playerAttack === 'function' && !window.playerAttack.__afkSkillTree) {
var origAtk = window.playerAttack;
window.playerAttack = function () {
var leech = pts('leech'), mana = pts('mana');
var snap = (leech || mana) ? mobHpSnapshot() : null;
var r = origAtk.apply(this, arguments);
try {
if (snap && player && player.cls) {
var d = dealtSince(snap).total;
if (d > 0) {
if (leech) player.hp = Math.min(player.mhp || player.hp, player.hp + d * 0.002 * leech);
if (mana) player.mp = Math.min(player.mmp || player.mp, player.mp + d * 0.01 * mana);
}
}
} catch (e) {}
return r;
};
window.playerAttack.__afkSkillTree = true;
}
if (typeof window.allyAttackOnce === 'function' && !window.allyAttackOnce.__afkSkillTree) {
var origAlly = window.allyAttackOnce;
window.allyAttackOnce = function () {
var allyPts = pts('ally');
var snap = allyPts ? mobHpSnapshot() : null;
var r = origAlly.apply(this, arguments);
try {
if (snap) {
var res = dealtSince(snap);
if (res.total > 0 && res.mob && res.mob.curHp > 0) {
res.mob.curHp -= res.total * 0.01 * allyPts;
if (res.mob.curHp <= 0 && typeof killMob === 'function') killMob(res.mob);
}
}
} catch (e) {}
return r;
};
window.allyAttackOnce.__afkSkillTree = true;
}
console.log('[AFK-skilltree] hooks OK — 轉生技能樹已就緒。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
