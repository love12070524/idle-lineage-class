/* ============================================================================
 * afk-deui.js — D+E 介面混搭（小帆 2026-12-20 選定，永久不設開關）
 *
 * D 戰鬥全屏（手機寬度）：戰鬥區佔滿畫面、資訊列/地圖列半透明浮層、
 *   右側圓形快捷鈕（世界王紅點/熱點/試煉塔/背包）、日誌只留最新 2 條點按展開。
 * E 左側抽屜：左側固定圖示欄（戰鬥/討伐/背包/變身/養成/商店/地圖/其他），
 *   點圖示開抽屜卡片；每日世界王放大卡置頂+紅點。
 * 直達原則（小帆指定）：每個入口點擊直接開啟功能面板/直接執行，
 *   不先跳 NPC 對話畫面。原 NPC 功能（懸賞/成就/強化石/合成/變身圖鑑/
 *   轉生/惡搞幣商店/寵物傭兵強化/紀錄/菁英/黑市）點擊後直接把功能內容
 *   搬進浮層面板顯示，標題用功能名、不用 NPC 名。
 * 入口去重複：抽屜取代「新功能」總覽分頁入口（隱藏該分頁鈕）；
 *   懸賞/熱點/試煉塔/商店/轉生在抽屜只出現一處。
 * 主頁：更新內容框縮小 2 倍（寬 50%、只留重點 3 條）、按鈕縮小（寬 62%）、置中。
 * ========================================================================== */
