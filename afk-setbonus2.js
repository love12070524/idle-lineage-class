/* ============================================================================
 * afk-setbonus2.js — 套裝收集第二層（草稿，未上傳；小帆拍板第 6 項後照此實作）
 *
 * 規格：第一層（afk-setbonus.js）每集齊一套給 HP+150、MP+50、傷害+2（可疊）。
 * 第二層依「已集齊套裝數」再給里程碑加成（只看套數，不看是哪幾套）：
 *   集齊 2 套：傷害 +3
 *   集齊 3 套：爆擊率 +2%（近距離／遠距離／魔法三系，3 套時與傷害 +3 一併給）
 * 4 套以上維持 3 套的加成，不再往上疊（要加新里程碑改下方常數與 tierBonus）。
 *
 * 掛法（與第一層相容，獨立小外掛、不改 afk-setbonus.js）：
 *   1. 包裝 window.calcStats：在原計算（含第一層）跑完後，依集齊套數把
 *      傷害加進 player.d.extraDmg、爆擊率加進 player.d.meleeCrit /
 *      rangedCrit / magicCrit。recomputeStats 每次重算都會把這些欄位歸零
 *      重建，所以不會重複疊加；戰鬥讀取點為 js/03 getPhysicalDmg
 *      （critRate 與 extraDmg）與魔法爆擊判定，皆直接吃 player.d。
 *   2. 集齊套數以第一層的 window.__afkSetBonusInfo().doneCount 為準
 *      （單一真相來源）；該函式不存在時退回自算（DB.items 的 set 分組
 *      ＋ player.afkSetOwned，與第一層 completedSets 同邏輯）。
 *   3. 包裝 window.__afkSetBonusOpen：收集頁開啟後在內容區插入第二層
 *      進度說明（#afk-setbonus2-line），不動第一層面板產生邏輯。
 *   4. 不新增存檔欄位：加成由 player.afkSetOwned（第一層既有記錄，
 *      已隨存檔保存）即時推導，存檔重載後自動還原。
 *   5. 傭兵重算走 recomputeStats 直呼叫、不經 calcStats（同第一層），
 *      故第二層只給隊長本人，傭兵不受影響；另以 _allyName 守衛雙保險。
 *
 * 登記（上傳時主對話執行，本草稿未做）：檔案放根目錄 afk-setbonus2.js；
 * scripts/afk-plugin-block.html 與 index.html 在 afk-setbonus.js 之後
 * 加一行 <script src="afk-setbonus2.js"></script>（index 帶 ?v= 雜湊）；
 * scripts/smoke-hooks.mjs need 加 '[AFK-setbonus2]'；hub 入口不變
 * （沿用「套裝收集」同一入口）。數字可調點：下方 TIER2_* / TIER3_*。
 * ========================================================================== */
