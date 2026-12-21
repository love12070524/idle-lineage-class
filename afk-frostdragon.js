/* afk-frostdragon.js — 新遺物武器「成長聖劍」（單手劍，永久不設開關）
* 傷害32/32、命中+20、額傷+25、魔傷+8、吸血10%、吸魔30%；攻擊40%冰凍5秒（頭目依核心規則免疫冰凍）；
* 對冰凍中目標造成的傷害再+50%（普攻/技能結算後追加）；攻擊50%觸發大地崩裂（核心sk_earth_collapse·8D12地全體）。
* 取得：管理面板「⚔️ 發放成長聖劍」按鈕直接發放（發道具列下方；亦補 datalist 選項 value=成長聖劍；無怪物掉落）。遺物規格：可+20（afk-enhcap）、
* 可鑲強化石（afk-gems）、遺物專用卷強化；配合武器成長（主手打怪累積經驗）。
*/
(function () {
'use strict';
var TAG = '[AFK-frostdragon]';
var ITEM_ID = 'relic2_frost_dragon_sword';
var SKILL_ID = 'sk_frostdragon_freeze';
var ICON = 'data:image/png;base64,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';
function register() {
try {
if (typeof DB === 'undefined') return;
if (DB.skills && !DB.skills[SKILL_ID]) {
DB.skills[SKILL_ID] = { n: '霜龍冰凍', type: 'atk', status: { kind: 'freeze', dur: 5, force: true } };
}
if (DB.items && !DB.items[ITEM_ID]) {
DB.items[ITEM_ID] = {
n: '成長聖劍', type: 'wpn', relic: true, safe: 6, p: 10000, gachaWeight: 0, noJunk: true,
dmgS: 32, dmgL: 32, hit: 20, dmgBonus: 25, mdmg: 8, vampPct: 0.10, mpVampPct: 0.30, ele: 'water',
procStatusSkill: { skId: SKILL_ID, rate: 40 },
procSkill: 'sk_earth_collapse', procRateBase: 50, procRatePerEn: 0,
img: ICON, req: 'all',
d: '【遺物】霜龍之鱗鍛成的單手聖劍，劍鋒凝著不散的寒霜。全職業可用；攻擊速度比照匕首、施法速度比照法杖；不能用任何卷軸強化，只能靠經驗升級。攻擊時 40% 冰凍敵人 5 秒（頭目免疫冰凍）；對冰凍中的目標造成傷害再 +50%；吸血 10%、吸魔 30%；攻擊時 50% 機率觸發大地崩裂（全體地屬性魔法傷害）。取得：管理面板發道具直接發放。'
};
}
} catch (e) {}
}
// 攻速比照匕首：攻速家族判定對本武器回「匕首」
if (typeof window.atkSpdFamily === 'function' && !window.atkSpdFamily.__afkFrost) {
var _origFam = window.atkSpdFamily;
window.atkSpdFamily = function (wid) { if (wid === ITEM_ID) return '匕首'; return _origFam.apply(this, arguments); };
window.atkSpdFamily.__afkFrost = true;
try { if (DB.items[ITEM_ID]) delete DB.items[ITEM_ID]._spdFam; } catch (e) {}
}
// 施法速度比照法杖：裝備時施法間隔改法師速度（50 次/分，castLock=12 tick）
function applyCastSpeed(actor) {
try {
if (actor && actor.d && actor.eq && actor.eq.wpn && actor.eq.wpn.id === ITEM_ID) {
actor.d.castLock = 12; actor.d.supportCastLock = 12;
}
} catch (e) {}
}
if (typeof window.calcStats === 'function' && !window.calcStats.__afkFrost) {
var _origCalc = window.calcStats;
window.calcStats = function () { var r = _origCalc.apply(this, arguments); try { applyCastSpeed(player); } catch (e) {} return r; };
window.calcStats.__afkFrost = true;
}
if (typeof window._allyLevelRecompute === 'function' && !window._allyLevelRecompute.__afkFrost) {
var _origRec = window._allyLevelRecompute;
window._allyLevelRecompute = function (ally) { var r = _origRec.apply(this, arguments); try { applyCastSpeed(ally); } catch (e) {} return r; };
window._allyLevelRecompute.__afkFrost = true;
}
// 一個角色只能有一把成長聖劍（背包＋裝備欄檢查）
function hasSword() {
try {
if (!player) return false;
if (player.inv && player.inv.some(function (i) { return i && i.id === ITEM_ID; })) return true;
if (player.eq) { for (var k in player.eq) if (player.eq[k] && player.eq[k].id === ITEM_ID) return true; }
} catch (e) {}
return false;
}
// 其他發放路徑（管理面板發道具選「成長聖劍」）也擋下第二把
if (typeof window.gainItem === 'function' && !window.gainItem.__afkFrost) {
var _origGain = window.gainItem;
window.gainItem = function (id, n, silent) {
if (id === ITEM_ID && hasSword()) {
if (typeof logSys === 'function') logSys('🛠 已有成長聖劍，一個角色只能發一把');
return;
}
return _origGain.apply(this, arguments);
};
window.gainItem.__afkFrost = true;
}
function installEnhBlock() {
// 成長聖劍不能用任何卷軸強化，只能靠經驗升級
function isFrostItem(uid, isEq) {
try {
var it = isEq ? Object.values(player.eq || {}).find(function (e) { return e && e.uid === uid; }) : (player.inv || []).find(function (i) { return i.uid === uid; });
return !!(it && it.id === ITEM_ID);
} catch (e) { return false; }
}
['executeEnhance', 'executeAutoSafeEnhance', 'executeCurseDeEnhance'].forEach(function (fn) {
if (typeof window[fn] === 'function' && !window[fn].__afkFrost) {
var orig = window[fn];
window[fn] = function () {
var uid = fn === 'executeEnhance' ? arguments[1] : arguments[0];
var isEq = fn === 'executeEnhance' ? arguments[2] : arguments[1];
if (isFrostItem(uid, isEq)) {
if (typeof logSys === 'function') logSys('<span class="text-sky-300 font-bold">成長聖劍不能用卷軸強化，只能靠經驗升級。</span>');
return;
}
return orig.apply(this, arguments);
};
window[fn].__afkFrost = true;
}
});
if (typeof window.showEnhanceOptions === 'function' && !window.showEnhanceOptions.__afkFrost) {
var _origShowEnh = window.showEnhanceOptions;
window.showEnhanceOptions = function (uid, isEq) {
var r = _origShowEnh.apply(this, arguments);
var applyBlock = function () {
try {
if (isFrostItem(uid, isEq)) {
var desc = document.getElementById('modal-item-desc');
if (desc) desc.innerHTML = '成長聖劍不能用任何卷軸強化，只能靠打怪經驗升級（成長等級見道具說明）。';
var act = document.getElementById('modal-actions');
if (act) act.querySelectorAll('button').forEach(function (b) { if (!b.classList.contains('afk-anc-enh') && !(b.getAttribute('onclick') || '').includes('returnToItemModal')) b.style.display = 'none'; });
}
} catch (e) {}
};
applyBlock();
setTimeout(applyBlock, 0); // 其他外掛（enhcap）後寫入時再蓋回
return r;
};
window.showEnhanceOptions.__afkFrost = true;
}
}
function equipped() {
try { return !!(player && player.eq && player.eq.wpn && player.eq.wpn.id === ITEM_ID); } catch (e) { return false; }
}
function snapshot() {
var s = [];
try {
if (typeof mapState !== 'undefined' && mapState.mobs) {
mapState.mobs.forEach(function (m, i) {
if (m && !m._dead && m.curHp > 0) s.push({ m: m, i: i, hp: m.curHp, frozen: !!(m.st && m.st.freeze > 0) });
});
}
} catch (e) {}
return s;
}
function applyFrozenBonus(snap) {
if (!equipped()) return;
snap.forEach(function (e) {
try {
if (!e.frozen || !e.m || e.m._dead) return;
var dealt = e.hp - Math.max(0, e.m.curHp || 0);
if (dealt <= 0 || e.m.curHp <= 0) return;
var extra = Math.max(1, Math.floor(dealt * 0.50));
e.m.curHp -= extra;
e.m.justHit = 'water';
if (typeof mobWake === 'function') mobWake(e.m);
if (typeof logCombat === 'function') logCombat('<span class="font-bold text-sky-300">【成長聖劍】</span>霜龍寒氣，對冰凍目標追加 ' + extra + ' 點傷害（+50%）。', 'player-special');
if (e.m.curHp <= 0 && typeof killMob === 'function') {
var idx = (typeof mapState !== 'undefined' && mapState.mobs) ? mapState.mobs.indexOf(e.m) : e.i;
if (idx >= 0) killMob(idx);
} else if (typeof renderMobs === 'function' && !(typeof state !== 'undefined' && state.ff)) renderMobs();
} catch (err) {}
});
}
function applyMpVamp(snap) {
if (!equipped()) return;
try {
var dealt = 0;
snap.forEach(function (e) { var d = e.hp - Math.max(0, e.m.curHp || 0); if (d > 0) dealt += d; });
if (dealt > 0 && player && player.mmp) player.mp = Math.min(player.mmp, (player.mp || 0) + Math.floor(dealt * 0.30));
} catch (e) {}
}
function wrapAttack(name) {
try {
var orig = window[name];
if (typeof orig !== 'function' || orig._afkFrostDragon) return;
var wrapped = function () {
var snap = equipped() ? snapshot() : null;
var r = orig.apply(this, arguments);
if (snap) { try { applyFrozenBonus(snap); applyMpVamp(snap); } catch (e) {} }
return r;
};
wrapped._afkFrostDragon = true;
window[name] = wrapped;
} catch (e) {}
}
function ensureAdminEntry() {
try {
register();
var dl = document.getElementById('aa-items');
if (dl && !dl.querySelector('option[value="成長聖劍"]')) {
var o = document.createElement('option');
o.value = '成長聖劍';
o.label = '成長聖劍（管理發放）';
dl.appendChild(o);
}
var body = document.getElementById('aa-body');
if (body && !document.getElementById('aa-frostdragon')) {
var btn = document.createElement('button');
btn.type = 'button';
btn.id = 'aa-frostdragon';
btn.className = 'aa-one';
btn.textContent = '⚔️ 發放成長聖劍 ×1';
btn.style.cssText = 'border-color:#38bdf8;color:#bae6fd';
btn.addEventListener('click', function () {
register();
if (hasSword()) {
if (typeof logSys === 'function') logSys('🛠 已有成長聖劍，一個角色只能發一把');
btn.textContent = '⚔️ 已有成長聖劍（一角色一把）';
return;
}
if (typeof gainItem === 'function') {
gainItem(ITEM_ID, 1, true);
if (typeof logSys === 'function') logSys('🛠 已發放成長聖劍 ×1');
if (typeof saveGame === 'function') saveGame();
if (typeof updateUI === 'function') updateUI();
btn.textContent = '✅ 已發放成長聖劍（一角色一把）';
}
});
var inp = document.getElementById('aa-item');
var row = inp && inp.closest ? inp.closest('.aa-row') : null;
if (row && row.parentNode) row.parentNode.insertBefore(btn, row.nextSibling);
else body.appendChild(btn);
}
} catch (e) {}
}
function init() {
register();
installEnhBlock();
wrapAttack('playerAttack');
wrapAttack('castSkill');
ensureAdminEntry();
setInterval(ensureAdminEntry, 800);
console.log(TAG + ' hooks OK — 成長聖劍（單手劍）已註冊，管理面板發道具可直接發放。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
