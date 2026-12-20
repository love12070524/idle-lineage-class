/* ============================================================================
* afk-polyextra.js — 變形卷軸新增 21 隻高等變身（恢復版）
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
['飛龍',88,'格利芬'],['變形怪首領',90,'變形怪首領'],['法利昂',93,'思克巴女皇'],['巴拉卡斯',95,'惡魔'],['雷霆死亡騎士',98,'thunderdk']
];

function injectExtraForms() {
try {
if (typeof POLY_TIERS === 'undefined') return;
var top = POLY_TIERS[POLY_TIERS.length - 1];
EXTRA_FORMS.forEach(function (e, i) {
if (top.forms.some(function (f) { return f.n === e[0]; })) return;
top.forms.push({ n: e[0], lv: e[1], atk: Math.max(11, 15 - Math.floor(i / 4)), wlk: 16, cast: Math.max(7, 10 - Math.floor(i / 5)), stun: Math.max(2, 5 - Math.floor(i / 6)) });
});
if (typeof MORPH_BATTLE_ANIM !== 'undefined') { MORPH_BATTLE_ANIM.add('thunderdk'); MORPH_BATTLE_ANIM.add('abyssdk'); MORPH_BATTLE_ANIM.add('dantesdk'); }
if (typeof MORPH_BATTLE_ALIAS !== 'undefined') EXTRA_FORMS.forEach(function (e) { MORPH_BATTLE_ALIAS[e[0]] = e[2]; });
if (typeof ANIM_MANIFEST !== 'undefined') { var _ent = { attack_: 6, death_: 7, hurt_: 2, idle_: 6, morph_: 6, skill_: 6, walk_: 6 }; ANIM_MANIFEST['assets/morphanim/thunderdk'] = _ent; ANIM_MANIFEST['assets/morphanim/abyssdk'] = _ent; ANIM_MANIFEST['assets/morphanim/dantesdk'] = _ent; }
if (typeof RANGED_POLY_FORMS !== 'undefined') RANGED_POLY_FORMS.add('絲莉安');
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
if (enabled()) { injectExtraForms(); purgeStaleMorphCache(); dkSeedCache('abyssdk'); dkSeedCache('thunderdk'); dkSeedCache('dantesdk'); }
console.log('[AFK-polyextra] hooks OK — 新增變身 21 種已注入卷軸/變戒/圖鑑。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
