/* ============================================================================
 * afk-protect.js — 強化保護卷（草稿，未上傳；小帆拍板第 4 項後照此實作）
 *
 * 規格：黑市（潘朵拉）販售 100 惡搞幣。道具欄使用後獲得「強化保護」1 層
 * （可疊加）；下一次強化遺物時若強化失敗（核心規則：失敗即爆裝消失），
 * 改為強化值不變、裝備保留，並消耗 1 層保護；強化成功不消耗保護。
 * 僅對遺物強化生效（一般裝備不觸發、不消耗）。
 *
 * 掛法（不改核心）：
 *  1. DB.items 登記新物品 afk_protect_scroll（misc＋eff 才有「使用」按鈕）。
 *  2. 包 useItem 攔截使用：扣 1 卷、player.afkProtect +1、存檔。
 *  3. 包 enhanceRollOutcome（核心強化機率單一真相，doEnhance／一鍵強化／
 *     快速強化共用）：結果為 'break' 且目標是遺物（d.relic 或 enhcap 的
 *     d._afkRelicCap，結算期間 relic 會被暫時拿掉故兩者都認）且有保護層數
 *     時，扣 1 層並改回 'none'（無事：卷軸照常消耗、強化值不變、裝備保留）。
 *  4. 黑市販售列比照 afk-hourglass：interactNPC(npc_pandora) 後在
 *     #interaction-content 附加購買鈕；惡搞幣走 pandoraAdjustSharedDiamonds。
 * 存檔相容：保護層數存 player.afkProtect（數字）；舊存檔無此欄位視為 0，
 * 不需遷移。物品定義由本檔執行期登記，關閉外掛後持有卷軸會變未知物品
 * （比照其他自家物品，永久生效不設開關）。
 * 登記（上傳時）：scripts/afk-plugin-block.html＋index.html 加 script 行
 * （排在 afk-enhcap.js 之後）、scripts/smoke-hooks.mjs need 加 [AFK-protect]。
 * 數字可調點：下方 PRICE（售價，惡搞幣）。
 * ========================================================================== */
(function () {
'use strict';
function enabled() { return true; } // 永久生效，不設開關

var ITEM_ID = 'afk_protect_scroll';
var PRICE = 100; // 售價（惡搞幣）— 小帆拍板數字改這裡
var ICON = 'data:image/png;base64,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';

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
return !!_lzSet('fb5_pandora_relic_market_v1', typeof _saveWrap === 'function' ? _saveWrap(JSON.stringify(st)) : JSON.stringify(st));
} catch (e) { return false; }
}
function sys(msg) { try { if (typeof logSys === 'function') logSys(msg); } catch (e) {} }

function registerItem() {
try {
if (typeof DB === 'undefined' || !DB.items || DB.items[ITEM_ID]) return;
DB.items[ITEM_ID] = {
n: '強化保護卷', type: 'misc', eff: 'afk_protect', p: 0, gachaWeight: 0, noJunk: true,
img: ICON, c: 'text-sky-300',
d: '黑市販售（' + PRICE + ' 惡搞幣）。使用後獲得「強化保護」1 層（可疊加）：下一次強化遺物時若強化失敗（本會爆裝消失），改為強化值不變、裝備保留，並消耗 1 層保護；強化成功不消耗保護。僅對遺物強化生效，一般裝備不觸發。'
};
} catch (e) {}
}
function count() {
if (!player || !player.inv) return 0;
var it = player.inv.find(function (i) { return i.id === ITEM_ID; });
return it ? (it.cnt || 1) : 0;
}
function layers() {
try { var n = player ? Number(player.afkProtect) : 0; return (isFinite(n) && n > 0) ? Math.floor(n) : 0; } catch (e) { return 0; }
}
function setLayers(n) { try { if (player) player.afkProtect = Math.max(0, Math.floor(Number(n) || 0)); } catch (e) {} }

// ---------- 使用保護卷：扣 1 卷、保護 +1 層 ----------
function useProtect(item) {
if (!item || (item.cnt || 0) <= 0) return;
if (typeof consume === 'function') consume(item);
else { item.cnt -= 1; if (item.cnt <= 0) player.inv = player.inv.filter(function (i) { return i.uid !== item.uid; }); }
setLayers(layers() + 1);
sys('<span class="text-sky-300 font-bold">使用了強化保護卷，獲得強化保護（目前 ' + layers() + ' 層）：下一次遺物強化失敗時裝備不會消失。</span>');
try { if (typeof renderTabs === 'function') renderTabs(); } catch (e) {}
try { if (typeof updateUI === 'function') updateUI(); } catch (e) {}
try { if (typeof saveGame === 'function') saveGame(); } catch (e) {}
try { var m = document.getElementById('item-modal'); if (m && !m.classList.contains('hidden') && typeof closeModal === 'function') closeModal(); } catch (e) {}
refreshEntry();
}