(function () {
'use strict';
function enabled() { return true; }

/* ---------- 直達功能面板（不經 NPC 畫面） ---------- */
var directOverlay = null, directHome = null;
function buildDirect() {
if (directOverlay) return directOverlay;
directOverlay = document.createElement('div');
directOverlay.id = 'afk-deui-direct';
directOverlay.style.cssText = 'display:none;position:fixed;inset:0;z-index:10060;background:rgba(2,6,23,.72);align-items:center;justify-content:center;padding:14px';
directOverlay.innerHTML =
'<div style="background:#14161f;border:2px solid #8b6a2f;border-radius:12px;max-width:520px;width:100%;max-height:88vh;display:flex;flex-direction:column;padding:14px;color:#e2e8f0">' +
'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.5em">' +
'<h3 id="afk-deui-direct-title" style="margin:0;color:#fcd34d"></h3>' +
'<button type="button" class="btn" onclick="window.__afkDeuiDirectClose()">關閉</button></div>' +
'<div id="afk-deui-direct-body" style="overflow-y:auto;flex:1"></div></div>';
directOverlay.addEventListener('click', function (e) { if (e.target === directOverlay) window.__afkDeuiDirectClose(); });
document.body.appendChild(directOverlay);
return directOverlay;
}
window.__afkDeuiDirectClose = function () {
try {
var content = document.getElementById('interaction-content');
if (content && directHome && content.parentNode !== directHome) directHome.appendChild(content);
if (typeof closeNpcInteraction === 'function') closeNpcInteraction();
} catch (e) {}
if (directOverlay) directOverlay.style.display = 'none';
};
/* 點擊直接開功能：呼叫既有 interactNPC 產生功能內容，隨即把內容搬進浮層，
 * 並隱藏城鎮 NPC 互動容器，使用者只看到功能面板、看不到 NPC 畫面。
 * 內容節點本身被搬移，功能內部按鈕更新 #interaction-content 仍有效。 */
function openDirect(npcId, title) {
try {
if (typeof interactNPC !== 'function') return;
var townId = null;
if (typeof DB !== 'undefined' && DB.towns) {
Object.keys(DB.towns).forEach(function (tid) {
var t = DB.towns[tid];
if (t && Array.isArray(t.npcs) && t.npcs.some(function (n) { return n.id === npcId; })) townId = tid;
});
}
interactNPC(npcId, townId || 'town_sherine');
var content = document.getElementById('interaction-content');
var tic = document.getElementById('town-interaction-container');
if (!content || !content.innerHTML.trim()) return;
if (!directHome) directHome = content.parentNode;
buildDirect();
document.getElementById('afk-deui-direct-title').textContent = title;
document.getElementById('afk-deui-direct-body').appendChild(content);
if (tic) { tic.classList.add('hidden'); tic.classList.remove('flex'); }
directOverlay.style.display = 'flex';
} catch (e) {}
}
function callOpen(name) { try { if (typeof window[name] === 'function') window[name](); } catch (e) {} }
function goMap(id) {
try {
if (typeof setMapSelectors === 'function') setMapSelectors(id);
else { var sel = document.getElementById('map-select'); if (sel) sel.value = id; }
if (typeof changeMap === 'function') changeMap();
} catch (e) {}
}
function openTab(tab) {
try {
document.body.classList.add('deui-panel');
if (typeof switchTab === 'function') switchTab(tab, null);
} catch (e) {}
}

/* ---------- 左側抽屜分類（每項點擊直達） ---------- */
var CATS = [
{ id: 'battle', icon: '⚔️', n: '戰鬥', items: [] },
{ id: 'hunt', icon: '🐉', n: '討伐', items: [
{ n: '🐉 每日世界王', d: '每日挑戰一次，獎勵惡搞幣＋遺物卷軸', big: true, dot: 'worldboss', go: function () { callOpen('__afkWorldBossOpen'); } },
{ n: '📜 每日懸賞', d: '每日三件，領金幣與卷軸', go: function () { openDirect('npc_bounty', '每日懸賞'); } },
{ n: '📋 每日任務', d: '殺怪/強化/頭目，每日領惡搞幣', go: function () { callOpen('__afkDailyOpen'); } },
{ n: '👹 菁英獵手', d: '菁英誘餌與討伐戰績', go: function () { openDirect('npc_elite', '菁英獵手'); } },
{ n: '⏰ 經驗加倍時段', d: '每日 20:00–21:00 經驗 ×2', go: function () { callOpen('__afkExpBoostOpen'); } }
] },
{ id: 'bag', icon: '🎒', n: '背包', items: [
{ n: '🎒 道具', d: '直接開道具欄', go: function () { openTab('items'); } },
{ n: '🛡 裝備', d: '直接開裝備欄', go: function () { openTab('equip'); } },
{ n: '✨ 技能', d: '直接開技能欄', go: function () { openTab('skill'); } },
{ n: '💪 能力', d: '直接開能力欄', go: function () { openTab('stats'); } }
] },
{ id: 'poly', icon: '🦄', n: '變身', items: [
{ n: '🦄 變身圖鑑', d: '已解鎖形態消耗卷軸直接指定變身', big: true, go: function () { openDirect('npc_polydex', '變身圖鑑'); } },
{ n: '👑 自訂封號', d: '設定頭上顯示的封號', go: function () { callOpen('__afkTitleOpen'); } }
] },
{ id: 'grow', icon: '🌳', n: '養成', items: [
{ n: '💎 強化石鑲嵌', d: '鑲進裝備，也能拆下返還', go: function () { openDirect('npc_gems', '強化石鑲嵌'); } },
{ n: '🔥 強化石合成', d: '低階強化石合成高階', go: function () { openDirect('npc_gemfuse', '強化石合成'); } },
{ n: '🏆 成就紀錄', d: '領取成就點數與稱號', go: function () { openDirect('npc_achieve', '成就紀錄'); } },
{ n: '♻️ 轉生', d: '100 級轉生，上限 10 轉', go: function () { openDirect('npc_rebirth', '轉生'); } },
{ n: '🌿 轉生技能樹', d: '1 轉後每升 1 級 1 點', go: function () { callOpen('__afkSkillOpen'); } },
{ n: '🐾 寵物傭兵強化', d: '花金幣強化寵物與傭兵', go: function () { openDirect('npc_petenh', '寵物傭兵強化'); } },
{ n: '⚔️ 武器覺醒', d: '+15 以上武器隨機一條詞綴', go: function () { callOpen('__afkAwakenOpen'); } },
{ n: '🎨 裝備染色', d: '裝備換顏色', go: function () { callOpen('__afkDyeOpen'); } },
{ n: '🧩 套裝收集', d: '集齊套裝給永久加成', go: function () { callOpen('__afkSetBonusOpen'); } },
{ n: '📖 怪物圖鑑', d: '擊殺收集，每 50 種傷害 +1', go: function () { callOpen('__afkMobDexOpen'); } }
] },
{ id: 'shop', icon: '🪙', n: '商店', items: [
{ n: '🪙 惡搞幣商店', d: '用惡搞幣買遺物卷軸/強化石/萬能藥', big: true, go: function () { openDirect('npc_coinshop', '惡搞幣商店'); } },
{ n: '🛍 潘朵拉黑市', d: '遺物販售與黑市商品', go: function () { openDirect('npc_pandora', '潘朵拉黑市'); } },
{ n: '🎰 惡搞幣轉蛋', d: '100 惡搞幣抽遺物/賦予卷/強化石', go: function () { callOpen('__afkGachaOpen'); } },
{ n: '🧑 新傭兵招募', d: '深海巫女・汐／熔岩騎士・焰', go: function () { callOpen('__afkMercs2Open'); } }
] },
{ id: 'map', icon: '🗺️', n: '地圖', items: [
{ n: '🔥 今日熱點', d: '直接前往今日熱點地圖', go: function () { callOpen('__afkHotspotGo'); } },
{ n: '🗼 無盡試煉塔', d: '層層挑戰，紀錄最高層', go: function () { goMap('afk_tower'); } },
{ n: '🏟 競技場', d: '連戰 10 隻頭目', go: function () { goMap('afk_arena'); } },
{ n: '🌊 深海遺跡', d: '65 級新地圖', go: function () { goMap('afk_deepsea'); } },
{ n: '🌋 熔岩地獄', d: '75 級新地圖', go: function () { goMap('afk_lava'); } },
{ n: '❄️ 冰封王座', d: '80 級新地圖', go: function () { goMap('afk_ice'); } },
{ n: '⚡ 雷霆天穹', d: '85 級新地圖', go: function () { goMap('afk_storm'); } },
{ n: '💀 亡者墓園', d: '85 級新地圖', go: function () { goMap('afk_crypt'); } },
{ n: '🏜 沙漠遺跡', d: '85 級新地圖', go: function () { goMap('afk_desert'); } },
{ n: '🏠 回村', d: '直接回村莊', go: function () { try { if (typeof returnToTown === 'function') returnToTown(); } catch (e) {} } }
] },
{ id: 'other', icon: '⚙️', n: '其他', items: [
{ n: '📜 冒險紀錄', d: '試煉塔/菁英/惡搞幣/轉生紀錄', go: function () { openDirect('npc_records', '冒險紀錄'); } },
{ n: '📊 統計/存檔', d: '直接開統計與存檔', go: function () { openTab('audit'); } },
{ n: '⚙️ 設定', d: '直接開設定', go: function () { openTab('automation'); } }
] }
];

function worldBossDot() {
try {
if (typeof player === 'undefined' || !player) return false;
var wb = player.afkWeeklyBoss;
if (!wb) return true;
var today = new Date().toDateString();
return wb.date !== today && wb.day !== today && !wb.done;
} catch (e) { return false; }
}

var drawer = null, rail = null, quick = null, activeCat = null;
function buildUI() {
if (rail) return;
rail = document.createElement('nav');
rail.id = 'afk-deui-rail';
rail.innerHTML = CATS.map(function (c, i) {
return '<button type="button" class="deui-rail-btn" data-cat="' + i + '">' +
'<span class="deui-rail-icon">' + c.icon + '</span><span>' + c.n + '</span>' +
(c.id === 'hunt' ? '<i class="deui-dot" id="afk-deui-dot-hunt" style="display:none"></i>' : '') +
'</button>';
}).join('');
document.body.appendChild(rail);
rail.addEventListener('click', function (e) {
var b = e.target.closest('.deui-rail-btn');
if (!b) return;
var cat = CATS[+b.dataset.cat];
if (cat.id === 'battle') { closeDrawer(); document.body.classList.remove('deui-panel'); setActive(null); return; }
if (activeCat === cat.id) { closeDrawer(); setActive(null); return; }
openDrawer(cat);
});
drawer = document.createElement('div');
drawer.id = 'afk-deui-drawer';
drawer.style.display = 'none';
document.body.appendChild(drawer);
quick = document.createElement('div');
quick.id = 'afk-deui-quick';
quick.innerHTML =
'<button type="button" data-q="worldboss" title="每日世界王">🐉<i class="deui-dot" id="afk-deui-dot-quick" style="display:none"></i></button>' +
'<button type="button" data-q="hotspot" title="今日熱點">🔥</button>' +
'<button type="button" data-q="tower" title="無盡試煉塔">🗼</button>' +
'<button type="button" data-q="bag" title="背包">🎒</button>';
document.body.appendChild(quick);
quick.addEventListener('click', function (e) {
var b = e.target.closest('button[data-q]');
if (!b) return;
closeDrawer(); setActive(null);
if (b.dataset.q === 'worldboss') callOpen('__afkWorldBossOpen');
else if (b.dataset.q === 'hotspot') callOpen('__afkHotspotGo');
else if (b.dataset.q === 'tower') goMap('afk_tower');
else if (b.dataset.q === 'bag') openTab('items');
});
}
function setActive(id) {
activeCat = id;
if (!rail) return;
Array.prototype.forEach.call(rail.querySelectorAll('.deui-rail-btn'), function (b) {
b.classList.toggle('on', CATS[+b.dataset.cat].id === id);
});
}
function openDrawer(cat) {
buildUI();
setActive(cat.id);
var dot = worldBossDot();
drawer.innerHTML = '<div class="deui-drawer-head"><b>' + cat.n + '</b>' +
'<span>點卡片直接開啟功能</span></div>' +
cat.items.map(function (it, i) {
return '<button type="button" class="deui-card' + (it.big ? ' big' : '') + '" data-i="' + i + '">' +
'<b>' + it.n + '</b><span>' + it.d + '</span>' +
(it.dot === 'worldboss' && dot ? '<i class="deui-dot"></i>' : '') + '</button>';
}).join('');
drawer.style.display = 'block';
drawer.onclick = function (e) {
var b = e.target.closest('.deui-card');
if (!b) return;
var it = cat.items[+b.dataset.i];
closeDrawer(); setActive(null);
try { it.go(); } catch (err) {}
};
}
function closeDrawer() { if (drawer) drawer.style.display = 'none'; }
window.__afkDeuiClose = function () { closeDrawer(); setActive(null); document.body.classList.remove('deui-panel'); };

function refreshDots() {
var show = worldBossDot() ? 'block' : 'none';
['afk-deui-dot-hunt', 'afk-deui-dot-quick'].forEach(function (id) {
var el = document.getElementById(id);
if (el) el.style.display = show;
});
}
function syncVisibility() {
var gs = document.getElementById('game-screen');
var inGame = gs && !gs.classList.contains('hidden');
document.body.classList.toggle('deui-ingame', !!inGame);
if (!inGame) { closeDrawer(); document.body.classList.remove('deui-panel'); }
/* 入口去重複：抽屜取代新功能總覽分頁入口 */
var hub = document.getElementById('afk-hub-entry');
if (hub) hub.style.display = 'none';
refreshDots();
}

function injectCSS() {
if (document.getElementById('afk-deui-css')) return;
var st = document.createElement('style');
st.id = 'afk-deui-css';
st.textContent = [
/* 主頁：更新框縮小 2 倍、按鈕縮小、置中 */
'#login-title-layer{text-align:center}',
'#login-update-notes{width:50%;max-width:340px;margin:.5em auto;font-size:12px;text-align:left}',
'#login-update-notes li:nth-child(n+4){display:none}',
'#main-menu{align-items:center}',
'#main-menu button{width:62%!important;max-width:300px;padding-top:.55em!important;padding-bottom:.55em!important;font-size:1rem!important}',
/* 左側抽屜圖示欄 */
'#afk-deui-rail{position:fixed;left:0;top:0;bottom:0;width:58px;z-index:10040;display:none;flex-direction:column;gap:2px;padding:8px 4px;background:rgba(10,14,28,.88);backdrop-filter:blur(4px);border-right:1px solid #334155}',
'body.deui-ingame #afk-deui-rail{display:flex}',
'.deui-rail-btn{position:relative;display:flex;flex-direction:column;align-items:center;gap:1px;padding:7px 0;border:1px solid transparent;border-radius:10px;background:transparent;color:#cbd5e1;font-size:11px;cursor:pointer}',
'.deui-rail-btn.on{background:#1e293b;border-color:#b45309;color:#fde68a}',
'.deui-rail-icon{font-size:20px;line-height:1.1}',
'.deui-dot{position:absolute;top:5px;right:7px;width:9px;height:9px;border-radius:50%;background:#ef4444;box-shadow:0 0 5px #ef4444}',
'#afk-deui-drawer{position:fixed;left:58px;top:0;bottom:0;width:min(320px,calc(100vw - 58px));z-index:10039;overflow-y:auto;padding:14px;background:rgba(13,17,32,.96);border-right:1px solid #475569;color:#e2e8f0}',
'.deui-drawer-head{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:.6em}',
'.deui-drawer-head b{font-size:19px;color:#fcd34d}',
'.deui-drawer-head span{font-size:11px;color:#94a3b8}',
'.deui-card{position:relative;display:block;width:100%;text-align:left;margin:.45em 0;padding:.75em .9em;border-radius:12px;border:1px solid #475569;background:linear-gradient(180deg,#1e293b,#0f172a);color:#e2e8f0;cursor:pointer}',
'.deui-card b{display:block;font-size:16px}',
'.deui-card span{display:block;font-size:12px;color:#94a3b8;margin-top:2px}',
'.deui-card.big{padding:1.1em .9em;border-color:#b45309;background:linear-gradient(180deg,#451a03,#1c0f02)}',
'.deui-card.big b{font-size:19px}',
/* 右側圓形快捷鈕 */
'#afk-deui-quick{position:fixed;right:10px;top:34%;z-index:10040;display:none;flex-direction:column;gap:10px}',
'body.deui-ingame #afk-deui-quick{display:flex}',
'#afk-deui-quick button{position:relative;width:52px;height:52px;border-radius:50%;border:1px solid #64748b;background:rgba(15,23,42,.78);font-size:23px;cursor:pointer}',
'#afk-deui-quick .deui-dot{top:2px;right:2px}',
/* 桌機：內容讓出左欄 */
'@media (min-width:901px){body.deui-ingame #game-screen{padding-left:62px}}',
/* D 戰鬥全屏（手機） */
'@media (max-width:900px){',
'body.deui-ingame #game-screen{position:fixed;inset:0;padding:0!important;gap:0!important}',
'body.deui-ingame #col-center{position:absolute;inset:0}',
'body.deui-ingame #map-view-panel{position:absolute;inset:0;border:0;border-radius:0}',
'body.deui-ingame #map-view-panel .panel-header{position:absolute;top:0;left:58px;right:0;z-index:20;background:rgba(10,14,28,.55);backdrop-filter:blur(3px);flex-wrap:wrap}',
'body.deui-ingame #battle-view,body.deui-ingame #town-view{position:absolute;inset:0;height:100dvh;padding:0!important}',
'body.deui-ingame #col-left{position:absolute;top:52px;left:64px;z-index:21;width:min(270px,calc(100vw - 150px))!important;pointer-events:none}',
'body.deui-ingame #status-panel{background:rgba(15,23,42,.62)!important;backdrop-filter:blur(3px);pointer-events:auto}',
'body.deui-ingame #squad-panel{display:none!important}',
'body.deui-ingame #mobile-vitals{left:58px!important}',
'body.deui-ingame #log-row{position:absolute;left:64px;right:72px;bottom:8px;z-index:21;height:66px;transition:height .2s}',
'body.deui-ingame #log-row.deui-log-open{height:42dvh}',
'body.deui-ingame #combat-log-panel{background:rgba(10,14,28,.66);backdrop-filter:blur(3px)}',
'body.deui-ingame #syslog-panel{display:none}',
'body.deui-ingame #combat-filter-pills{display:none}',
'body.deui-ingame #col-right{position:fixed;top:0;bottom:0;left:58px;right:0;width:auto!important;z-index:10038;display:none;background:rgba(10,14,28,.97);padding:10px}',
'body.deui-ingame.deui-panel #col-right{display:flex}',
'}'
].join('\n');
document.head.appendChild(st);
}

function init() {
if (!enabled()) return;
injectCSS();
buildUI();
syncVisibility();
setInterval(syncVisibility, 1500);
/* 日誌點按展開/收合（只留最新 2 條，展開看完整） */
document.addEventListener('click', function (e) {
var row = e.target.closest && e.target.closest('#log-row');
if (row && window.innerWidth <= 900) row.classList.toggle('deui-log-open');
});
console.log('[AFK-deui] hooks OK — D戰鬥全屏+E左側抽屜，入口點擊直達功能。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
