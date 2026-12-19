/* afk-domtower.js — 支配傲慢之塔:左邊地區下拉獨立地區「支配傲慢之塔」,
   右邊10層:10/20/30...90樓/頂樓(對應原傲慢塔2~10...91~100段怪,段頭目降小怪)。永久生效。 */
(function () {
'use strict';
var SEGMENTS = ['pride_2_10','pride_11_20','pride_21_30','pride_31_40','pride_41_50',
'pride_51_60','pride_61_70','pride_71_80','pride_81_90','pride_91_100'];
var LABELS = ['支配傲慢之塔10樓','支配傲慢之塔20樓','支配傲慢之塔30樓','支配傲慢之塔40樓','支配傲慢之塔50樓',
'支配傲慢之塔60樓','支配傲慢之塔70樓','支配傲慢之塔80樓','支配傲慢之塔90樓','支配傲慢之塔頂樓'];
var SEG_BG = ['傲慢之塔2~10樓','傲慢之塔11~20樓','傲慢之塔21~30樓','傲慢之塔31~40樓','傲慢之塔41~50樓','傲慢之塔51~60樓','傲慢之塔61~70樓','傲慢之塔71~80樓','傲慢之塔81~90樓','傲慢之塔91~100樓'];
var done = false;
function init() {
if (done) return;
try {
if (typeof DB === 'undefined' || !DB.maps || !DB.mobs) return;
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
var ex = MAP_CATEGORIES.tower.find(function (m) { return m.v === 'dom_pride_' + f; });
if (ex) ex.t = LABELS[f - 1];
else MAP_CATEGORIES.tower.push({ v: 'dom_pride_' + f, t: LABELS[f - 1], c: '#f0abfc' });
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
