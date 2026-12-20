/* ============================================================================
* afk-rebirth.js — 100 級轉生系統（上限 10 轉）
*
* 設計：100 級在席琳神殿轉生，等級回 1、經驗歸零；裝備/背包/金幣/技能/傭兵/
* 圖鑑全保留（技能照核心規則受等級限制，練回來自動解鎖），屬性配點不洗，
* 每轉另給永久 +5 配點。每轉累積獎勵：
* 經驗需求 -20%（等效經驗 +25%，以包 getExpReq 實現，顯示與結算一致）
* 最大 HP/MP +3%、傷害/命中 +1（包 calcStats 後處理，核心每算重置故冪等）
* 掉寶率 +2%（包 partyDropRate，涵蓋絕大多數掉落擲骰）
* 稱號：1 轉生者／3 輪迴行者／5 不滅者／7 永劫者／10 超越者。
* 次數存 player.rebirth（存檔保留外掛欄位，舊存檔視為 0）。
* ========================================================================== */
(function () {
'use strict';
var MAX_REBIRTH = 10, BONUS_PTS = 5;
var TITLES = [[10, '超越者'], [7, '永劫者'], [5, '不滅者'], [3, '輪迴行者'], [1, '轉生者']];

function rb() { try { return Math.min(MAX_REBIRTH, Math.max(0, (player && player.rebirth) | 0));} catch (e) { return 0;}}
function title(n) { for (var i = 0; i < TITLES.length; i++) if (n >= TITLES[i][0]) return TITLES[i][1]; return '';}
function enabled() { return true; } // 永久生效，不設開關
// 轉生降級存檔旗標：角色受僱當傭兵時，核心 _mercMonotonicExpGuard 會在 saveGame
// 序列化前把磁碟較高等級吸回（經驗只增不減防護），使轉生 lv=1 被還原成 100。
// 轉生是合法降級，存檔當下暫時繞過該防護，磁碟寫入 lv=1 後後續存檔即正常。
var _rebirthSaving = false;


// 傭兵同步轉生：隊長轉生後，傭兵跟著轉生（等級回到 1、轉生次數與加成同步），
// 不再停在轉生前的 100 級。傭兵累積經驗先結算回來源角色，不會遺失。
function syncAllies() {
try {
if (!player || !Array.isArray(player.allies)) return;
var n = rb();
if (n <= 0) return;
player.allies.forEach(function (a) {
if (!a || ((a.rebirth | 0) >= n)) return;
try { if (typeof _settleAllyExp === 'function') _settleAllyExp(a, 'rebirth'); } catch (e) {}
a.rebirth = n;
a.lv = 1;
a.exp = 0;
a._expGained = 0;
try { if (typeof _allyLevelRecompute === 'function') _allyLevelRecompute(a); } catch (e) {}
a.curHp = a.mhp; a.mp = a.mmp;
logSys('<span class="text-yellow-300">傭兵「' + (a._allyName || a.name || '') + '」跟著轉生，等級回到 ' + a.lv + '。</span>');
});
} catch (e) {}
}

function doRebirth() {
if (!player || player.lv < 100 || rb() >= MAX_REBIRTH) return;
player.rebirth = rb() + 1;
player.lv = 1;
player.exp = 0;
player._expGained = 0;
player.bonus = (player.bonus || 0) + BONUS_PTS;
if (typeof calcStats === 'function') calcStats();
player.hp = player.mhp; player.mp = player.mmp;
syncAllies();
logSys('<span class="text-yellow-300 font-bold text-lg">★★★ 轉生成功！第 ' + player.rebirth + ' 轉★★★</span>');
logSys('<span class="text-slate-300">等級回到 1，獲得永久 +' + BONUS_PTS + ' 配點；累積獎勵：經驗+' + player.rebirth * 25 +
'%、HP/MP+' + player.rebirth * 3 + '%、傷害/命中+' + player.rebirth + '、掉寶+' + player.rebirth * 2 + '%。</span>');
try { if (typeof vfxLevelUp === 'function') vfxLevelUp();} catch (e) {}
try { renderTabs(true);} catch (e) {}
_rebirthSaving = true;
try { saveGame();} catch (e) {} finally { _rebirthSaving = false; }
// 防護或其他掛點若仍把等級吸回，強制回 1 並再存一次（此時磁碟已是 lv=1，不會再被吸回）
if (player.lv !== 1 || player.exp !== 0) {
player.lv = 1; player.exp = 0;
if (typeof calcStats === 'function') calcStats();
player.hp = player.mhp; player.mp = player.mmp;
_rebirthSaving = true;
try { saveGame();} catch (e) {} finally { _rebirthSaving = false; }
}
try { if (typeof updateUI === 'function') updateUI(); } catch (e) {}
var el = document.getElementById('interaction-content');
if (el) el.innerHTML = npcHTML();
}

window.__afkRebirth = function () {
if (!enabled() ||!player) return;
if (player.lv < 100) { logSys('<span class="text-red-400">需要 100 級才能轉生（目前 ' + player.lv + ' 級）。</span>'); return;}
if (rb() >= MAX_REBIRTH) { logSys('<span class="text-amber-300">已達 ' + MAX_REBIRTH + ' 轉上限。</span>'); return;}
var msg = '確定要進行第 ' + (rb() + 1) + ' 次轉生嗎？\n等級將回到 1、經驗歸零（裝備/背包/金幣/技能/配點保留，另得 +' + BONUS_PTS + ' 配點）。\n建議先備份存檔再轉生。';
var confirm2 = function () {
var msg2 = '再次確認：轉生後要從 1 級重新練起，確定嗎？';
if (window.AFK_UI && AFK_UI.confirm) AFK_UI.confirm({ title: '轉生確認', message: msg2, okText: '確定轉生', danger: true, onOk: doRebirth});
else if (confirm(msg2)) doRebirth();
};
if (window.AFK_UI && AFK_UI.confirm) AFK_UI.confirm({ title: '轉生', message: msg, okText: '繼續', danger: true, onOk: confirm2});
else if (confirm(msg)) confirm2();
};

function npcHTML() {
var n = rb(), t = title(n);
var can = player && player.lv >= 100 && n < MAX_REBIRTH;
return '<div style="padding:.5em;line-height:1.7">' +
'<p class="text-slate-300">「滿等不是終點，而是輪迴的起點。放下等級，換取超越凡人的根基。」</p>' +
'<p>目前：' + (n ? '第 <b>' + n + '</b> 轉【<span class="text-yellow-300 font-bold">' + t + '</span>】' : '尚未轉生') +
'（上限 ' + MAX_REBIRTH + ' 轉）・等級 ' + (player ? player.lv : '-') + '</p>' +
(n ? '<p class="text-slate-300">累積獎勵：經驗+' + n * 25 + '%、HP/MP+' + n * 3 + '%、傷害/命中+' + n + '、掉寶+' + n * 2 + '%</p>' : '') +
'<p class="text-slate-400">轉生後等級回 1、經驗歸零；裝備/背包/金幣/技能/配點保留，另得 +' + BONUS_PTS + ' 配點。' +
'每轉永久：經驗+25%、HP/MP+3%、傷害/命中+1、掉寶+2%。</p>' +
'<button type="button" class="btn" ' + (can ? '' : 'disabled') + ' onclick="window.__afkRebirth()">' +
(n >= MAX_REBIRTH ? '已達轉生上限【超越者】' : '進行第 ' + (n + 1) + ' 次轉生（等級回 1）') + '</button>' +
(can ? '' : '<p class="text-slate-500">需要 100 級才能轉生。</p>') + '</div>';
}

function init() {
if (typeof window.calcStats!== 'function') { console.warn('[AFK-rebirth] 缺 calcStats，轉生停用'); return;}
if (!window.calcStats.__afkRebirth) {
var origCalc = window.calcStats;
window.calcStats = function () {
var r = origCalc.apply(this, arguments);
try {
var n = enabled()? rb(): 0;
if (n > 0 && player && Array.isArray(player.allies)) syncAllies();
if (n > 0 && player && player.d) {
player.d.extraDmg = (player.d.extraDmg || 0) + n;
player.d.extraHit = (player.d.extraHit || 0) + n;
player.mhp = Math.floor(player.mhp * (1 + 0.03 * n));
player.mmp = Math.floor(player.mmp * (1 + 0.03 * n));
if (player.hp > player.mhp) player.hp = player.mhp;
if (player.mp > player.mmp) player.mp = player.mmp;
}
} catch (e) {}
return r;
};
window.calcStats.__afkRebirth = true;
}
if (typeof window.getExpReq === 'function' &&!window.getExpReq.__afkRebirth) {
var origReq = window.getExpReq;
window.getExpReq = function (lv) {
var req = origReq.apply(this, arguments);
var n = enabled()? rb(): 0;
return (n > 0 && isFinite(req))? Math.ceil(req / (1 + 0.25 * n)): req;
};
window.getExpReq.__afkRebirth = true;
}
if (typeof window.partyDropRate === 'function' &&!window.partyDropRate.__afkRebirth) {
var origDrop = window.partyDropRate;
window.partyDropRate = function (rate) {
var n = enabled()? rb(): 0;
return Math.min(1, origDrop.apply(this, arguments) * (1 + 0.02 * n));
};
window.partyDropRate.__afkRebirth = true;
}

// 新招募/刷新的傭兵也同步隊長轉生狀態，避免一招募就跳回 100 級
if (typeof window.buildAlly === 'function' && !window.buildAlly.__afkRebirth) {
var origBuildAlly = window.buildAlly;
window.buildAlly = function () {
var a = origBuildAlly.apply(this, arguments);
try {
if (a && player && rb() > 0 && ((a.rebirth | 0) < rb())) {
a.rebirth = rb();
a.lv = 1;
a.exp = 0;
a._expGained = 0;
if (typeof _allyLevelRecompute === 'function') _allyLevelRecompute(a);
a.curHp = a.mhp; a.mp = a.mmp;
}
} catch (e) {}
return a;
};
window.buildAlly.__afkRebirth = true;
}

try {
var town = DB.towns && DB.towns.town_sherine;
if (town && !town.npcs.some(function (x) { return x.id === 'npc_rebirth'; })) {
town.npcs.push({ id: 'npc_rebirth', n: '艾蕾娜', title: '轉生', type: 'rebirth',
d: '守護輪迴之門的祭司艾蕾娜。等級 100 的強者可在此轉生：等級回到 1，換取永久的配點與成長加成（上限 10 轉）。' });
}
} catch (e) {}
if (typeof window.interactNPC === 'function' && !window.interactNPC.__afkRebirth) {
var origInteract = window.interactNPC;
window.interactNPC = function (npcId, townId) {
var r = origInteract.apply(this, arguments);
if (npcId === 'npc_rebirth' && enabled()) {
var el = document.getElementById('interaction-content');
if (el) el.innerHTML = npcHTML();
}
return r;
};
window.interactNPC.__afkRebirth = true;
}
if (typeof window._mercMonotonicExpGuard === 'function' && !window._mercMonotonicExpGuard.__afkRebirth) {
var origGuard = window._mercMonotonicExpGuard;
window._mercMonotonicExpGuard = function () {
if (_rebirthSaving) return;
return origGuard.apply(this, arguments);
};
window._mercMonotonicExpGuard.__afkRebirth = true;
}
console.log('[AFK-rebirth] hooks OK — 100 級轉生（上限 ' + MAX_REBIRTH + ' 轉）。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
