/* ============================================================================
* afk-relicevo.js — 遺物進化（永久生效）
*
* +15 遺物花 500 惡搞幣進化為「真・」版：全數值 +20%（格擋等機率類上限 100）。
* 真版為新 id（原 id + '_afktrue'），不進掉落/黑市/轉蛋池（relic:true 本就被核心
* 排除於黑市與抽獎；自家轉蛋池另排除 afkTrue）；套裝收集視同原版（進化時登記）。
* 入口：「新功能」總覽頁 → 其他 → 遺物進化。
* ========================================================================== */
(function () {
'use strict';

var COST = 500;
var SUFFIX = '_afktrue';
var SCALE_FIELDS = ['ac','atkSpdPct','cha','comboRate','con','crit','crushDr','dex','dmgBonus','dmgL','dmgReflect','dmgS','dotMpRefund','dr','er','extraDmg','extraHit','extraMp','hit','hpR','int','mdmg','mhp','mmp','mpR','rangedDmg','rangedHit','rcrit','resEarth','resFire','resNone','resWater','resWind','spd','statusHealHp','str','summonDmg','summonHit','summonMdmg','swordStr','thorns','vampPct','weakHitBonus','wis','abnormalResist','freezeResist','sleepResist','dblStrikeRate','procRateBase','grazeDmgPct','slowedBonusDmg','silencedBonusDmg','frozenBonusDmg','windbladeProc','windSpellProcRate','bossEncounterPct','block','dmg','magicDmg','meleeDmg'];
var CAP100 = { block: 1, comboRate: 1, crit: 1, rcrit: 1, dblStrikeRate: 1, procRateBase: 1, bossEncounterPct: 1, windbladeProc: 1, windSpellProcRate: 1, grazeDmgPct: 1, rapidfire: 1, instakillFull: 1, pierceChance: 1, missGrazeRate: 1, mcrit: 1 };
SCALE_FIELDS = SCALE_FIELDS.concat(['mr','meleeHit','magicHit','mcrit','mcritDmg','pierceChance','missGrazeRate','rapidfire','instakillFull','petDmgAll','petHitAll','petHpAll','petMpRAll','petMdmgAll','petDmg','petHit','petAc','moveSpeedPct','poisonedBonusDmg','heavyBonusDmg','immParalyzeBonusDmg','hpOnHit','mpOnHitAmt','killHealHp','polyAtkSpdPct','polyAllStats','mrPerWis','lowMpRegenBonus','potionBonus','physDrGated','hardWear','meleeCrit','rangedCrit','magicCrit','meleeCritDmg','rangedCritDmg','magicCritDmg','extraMpRegen','hpRegenMax']);
var NESTED = { procStatusSkill: ['rate'], procSkill2: ['rate'], castOnHurt: ['rate'], dragonSlayStrike: ['rate', 'flat'], eleBonusDmg: ['add'], raceFlat: ['add'], raceDr: ['pct'], critDmgLowHp: ['add'], waterFreezeProc: ['pct'], traumaProc: ['pct', 'dmg'], strawCurse: ['rate'], crushInstakill: ['healHp'], auraDmg: ['dmg']};

function esc(v) { return String(v == null? '': v).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c];});}
function coins() { try { return (typeof window.pandoraGetSharedDiamonds === 'function')? (window.pandoraGetSharedDiamonds() || 0): 0;} catch (e) { return 0;}}
function scaleVal(v, cap) {
if (typeof v!== 'number' ||!isFinite(v) || v === 0) return v;
var r;
if (v > 0) { r = (v < 1) ? Math.round(v * 1.2 * 10000) / 10000 : Math.round(v * 1.2); if (r === v && v >= 5) r = v + 1; else if (r === v && v < 1) r = v + 0.01; }
else { r = Math.ceil(v * 0.8);}
if (cap && r > 100) r = 100;
return r;
}

