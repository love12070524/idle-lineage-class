/* ============================================================================
* afk-polyextra.js — 變形卷軸新增 61 隻高等變身（21 隻＋30 隻＋10 隻火焰死騎）
* 形態注入原版最高等級帶：卷軸隨機抽取、變戒清單、變身圖鑑都會出現。
* 外觀借同源形態動畫（深淵/雷霆/丹特斯用英文資料夾）；不含已取消的稀有金色
* 變身與形態屬性加成，數值走原版形態欄位（攻速/走速/施法/暈眩）。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return true; } // 永久生效，不設開關

var EXTRA_FORMS = [
['狂暴將軍',65,'騎士范德'],['殭屍王',66,'人形殭屍'],['不死鳥',68,'炎魔'],['黑暗死亡騎士',70,'死亡騎士'],
['德雷克',72,'黑騎士'],['辛克萊',72,'黑暗騎士'],['黑暗刺客',75,'黑暗妖精刺客'],['冥法軍王海露拜',75,'黑暗法師'],
['深淵死亡騎士',78,'abyssdk'],['劍聖甘特',80,'銀光騎士'],['布魯迪卡',80,'艾莉絲'],['大魔導師宙斯',80,'銀光法師'],
['絲莉安',80,'莉絲安'],['烈焰不死鳥',82,'炎魔'],['深淵惡魔',84,'惡魔'],['真死亡騎士 冥皇丹特斯',85,'dantesdk'],
['飛龍',88,'格利芬'],['變形怪首領',90,'變形怪首領'],['法利昂',93,'思克巴女皇'],['巴拉卡斯',95,'惡魔'],['雷霆死亡騎士',98,'thunderdk'],
// 新增30隻(怪物原圖assets/anim)+10隻火焰死騎(烈焰死騎逐幀盔甲武器火焰,flamedk1~10,字色配火焰)
['安塔瑞斯',99,'安塔瑞斯','anim'],
['林德拜爾',100,'林德拜爾','anim'],
['吉爾塔斯',101,'吉爾塔斯','anim'],
['伊弗利特',102,'伊弗利特','anim'],
['冰之女王',103,'冰之女王','anim'],
['傲慢的潔尼斯女王',104,'傲慢的潔尼斯女王','anim'],
['暗殺軍王史雷佛',105,'暗殺軍王史雷佛','anim'],
['魔獸軍王巴蘭卡',106,'魔獸軍王巴蘭卡','anim'],
['法令軍王蕾雅',107,'法令軍王蕾雅','anim'],
['闇黑君王',108,'闇黑君王','anim'],
['血騎士',109,'血騎士','anim'],
['魂騎士',110,'魂騎士','anim'],
['暗黑火焰戰士',111,'暗黑火焰戰士','anim'],
['暗黑火焰弓箭手',112,'暗黑火焰弓箭手','anim'],
['黑暗復仇者',113,'黑暗復仇者','anim'],
['黑法師',114,'黑法師','anim'],
['魔族暗殺團',115,'魔族暗殺團','anim'],
['哈汀之影',116,'哈汀之影','anim'],
['邪惡的鐮刀死神',117,'邪惡的鐮刀死神','anim'],
['不滅的巫妖',118,'不滅的巫妖','anim'],
['不死的木乃伊王',119,'不死的木乃伊王','anim'],
['梅杜莎',120,'梅杜莎','anim'],
['奇美拉',121,'奇美拉','anim'],
['骨龍',122,'骨龍','anim'],
['翼龍',123,'翼龍','anim'],
['白面金毛九尾狐・玉藻',124,'白面金毛九尾狐・玉藻','anim'],
['暗黑思克巴女皇',125,'暗黑思克巴女皇','anim'],
['大地荒龍',126,'大地荒龍','anim'],
['深淵之主',127,'深淵之主','anim'],
['混沌',128,'混沌','anim'],
['烈焰死騎',129,'flamedk1','morphanim','#fb923c'],
['冰焰死騎',130,'flamedk2','morphanim','#7dd3fc'],
['雷焰死騎',131,'flamedk3','morphanim','#facc15'],
['聖焰死騎',132,'flamedk4','morphanim','#fef3c7'],
['血焰死騎',133,'flamedk5','morphanim','#f87171'],
['幻紫焰死騎',134,'flamedk6','morphanim','#c084fc'],
['翡翠焰死騎',135,'flamedk7','morphanim','#34d399'],
['櫻焰死騎',136,'flamedk8','morphanim','#f9a8d4'],
['暗影焰死騎',137,'flamedk9','morphanim','#818cf8'],
['星辰焰死騎',138,'flamedk10','morphanim','#38bdf8']
];

function injectExtraForms() {
try {
if (typeof POLY_TIERS === 'undefined') return;
var top = POLY_TIERS[POLY_TIERS.length - 1];
EXTRA_FORMS.forEach(function (e, i) {
if (top.forms.some(function (f) { return f.n === e[0]; })) return;
var nf = { n: e[0], lv: e[1], atk: Math.max(10, 15 - Math.floor(i / 4)), wlk: 16, cast: Math.max(6, 10 - Math.floor(i / 5)), stun: Math.max(2, 5 - Math.floor(i / 6)) }; if (e[4]) { nf.c = 'afk-' + e[2]; nf._afkColor = e[4]; } top.forms.push(nf);
});
if (typeof MORPH_BATTLE_ANIM !== 'undefined') EXTRA_FORMS.forEach(function (e) { MORPH_BATTLE_ANIM.add(e[2]); });
if (typeof MORPH_BATTLE_ALIAS !== 'undefined') EXTRA_FORMS.forEach(function (e) { MORPH_BATTLE_ALIAS[e[0]] = e[2]; });
if (typeof ANIM_MANIFEST !== 'undefined') { var _ent = { attack_: 6, death_: 7, hurt_: 2, idle_: 6, morph_: 6, skill_: 6, walk_: 6 }; ANIM_MANIFEST['assets/morphanim/thunderdk'] = _ent; ANIM_MANIFEST['assets/morphanim/abyssdk'] = _ent; ANIM_MANIFEST['assets/morphanim/dantesdk'] = _ent; var _fe = { attack_: 6, death_: 7, hurt_: 2, idle_: 6, morph_: 6, skill_: 5 }; for (var _fi = 1; _fi <= 10; _fi++) ANIM_MANIFEST['assets/morphanim/flamedk' + _fi] = _fe; }
if (typeof RANGED_POLY_FORMS !== 'undefined') { RANGED_POLY_FORMS.add('絲莉安'); RANGED_POLY_FORMS.add('暗黑火焰弓箭手'); }
} catch (err) {}
}

// 深淵/雷霆死騎圖檔曾同名換版，手機 SW 圖桶 cache-first 可能卡舊幀：
// 以已知路徑逐一 cache.delete 清舊幀（不列舉圖桶，大桶也刪得動）。
function purgeStaleMorphCache() {
try {
if (localStorage.getItem('afkMorphCacheFixV4')) return;
var names = ['深淵死亡騎士', '雷霆死亡騎士', '深淵死亡騎士2', '雷霆死亡騎士2', 'abyssdk', 'thunderdk', 'dantesdk'];
var clearMem = function () {
try {
if (typeof _morphBattleCache !== 'undefined') Object.keys(_morphBattleCache).forEach(function (k) {
if (names.some(function (n) { return k.indexOf(n) >= 0; })) delete _morphBattleCache[k];
});
} catch (e) {}
};
clearMem();
if (window.caches && caches.keys) {
caches.keys().then(function (keys) {
keys.forEach(function (k) {
caches.open(k).then(function (c) {
var acts = ['idle', 'walk', 'attack', 'skill', 'hurt', 'death', 'morph'];
names.forEach(function (n) {
acts.forEach(function (a) {
for (var i = 0; i < 8; i++) {
try { c.delete('assets/morphanim/' + encodeURIComponent(n) + '/' + a + '_' + i + '.png'); } catch (e) {}
}
});
});
}).catch(function () {});
});
}).catch(function () {});
}
localStorage.setItem('afkMorphCacheFixV4', '1');
} catch (e) {}
}

// 三隻英文資料夾死騎：預填核心動畫快取，確保戰鬥 sprite 有圖
var _dkSeeded = {};
function dkSeedCache(folder) {
try {
if (_dkSeeded[folder] || typeof _morphBattleCache === 'undefined') return;
var acts = { idle: 6, walk: 6, attack: 6, skill: 6, hurt: 2, death: 7 };
var out = { shadow: {}, weapon: {} };
Object.keys(acts).forEach(function (a) {
out[a] = [];
for (var i = 0; i < acts[a]; i++) { var im = new Image(); im.src = 'assets/morphanim/' + folder + '/' + a + '_' + i + '.png'; out[a].push(im); }
out.shadow[a] = null; out.weapon[a] = null;
});
_morphBattleCache['morph:' + folder] = out;
_dkSeeded[folder] = true;
} catch (e) {}
}

function init() {
try { if (!document.getElementById('afk-poly-flame-style')) { var _st = document.createElement('style'); _st.id = 'afk-poly-flame-style'; _st.textContent = EXTRA_FORMS.filter(function (e) { return e[4]; }).map(function (e) { return '.afk-' + e[2] + '{color:' + e[4] + '}'; }).join(''); document.head.appendChild(_st); } } catch (e) {}
if (enabled()) { injectExtraForms(); purgeStaleMorphCache(); dkSeedCache('abyssdk'); dkSeedCache('thunderdk'); dkSeedCache('dantesdk'); }
console.log('[AFK-polyextra] hooks OK — 新增變身 61 種已注入卷軸/變戒/圖鑑。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
