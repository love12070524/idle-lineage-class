/* afk-extras.js — 掉落守望/強化模擬/寵物進化/公會/裝備評分/離線報告
* 入口：首頁「⚙ 其他功能」各項目；寵物進化與公會在席琳神殿 NPC 阿福旁以設定選單操作。
*/
(function () {
'use strict';
var TAG = '[AFK-extras]';
function overlay(id, title, bodyHtml) {
var old = document.getElementById(id);
if (old) old.remove();
var ov = document.createElement('div');
ov.id = id;
ov.style.cssText = 'position:fixed;inset:0;z-index:100002;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:18px';
ov.innerHTML = '<div style="background:#0f172a;border:1px solid #b8860b;border-radius:14px;padding:20px;width:min(420px,94vw);max-height:86vh;overflow:auto;color:#e2e8f0">' +
'<div style="font-weight:bold;font-size:1.1em;margin-bottom:.6em">' + title + '</div>' + bodyHtml +
'<button type="button" onclick="document.getElementById(\'' + id + '\').remove()" style="display:block;width:100%;margin-top:.9em;padding:.7em;border-radius:10px;border:none;background:#334155;color:#e2e8f0;cursor:pointer">關閉</button></div>';
document.body.appendChild(ov);
ov.addEventListener('click', function (e) { if (e.target === ov) ov.remove();});
return ov;
}
var BTN = 'display:block;width:100%;margin:.4em 0;padding:.75em;border-radius:10px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;cursor:pointer;text-align:left';
/* 1. 目標掉落守望 */
function watchList() {
try { return JSON.parse(localStorage.getItem('afkDropWatch') || '[]');} catch (e) { return [];}
}
window.__afkWatchAdd = function () {
var name = prompt('輸入想守望的裝備/道具名稱（完整或部分皆可）：');
if (!name) return;
var list = watchList();
if (list.indexOf(name) < 0) list.push(name);
localStorage.setItem('afkDropWatch', JSON.stringify(list));
openWatch();
};
window.__afkWatchDel = function (i) {
var list = watchList(); list.splice(i, 1);
localStorage.setItem('afkDropWatch', JSON.stringify(list));
openWatch();
};
function openWatch() {
var list = watchList();
var rows = list.length? list.map(function (n, i) {
return '<button type="button" style="' + BTN + '" onclick="window.__afkWatchDel(' + i + ')">🎯 ' + n + '（點此移除）</button>';
}).join(''): '<div style="color:#94a3b8">尚未設定守望目標。</div>';
overlay('afk-watch-ov', '🎯 目標掉落守望', rows +
'<button type="button" style="' + BTN + '" onclick="window.__afkWatchAdd()">＋ 新增守望目標</button>' +
'<div style="color:#94a3b8;font-size:.9em;margin-top:.5em">守望物品掉落時會跳出醒目提示並播放提示音。</div>');
}
function dropAlert(name) {
var d = document.createElement('div');
d.style.cssText = 'position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:100003;background:linear-gradient(180deg,#7a1515,#3a0808);border:2px solid #f5c542;border-radius:14px;padding:16px 26px;color:#ffe27a;font-size:20px;font-weight:900;text-align:center;box-shadow:0 0 24px rgba(245,197,66,.7)';
d.textContent = '🎯 守望掉落：' + name;
document.body.appendChild(d);
setTimeout(function () { d.remove();}, 5000);
try {
var ctx = new (window.AudioContext || window.webkitAudioContext)();
var o = ctx.createOscillator(); o.frequency.value = 880;
o.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.35);
} catch (e) {}
}
/* 2. 強化成本模擬器（安定值內必成；超過安定成功率估算遞減、失敗爆裝） */
window.__afkSimCalc = function () {
var cur = parseInt(document.getElementById('afk-sim-cur').value, 10) || 0;
var tgt = parseInt(document.getElementById('afk-sim-tgt').value, 10) || 0;
var safe = parseInt(document.getElementById('afk-sim-safe').value, 10) || 6;
var out = document.getElementById('afk-sim-out');
if (tgt <= cur) { out.textContent = '目標必須大於目前強化值。'; return;}
var expect = 0, survive = 1;
for (var en = cur; en < tgt; en++) {
var rate = en < safe? 1: Math.max(0.1, 0.7 - (en - safe) * 0.07);
expect += 1 / rate;
survive *= rate;
}
out.innerHTML = '期望卷軸數：約 <b>' + expect.toFixed(1) + '</b> 張<br>一路不爆機率：約 <b>' + (survive * 100).toFixed(1) + '%</b><br><span style="color:#94a3b8">成功率為估算（安定內必成，超過遞減），實際以遊戲為準。</span>';
};
function openSim() {
overlay('afk-sim-ov', '🔨 強化成本模擬器',
'<label>目前強化 <input id="afk-sim-cur" type="number" value="6" min="0" max="19" style="width:70px"></label><br><br>' +
'<label>目標強化 <input id="afk-sim-tgt" type="number" value="10" min="1" max="20" style="width:70px"></label><br><br>' +
'<label>安定值 <input id="afk-sim-safe" type="number" value="6" min="0" max="10" style="width:70px"></label>' +
'<button type="button" style="' + BTN + '" onclick="window.__afkSimCalc()">計算</button>' +
'<div id="afk-sim-out" style="margin-top:.6em;line-height:1.7"></div>');
}
/* 3+4. 寵物進化與公會（存 player，calcStats 加成） */
var PET_STAGES = ['幼體', '成長體', '成熟體', '完全體', '究極體'];
window.__afkPetEvolve = function () {
if (typeof player === 'undefined') return;
player.afkPetEvo = player.afkPetEvo || 0;
if (player.afkPetEvo >= 4) { alert('寵物已是究極體。'); return;}
var cost = (player.afkPetEvo + 1) * 200000;
if ((player.gold || 0) < cost) { alert('金幣不足，需要 ' + cost.toLocaleString() + '。'); return;}
player.gold -= cost;
player.afkPetEvo += 1;
if (typeof logSys === 'function') logSys('🐾 寵物進化為' + PET_STAGES[player.afkPetEvo] + '！傷害/命中 +' + player.afkPetEvo + '。');
if (typeof calcStats === 'function') calcStats();
openPetGuild();
};
window.__afkGuildDonate = function () {
if (typeof player === 'undefined') return;
player.afkGuild = player.afkGuild || { name: '', lv: 1, exp: 0};
if (!player.afkGuild.name) {
var n = prompt('輸入公會名稱：');
if (!n) return;
player.afkGuild.name = n;
}
if ((player.gold || 0) < 50000) { alert('金幣不足，捐獻需要 50,000。'); return;}
player.gold -= 50000;
player.afkGuild.exp += 100;
while (player.afkGuild.exp >= player.afkGuild.lv * 500) {
player.afkGuild.exp -= player.afkGuild.lv * 500;
player.afkGuild.lv += 1;
if (typeof logSys === 'function') logSys('🏰 公會升級！目前 Lv.' + player.afkGuild.lv + '，全能力加成提升。');
}
if (typeof calcStats === 'function') calcStats();
openPetGuild();
};
function openPetGuild() {
var pet = (typeof player!== 'undefined' && player.afkPetEvo) || 0;
var g = (typeof player!== 'undefined' && player.afkGuild) || { name: '', lv: 1, exp: 0};
overlay('afk-petguild-ov', '🐾 寵物進化／🏰 公會',
'<div style="line-height:1.8">寵物階段：<b>' + PET_STAGES[pet] + '</b>（傷害/命中 +' + pet + '）<br>' +
'公會：<b>' + (g.name || '尚未創立') + '</b>' + (g.name? ' Lv.' + g.lv + '（經驗 ' + g.exp + '，傷害 +' + Math.floor(g.lv / 2) + '／HP +' + g.lv + '%）': '') + '</div>' +
'<button type="button" style="' + BTN + '" onclick="window.__afkPetEvolve()">🐾 寵物進化（' + (pet >= 4? '已究極體': ((pet + 1) * 200000).toLocaleString() + ' 金幣') + '）</button>' +
'<button type="button" style="' + BTN + '" onclick="window.__afkGuildDonate()">🏰 ' + (g.name? '捐獻公會（50,000 金幣 +100 經驗）': '創立公會並捐獻') + '</button>');
}
/* 5. 裝備評分 */
function gearScore(d, en) {
if (!d) return 0;
var s = (d.dmgS || d.dmg || 0) * 3 + (d.hit || 0) * 4 + Math.abs(d.ac || 0) * 3 + (d.mr || 0) +
(d.hp || 0) / 5 + (d.mp || 0) / 10 + ((d.str || 0) + (d.dex || 0) + (d.int || 0) + (d.con || 0) + (d.wis || 0) + (d.cha || 0)) * 6 +
(en || 0) * 12 + (d.relic? 60: 0);
return Math.round(s);
}
window.__afkGearScore = gearScore;
/* 6. 離線收益報告 */
function snapshot() {
try {
if (typeof player === 'undefined' ||!player) return;
localStorage.setItem('afkLastSeen', JSON.stringify({
t: Date.now(), gold: player.gold || 0, lv: player.lv || 1,
kills: player.afkEliteKills || 0
}));
} catch (e) {}
}
var _offlineTries = 0;
function offlineReport() {
try {
var raw = localStorage.getItem('afkLastSeen');
if (!raw) return;
if (typeof player === 'undefined' ||!player) {
if (++_offlineTries <= 90) setTimeout(offlineReport, 2000);
return;
}
var prev = JSON.parse(raw);
var mins = Math.floor((Date.now() - prev.t) / 60000);
if (mins < 5) return;
var dg = (player.gold || 0) - (prev.gold || 0);
overlay('afk-offline-ov', '🌙 離線收益報告',
'<div style="line-height:1.9">離線時間：約 ' + mins + ' 分鐘<br>' +
'金幣變化：' + (dg >= 0? '+': '') + dg.toLocaleString() + '<br>' +
'等級：Lv.' + prev.lv + ' → Lv.' + (player.lv || 1) + '</div>');
snapshot();
} catch (e) {}
}
function init() {
if (window.AFK_TOGGLES) {
AFK_TOGGLES.register({ id: 'extras', name: '擴充功能包', group: '遊戲玩法', defaultOn: true,
desc: '掉落守望、強化模擬、寵物進化、公會、裝備評分、離線報告。'});
}
if (typeof window.gainItem === 'function' &&!window.gainItem.__afkExtras) {
var origGain = window.gainItem;
window.gainItem = function (id) {
var r = origGain.apply(this, arguments);
try {
var d = typeof DB!== 'undefined' && DB.items[id];
var name = d? (d.n || d.name || String(id)): String(id);
if (watchList().some(function (w) { return name.indexOf(w) >= 0;})) dropAlert(name);
} catch (e) {}
return r;
};
window.gainItem.__afkExtras = true;
}
if (typeof window.calcStats === 'function' &&!window.calcStats.__afkExtras) {
var origCalc = window.calcStats;
window.calcStats = function () {
var r = origCalc.apply(this, arguments);
try {
if (typeof player!== 'undefined' && player && player.d) {
var pet = player.afkPetEvo || 0;
var glv = player.afkGuild? player.afkGuild.lv: 0;
player.d.extraDmg = (player.d.extraDmg || 0) + pet + Math.floor(glv / 2);
player.d.extraHit = (player.d.extraHit || 0) + pet;
if (glv > 0 && player.mhp) {
player.mhp = Math.floor(player.mhp * (1 + glv / 100));
if (player.hp > player.mhp) player.hp = player.mhp;
}
}
} catch (e) {}
return r;
};
window.calcStats.__afkExtras = true;
}
if (typeof window.getItemFullName === 'function' &&!window.getItemFullName.__afkExtras) {
var origName = window.getItemFullName;
window.getItemFullName = function (item) {
var r = origName.apply(this, arguments);
try {
var d = item && typeof DB!== 'undefined' && DB.items[item.id];
if (d && (d.type === 'wpn' || d.type === 'arm' || d.type === 'acc')) {
r += ' <span style="color:#f5c542">[評分 ' + gearScore(d, item.en) + ']</span>';
}
} catch (e) {}
return r;
};
window.getItemFullName.__afkExtras = true;
}
window.AFK_SETTINGS = window.AFK_SETTINGS || { _items: [], add: function (it) { this._items.push(it);}};
AFK_SETTINGS.add({ label: '🎯 目標掉落守望', onClick: openWatch});
AFK_SETTINGS.add({ label: '🔨 強化成本模擬器', onClick: openSim});
AFK_SETTINGS.add({ label: '🐾 寵物進化／🏰 公會', onClick: openPetGuild});
setInterval(snapshot, 60000);
window.addEventListener('beforeunload', snapshot);
setTimeout(offlineReport, 4000);
console.log(TAG + ' hooks OK — 擴充功能包已就緒。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