// ---------- 黑市購買 ----------
function buyProtect() {
if (!player || !player.cls) return;
if (coins() < PRICE) { sys('<span class="text-red-400">惡搞幣不足（需要 ' + PRICE + '）。</span>'); return; }
if (!addCoins(-PRICE)) return;
gainItem(ITEM_ID, 1, true);
sys('<span class="text-sky-300">購買強化保護卷 ×1（持有 ' + count() + ' 個，剩餘惡搞幣 ' + coins().toLocaleString() + '）。</span>');
if (typeof saveGame === 'function') saveGame();
refreshEntry();
}
window.__afkProtectBuy = function () {
if (window.__afkBlockedHere && window.__afkBlockedHere()) {
sys('<span class="text-amber-300 font-bold">另一分頁正在結算這隻角色，本分頁暫停操作；請關閉本分頁，等結算完成後重新載入再玩。</span>');
return;
}
if (window.__afkWithWebLock) return window.__afkWithWebLock('fb5_pandora_relic_market_v1', buyProtect);
return buyProtect();
};
window.__afkProtectCount = count;
window.__afkProtectLayers = layers;

// ---------- 黑市販售列 ----------
function refreshEntry() {
var el = document.getElementById('afk-protect-entry');
if (el) el.innerHTML = entryHTML();
}
function entryHTML() {
return '<button type="button" class="btn" style="width:100%" onclick="window.__afkProtectBuy()">強化保護卷 — ' + PRICE + ' 惡搞幣（持有 ' + count() + '／保護 ' + layers() + ' 層）</button>'
+ '<div class="text-slate-400" style="font-size:12px;margin-top:.3em">使用後下一次遺物強化失敗不會爆裝（強化成功不消耗保護）。</div>';
}
function appendEntry() {
try {
var el = document.getElementById('interaction-content');
if (!el) return;
if (!el.querySelector('#pandora-msg')) return;
if (document.getElementById('afk-protect-entry')) return;
var wrap = document.createElement('div');
wrap.id = 'afk-protect-entry';
wrap.style.cssText = 'margin-top:.6em;border-top:1px solid #334155;padding-top:.6em';
wrap.innerHTML = entryHTML();
el.appendChild(wrap);
} catch (e) {}
}

function init() {
registerItem();
// 包 useItem：攔截保護卷使用（核心對未知 eff 只關窗不消耗，必須在此處理）
if (typeof window.useItem === 'function' && !window.useItem.__afkProtect) {
var origUse = window.useItem;
window.useItem = function (u, silent, keepModal) {
try {
if (!silent && enabled() && player && !player.dead) {
var item = player.inv.find(function (i) { return i.uid === u; });
if (item && item.id === ITEM_ID) { useProtect(item); return; }
}
} catch (e) {}
return origUse.apply(this, arguments);
};
window.useItem.__afkProtect = true;
}
// 包 enhanceRollOutcome：遺物強化擲出 'break' 且有保護 → 扣 1 層改 'none'
if (typeof window.enhanceRollOutcome === 'function' && !window.enhanceRollOutcome.__afkProtect) {
var origRoll = window.enhanceRollOutcome;
window.enhanceRollOutcome = function (d, en) {
var r = origRoll.apply(this, arguments);
try {
if (r === 'break' && enabled() && player && layers() > 0 && d && (d.relic || d._afkRelicCap)) {
setLayers(layers() - 1);
sys('<span class="text-sky-300 font-bold">強化保護卷生效：強化失敗但裝備保留、強化值不變（剩餘保護 ' + layers() + ' 層）。</span>');
return 'none';
}
} catch (e) {}
return r;
};
window.enhanceRollOutcome.__afkProtect = true;
}
if (typeof window.interactNPC === 'function' && !window.interactNPC.__afkProtect) {
var origInteract = window.interactNPC;
window.interactNPC = function (npcId, townId) {
var r = origInteract.apply(this, arguments);
if (npcId === 'npc_pandora' && enabled()) setTimeout(appendEntry, 80);
return r;
};
window.interactNPC.__afkProtect = true;
}
setInterval(appendEntry, 800);
console.log('[AFK-protect] hooks OK — 強化保護卷，入口黑市販售列。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
