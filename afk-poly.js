/* ============================================================================
* afk-poly.js — 變身卷軸大改版：屬性加成＋稀有金色變身＋變身圖鑑收藏
* 屬性：依形態等級帶給近/遠傷、命中、AC、MR、魔傷、ER、HP%（核心本就支援
* md/mh/rd/rh/ac/mr/mgd/er 欄位，只是形態表沒填；HP% 由本外掛後處理）。
* 稀有：使用變形卷軸 3% 抽到稀有版（金色），屬性加成翻倍，期間經驗+10%、掉寶+10%。
* 圖鑑：變過的形態永久解鎖（player.afkPolyDex）；集滿一個等級帶，永久傷害/命中+1、HP+1%。
* 入口：席琳神殿 NPC 薇拉，可消耗 1 張變形卷軸指定已解鎖形態（不用戒指）。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return true; } // 永久生效，不設開關

var RARE_RATE = 0.03;
// 每個等級帶的屬性：dmg/hit（近或遠依形態）、ac、mr、mgd、er、hpPct
var TIER_STATS = [
{ dmg: 1, hit: 1, ac: 0, mr: 0, mgd: 0, er: 0, hpPct: 0},
{ dmg: 2, hit: 2, ac: 0, mr: 0, mgd: 0, er: 0, hpPct: 1},
{ dmg: 3, hit: 3, ac: -1, mr: 0, mgd: 0, er: 0, hpPct: 1},
{ dmg: 4, hit: 4, ac: -1, mr: 5, mgd: 1, er: 0, hpPct: 2},
{ dmg: 5, hit: 5, ac: -2, mr: 8, mgd: 2, er: 0, hpPct: 2},
{ dmg: 7, hit: 7, ac: -3, mr: 12, mgd: 3, er: 2, hpPct: 3},
{ dmg: 9, hit: 9, ac: -4, mr: 16, mgd: 5, er: 3, hpPct: 4},
{ dmg: 12, hit: 12, ac: -5, mr: 20, mgd: 8, er: 5, hpPct: 5}
];

function isRangedForm(f) {
try { return typeof RANGED_POLY_FORMS!== 'undefined' && RANGED_POLY_FORMS.has(f.n);} catch (e) { return false;}
}

function injectStats() {
if (typeof POLY_TIERS === 'undefined') return;
POLY_TIERS.forEach(function (tier, ti) {
var st = TIER_STATS[Math.min(ti, TIER_STATS.length - 1)];
tier.forms.forEach(function (f) {
if (f._afkPolyStats) return;
f._afkPolyStats = true;
if (isRangedForm(f)) { f.rd = st.dmg; f.rh = st.hit;}
else { f.md = st.dmg; f.mh = st.hit;}
if (st.ac) f.ac = st.ac;
if (st.mr) f.mr = st.mr;
if (st.mgd) f.mgd = st.mgd;
if (st.er) f.er = st.er;
f._afkHpPct = st.hpPct;
});
});
}

function formImg(name) {
return 'assets/morphanim/' + encodeURIComponent(name) + '/idle_0.png';
}
function formTip(f, st) {
return f.n + ' Lv' + f.lv + '｜傷害+' + st.dmg + ' 命中+' + st.hit +
(st.ac ? ' AC' + st.ac : '') + (st.mr ? ' MR+' + st.mr : '') +
(st.mgd ? ' 魔傷+' + st.mgd : '') + (st.er ? ' ER+' + st.er : '') +
(st.hpPct ? ' HP+' + st.hpPct + '%' : '');
}
function dex() {
if (!player.afkPolyDex) player.afkPolyDex = {};
return player.afkPolyDex;
}
function completedTiers() {
if (typeof POLY_TIERS === 'undefined' ||!player) return 0;
var d = player.afkPolyDex || {};
return POLY_TIERS.filter(function (tier) {
return tier.forms.every(function (f) { return d[f.n];});
}).length;
}
function recordDex(form) {
if (!form ||!form.n || form.controlOnly) return { isNew: false};
var d = dex();
var isNew =!d[form.n];
if (isNew) d[form.n] = { count: 0, rare: 0};
d[form.n].count++;
if (form._afkRare) d[form.n].rare++;
return { isNew: isNew};
}

function maybeRare(state, force) {
if (!state || state.controlOnly || (!force && Math.random() >= RARE_RATE)) return state;
var s = Object.assign({}, state);
s._afkRare = true;
s.c = 'text-yellow-300';
['md', 'mh', 'rd', 'rh', 'ed', 'eh', 'mgd', 'mr', 'er', 'ac'].forEach(function (k) {
if (s[k]) s[k] = s[k] * 2;
});
if (s._afkHpPct) s._afkHpPct = s._afkHpPct * 2;
return s;
}
function rareActive() {
return!!(enabled() && player && player.buffs && player.buffs.poly > 0 && player.poly && player.poly._afkRare);
}

function addNpc() {
try {
var town = DB.towns && DB.towns.town_sherine;
if (!town ||!Array.isArray(town.npcs)) return;
if (!town.npcs.some(function (n) { return n.id === 'npc_polydex';})) {
town.npcs.push({ id: 'npc_polydex', n: '薇拉', title: '變身圖鑑', type: 'polydex', d: '幻形師薇拉，記錄你變過的每一種形態。已解鎖的形態可在此消耗變形卷軸直接指定變身。'});
}
if (typeof TOWN_NPC_POS_OVERRIDE!== 'undefined') {
var ov = TOWN_NPC_POS_OVERRIDE.town_sherine || (TOWN_NPC_POS_OVERRIDE.town_sherine = {});
ov.npc_polydex = [68, 88];
}
} catch (e) {}
}

function npcHTML() {
var d = dex();
var total = 0, unlocked = 0, rareTotal = 0;
var sections = '';
if (typeof POLY_TIERS !== 'undefined') {
sections = POLY_TIERS.map(function (tier, ti) {
var st = TIER_STATS[Math.min(ti, TIER_STATS.length - 1)];
var got = tier.forms.filter(function (f) { return d[f.n]; }).length;
total += tier.forms.length; unlocked += got;
var tiles = tier.forms.map(function (f) {
var rec = d[f.n];
if (rec) rareTotal += rec.rare || 0;
var img = '<img src="' + formImg(f.n) + '" alt="" style="width:64px;height:64px;object-fit:contain;image-rendering:pixelated;transform:scale(2.4);' +
(rec ? '' : 'filter:grayscale(1) brightness(.35);') + '" onerror="this.style.visibility=\'hidden\'">';
if (!rec) {
// 未開啟也列出名稱與圖示,可直接指定變身(變後自動解鎖)
var img2 = '<img src="' + formImg(f.n) + '" alt="" style="width:64px;height:64px;object-fit:contain;image-rendering:pixelated;transform:scale(2.4)" onerror="this.style.visibility=\'hidden\'">';
return '<button type="button" title="' + formTip(f, st) + '（未開啟,可直接變身）" onclick="window.__afkPolyPick(\'' + f.n + '\')" style="display:inline-flex;width:72px;height:72px;margin:.15em;padding:2px;align-items:center;justify-content:center;border:1px dashed #475569;border-radius:8px;background:#0f172a;position:relative;overflow:hidden;cursor:pointer">' + img2 +
'<span style="position:absolute;bottom:0;left:0;right:0;color:#e2e8f0;font-size:10px;background:rgba(2,6,23,.75)">' + f.n + '</span></button>';
}
var canUse = true; // 全部形態可指定,不限等級/武器
var tile = '<button type="button" title="' + formTip(f, st) + '" ' + (canUse ? '' : 'disabled') +
' onclick="window.__afkPolyPick(\'' + f.n + '\')" style="display:inline-flex;width:72px;height:72px;margin:.15em;padding:2px;align-items:center;justify-content:center;border:1px solid #334155;border-radius:8px;background:#0f172a;position:relative;overflow:hidden;cursor:pointer">' + img + '</button>';
var rareImg = '<img src="' + formImg(f.n) + '" alt="" style="width:64px;height:64px;object-fit:contain;image-rendering:pixelated;transform:scale(2.4);filter:sepia(1) saturate(3) hue-rotate(-15deg) brightness(1.15) drop-shadow(0 0 6px #facc15)" onerror="this.style.visibility=\'hidden\'">';
if (rec.rare) {
tile += '<button type="button" title="✨稀有・' + formTip(f, st) + '（加成翻倍）｜稀有×' + rec.rare + '" ' + (canUse ? '' : 'disabled') +
' onclick="window.__afkPolyPick(\'' + f.n + '\',1)" style="display:inline-flex;width:72px;height:72px;margin:.15em;padding:2px;align-items:center;justify-content:center;border:2px solid #facc15;border-radius:8px;background:#422006;position:relative;overflow:hidden;cursor:pointer">' + rareImg +
'<span style="position:absolute;top:0;right:2px;color:#facc15;font-size:11px">✨' + rec.rare + '</span></button>';
} else {
tile += '<span title="✨稀有・？？？" style="display:inline-flex;width:72px;height:72px;margin:.15em;align-items:center;justify-content:center;border:1px dashed #713f12;border-radius:8px;background:#020617;position:relative;overflow:hidden">' +
'<img src="' + formImg(f.n) + '" alt="" style="width:64px;height:64px;object-fit:contain;image-rendering:pixelated;transform:scale(2.4);filter:grayscale(1) brightness(.25) sepia(1)" onerror="this.style.visibility=\'hidden\'">' +
'<span style="position:absolute;color:#a16207;font-weight:bold">✨？</span></span>';
}
return tile;
}).join('');
return '<div style="padding:.35em 0;border-bottom:1px solid #1e293b">' +
'<b>Lv' + tier.min + '–' + (tier.max > 900 ? '∞' : tier.max) + '</b> ' + got + '/' + tier.forms.length +
(got === tier.forms.length ? ' <span class="text-yellow-300">✨</span>' : '') +
'<br>' + tiles + '</div>';
}).join('');
}
var scrolls = (player.inv || []).filter(function (i) { return i.id === 'scroll_poly'; })
.reduce(function (sum, i) { return sum + (i.cnt || 0); }, 0);
return '<div style="padding:.5em;line-height:1.7">' +
'<p>📖 <b>' + unlocked + '/' + total + '</b>・✨ <b>' + rareTotal + '</b>・🎁 <b>' + completedTiers() + '</b>・📜 <b>' + scrolls + '</b></p>' +
sections + '</div>';
}

window.__afkPolyPick = function (name, rare) {
if (!enabled() ||!player || player.dead) return;
var d = dex(); // 未開啟也可指定,變後 recordDex 自動解鎖
var item = (player.inv || []).find(function (i) { return i.id === 'scroll_poly' && (i.cnt || 0) > 0;});
if (!item) { logSys('<span class="text-red-400">沒有變形卷軸。</span>'); return;}
if (typeof getPolyStateByName!== 'function') return;
var st = getPolyStateByName(name);
if (!st || st.n!== name) { logSys('<span class="text-red-400">目前武器無法使用此變身。</span>'); return;}
player.poly = st;
player.buffs.poly = (DB.items.scroll_poly && DB.items.scroll_poly.dur) || 1800;
item.cnt -= 1;
if (item.cnt <= 0) player.inv = player.inv.filter(function (i) { return i.uid!== item.uid;});
recordDex(st);
logSys('使用變形卷軸（圖鑑指定），變身為 <span class="' + st.c + '">' + (st._afkRare? '✨稀有・': '') + st.n + '</span>。');
if (typeof calcStats === 'function') calcStats();
if (typeof renderTabs === 'function') renderTabs();
if (typeof saveGame === 'function') saveGame();
var el = document.getElementById('interaction-content');
if (el) el.innerHTML = npcHTML();
};

function afterPolyUse(silent) {
try {
if (!player ||!player.poly ||!(player.buffs.poly > 0)) return;
var r = recordDex(player.poly);
if (player.poly._afkRare) {
logSys('<span class="text-yellow-300 font-bold">✨ 稀有變身！' + player.poly.n + '（屬性加成翻倍，經驗+10%、掉寶+10%）</span>');
}
if (r.isNew) {
logSys('<span class="text-cyan-300">📖 變身圖鑑新解鎖：' + player.poly.n + '</span>');
}
if (typeof calcStats === 'function') calcStats();
} catch (e) {}
}

function init() {
if (enabled()) injectStats();
addNpc();
if (typeof window.getPolyState === 'function' &&!window.getPolyState.__afkPoly) {
var origGet = window.getPolyState;
window.getPolyState = function (isDKSet, isKurtSet) {
var r = origGet.apply(this, arguments);
return (enabled() &&!isDKSet &&!isKurtSet)? maybeRare(r): r;
};
window.getPolyState.__afkPoly = true;
}
if (typeof window.getPolyStateByName === 'function' &&!window.getPolyStateByName.__afkPoly) {
var origByName = window.getPolyStateByName;
window.getPolyStateByName = function (name) {
var r = origByName.apply(this, arguments);
return enabled()? maybeRare(r): r;
};
window.getPolyStateByName.__afkPoly = true;
}
if (typeof window.useItem === 'function' &&!window.useItem.__afkPoly) {
var origUse = window.useItem;
window.useItem = function (u, silent) {
var isPoly = false;
try {
var item = player && player.inv.find(function (i) { return i.uid === u;});
isPoly =!!(item && item.id === 'scroll_poly');
} catch (e) {}
var r = origUse.apply(this, arguments);
if (isPoly && enabled()) afterPolyUse(silent);
return r;
};
window.useItem.__afkPoly = true;
}
if (typeof window.openPolySelect === 'function' &&!window.openPolySelect.__afkPolyIcon) {
var origOpen = window.openPolySelect;
window.openPolySelect = function () {
var r = origOpen.apply(this, arguments);
try {
// 全部變身都列:含圖鑑未開啟、高於自身等級、武器不符與戒指限定形態
var uid = arguments[0];
var all = [];
if (typeof POLY_TIERS !== 'undefined') POLY_TIERS.forEach(function (t) { t.forms.forEach(function (f) { all.push({ f: f, color: t.color }); }); });
if (typeof CONTROL_ONLY_POLY_FORMS !== 'undefined') CONTROL_ONLY_POLY_FORMS.forEach(function (f) { all.push({ f: f, color: f.c || 'text-yellow-400' }); });
all.sort(function (a, b) { return (b.f.lv - a.f.lv) || a.f.n.localeCompare(b.f.n, 'zh-Hant'); });
var list0 = document.getElementById('poly-modal-list');
if (list0 && all.length) list0.innerHTML = all.map(function (o) {
return '<button class="btn text-left !py-2 !px-3" onclick="confirmPolySelect(\'' + uid + '\',\'' + o.f.n + '\')">' +
'<span class="' + o.color + ' font-bold"><span class="text-slate-400 text-xs mr-1">Lv' + o.f.lv + '</span>' + o.f.n + '</span>' +
'<span class="text-slate-400 text-xs block mt-0.5">' + (typeof polyFormDesc === 'function' ? polyFormDesc(o.f) : '') + '</span></button>';
}).join('');
// 變形控制戒指選單改圖示:每列左邊加形態圖(assets/morphanim/<名>/idle_0.png,同圖鑑),文字保留
var list = document.getElementById('poly-modal-list');
if (list) list.querySelectorAll('button').forEach(function (btn) {
if (btn.querySelector('.afk-poly-icon')) return;
var m = (btn.getAttribute('onclick') || '').match(/confirmPolySelect\('[^']*','([^']+)'\)/);
if (!m) return;
btn.style.display = 'flex'; btn.style.alignItems = 'center'; btn.style.gap = '10px';
var wrap = document.createElement('span');
wrap.style.cssText = 'flex:1 1 auto;min-width:0';
while (btn.firstChild) wrap.appendChild(btn.firstChild);
var tile = document.createElement('span');
tile.className = 'afk-poly-icon';
tile.style.cssText = 'flex:0 0 auto;width:52px;height:52px;display:inline-flex;align-items:center;justify-content:center;border:1px solid #334155;border-radius:8px;background:#0f172a;overflow:hidden';
var img = document.createElement('img');
img.src = formImg(m[1]); img.alt = m[1];
img.style.cssText = 'width:48px;height:48px;object-fit:contain;image-rendering:pixelated;transform:scale(2.2)';
img.onerror = function () { tile.style.visibility = 'hidden'; };
tile.appendChild(img);
btn.appendChild(tile); btn.appendChild(wrap);
});
} catch (e) {}
return r;
};
window.openPolySelect.__afkPolyIcon = true;
}
if (typeof window.confirmPolySelect === 'function' &&!window.confirmPolySelect.__afkPoly) {
var origConfirm = window.confirmPolySelect;
window.confirmPolySelect = function (uid, name) {
// 全部形態可指定:等級不足/武器不符/戒指限定也直接套用,不走核心限制
try {
var item = player.inv.find(function (i) { return i.uid === uid; });
var found = typeof findPolyForm === 'function' ? findPolyForm(name) : null;
if (item && found && (player.lv < found.form.lv || !polyFormMatchesEquippedWeapon(found.form))) {
var st = getPolyStateByName(name);
player.poly = st;
player.buffs.poly = DB.items[item.id].dur;
logSys('使用變形卷軸（指定），變身為 <span class="' + st.c + '">' + st.n + '</span>。');
if (typeof consume === 'function') consume(item);
if (typeof calcStats === 'function') calcStats();
if (typeof closePolyModal === 'function') closePolyModal();
var im = document.getElementById('item-modal');
if (im && !im.classList.contains('hidden') && typeof closeModal === 'function') closeModal();
if (typeof updateUI === 'function') updateUI();
if (enabled()) afterPolyUse(false);
return;
}
} catch (e) {}
var r = origConfirm.apply(this, arguments);
if (enabled()) afterPolyUse(false);
return r;
};
window.confirmPolySelect.__afkPoly = true;
}
if (typeof window.calcStats === 'function' &&!window.calcStats.__afkPoly) {
var origCalc = window.calcStats;
window.calcStats = function () {
var r = origCalc.apply(this, arguments);
try {
if (enabled() && player && player.d && player.cls) {
var tiers = completedTiers();
if (tiers > 0) {
player.d.extraDmg = (player.d.extraDmg || 0) + tiers;
player.d.extraHit = (player.d.extraHit || 0) + tiers;
}
var hpPct = tiers;
if (player.buffs && player.buffs.poly > 0 && player.poly && player.poly._afkHpPct) hpPct += player.poly._afkHpPct;
if (hpPct > 0) {
player.mhp = Math.floor(player.mhp * (1 + hpPct / 100));
if (player.hp > player.mhp) player.hp = player.mhp;
}
}
} catch (e) {}
return r;
};
window.calcStats.__afkPoly = true;
}
if (typeof window.getExpGainMult === 'function' &&!window.getExpGainMult.__afkPoly) {
var origExp = window.getExpGainMult;
window.getExpGainMult = function (lv) {
var r = origExp.apply(this, arguments);
return (r > 0 && rareActive())? r * 1.1: r;
};
window.getExpGainMult.__afkPoly = true;
}
if (typeof window.partyDropRate === 'function' &&!window.partyDropRate.__afkPoly) {
var origDrop = window.partyDropRate;
window.partyDropRate = function (rate) {
var r = origDrop.apply(this, arguments);
return rareActive()? Math.min(1, r * 1.1): r;
};
window.partyDropRate.__afkPoly = true;
}
if (typeof window.interactNPC === 'function' &&!window.interactNPC.__afkPoly) {
var origInteract = window.interactNPC;
window.interactNPC = function (npcId, townId) {
var r = origInteract.apply(this, arguments);
try {
if (npcId === 'npc_polydex' && enabled()) {
var el = document.getElementById('interaction-content');
if (el) el.innerHTML = npcHTML();
}
} catch (e) {}
return r;
};
window.interactNPC.__afkPoly = true;
}
try { if (DB.items.scroll_poly) DB.items.scroll_poly.img = 'assets/icons/items/變形卷軸.png'; } catch (e) {}
console.log('[AFK-poly] hooks OK — 變身卷軸大改版，入口席琳神殿薇拉。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
