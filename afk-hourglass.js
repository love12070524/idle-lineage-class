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

// 結算前調整：把離線起點往前推，使有效離線時間 ×2（上限 24h）。
// 不扣沙漏的情況（結算根本不會跑／跑了也沒多收益，扣了是白扣）：
//   載入失敗（state 未 running）、blocked 分頁或另一分頁持有結算 claim、村莊/攻城區/
//   競技場/時空裂痕/木人場/排名挑戰、受僱傭兵、離線已達 24h 上限（×2 也不會多）、
//   地圖不在 DB.maps。
window.__afkHourglassApply = function (pre) {
try {
if (!enabled() || !pre || !pre.ts || !player || !player.cls) return pre;
if (typeof state === 'undefined' || !state || !state.running) return pre; // 載入失敗不扣
if (window.__afkBlockedHere && window.__afkBlockedHere()) return pre;
try { // 另一分頁正結算同一角色（claim 未過期）→ 本分頁結算會被擋，不扣
var _slot = (typeof currentSlot !== 'undefined') ? currentSlot : null;
if (_slot != null) {
var _claimRaw = localStorage.getItem('afk_offline_claim_' + _slot);
var _claim = _claimRaw ? JSON.parse(_claimRaw) : null;
if (_claim && (+_claim.expiresAt || 0) > Date.now()) return pre;
}
} catch (e) {}
if (pre.pride && pre.pride.climb && pre.pride.ranked) return pre; // 排名挑戰不結算
var map = pre.map || '';
if (!map || map.indexOf('town_') === 0) return pre;
if (map === 'afk_arena' || map === 'rift_battle' || map === 'afk_dummy') return pre;
if (typeof isSiegeArea === 'function' && isSiegeArea(map)) return pre;
try { if (typeof currentRoleIsMercenary === 'function' && currentRoleIsMercenary()) return pre; } catch (e) {}
var isClimb = !!(pre.pride && pre.pride.climb && !pre.pride.ranked);
var isObl = !!(pre.obl && pre.obl.phase);
if (!isClimb && !isObl && typeof DB !== 'undefined' && DB.maps && !DB.maps[map]) return pre;
var now = Date.now();
var gap = now - pre.ts;
if (gap < 60000) return pre;
if (Math.min(gap * 2, CAP_MS) <= Math.min(gap, CAP_MS)) return pre; // 已達 24h 上限，×2 無收益不扣
if (count() < 1) return pre;
if (!consumeOne()) return pre;
pre.ts = now - Math.min(gap * 2, CAP_MS);
pre._afkHourglass = true;
// 不在此 saveGame：消耗只改記憶體，由結算檢查點/收尾存檔一併落盤。結算被擋下或
// 中斷在檢查點前，磁碟上的沙漏與離線錨點都原封不動，下次載入重算、不白扣；
// 在此先存檔反而會觸發離線蓋章把錨點蓋成現在/村莊，結算一中斷整段收益蒸發。
logSys('<span class="text-cyan-300 font-bold">⏳ 離線沙漏生效：離線時間 ×2（剩餘沙漏 ' + count() + ' 個）。</span>');
} catch (e) {}
return pre;
};

function buyHourglass() {
if (!player || !player.cls) return;
if (coins() < PRICE) { logSys('<span class="text-red-400">惡搞幣不足（需要 ' + PRICE + '）。</span>'); return; }
if (!addCoins(-PRICE)) return;
gainItem(ITEM_ID, 1, true);
logSys('<span class="text-cyan-300">購買離線沙漏 ×1（持有 ' + count() + ' 個，剩餘惡搞幣 ' + coins().toLocaleString() + '）。</span>');
if (typeof saveGame === 'function') saveGame();
refreshEntry();
}
// 手動購買是惡搞幣桶 RMW：blocked 分頁擋下；正常走 Web Locks 包住扣幣+入包，
// 不支援 locks 時 fallback 現行（pandora stamp 鎖仍在）。
window.__afkHourglassBuy = function () {
if (window.__afkBlockedHere && window.__afkBlockedHere()) {
logSys('<span class="text-amber-300 font-bold">⏳ 另一分頁正在結算這隻角色，本分頁暫停操作；請關閉本分頁，等結算完成後重新載入再玩。</span>');
return;
}
if (window.__afkWithWebLock) return window.__afkWithWebLock('fb5_pandora_relic_market_v1', buyHourglass);
return buyHourglass();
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
