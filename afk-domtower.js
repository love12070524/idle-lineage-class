/* afk-domtower.js — 支配的傲慢之塔:共10層,每層照傲慢之塔對應樓層段放怪
   (1樓=2~10樓怪、2樓=11~20樓…10樓=91~100樓),段頭目降為小怪常駐刷新。
   入口:地圖選單(傲慢之塔地區)「支配的傲慢之塔1~10樓」。永久生效,不設開關。 */
(function () {
'use strict';
var SEGMENTS = ['pride_2_10','pride_11_20','pride_21_30','pride_31_40','pride_41_50',
'pride_51_60','pride_61_70','pride_71_80','pride_81_90','pride_91_100'];
function init() {
try {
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
var SEG_BG = ['傲慢之塔2~10樓','傲慢之塔11~20樓','傲慢之塔21~30樓','傲慢之塔31~40樓','傲慢之塔41~50樓','傲慢之塔51~60樓','傲慢之塔61~70樓','傲慢之塔71~80樓','傲慢之塔81~90樓','傲慢之塔91~100樓'];
if (typeof SPECIAL_AREA_BG !== 'undefined') SEG_BG.forEach(function (bg, i) { SPECIAL_AREA_BG['dom_pride_' + (i + 1)] = 'assets/area/1920x1080/' + bg + '.jpg'; });
if (typeof MAP_CATEGORIES !== 'undefined' && Array.isArray(MAP_CATEGORIES.tower)) {
for (var f = 1; f <= 10; f++) {
if (!MAP_CATEGORIES.tower.some(function (m) { return m.v === 'dom_pride_' + f; }))
MAP_CATEGORIES.tower.push({ v: 'dom_pride_' + f, t: '支配的傲慢之塔' + f + '樓', c: '#f0abfc' });
}
}
if (typeof MAP_REGIONS !== 'undefined') {
var region = MAP_REGIONS.find(function (r) { return (r.maps || []).some(function (m) { return m.v === 'pride_91_100'; }); });
if (region) for (var f2 = 1; f2 <= 10; f2++) {
if (!region.maps.some(function (m) { return m.v === 'dom_pride_' + f2; }))
region.maps.push({ v: 'dom_pride_' + f2, t: '支配的傲慢之塔' + f2 + '樓' });
}
}
} catch (e) {}
console.log('[AFK-domtower] hooks OK — 支配的傲慢之塔10層。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
