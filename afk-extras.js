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
desc: '裝備評分、離線報告。'});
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
setInterval(snapshot, 60000);
window.addEventListener('beforeunload', snapshot);
setTimeout(offlineReport, 4000);
console.log(TAG + ' hooks OK — 擴充功能包已就緒。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
