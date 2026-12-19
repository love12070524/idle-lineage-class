/* ============================================================================
* afk-hotspot.js — 今日熱點地圖＋週末活動
* 熱點：每天依日期決定一張野外/地監地圖，經驗+50%、掉寶+30%。
* 週末（週六、週日）：全地圖經驗+30%、掉寶+20%（與熱點疊加）。
* 入口：冒險地圖選圖區旁的「今日熱點」按鈕（顯示今日熱點，點了直接傳送過去）。
* 經驗走 getExpGainMult（玩家/傭兵/寵物共用），掉寶走 partyDropRate。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return!window.AFK_TOGGLES || AFK_TOGGLES.enabled('hotspot');}
if (window.AFK_TOGGLES) AFK_TOGGLES.register({
id: 'hotspot', name: '今日熱點＋週末活動', def: true, group: '遊戲玩法',
desc: '每日熱點地圖經驗+50%/掉寶+30%，週末全圖經驗+30%/掉寶+20%。入口：選圖區熱點按鈕'
});

function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();}
function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0; return Math.abs(h);}
function isWeekend() { var d = new Date().getDay(); return d === 0 || d === 6;}

function pool() {
var out = [];
try {
['wild', 'dungeon'].forEach(function (cat) {
(MAP_CATEGORIES[cat] || []).forEach(function (m) {
if (m.questReq || m.affinityReq || m.prideReq || m.needKey || m.classicHide) return;
if (typeof DB!== 'undefined' && DB.maps &&!DB.maps[m.v]) return;
out.push(m);
});
});
} catch (e) {}
return out;
}

function todayHotspot() {
var p = pool();
if (!p.length) return null;
return p[hash('hotspot:' + dayKey()) % p.length];
}

function onHotspot() {
try {
var h = todayHotspot();
return!!(h && typeof mapState!== 'undefined' && mapState.current === h.v);
} catch (e) { return false;}
}
function expMult() {
if (!enabled()) return 1;
var m = 1;
if (onHotspot()) m *= 1.5;
if (isWeekend()) m *= 1.3;
return m;
}
function dropMult() {
if (!enabled()) return 1;
var m = 1;
if (onHotspot()) m *= 1.3;
if (isWeekend()) m *= 1.2;
return m;
}

function refreshButton() {
try {
var sel = document.getElementById('map-category');
if (!sel || !sel.parentNode) return;
var btn = document.getElementById('afk-hotspot-btn');
if (!btn) {
btn = document.createElement('button');
btn.id = 'afk-hotspot-btn';
btn.type = 'button';
btn.className = 'bg-orange-950 hover:bg-orange-900 px-3 py-1 text-orange-200 font-bold border border-orange-700 rounded text-sm shadow-md whitespace-nowrap';
btn.onclick = function () { window.__afkHotspotGo(); };
sel.parentNode.insertBefore(btn, sel);
}
var h = todayHotspot();
btn.textContent = h ? ('🔥 今日熱點：' + h.t + (isWeekend() ? '（週末活動中）' : '')) : '🔥 今日熱點';
btn.title = '今日熱點地圖經驗+50%、掉寶+30%（每日重置），點了直接傳送過去。週六日全圖經驗+30%、掉寶+20%，與熱點疊加。';
btn.style.display = enabled() ? '' : 'none';
} catch (e) {}
}

window.__afkHotspotGo = function () {
if (!enabled()) return;
var h = todayHotspot();
if (!h) return;
try {
if (typeof setMapSelectors === 'function') setMapSelectors(h.v);
if (typeof changeMap === 'function') changeMap(true);
logSys('<span class="text-amber-300 font-bold">✦ 已抵達今日熱點：' + h.t + '（經驗+50%、掉寶+30%）</span>');
} catch (e) { logSys('<span class="text-red-400">傳送失敗，請由地圖選單手動前往 ' + h.t + '。</span>');}
};

function init() {
refreshButton();
setInterval(refreshButton, 60000);
if (typeof window.getExpGainMult === 'function' &&!window.getExpGainMult.__afkHotspot) {
var origExp = window.getExpGainMult;
window.getExpGainMult = function (lv) {
var r = origExp.apply(this, arguments);
return r > 0? r * expMult(): r;
};
window.getExpGainMult.__afkHotspot = true;
}
if (typeof window.partyDropRate === 'function' &&!window.partyDropRate.__afkHotspot) {
var origDrop = window.partyDropRate;
window.partyDropRate = function (rate) {
return Math.min(1, origDrop.apply(this, arguments) * dropMult());
};
window.partyDropRate.__afkHotspot = true;
}
if (typeof window.changeMap === 'function' &&!window.changeMap.__afkHotspot) {
var origChange = window.changeMap;
window.changeMap = function () {
var r = origChange.apply(this, arguments);
try {
if (enabled() && onHotspot() && player && player.cls) {
var h = todayHotspot();
logSys('<span class="text-amber-300">✦ 這裡是今日熱點「' + h.t + '」：經驗+50%、掉寶+30%。' + (isWeekend()? '週末活動同時生效。': '') + '</span>');
}
} catch (e) {}
return r;
};
window.changeMap.__afkHotspot = true;
}
console.log('[AFK-hotspot] hooks OK — 今日熱點＋週末活動，入口選圖區熱點按鈕。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