function boostDesc12(text) {
  if (!text) return text;
  return String(text).replace(/(每\s*\d+(?:\.\d+)?\s*點(?:體質|敏捷|力量|智力|精神|魅力))|(消耗\s*\d+(?:\.\d+)?\s*點)|×\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*倍|(\d+(?:\.\d+)?)\s*%|(雙擊|穿透|格檔)\s*(\d+(?:\.\d+)?)|(^|[^～\d])AC-(\d+(?:\.\d+)?)(?!～)|(傷害|攻擊力)(\s*永久)?\s*-\s*(\d+(?:\.\d+)?)|ER÷(\d+(?:\.\d+)?)|([+＋])\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)(\s*(?:點|HP|MP))/g,
    function (m, keepPer, keepCost, mult, times, pct, rateWord, rateNum, acPre, acNum, negWord, negPerm, negNum, erDiv, sign, plusNum, plainNum, unit) {
      if (keepPer != null || keepCost != null) return m;
      if (mult != null || times != null) { var mv = parseFloat(mult != null ? mult : times); var nv = mv > 1 ? 1 + (mv - 1) * 1.2 : (mv < 1 ? mv / 1.2 : mv); nv = Math.round(nv * 100) / 100; return m.replace(String(mult != null ? mult : times), String(nv)); }
      if (pct != null) return m.replace(pct, String(Math.min(100, Math.round(parseFloat(pct) * 1.2))));
      if (rateNum != null) return m.replace(rateNum, String(Math.min(100, Math.round(parseFloat(rateNum) * 1.2))));
      if (acNum != null) return m.replace(acNum, String(Math.round(parseFloat(acNum) * 1.2)));
      if (negNum != null) return m.replace(negNum, String(Math.round(parseFloat(negNum) * 1.2)));
      if (erDiv != null) return m.replace(erDiv, String(Math.round(parseFloat(erDiv) * 1.2 * 100) / 100));
      if (plusNum != null) return m.replace(plusNum, String(Math.round(parseFloat(plusNum) * 1.2)));
      if (plainNum != null) return m.replace(plainNum, String(Math.round(parseFloat(plainNum) * 1.2)));
      return m;
    });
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
Object.keys(nd).forEach(function (k) {
var v = nd[k];
if (typeof v === 'number' && (/Mult$/.test(k) || k === 'mult' || k === 'dragonMult') && v !== 0 && v !== 1) {
nd[k] = v > 1 ? Math.round((1 + (v - 1) * 1.2) * 100) / 100 : Math.round((v / 1.2) * 1000) / 1000;
}
});
if (nd.armguard && Array.isArray(nd.armguard.th)) { var ag = {}; Object.keys(nd.armguard).forEach(function (k) { ag[k] = nd.armguard[k]; }); ag.th = nd.armguard.th.map(function (x) { return scaleVal(x, false); }); nd.armguard = ag; }
if (nd.skillDmgMult && typeof nd.skillDmgMult === 'object') { var sm = {}; Object.keys(nd.skillDmgMult).forEach(function (k) { var v = nd.skillDmgMult[k]; sm[k] = (typeof v === 'number' && v > 1) ? Math.round((1 + (v - 1) * 1.2) * 100) / 100 : v; }); nd.skillDmgMult = sm; }
['eleWpnMult', 'raceBonus'].forEach(function (f) { if (nd[f] && typeof nd[f].mult === 'number' && nd[f].mult > 1) { var o = {}; Object.keys(nd[f]).forEach(function (k) { o[k] = nd[f][k]; }); o.mult = Math.round((1 + (o.mult - 1) * 1.2) * 100) / 100; nd[f] = o; } });
if (nd.spellProc && Array.isArray(nd.spellProc.dice)) { var sp = {}; Object.keys(nd.spellProc).forEach(function (k) { sp[k] = nd.spellProc[k]; }); sp.dice = nd.spellProc.dice.map(function (x) { return scaleVal(x, false); }); nd.spellProc = sp; }
nd.d = boostDesc12(d.d || '') + '【真・進化：全數值 +20%】';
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
Object.values(player.eq || {}).forEach(function (it) { if (it && isRelicItem(it) &&!isTrue(it) && enNum(it) >= 15 &&!seen[it.uid]) { seen[it.uid] = 1; out.push(it);}});
(player.inv || []).forEach(function (it) { if (it && isRelicItem(it) &&!isTrue(it) && enNum(it) >= 15 &&!seen[it.uid]) { seen[it.uid] = 1; out.push(it);}});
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
if (!it ||!isRelicItem(it) || isTrue(it) || enNum(it) < 15) return;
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
var head = '<p>+15 遺物可進化為「真・」版，全數值 +20%，花 ' + COST + ' 惡搞幣（目前 <b>' + coins().toLocaleString() + '</b>）</p><p class="text-slate-400">傭兵身上或倉庫內的遺物，請先移回背包再進化。</p>';
var list = listCandidates();
if (!list.length) return head + '<p>沒有 +15 的遺物（先用遺物專用卷把遺物強化到 +15）</p>';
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

function wrapGain() {
if (typeof window.gainItem !== 'function' || window.gainItem.__afkRelicEvo) return;
var origGain = window.gainItem;
window.gainItem = function (id) {
try {
if (typeof id === 'string' && id.slice(-SUFFIX.length) === SUFFIX && DB.items[id] && DB.items[id].afkBaseId) {
arguments[0] = DB.items[id].afkBaseId;
}
} catch (e) {}
return origGain.apply(this, arguments);
};
window.gainItem.__afkRelicEvo = true;
}
function init() {
wrapGain();
var n = registerTrueForms();
console.log('[AFK-relicevo] hooks OK — 遺物進化已就緒（真版 ' + n + ' 件）。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
