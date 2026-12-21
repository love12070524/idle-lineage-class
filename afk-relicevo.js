/* ============================================================================
* afk-relicevo.js — 遺物進化（永久生效）
*
* +20 遺物花 500 惡搞幣進化為「真・」版：全數值 +20%（格擋等機率類上限 100）。
* 真版為新 id（原 id + '_afktrue'），不進掉落/黑市/轉蛋池（relic:true 本就被核心
* 排除於黑市與抽獎；自家轉蛋池另排除 afkTrue）；套裝收集視同原版（進化時登記）。
* 入口：「新功能」總覽頁 → 其他 → 遺物進化。
* ========================================================================== */
(function () {
'use strict';

var COST = 500;
var SUFFIX = '_afktrue';
var SCALE_FIELDS = ['ac','atkSpdPct','cha','comboRate','con','crit','crushDr','dex','dmgBonus','dmgL','dmgReflect','dmgS','dotMpRefund','dr','er','extraDmg','extraHit','extraMp','hit','hpR','int','mdmg','mhp','mmp','mpR','rangedDmg','rangedHit','rcrit','resEarth','resFire','resNone','resWater','resWind','spd','statusHealHp','str','summonDmg','summonHit','summonMdmg','swordStr','thorns','vampPct','weakHitBonus','wis','abnormalResist','freezeResist','sleepResist','dblStrikeRate','procRateBase','grazeDmgPct','slowedBonusDmg','silencedBonusDmg','frozenBonusDmg','windbladeProc','windSpellProcRate','bossEncounterPct','block','dmg','magicDmg','meleeDmg'];
var CAP100 = { block: 1, comboRate: 1, crit: 1, rcrit: 1, dblStrikeRate: 1, procRateBase: 1, bossEncounterPct: 1, windbladeProc: 1, windSpellProcRate: 1, grazeDmgPct: 1};
var NESTED = { procStatusSkill: ['rate'], procSkill2: ['rate'], castOnHurt: ['rate'], dragonSlayStrike: ['rate', 'flat'], eleBonusDmg: ['add'], raceFlat: ['add'], raceDr: ['pct'], critDmgLowHp: ['add'], waterFreezeProc: ['pct'], traumaProc: ['pct', 'dmg'], strawCurse: ['rate'], crushInstakill: ['healHp'], auraDmg: ['dmg']};

function esc(v) { return String(v == null? '': v).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c];});}
function coins() { try { return (typeof window.pandoraGetSharedDiamonds === 'function')? (window.pandoraGetSharedDiamonds() || 0): 0;} catch (e) { return 0;}}
function scaleVal(v, cap) {
if (typeof v!== 'number' ||!isFinite(v) || v === 0) return v;
var r;
if (v > 0) { r = (v < 1) ? Math.round(v * 1.2 * 10000) / 10000 : Math.round(v * 1.2); if (r === v) r = v + (v < 1 ? 0.01 : 1); }
else { r = Math.ceil(v * 0.8);}
if (cap && r > 100) r = 100;
return r;
}

function registerTrueForms() {
if (typeof DB === 'undefined' ||!DB.items) return 0;
var n = 0;
Object.keys(DB.items).forEach(function (id) {
var d = DB.items[id];
if (!d ||!d.relic || d.afkTrue) return;
var tid = id + SUFFIX;
if (DB.items[tid]) return;
var nd = {};
Object.keys(d).forEach(function (k) { nd[k] = d[k];});
nd.n = '真・' + d.n;
nd.afkTrue = true;
nd.afkBaseId = id;
SCALE_FIELDS.forEach(function (f) { if (typeof nd[f] === 'number') nd[f] = scaleVal(nd[f], CAP100[f]);});
Object.keys(NESTED).forEach(function (f) {
if (nd[f] && typeof nd[f] === 'object') {
var o = {}; Object.keys(nd[f]).forEach(function (k) { o[k] = nd[f][k];});
NESTED[f].forEach(function (sk) { if (typeof o[sk] === 'number') o[sk] = scaleVal(o[sk], sk === 'rate' || sk === 'pct');});
nd[f] = o;
}
});
nd.d = (d.d || '') + '';
DB.items[tid] = nd;
n++;
});
return n;
}

function isRelicItem(it) { try { return!!(it && DB.items[it.id] && DB.items[it.id].relic);} catch (e) { return false;}}
function isTrue(it) { try { return!!(it && DB.items[it.id] && DB.items[it.id].afkTrue);} catch (e) { return false;}}
function itemName(it) { try { return (DB.items[it.id] && DB.items[it.id].n) || it.id;} catch (e) { return it.id;}}
function enNum(it) { var n = Number(it && it.en); return Number.isFinite(n)? Math.max(0, Math.floor(n)): 0;}

