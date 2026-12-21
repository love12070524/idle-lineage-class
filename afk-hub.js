/* ============================================================================
 * afk-hub.js — 新功能總覽頁（小帆 2026-12-20 指定：入口做新頁面、依歸類分區）
 *
 * 入口：分頁列下方「🎮 新功能」按鈕，開啟總覽頁，依歸類分區列出新功能入口：
 * 每日（每日任務）／黑市（惡搞幣轉蛋、離線沙漏）／地圖（競技場、深海遺跡）／
 * 收集（套裝收集）／轉生（技能樹）。點任一項直接開啟對應功能。
 * ========================================================================== */
(function () {
'use strict';
function enabled() { return true; }

function npc(id) {
try {
if (typeof interactNPC !== 'function') return;
var townId = null;
if (typeof DB !== 'undefined' && DB.towns) {
Object.keys(DB.towns).forEach(function (tid) {
var t = DB.towns[tid];
if (t && Array.isArray(t.npcs) && t.npcs.some(function (n) { return n.id === id; })) townId = tid;
});
}
interactNPC(id, townId || 'town_sherine');
} catch (e) {}
}
var CATS = [
{ n: '📅 每日', items: [
{ n: '📋 每日任務', d: '殺怪/強化/頭目，每日領惡搞幣', go: function () { if (window.__afkDailyOpen) window.__afkDailyOpen(); } },
{ n: '📜 懸賞委託', d: '米拉：每日三件懸賞，領金幣與卷軸', go: function () { npc('npc_bounty'); } },
{ n: '🔥 今日熱點', d: '前往今日熱點地圖', go: function () { if (window.__afkHotspotGo) window.__afkHotspotGo(); } },
{ n: '👹 每日世界王討伐', d: '每日挑戰一次，獎勵惡搞幣＋遺物卷軸', go: function () { if (window.__afkWorldBossOpen) window.__afkWorldBossOpen(); } },
{ n: '⏰ 經驗加倍時段', d: '每日 20:00–21:00 經驗 ×2', go: function () { if (window.__afkExpBoostOpen) window.__afkExpBoostOpen(); } }
] },
{ n: '🛒 黑市', items: [
{ n: '🛍 潘朵拉黑市', d: '惡搞幣商店、遺物販售', go: function () { openMarket(); } },
{ n: '🎰 惡搞幣轉蛋', d: '100 惡搞幣抽遺物/賦予卷/強化石', go: function () { if (window.__afkGachaOpen) window.__afkGachaOpen(); } },
{ n: '⏳ 離線沙漏', d: '黑市販售，離線收益時間 ×2', go: function () { openMarket(); } },
{ n: '🪙 惡搞幣商店', d: '用惡搞幣買道具', go: function () { npc('npc_coinshop'); } }
] },
{ n: '🧑 NPC', items: [
{ n: '魯比・強化石鑲嵌', d: '把強化石鑲進裝備，也能拆下返還', go: function () { npc('npc_gems'); } },
{ n: '熔爐婆婆・強化石合成', d: '低階強化石合成高階', go: function () { npc('npc_gemfuse'); } },
{ n: '賽拉・成就紀錄', d: '領取成就點數與稱號', go: function () { npc('npc_achieve'); } },
{ n: '凱恩・菁英獵手', d: '販售菁英誘餌，記錄菁英討伐戰績', go: function () { npc('npc_elite'); } },
{ n: '艾蕾娜・轉生', d: '100 級轉生，上限 10 轉', go: function () { npc('npc_rebirth'); } },
{ n: '寵物傭兵強化', d: '強化寵物與傭兵', go: function () { npc('npc_petenh'); } },
{ n: '冒險紀錄', d: '查看冒險紀錄', go: function () { npc('npc_records'); } },
{ n: '新傭兵招募', d: '深海巫女・汐／熔岩騎士・焰，各 50,000 金幣', go: function () { if (window.__afkMercs2Open) window.__afkMercs2Open(); } }
] },
{ n: '🗺 地圖', items: [
{ n: '🏟 競技場', d: '連戰 10 隻頭目，通關領 500 惡搞幣＋稱號', go: function () { goMap('afk_arena'); } },
{ n: '🌊 深海遺跡', d: '65 級新地圖，新怪與新遺物', go: function () { goMap('afk_deepsea'); } },
{ n: '冰封王座', d: '80 級新地圖，新怪與新遺物', go: function () { goMap('afk_ice'); } },
{ n: '雷霆天穹', d: '85 級新地圖，雷鳥與風暴之王、新遺物', go: function () { goMap('afk_storm'); } },
{ n: '亡者墓園', d: '85 級新地圖，亡靈大軍與亡者之王、新遺物', go: function () { goMap('afk_crypt'); } },
{ n: '沙漠遺跡', d: '85 級新地圖，法老王與古代守衛、新遺物', go: function () { goMap('afk_desert'); } },
{ n: '天空遺跡', d: '90 級新地圖，天空之王與蒼天巨龍、新遺物', go: function () { goMap('afk_sky'); } },
{ n: '🔥 熔岩地獄', d: '75 級新地圖，新怪與新遺物', go: function () { goMap('afk_lava'); } },
{ n: '🗼 無盡試煉塔', d: '層層挑戰，紀錄最高層', go: function () { goMap('afk_tower'); } }
] },
{ n: '🧩 收集', items: [
{ n: '🧩 套裝收集', d: '集齊套裝給永久加成', go: function () { if (window.__afkSetBonusOpen) window.__afkSetBonusOpen(); } },
{ n: '怪物圖鑑', d: '擊殺收集，每 50 種傷害 +1', go: function () { if (window.__afkMobDexOpen) window.__afkMobDexOpen(); } }
] },
{ n: '轉生', items: [
{ n: '技能樹', d: '1 轉後每升 1 級 1 點，10 系自由配', go: function () { if (window.__afkSkillOpen) window.__afkSkillOpen(); } },
{ n: '轉生', d: '找艾蕾娜轉生（100 級，上限 10 轉）', go: function () { npc('npc_rebirth'); } }
] },
{ n: '其他', items: [
{ n: '自訂封號', d: '設定頭上顯示的封號', go: function () { if (window.__afkTitleOpen) window.__afkTitleOpen(); } },
{ n: '武器覺醒', d: '+15 以上武器隨機一條詞綴，300 惡搞幣', go: function () { if (window.__afkAwakenOpen) window.__afkAwakenOpen(); } },
{ n: '遺物進化', d: '+20 遺物進化真・版，全數值 +20%，500 惡搞幣', go: function () { if (window.__afkRelicEvoOpen) window.__afkRelicEvoOpen(); } },
{ n: '戀愛系統', d: '送禮約會提升好感，戀人與結婚加成', go: function () { if (window.__afkRomanceOpen) window.__afkRomanceOpen(); } },
{ n: '裝備染色', d: '裝備換顏色，50 惡搞幣', go: function () { if (window.__afkDyeOpen) window.__afkDyeOpen(); } }
] }
];

function openMarket() {
// interactNPC 必須傳 townId（未傳會拋錯被吞、入口無反應，3.4.64 修：改用 npc() 自動找城鎮）
npc('npc_pandora');
}
function goMap(id) {
try {
window.__afkHubClose();
// changeMap 讀地圖選單的值：先用 setMapSelectors 同步地區/地圖選單再切換
if (typeof setMapSelectors === 'function') setMapSelectors(id);
else { var sel = document.getElementById('map-select'); if (sel) sel.value = id; }
if (typeof changeMap === 'function') changeMap();
} catch (e) {}
}

var overlay = null;
function buildOverlay() {
if (overlay) return overlay;
overlay = document.createElement('div');
overlay.id = 'afk-hub-overlay';
overlay.style.cssText = 'display:none;position:fixed;inset:0;z-index:10050;background:rgba(2,6,23,.72);align-items:center;justify-content:center;padding:18px';
overlay.innerHTML =
'<div style="background:#14161f;border:2px solid #8b6a2f;border-radius:12px;max-width:460px;width:100%;max-height:86vh;overflow-y:auto;padding:16px;color:#e2e8f0">' +
'<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">新功能總覽</h3>' +
'<button type="button" class="btn" onclick="window.__afkHubClose()">關閉</button></div>' +
'<div id="afk-hub-body" style="margin-top:.5em"></div></div>';
overlay.addEventListener('click', function (e) { if (e.target === overlay) window.__afkHubClose(); });
document.body.appendChild(overlay);
return overlay;
}
function panelHTML() {
return CATS.map(function (cat, ci) {
var items = cat.items.map(function (it, ii) {
return '<button type="button" onclick="window.__afkHubGo(' + ci + ',' + ii + ')" style="display:block;width:100%;text-align:left;margin:.35em 0;padding:.6em .8em;border-radius:10px;border:1px solid #475569;background:linear-gradient(180deg,#1e293b,#0f172a);color:#e2e8f0;cursor:pointer">' +
'<b>' + it.n + '</b><br><span style="font-size:12px;color:#94a3b8">' + it.d + '</span></button>';
}).join('');
return '<h4 style="margin:.7em 0 .2em;color:#fcd34d">' + cat.n + '</h4>' + items;
}).join('');
}
window.__afkHubGo = function (ci, ii) {
window.__afkHubClose(); // 先關總覽頁，否則同層級面板會被總覽頁蓋住看起來沒反應
try { CATS[ci].items[ii].go(); } catch (e) {}
};
window.__afkHubOpen = function () {
buildOverlay();
overlay.style.display = 'flex';
var el = document.getElementById('afk-hub-body');
if (el) el.innerHTML = panelHTML();
};
window.__afkHubClose = function () { if (overlay) overlay.style.display = 'none'; };

function addEntry() {
try {
// 入口做成分頁列的一個分頁（小帆 2026-12-20：分頁列下方按鈕列只留技能樹，其餘歸類到總覽頁）
var bar = document.querySelector('.tab-bar');
if (!bar || document.getElementById('afk-hub-entry')) return;
var b = document.createElement('button');
b.id = 'afk-hub-entry';
b.type = 'button';
b.className = 'btn text-base py-2 font-bold px-0';
b.style.cssText = 'background:linear-gradient(135deg,#451a03 0%,#b45309 28%,#78350f 52%,#92400e 76%,#451a03 100%);color:#fde68a;border-color:#b45309';
b.textContent = '新功能';
b.addEventListener('click', function () { window.__afkHubOpen(); });
bar.appendChild(b);
} catch (e) {}
}

function guardChangeMap() {
// 核心 changeMap 在地圖選單值為空（選單沒有該地圖，如未攻城勝利時的風木地監）時會把 mapState.current 清成 ''（3.4.64 修：空值先還原選單不切圖；切完若 current 變空也還原）
if (typeof window.changeMap !== 'function' || window.changeMap.__afkHubGuard) return;
var origChange = window.changeMap;
window.changeMap = function (force) {
try {
var sel = document.getElementById('map-select');
if (sel && !sel.value) { if (typeof syncMapSelectors === 'function') syncMapSelectors(); return; }
} catch (e) {}
var prev = (typeof mapState !== 'undefined' && mapState) ? mapState.current : null;
var r = origChange.apply(this, arguments);
try {
if (prev && typeof mapState !== 'undefined' && mapState && !mapState.current) {
mapState.current = prev;
if (typeof syncMapSelectors === 'function') syncMapSelectors();
}
} catch (e) {}
return r;
};
window.changeMap.__afkHubGuard = true;
}

function init() {
addEntry();
guardChangeMap();
setInterval(addEntry, 2000);
console.log('[AFK-hub] hooks OK — 新功能總覽頁已就緒。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
