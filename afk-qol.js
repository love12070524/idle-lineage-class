/* afk-qol.js — 便利功能總管（席琳神殿 NPC 阿福）
* 一鍵領獎（懸賞/成就/煉獄兌換）・收益統計・配裝管理器（3 套）・每週挑戰頭目
* 效能：切到背景時暫停 CSS 動畫，減少手機發熱。
*/
(function () {
'use strict';
var TAG = '[AFK-qol]';
function enabled() {
try { return!window.AFK_TOGGLES || AFK_TOGGLES.isEnabled('qol');} catch (e) { return true;}
}
var session = { start: Date.now(), kills: 0, gold0: null, exp0: null};
function weekKey() {
var d = new Date(); var onejan = new Date(d.getFullYear(), 0, 1);
var week = Math.ceil((((d - onejan) / 86400000) + onejan.getDay() + 1) / 7);
return d.getFullYear() + '-W' + week;
}
function claimAll() {
var n = 0;
try {
if (player.afkBounty && player.afkBounty.tasks && window.__afkBountyClaim) {
player.afkBounty.tasks.forEach(function (t, i) { if (!t.claimed && t.got >= t.need) { window.__afkBountyClaim(i); n++;}});
}
} catch (e) {}
try {
if (window.__afkAchClaim && player.afkAchClaimed!== undefined) {
document.querySelectorAll('[onclick*="__afkAchClaim"]').forEach(function () {});
// 成就清單在 afk-achieve 內部，改以已知 id 前綴逐一嘗試（領過的會被擋）
['lv30','lv50','lv70','lv90','lv100','rb1','rb3','rb5','rb10','k1k','k10k','k50k','k200k','b10','b100','b500','e1','e20','e100','t10','t25','t50','bo10','bo50','en10','en15','en20','g1m','g10m','g100m'].forEach(function (id) {
var before = Object.keys(player.afkAchClaimed || {}).length;
window.__afkAchClaim(id);
if (Object.keys(player.afkAchClaimed || {}).length > before) n++;
});
}
} catch (e) {}
try {
if (typeof infernoExchangeTotal === 'function' && typeof infernoExchangeAll === 'function' && infernoExchangeTotal() > 0) {
infernoExchangeAll(); n++;
}
} catch (e) {}
return n;
}
window.__afkQolClaim = function () {
var n = claimAll();
if (typeof logSys === 'function') logSys('<span class="text-yellow-300">🎁 一鍵領獎完成，共領取 ' + n + ' 項。</span>');
renderPanel();
};
window.__afkQolSaveSet = function (i) {
player.afkGearSets = player.afkGearSets || {};
var set = {};
Object.keys(player.eq || {}).forEach(function (k) { if (player.eq[k]) set[k] = player.eq[k].uid;});
player.afkGearSets[i] = set;
if (typeof logSys === 'function') logSys('💾 已儲存配裝 ' + (i + 1) + '（' + Object.keys(set).length + ' 件）。');
renderPanel();
};
window.__afkQolLoadSet = function (i) {
var set = (player.afkGearSets || {})[i];
if (!set) return;
var uids = Object.keys(set).map(function (k) { return set[k];});
uids.forEach(function (uid) {
var item = (player.inv || []).find(function (x) { return x.uid === uid;});
if (item && typeof equipItem === 'function') equipItem(item, true);
});
if (typeof calcStats === 'function') calcStats();
if (typeof logSys === 'function') logSys('👕 已切換到配裝 ' + (i + 1) + '。');
renderPanel();
};
window.__afkQolWeekly = function () {
if (player.afkWeekly === weekKey()) {
if (typeof logSys === 'function') logSys('<span class="text-red-400">本週挑戰已完成，下週再來。</span>');
return;
}
if (typeof setMapSelectors === 'function') setMapSelectors('training');
if (typeof changeMap === 'function') changeMap(true);
setTimeout(function () {
try {
var pool = Object.values(DB.mobs || {}).filter(function (m) { return m.boss && m.hp > 0 && m.exp > 0;});
if (!pool.length || typeof mobs === 'undefined') return;
var base = pool[Math.floor(Math.random() * pool.length)];
var lv = player.lv || 1;
var mob = Object.assign({}, base, {
n: '' + base.n, _afkOrigName: base.n, _afkWeeklyBoss: true,
hp: Math.floor(base.hp * (2 + lv / 25)), curHp: Math.floor(base.hp * (2 + lv / 25)),
exp: base.exp * 3, beh: 'aggro', uid: 'weekly' + Date.now(), _born: Date.now(), st: {}
});
mobs[1] = mob;
if (typeof renderMobs === 'function') renderMobs();
if (typeof logSys === 'function') logSys('<span class="text-yellow-300">🏆 每週挑戰頭目出現：' + base.n + '！擊敗可得卷軸禮包。</span>');
} catch (e) {}
}, 600);
};
function statsHTML() {
var hrs = Math.max(0.01, (Date.now() - session.start) / 3600000);
var gold = (session.gold0 === null)? 0: ((player.gold || 0) - session.gold0);
return '本次上線 ' + Math.floor(hrs * 60) + ' 分鐘｜擊殺 ' + session.kills + '（' + Math.round(session.kills / hrs) + '/時）｜金幣變化 ' + gold.toLocaleString() + '（' + Math.round(gold / hrs).toLocaleString() + '/時）';
}
function renderPanel() {
var el = document.getElementById('interaction-content');
if (!el) return;
var sets = player.afkGearSets || {};
var setBtns = [0, 1, 2].map(function (i) {
return '<div style="margin:.3em 0">配裝 ' + (i + 1) + (sets[i]? '（' + Object.keys(sets[i]).length + ' 件）': '（空）') +
' <button type="button" class="btn" onclick="window.__afkQolSaveSet(' + i + ')">儲存目前</button>' +
(sets[i]? ' <button type="button" class="btn" onclick="window.__afkQolLoadSet(' + i + ')">切換</button>': '') + '</div>';
}).join('');
el.innerHTML =
'<div style="padding:1em;line-height:1.9">' +
'<div style="font-size:1.1em;color:#fcd34d">🧰 阿福・便利總管</div>' +
'<div>' + statsHTML() + '</div>' +
'<div style="margin:.6em 0"><button type="button" class="btn" onclick="window.__afkQolClaim()">🎁 一鍵領獎（懸賞/成就/煉獄兌換）</button></div>' +
setBtns +
'<div style="margin:.6em 0"><button type="button" class="btn" onclick="window.__afkQolWeekly()">🏆 每週挑戰頭目' + (player.afkWeekly === weekKey()? '（本週已完成）': '') + '</button></div>' +
'</div>';
}
function init() {
if (window.AFK_TOGGLES) {
AFK_TOGGLES.register({
id: 'qol', name: '便利總管（一鍵領獎/配裝/每週挑戰）', group: '遊戲玩法', defaultOn: true,
desc: '席琳神殿 NPC 阿福：領獎、收益統計、配裝切換、每週挑戰。'
});
}
try {
var town = DB.towns && DB.towns.town_sherine;
if (town && town.npcs &&!town.npcs.some(function (n) { return n.id === 'npc_qol';})) {
town.npcs.push({ id: 'npc_qol', n: '阿福', title: '便利總管', type: 'qol'});
}
if (typeof TOWN_NPC_POS_OVERRIDE!== 'undefined') {
TOWN_NPC_POS_OVERRIDE.town_sherine = TOWN_NPC_POS_OVERRIDE.town_sherine || {};
TOWN_NPC_POS_OVERRIDE.town_sherine.npc_qol = [40, 88];
}
} catch (e) {}
if (typeof interactNPC === 'function' &&!interactNPC._afkQol) {
var orig = interactNPC;
var wrapped = function (npcId, townId) {
var r = orig.apply(this, arguments);
if (enabled() && npcId === 'npc_qol') renderPanel();
return r;
};
wrapped._afkQol = true;
window.interactNPC = wrapped;
}
if (typeof killMob === 'function' &&!killMob._afkQol) {
var origKill = killMob;
var wrappedKill = function (idx) {
var mob = (typeof mobs!== 'undefined' && mobs[idx]) || null;
var wasDead = mob && mob._dead;
if (mob && mob._afkOrigName && mob._afkWeeklyBoss) mob.n = mob._afkOrigName;
var r = origKill.apply(this, arguments);
try {
if (mob &&!wasDead && mob._dead) {
session.kills++;
if (session.gold0 === null && player) session.gold0 = player.gold || 0;
if (mob._afkWeeklyBoss && enabled()) {
player.afkWeekly = weekKey();
['scroll_relic_weapon', 'scroll_relic_armor', 'scroll_anc_weapon'].forEach(function (id) {
if (DB.items[id]) gainItem(id, 1);
});
player.gold = (player.gold || 0) + 100000;
if (typeof logSys === 'function') logSys('<span class="text-yellow-300">🏆 每週挑戰完成！卷軸禮包＋100,000 金幣。</span>');
}
}
} catch (e) {}
return r;
};
wrappedKill._afkQol = true;
window.killMob = wrappedKill;
}
try {
var bv = document.getElementById('battle-view');
if (bv && !document.getElementById('afk-battle-resize')) {
bv.style.position = 'relative';
var savedW = parseInt(localStorage.getItem('afkBattleW') || '0', 10);
var savedH = parseInt(localStorage.getItem('afkBattleH') || '0', 10);
if (savedW >= 240) bv.style.width = savedW + 'px';
if (savedH >= 160) bv.style.height = savedH + 'px';
var handle = document.createElement('div');
handle.id = 'afk-battle-resize';
handle.title = '拖曳右下角縮放整個戰鬥框（雙擊還原）';
handle.style.cssText = 'position:absolute;right:2px;bottom:2px;width:34px;height:34px;cursor:nwse-resize;color:#fcd34d;font-size:22px;line-height:34px;text-align:center;background:rgba(0,0,0,.5);border:1px solid #b8860b;border-radius:8px;user-select:none;touch-action:none;z-index:6';
handle.textContent = '\u2921';
bv.appendChild(handle);
var drag = null;
handle.addEventListener('pointerdown', function (e) { var r = bv.getBoundingClientRect(); drag = { x: e.clientX, y: e.clientY, w: r.width, h: r.height }; handle.setPointerCapture(e.pointerId); e.preventDefault(); e.stopPropagation(); });
handle.addEventListener('pointermove', function (e) { if (!drag) return; var w = Math.max(240, Math.min(window.innerWidth, drag.w + (e.clientX - drag.x))); var h = Math.max(160, Math.min(window.innerHeight * 0.9, drag.h + (e.clientY - drag.y))); bv.style.width = w + 'px'; bv.style.height = h + 'px'; });
handle.addEventListener('pointerup', function () { if (drag) { var r = bv.getBoundingClientRect(); localStorage.setItem('afkBattleW', String(Math.round(r.width))); localStorage.setItem('afkBattleH', String(Math.round(r.height))); } drag = null; });
handle.addEventListener('dblclick', function () { bv.style.width = ''; bv.style.height = ''; localStorage.removeItem('afkBattleW'); localStorage.removeItem('afkBattleH'); });
}
} catch (e) {}
document.addEventListener('visibilitychange', function () {
var id = 'afk-qol-bg';
var el = document.getElementById(id);
if (document.hidden && enabled()) {
if (!el) {
el = document.createElement('style'); el.id = id;
el.textContent = '*{animation-play-state:paused!important;transition:none!important}';
document.head.appendChild(el);
}
} else if (el) el.remove();
});
console.log(TAG + ' hooks OK — 便利總管阿福已就緒。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