function listCandidates() {
var out = [], seen = {};
try {
if (!player) return out;
Object.values(player.eq || {}).forEach(function (it) { if (it && isRelicItem(it) &&!isTrue(it) && enNum(it) >= 20 &&!seen[it.uid]) { seen[it.uid] = 1; out.push(it);}});
(player.inv || []).forEach(function (it) { if (it && isRelicItem(it) &&!isTrue(it) && enNum(it) >= 20 &&!seen[it.uid]) { seen[it.uid] = 1; out.push(it);}});
} catch (e) {}
return out;
}
function findItem(uid) {
try {
if (!player) return null;
var eqs = Object.values(player.eq || {});
for (var i = 0; i < eqs.length; i++) if (eqs[i] && String(eqs[i].uid) === String(uid)) return eqs[i];
var inv = player.inv || [];
for (var j = 0; j < inv.length; j++) if (String(inv[j].uid) === String(uid)) return inv[j];
} catch (e) {}
return null;
}

window.__afkRelicEvo = function (uid) {
try {
if (!player ||!player.cls) return;
try { uid = decodeURIComponent(String(uid == null? '': uid));} catch (e) {}
var it = findItem(uid);
if (!it ||!isRelicItem(it) || isTrue(it) || enNum(it) < 20) return;
var baseId = it.id, tid = baseId + SUFFIX;
if (!DB.items[tid]) { registerTrueForms(); if (!DB.items[tid]) return;}
if (coins() < COST) { if (typeof logSys === 'function') logSys('<span class="text-red-400">惡搞幣不足（需要 ' + COST + '）</span>'); return;}
var pay = (typeof window.pandoraAdjustSharedDiamonds === 'function')? window.pandoraAdjustSharedDiamonds(-COST): null;
if (!pay ||!pay.ok) {
if (typeof logSys === 'function') logSys('<span class="text-red-400">進化失敗：惡搞幣扣款未成功，未進化。</span>');
refresh(); return;
}
it.id = tid;
// 套裝收集視同原版：登記原版 id 已取得
try { if (DB.items[baseId] && DB.items[baseId].set) { if (!player.afkSetOwned) player.afkSetOwned = {}; player.afkSetOwned[baseId] = true;}} catch (e) {}
var saved = false;
try { saved = (typeof saveGame === 'function') && saveGame() === true;} catch (e) { saved = false;}
if (!saved) {
it.id = baseId;
var refund = window.pandoraAdjustSharedDiamonds(COST);
if (typeof logSys === 'function') logSys('<span class="text-red-400">進化失敗：進度存檔未成功' + ((refund && refund.ok)? '，惡搞幣已退回。': '，且惡搞幣退回失敗，請截圖回報。') + '</span>');
refresh(); return;
}
if (typeof logSys === 'function') logSys('<span class="text-amber-300 font-bold">✨ 遺物進化：' + esc(itemName(it)) + ' +' + enNum(it) + '（全數值 +20%）</span>');
if (typeof calcStats === 'function') calcStats();
if (typeof renderTabs === 'function') renderTabs(true);
refresh();
} catch (e) {}
};

// ---------- 面板 ----------
var overlay = null;
function buildOverlay() {
if (overlay) return overlay;
overlay = document.createElement('div');
overlay.id = 'afk-relicevo-overlay';
overlay.style.cssText = 'display:none;position:fixed;inset:0;z-index:10050;background:rgba(2,6,23,.72);align-items:center;justify-content:center;padding:18px';
overlay.innerHTML =
'<div style="background:#14161f;border:2px solid #8b6a2f;border-radius:12px;max-width:460px;width:100%;max-height:86vh;overflow-y:auto;padding:16px;color:#e2e8f0">' +
'<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">遺物進化</h3>' +
'<button type="button" class="btn" onclick="window.__afkRelicEvoClose()">關閉</button></div>' +
'<div id="afk-relicevo-body" style="line-height:1.8;margin-top:.5em"></div></div>';
overlay.addEventListener('click', function (e) { if (e.target === overlay) window.__afkRelicEvoClose();});
document.body.appendChild(overlay);
return overlay;
}
function panelHTML() {
var head = '<p>+20 遺物可進化為「真・」版，全數值 +20%，花 ' + COST + ' 惡搞幣（目前 <b>' + coins().toLocaleString() + '</b>）</p>';
var list = listCandidates();
if (!list.length) return head + '<p>沒有 +20 的遺物（先用遺物專用卷把遺物強化到 +20）</p>';
var rows = list.map(function (it) {
return '<div style="display:flex;justify-content:space-between;align-items:center;padding:.3em 0;border-bottom:1px solid #1e293b">' +
'<span><b>' + esc(itemName(it)) + '</b> +' + enNum(it) + ' <span style="font-size:12px;color:#fcd34d">→ 真・' + esc(itemName(it)) + '</span></span>' +
'<button type="button" class="btn" onclick="window.__afkRelicEvo(\'' + encodeURIComponent(String(it.uid == null? '': it.uid)) + '\')">進化</button></div>';
}).join('');
return head + rows;
}
function refresh() { var el = document.getElementById('afk-relicevo-body'); if (el) el.innerHTML = panelHTML();}
window.__afkRelicEvoOpen = function () { registerTrueForms(); buildOverlay(); overlay.style.display = 'flex'; refresh();};
window.__afkRelicEvoClose = function () { if (overlay) overlay.style.display = 'none';};

function init() {
var n = registerTrueForms();
console.log('[AFK-relicevo] hooks OK — 遺物進化已就緒（真版 ' + n + ' 件）。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
