/* ============================================================================
* afk-hourglass.js — 離線沙漏：黑市售價 200 惡搞幣。離線結算時若持有，
* 離線時間 ×2（上限 24 小時）並消耗 1 個。掛 afk-offline 的 offlineAfterLoad。
* 入口：黑市（潘朵拉）面板內的販售列。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return true; } // 永久生效，不設開關

var ITEM_ID = 'afk_hourglass';
var PRICE = 200;
var CAP_MS = 24 * 3600 * 1000;

function coins() {
try {
if (typeof pandoraGetSharedDiamonds === 'function') return pandoraGetSharedDiamonds() || 0;
var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
if (!raw) return 0;
var un = (typeof _saveUnwrap === 'function') ? _saveUnwrap(raw) : raw;
var txt = (un && typeof un === 'object') ? un.payload : un;
return (JSON.parse(txt) || {}).diamonds || 0;
} catch (e) { return 0; }
}
function addCoins(n) {
try {
if (typeof pandoraAdjustSharedDiamonds === 'function') {
var r = pandoraAdjustSharedDiamonds(n);
return !!(r && r.ok);
}
var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
var un = raw ? ((typeof _saveUnwrap === 'function') ? _saveUnwrap(raw) : raw) : null;
var txt = (un && typeof un === 'object') ? un.payload : un;
var st = txt ? JSON.parse(txt) : { diamonds: 0 };
st.diamonds = (st.diamonds || 0) + n;
if (st.diamonds < 0) return false;
if (typeof _lzSet !== 'function') return false;
return !!_lzSet('fb5_pandora_relic_market_v1', typeof _saveWrap === 'function' ? _saveWrap(JSON.stringify(st)) : JSON.stringify(st)); // 後備寫入失敗不可報成功
} catch (e) { return false; }
}

function registerItem() {
try {
if (typeof DB !== 'undefined' && DB.items && !DB.items[ITEM_ID]) {
DB.items[ITEM_ID] = {
n: '離線沙漏', type: 'misc', p: 0, gachaWeight: 0, noJunk: true,
img: 'assets/icons/items/畢克斯的沙漏.png', c: 'text-cyan-300',
d: '離線結算時自動消耗 1 個，離線時間 ×2（上限 24 小時）。'
};
}
} catch (e) {}
}
function count() {
if (!player || !player.inv) return 0;
var it = player.inv.find(function (i) { return i.id === ITEM_ID; });
return it ? (it.cnt || 1) : 0;
}
function consumeOne() {
if (!player || !player.inv) return false;
var idx = player.inv.findIndex(function (i) { return i.id === ITEM_ID; });
if (idx < 0) return false;
var it = player.inv[idx];
if ((it.cnt || 1) > 1) it.cnt--;
else player.inv.splice(idx, 1);
return true;
}

// 結算前調整：把離線起點往前推，使有效離線時間 ×2（上限 24h）
window.__afkHourglassApply = function (pre) {
try {
if (!enabled() || !pre || !pre.ts || !player || !player.cls) return pre;
var map = pre.map || '';
if (!map || map.indexOf('town_') === 0) return pre;
if (typeof DB !== 'undefined' && DB.maps && !DB.maps[map]) return pre;
var now = Date.now();
var gap = now - pre.ts;
if (gap < 60000) return pre;
if (count() < 1) return pre;
if (!consumeOne()) return pre;
pre.ts = now - Math.min(gap * 2, CAP_MS);
pre._afkHourglass = true;
logSys('<span class="text-cyan-300 font-bold">⏳ 離線沙漏生效：離線時間 ×2（剩餘沙漏 ' + count() + ' 個）。</span>');
if (typeof saveGame === 'function') saveGame();
} catch (e) {}
return pre;
};

window.__afkHourglassBuy = function () {
if (!player || !player.cls) return;
if (coins() < PRICE) { logSys('<span class="text-red-400">惡搞幣不足（需要 ' + PRICE + '）。</span>'); return; }
if (!addCoins(-PRICE)) return;
gainItem(ITEM_ID, 1, true);
logSys('<span class="text-cyan-300">購買離線沙漏 ×1（持有 ' + count() + ' 個，剩餘惡搞幣 ' + coins().toLocaleString() + '）。</span>');
if (typeof saveGame === 'function') saveGame();
refreshEntry();
};
window.__afkHourglassCount = count;

// ---------- 黑市販售列 ----------
function refreshEntry() {
var el = document.getElementById('afk-hourglass-entry');
if (el) el.innerHTML = entryHTML();
}
function entryHTML() {
return '<button type="button" class="btn" style="width:100%" onclick="window.__afkHourglassBuy()">⏳ 離線沙漏 — ' + PRICE + ' 惡搞幣（持有 ' + count() + '）</button>';
}
function appendEntry() {
try {
var el = document.getElementById('interaction-content');
if (!el) return;
if (!el.querySelector('#pandora-msg')) return;
if (document.getElementById('afk-hourglass-entry')) return;
var wrap = document.createElement('div');
wrap.id = 'afk-hourglass-entry';
wrap.style.cssText = 'margin-top:.6em;border-top:1px solid #334155;padding-top:.6em';
wrap.innerHTML = entryHTML();
el.appendChild(wrap);
} catch (e) {}
}

function init() {
registerItem();
if (typeof window.offlineAfterLoad === 'function' && !window.offlineAfterLoad.__afkHourglass) {
var origAfter = window.offlineAfterLoad;
window.offlineAfterLoad = function (pre) {
try { window.__afkHourglassApply(pre); } catch (e) {}
return origAfter.apply(this, arguments);
};
window.offlineAfterLoad.__afkHourglass = true;
}
if (typeof window.interactNPC === 'function' && !window.interactNPC.__afkHourglass) {
var origInteract = window.interactNPC;
window.interactNPC = function (npcId, townId) {
var r = origInteract.apply(this, arguments);
if (npcId === 'npc_pandora' && enabled()) setTimeout(appendEntry, 80);
return r;
};
window.interactNPC.__afkHourglass = true;
}
setInterval(appendEntry, 800);
console.log('[AFK-hourglass] hooks OK — 離線沙漏，入口黑市販售列。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
