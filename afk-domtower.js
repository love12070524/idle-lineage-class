/* afk-domtower.js — 傲慢之塔101~200樓擴充（見 extendPride）＋支配傲慢之塔:左邊地區下拉獨立地區「支配傲慢之塔」,
   右邊10層:10/20/30...90樓/頂樓(對應原傲慢塔2~10...91~100段怪,段頭目降小怪)。永久生效。
   進入門檻與原傲慢塔同段一致（prideReq）：10樓需曾擊敗潔尼斯女王，20~頂樓需持有對應
   11/21/.../91F 傳送符/支配符/移動卷軸（僅移動卷軸時進場消耗一張，js/11 changeMap 處理），
   不可無符直達高樓層刷怪。 */
(function () {
'use strict';
var SEGMENTS = ['pride_2_10','pride_11_20','pride_21_30','pride_31_40','pride_41_50',
'pride_51_60','pride_61_70','pride_71_80','pride_81_90','pride_91_100'];
var LABELS = ['支配傲慢之塔10樓','支配傲慢之塔20樓','支配傲慢之塔30樓','支配傲慢之塔40樓','支配傲慢之塔50樓',
'支配傲慢之塔60樓','支配傲慢之塔70樓','支配傲慢之塔80樓','支配傲慢之塔90樓','支配傲慢之塔頂樓'];
var SEG_BG = ['傲慢之塔2~10樓','傲慢之塔11~20樓','傲慢之塔21~30樓','傲慢之塔31~40樓','傲慢之塔41~50樓','傲慢之塔51~60樓','傲慢之塔61~70樓','傲慢之塔71~80樓','傲慢之塔81~90樓','傲慢之塔91~100樓'];
/* ===== 🗼 傲慢之塔 101~200 樓（照既有樓層怪表遞增生成）=====
* 以 91~100 樓怪表（7 一般怪＋邪惡的鐮刀死神）為基準，每 10 樓一階共 10 階（101/111/.../191）：
* 一般怪 Lv+3/階、HP×1.30^階、傷害（骰面/db/技能）×1.18^階、經驗金幣×1.18^階（與傷害同速、慢於 HP，避免 191~200 定點刷經驗金幣暴衝；191~200 頭目約經驗 3.35 萬、金幣 5.2~10.5 萬）、AC-2/階、MR+3/階、命中+4/階；
* 階頭目 Lv=80+3×階（83~110）、HP=同級頭目 HP 下限曲線×(1+0.15×(階-1))、傷害×1.15^階，其餘同上。
* 入口：地圖「傲慢之塔」地區新增 101~110... 191~200 樓（prideReq 對應傳送符/支配符/移動卷軸，照既有門檻）；
* 攀登 pride_f101~f200（每層 4 隻輪替＋樓梯，整十樓為階頭目）；背景借 91~100 樓圖登記 SPECIAL_AREA_BG；
* 傳送符/支配符/移動卷軸/封印傳送符 101F~191F 同步產生（圖示借 91F），支配符製作（烏普尼）、倉庫禁存同步；
* 掉落：100 樓死神新增 101F 卷軸30%/封印1%，各階頭目掉下一階（照既有階頭目規則），200 樓頭目掉全部封印 101~191F（各 0.5%）。
* 怪名加前綴（動畫查表自動剝前綴借原怪圖），專屬掉落表複製原怪。 */
var PRIDE_TIERS = [101, 111, 121, 131, 141, 151, 161, 171, 181, 191];
var prideDone = false;
function prideScaleMag(mag, mult) {
if (!mag) return mag;
var m = JSON.parse(JSON.stringify(mag));
if (Array.isArray(m.dmg)) m.dmg = [m.dmg[0], Math.max(1, Math.round(m.dmg[1] * mult))];
if (m.db) m.db = Math.round(m.db * mult);
if (Array.isArray(m.atkDmg)) m.atkDmg = [m.atkDmg[0], Math.max(1, Math.round(m.atkDmg[1] * mult))];
if (m.atkDb) m.atkDb = Math.round(m.atkDb * mult);
return m;
}
function prideBossHpFloor(lv) {
var raw;
if (lv < 60) raw = 10000 + (lv - 51) * 1250;
else if (lv < 70) raw = 20000 + (lv - 60) * 2000;
else if (lv < 80) raw = 40000 + (lv - 70) * 2500;
else if (lv < 90) raw = 65000 + (lv - 80) * 3000;
else raw = 100000 + (lv - 90) * 5000;
return Math.round(raw / 500) * 500;
}
function prideCopyDrops(baseName, newName) {
try {
if (typeof MOB_DROPS === 'undefined' || MOB_DROPS[newName]) return;
MOB_DROPS[newName] = (MOB_DROPS[baseName] || []).filter(function (r) { return !/^item_pride_(scroll|sealed)_/.test(r[0]); }).slice(); // 不繼承原頭目的101F卷軸/封印，各階只掉下一階（200樓掉全部封印）
} catch (e) {}
}
function prideAddDrop(mobName, itemId, rate) {
try {
if (typeof MOB_DROPS === 'undefined') return;
var list = MOB_DROPS[mobName] || (MOB_DROPS[mobName] = []);
if (!list.some(function (r) { return r[0] === itemId;})) list.push([itemId, rate]);
} catch (e) {}
}
function extendPride() {
if (prideDone) return;
if (typeof DB === 'undefined' ||!DB.mobs ||!DB.maps ||!DB.items) return;
var baseIds = (DB.maps['pride_91_100'] || []).slice();
var normals = baseIds.filter(function (id) { return DB.mobs[id] &&!DB.mobs[id].boss;});
var bossId = baseIds.filter(function (id) { return DB.mobs[id] && DB.mobs[id].boss;})[0];
if (!normals.length ||!bossId) return;
var bossBaseName = DB.mobs[bossId].n;
prideAddDrop(bossBaseName, 'item_pride_scroll_101', 30);
prideAddDrop(bossBaseName, 'item_pride_sealed_101', 1);
PRIDE_TIERS.forEach(function (N, idx) {
var t = idx + 1;
var hpMult = Math.pow(1.30, t), dmgMult = Math.pow(1.18, t), rewardMult = Math.pow(1.18, t); // 經驗金幣與傷害同速遞增（原 ×1.35^階第10階約20.1倍，191~200頭目經驗12.8萬/金20~40萬過高）
var prefix = '\u3010\u50b2\u6162' + N + '~' + (N + 9) + '\u3011';
function makeMob(baseId, isBoss) {
var base = DB.mobs[baseId];
var nid = baseId + '_' + N;
if (!DB.mobs[nid]) {
var m = Object.assign({}, base);
var dm = isBoss? Math.pow(1.15, t): dmgMult;
m.n = prefix + base.n;
m.lv = isBoss? 80 + t * 3: (base.lv || 1) + t * 3;
m.hp = isBoss? Math.round(prideBossHpFloor(m.lv) * (1 + 0.15 * (t - 1))): Math.max(1, Math.round(base.hp * hpMult));
m.ac = (base.ac || 0) - t * 2;
m.mr = (base.mr || 0) + t * 3;
m.hit = (base.hit || 0) + t * 4;
m.exp = Math.round((base.exp || 0) * rewardMult);
m.goldMin = Math.round((base.goldMin || 0) * rewardMult);
m.goldMax = Math.round((base.goldMax || 0) * rewardMult);
if (Array.isArray(base.dmg)) m.dmg = [base.dmg[0], Math.max(1, Math.round(base.dmg[1] * dm))];
m.db = Math.round((base.db || 0) * dm);
['mag', 'mag2', 'mag3', 'mag4'].forEach(function (k) {
if (base[k]) m[k] = prideScaleMag(base[k], dm); else delete m[k];
});
DB.mobs[nid] = m;
prideCopyDrops(base.n, m.n);
}
return nid;
}
var tierNormals = normals.map(function (id) { return makeMob(id, false);});
var tierBoss = makeMob(bossId, true);
var directMap = 'pride_' + N + '_' + (N + 9);
DB.maps[directMap] = tierNormals.concat([tierBoss]);
for (var f = N; f <= N + 9; f++) {
var start = (f - N) % tierNormals.length;
var pool = [0, 1, 2, 3].map(function (k) { return tierNormals[(start + k) % tierNormals.length];});
pool.push(f % 10 === 0? tierBoss: 'pride_stairs');
DB.maps['pride_f' + f] = pool;
}
if (typeof SPECIAL_AREA_BG!== 'undefined') {
SPECIAL_AREA_BG[directMap] = 'assets/area/1920x1080/傲慢之塔91~100樓.jpg';
for (var f2 = N; f2 <= N + 9; f2++) SPECIAL_AREA_BG['pride_f' + f2] = 'assets/area/1920x1080/傲慢之塔91~100樓.jpg';
}
if (typeof MAP_CATEGORIES!== 'undefined' && Array.isArray(MAP_CATEGORIES.tower) &&
!MAP_CATEGORIES.tower.some(function (m) { return m.v === directMap;})) {
MAP_CATEGORIES.tower.push({ v: directMap, t: '傲慢之塔' + N + '~' + (N + 9) + '樓', c: '#fca5a5', prideReq: N});
}
if (typeof MAP_REGIONS!== 'undefined') {
var region = MAP_REGIONS.filter(function (r) { return r.key === 'tower';})[0];
if (region &&!region.maps.some(function (m) { return m.v === directMap;})) {
region.maps.push({ v: directMap, t: '傲慢之塔' + N + '~' + (N + 9) + '樓'});
}
}
if (!DB.items['item_pride_pass_' + N]) {
DB.items['item_pride_pass_' + N] = { n: '傲慢之塔傳送符(' + N + 'F)', type: 'misc', p: 0, c: 'text-amber-300', noUse: true, gachaWeight: 0, prideKind: 'pass', prideTier: N, img: 'assets/icons/items/傲慢之塔傳送符(91F).png', d: '攜帶在身上即可進入傲慢之塔 ' + N + '~' + (N + 9) + '樓'};
DB.items['item_pride_dom_' + N] = { n: '傲慢之塔支配符(' + N + 'F)', type: 'misc', p: 0, c: 'text-orange-300', noUse: true, gachaWeight: 0, prideKind: 'dom', prideTier: N, img: 'assets/icons/items/傲慢之塔支配符(91F).png', d: '攜帶在身上即可進入傲慢之塔' + N + '~' + (N + 9) + '樓，並可使用傳送術與瞬間移動卷軸。城堡的魔物追蹤可指定傲慢之塔' + N + '~' + (N + 9) + '樓的魔物。'};
DB.items['item_pride_scroll_' + N] = { n: '傲慢之塔移動卷軸(' + N + 'F)', type: 'misc', p: 0, c: 'text-sky-300', noUse: true, gachaWeight: 0, prideKind: 'scroll', prideTier: N, img: 'assets/icons/items/傲慢之塔移動卷軸(91F).png', d: '進入 傲慢之塔' + N + '~' + (N + 9) + '樓 時消耗一張（持有 傳送符 或 支配符 則不消耗）。'};
DB.items['item_pride_sealed_' + N] = { n: '封印的傲慢之塔傳送符(' + N + 'F)', type: 'misc', p: 100000, c: 'text-amber-200', eff: 'pride_unseal', prideKind: 'sealed', prideTier: N, gachaWeight: 1, img: 'assets/icons/items/封印的傲慢之塔傳送符(91F).png', d: '封印著傲慢之塔之力的符咒。使用後解除封印，獲得 傲慢之塔傳送符(' + N + 'F)。'};
}
try {
if (typeof WH_NO_STORE!== 'undefined' && WH_NO_STORE.indexOf('item_pride_pass_' + N) < 0) WH_NO_STORE.push('item_pride_pass_' + N);
} catch (e) {}
try {
if (typeof CRAFT_RECIPES!== 'undefined' && Array.isArray(CRAFT_RECIPES.npc_upni) &&
!CRAFT_RECIPES.npc_upni.some(function (r) { return r.result === 'item_pride_dom_' + N;})) {
CRAFT_RECIPES.npc_upni.push({ result: 'item_pride_dom_' + N, req: [{ id: 'item_pride_pass_' + N, cnt: 1}, { id: 'item_pride_scroll_' + N, cnt: 100}]});
}
} catch (e) {}
var bossName = DB.mobs[tierBoss].n;
if (N + 10 <= 191) {
prideAddDrop(bossName, 'item_pride_scroll_' + (N + 10), 30);
prideAddDrop(bossName, 'item_pride_sealed_' + (N + 10), 1);
} else {
PRIDE_TIERS.forEach(function (M) { prideAddDrop(bossName, 'item_pride_sealed_' + M, 0.5);}); // 200樓全封印各0.5%（原各1%，定點刷約9.6%任一封印過高）
}
});
prideDone = true;
if (typeof window!== 'undefined') window.__afkPrideTiers = PRIDE_TIERS.slice();
console.log('[AFK-domtower] 傲慢之塔 101~200 樓已生成（10 階）。');
}

var done = false;
function init() {
if (done) return;
try {
if (typeof DB === 'undefined' || !DB.maps || !DB.mobs) return;
extendPride();
SEGMENTS.forEach(function (seg, i) {
var pool = (DB.maps[seg] || []).map(function (mid) {
var base = DB.mobs[mid]; if (!base) return mid;
if (!base.boss) return mid;
var nid = 'dom_' + mid;
if (!DB.mobs[nid]) {
var m = Object.assign({}, base);
delete m.boss; delete m.hard;
m.n = '支配的' + base.n;
DB.mobs[nid] = m;
}
return nid;
});
DB.maps['dom_pride_' + (i + 1)] = pool;
});
if (typeof SPECIAL_AREA_BG !== 'undefined') SEG_BG.forEach(function (bg, i) { SPECIAL_AREA_BG['dom_pride_' + (i + 1)] = 'assets/area/1920x1080/' + bg + '.jpg'; });
if (typeof MAP_CATEGORIES !== 'undefined' && Array.isArray(MAP_CATEGORIES.tower)) {
for (var f = 1; f <= 10; f++) {
// prideReq 與原傲慢塔同段一致：dom 10樓=pride_2_10（潔尼斯）、20樓=11F、...、頂樓=91F。
// MAP_REGIONS 只存 {v,t}，門檻由 MAP_CATEGORIES 解析（js/11 regionMapList/mapOptDisabled/changeMap 閘門）。
var req = f === 1 ? 'jenis' : (f - 1) * 10 + 1;
var ex = MAP_CATEGORIES.tower.find(function (m) { return m.v === 'dom_pride_' + f; });
if (ex) { ex.t = LABELS[f - 1]; ex.prideReq = req; }
else MAP_CATEGORIES.tower.push({ v: 'dom_pride_' + f, t: LABELS[f - 1], c: '#f0abfc', prideReq: req });
}
}
if (typeof MAP_REGIONS !== 'undefined') {
// 從原傲慢之塔地區移除舊入口
MAP_REGIONS.forEach(function (r) { r.maps = (r.maps || []).filter(function (m) { return !/^dom_pride_/.test(m.v); }); });
if (!MAP_REGIONS.some(function (r) { return r.key === 'domtower'; })) {
var idx = MAP_REGIONS.findIndex(function (r) { return r.key === 'tower'; });
var region = { key: 'domtower', label: '支配傲慢之塔', maps: LABELS.map(function (t, i) { return { v: 'dom_pride_' + (i + 1), t: t }; }) };
if (idx >= 0) MAP_REGIONS.splice(idx + 1, 0, region); else MAP_REGIONS.push(region);
}
}
done = true;
if (typeof rebuildMapCategoryOptions === 'function') { try { rebuildMapCategoryOptions(); } catch (e) {} }
if (typeof applyAreaBackground === 'function') { try { applyAreaBackground(); } catch (e) {} }
} catch (e) {}
console.log('[AFK-domtower] hooks OK — 支配傲慢之塔10層。');
}
init();
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
setTimeout(init, 500); setTimeout(init, 2000);
})();