(function () {
'use strict';
function enabled() { return true; } // 永久生效，不設開關

// ===== 數字可調點（小帆改這裡即可）=====
var TIER2_SETS = 2;   // 集齊幾套啟用第二層第一段
var TIER2_DMG = 3;    // 第一段：傷害 +N（加進 extraDmg）
var TIER3_SETS = 3;   // 集齊幾套啟用第二層第二段
var TIER3_CRIT = 2;   // 第二段：爆擊率 +N%（近／遠／魔法三系各 +N 個百分點）

// ---------- 集齊套數 ----------
var groups = null; // fallback 用：setId -> [itemIds]
function buildGroups() {
if (groups) return groups;
groups = {};
try {
Object.keys(DB.items).forEach(function (id) {
var d = DB.items[id];
if (d && d.set) { if (!groups[d.set]) groups[d.set] = []; groups[d.set].push(id); }
});
} catch (e) {}
return groups;
}
function doneCount() {
try {
if (typeof window.__afkSetBonusInfo === 'function') return window.__afkSetBonusInfo().doneCount || 0;
} catch (e) {}
try {
var g = buildGroups(), o = (player && player.afkSetOwned) || {}, n = 0;
Object.keys(g).forEach(function (sid) {
var items = g[sid];
if (items.length && items.every(function (id) { return o[id]; })) n++;
});
return n;
} catch (e) { return 0; }
}
function tierBonus(n) {
return {
dmg: n >= TIER2_SETS ? TIER2_DMG : 0,
crit: n >= TIER3_SETS ? TIER3_CRIT : 0
};
}
window.__afkSetBonus2Info = function () {
var n = (player && player.cls) ? doneCount() : 0;
var b = tierBonus(n);
return {
doneCount: n,
tier2: { need: TIER2_SETS, dmg: TIER2_DMG, active: n >= TIER2_SETS },
tier3: { need: TIER3_SETS, crit: TIER3_CRIT, active: n >= TIER3_SETS },
bonus: b
};
};

// ---------- 收集頁第二層說明 ----------
function tierLineHTML() {
var info = window.__afkSetBonus2Info();
var n = info.doneCount;
function state(need, active) {
return active
? '<span style="color:#86efac">已啟用</span>'
: '<span style="color:#94a3b8">還差 ' + (need - n) + ' 套</span>';
}
var now = (info.bonus.dmg || info.bonus.crit)
? '目前第二層：傷害 +' + info.bonus.dmg + '、爆擊率 +' + info.bonus.crit + '%'
: '目前第二層：尚未啟用';
return '<div style="font-weight:bold;color:#fcd34d">套裝收集第二層</div>' +
'<div>已集齊 ' + n + ' 套</div>' +
'<div>集齊 ' + TIER2_SETS + ' 套：傷害 +' + TIER2_DMG + '（' + state(TIER2_SETS, info.tier2.active) + '）</div>' +
'<div>集齊 ' + TIER3_SETS + ' 套：爆擊率 +' + TIER3_CRIT + '%（近距離／遠距離／魔法）（' + state(TIER3_SETS, info.tier3.active) + '）</div>' +
'<div>' + now + '</div>';
}
function injectTierLine() {
var body = document.getElementById('afk-setbonus-body');
if (!body) return;
var old = document.getElementById('afk-setbonus2-line');
if (old) old.remove();
var div = document.createElement('div');
div.id = 'afk-setbonus2-line';
div.style.cssText = 'padding:.4em 0;border-bottom:1px solid #1e293b;line-height:1.7';
div.innerHTML = tierLineHTML();
// 插在第一層兩段說明（已集齊…／每集齊一套…）之後、各套清單之前
if (body.children.length > 2) body.insertBefore(div, body.children[2]);
else body.appendChild(div);
}

// ---------- 掛鉤 ----------
var hookedCalc = false, hookedOpen = false;
function tryHook() {
if (!hookedCalc && typeof window.calcStats === 'function') {
if (!window.calcStats.__afkSetBonus2) {
var origCalc = window.calcStats;
window.calcStats = function () {
var r = origCalc.apply(this, arguments);
try {
if (enabled() && player && player.cls && player.d && !player._allyName) {
var b = tierBonus(doneCount());
if (b.dmg) player.d.extraDmg = (player.d.extraDmg || 0) + b.dmg;
if (b.crit) {
player.d.meleeCrit = (player.d.meleeCrit || 0) + b.crit;
player.d.rangedCrit = (player.d.rangedCrit || 0) + b.crit;
player.d.magicCrit = (player.d.magicCrit || 0) + b.crit;
}
}
} catch (e) {}
return r;
};
window.calcStats.__afkSetBonus2 = true;
}
hookedCalc = true;
}
if (!hookedOpen && typeof window.__afkSetBonusOpen === 'function') {
if (!window.__afkSetBonusOpen.__afkSetBonus2) {
var origOpen = window.__afkSetBonusOpen;
window.__afkSetBonusOpen = function () {
var r = origOpen.apply(this, arguments);
try { injectTierLine(); } catch (e) {}
return r;
};
window.__afkSetBonusOpen.__afkSetBonus2 = true;
}
hookedOpen = true;
}
return hookedCalc && hookedOpen;
}

function init() {
if (tryHook()) { console.log('[AFK-setbonus2] hooks OK — 套裝收集第二層（2 套傷害+' + TIER2_DMG + '、3 套爆擊率+' + TIER3_CRIT + '%）。'); return; }
// 第一層或核心函式尚未就緒時短暫重試（正常載入順序下不會走到這裡）
var tries = 0;
var timer = setInterval(function () {
tries++;
if (tryHook() || tries >= 30) {
clearInterval(timer);
if (hookedCalc) console.log('[AFK-setbonus2] hooks OK — 套裝收集第二層（2 套傷害+' + TIER2_DMG + '、3 套爆擊率+' + TIER3_CRIT + '%）。');
}
}, 1000);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
