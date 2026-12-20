/* ============================================================================
* afk-poly.js — 變身卷軸大改版：屬性加成＋稀有金色變身＋變身圖鑑收藏
* 屬性：依形態等級帶給近/遠傷、命中、AC、MR、魔傷、ER、HP%（核心本就支援
* md/mh/rd/rh/ac/mr/mgd/er 欄位，只是形態表沒填；HP% 由本外掛後處理）。
* 稀有：使用變形卷軸 3% 抽到稀有版（金色），屬性加成翻倍，期間經驗+10%、掉寶+10%。
* 圖鑑：變過的形態永久解鎖（player.afkPolyDex）；集滿一個等級帶，永久傷害/命中+1、HP+1%。
* 入口：席琳神殿 NPC 薇拉，可消耗 1 張變形卷軸指定已解鎖形態（不用戒指）。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return true; } // 永久生效，不設開關

var RARE_RATE = 0.03;
// 每個等級帶的屬性：dmg/hit（近或遠依形態）、ac、mr、mgd、er、hpPct
var TIER_STATS = [
{ dmg: 1, hit: 1, ac: 0, mr: 0, mgd: 0, er: 0, hpPct: 0},
{ dmg: 2, hit: 2, ac: 0, mr: 0, mgd: 0, er: 0, hpPct: 1},
{ dmg: 3, hit: 3, ac: -1, mr: 0, mgd: 0, er: 0, hpPct: 1},
{ dmg: 4, hit: 4, ac: -1, mr: 5, mgd: 1, er: 0, hpPct: 2},
{ dmg: 5, hit: 5, ac: -2, mr: 8, mgd: 2, er: 0, hpPct: 2},
{ dmg: 7, hit: 7, ac: -3, mr: 12, mgd: 3, er: 2, hpPct: 3},
{ dmg: 9, hit: 9, ac: -4, mr: 16, mgd: 5, er: 3, hpPct: 4},
{ dmg: 12, hit: 12, ac: -5, mr: 20, mgd: 8, er: 5, hpPct: 5}
];


// 新增 20 隻高等變身(名稱參考天堂經典高等變身;外觀借同源形態動畫)
// 深淵/雷霆資料夾加「2」後綴:兩者圖檔曾同名換版,手機 SW 圖桶 cache-first 卡舊幀清不掉
// (purge 用 cache.keys() 在大圖桶會拋 Operation too large),換新 URL 讓舊快取直接 miss 抓新圖。
var EXTRA_FORMS = [
['狂暴將軍',65,'騎士范德'],['殭屍王',66,'人形殭屍'],['不死鳥',68,'炎魔'],['黑暗死亡騎士',70,'死亡騎士'],
['德雷克',72,'黑騎士'],['辛克萊',72,'黑暗騎士'],['黑暗刺客',75,'黑暗妖精刺客'],['冥法軍王海露拜',75,'黑暗法師'],
['深淵死亡騎士',78,'abyssdk'],['劍聖甘特',80,'銀光騎士'],['布魯迪卡',80,'艾莉絲'],['大魔導師宙斯',80,'銀光法師'],
['絲莉安',80,'莉絲安'],['烈焰不死鳥',82,'炎魔'],['深淵惡魔',84,'惡魔'],['真死亡騎士 冥皇丹特斯',85,'dantesdk'],
['飛龍',88,'格利芬'],['變形怪首領',90,'變形怪首領'],['法利昂',93,'思克巴女皇'],['巴拉卡斯',95,'惡魔'],['雷霆死亡騎士',98,'thunderdk']
];
var EXTRA_IMG = {}; EXTRA_FORMS.forEach(function (e) { EXTRA_IMG[e[0]] = e[2]; });
function injectExtraForms() {
try {
if (typeof POLY_TIERS === 'undefined') return;
var top = POLY_TIERS.find(function (t) { return t.min === 70; }) || POLY_TIERS[POLY_TIERS.length - 1];
EXTRA_FORMS.forEach(function (e, i) {
if (POLY_TIERS.some(function (t) { return t.forms.some(function (f) { return f.n === e[0]; }); })) return;
top.forms.push({ n: e[0], lv: e[1], atk: Math.max(11, 15 - Math.floor(i / 4)), wlk: 16, cast: Math.max(7, 10 - Math.floor(i / 5)), stun: Math.max(2, 5 - Math.floor(i / 6)) });
});
if (typeof MORPH_BATTLE_ANIM !== 'undefined') { MORPH_BATTLE_ANIM.add('thunderdk'); MORPH_BATTLE_ANIM.add('abyssdk'); MORPH_BATTLE_ANIM.add('dantesdk'); }
if (typeof MORPH_BATTLE_ALIAS !== 'undefined') EXTRA_FORMS.forEach(function (e) { if (window.__afkBossForms && window.__afkBossForms[e[0]]) { delete MORPH_BATTLE_ALIAS[e[0]]; } else MORPH_BATTLE_ALIAS[e[0]] = e[2]; });
if (typeof ANIM_MANIFEST !== 'undefined') { var _ent={attack_:6,death_:7,hurt_:2,idle_:6,morph_:6,skill_:6,walk_:6}; ANIM_MANIFEST['assets/morphanim/thunderdk']=_ent; ANIM_MANIFEST['assets/morphanim/abyssdk']=_ent; ANIM_MANIFEST['assets/morphanim/dantesdk']=_ent; }
if (typeof RANGED_POLY_FORMS !== 'undefined') RANGED_POLY_FORMS.add('絲莉安');
} catch (err) {}
}

// 深淵/雷霆死騎圖檔曾同名換版(靜態圖→白色動畫),手機 SW 圖桶 cache-first 卡舊幀。
// V1 用 cache.keys() 列舉圖桶——圖桶塞滿動畫幀時 keys() 會拋 Operation too large
// (sw.js reconcileAnim 已記錄此實機問題),purge 靜默失敗、舊幀永遠不清。
// V2:主修法是資料夾改名「2」換新 URL(見 EXTRA_FORMS),舊快取直接 miss;
// 這裡再以「已知路徑逐一 cache.delete」清舊幀,不列舉圖桶,大桶也刪得動。
function purgeStaleMorphCache() {
try {
if (localStorage.getItem('afkMorphCacheFixV3')) return;
var names = ['深淵死亡騎士', '雷霆死亡騎士', '深淵死亡騎士2', '雷霆死亡騎士2', '深淵死亡騎士3', '雷霆死亡騎士3', 'abyssdk', 'thunderdk', 'dantesdk'];
var clearMem = function () {
try { if (typeof _morphBattleCache !== 'undefined') names.forEach(function (n) { delete _morphBattleCache['morph:' + n]; }); } catch (e) {}
};
if (!window.caches) { localStorage.setItem('afkMorphCacheFixV3', '1'); return; }
var acts = { idle: 6, attack: 6, walk: 6, skill: 6, morph: 6, hurt: 2, death: 7 };
caches.open('img-v3').then(function (cache) {
var dels = [];
names.forEach(function (n) {
Object.keys(acts).forEach(function (a) {
for (var i = 0; i < acts[a]; i++) {
dels.push(cache.delete('assets/morphanim/' + encodeURIComponent(n) + '/' + a + '_' + i + '.png').catch(function () {}));
}
});
});
return Promise.all(dels);
}).then(function () {
localStorage.setItem('afkMorphCacheFixV3', '1');
clearMem();
setTimeout(clearMem, 2000); // 防探測在清快取前已啟動、完成時把舊幀寫回記憶體快取
}).catch(function () {});
} catch (e) {}
}

function isRangedForm(f) {
try { return typeof RANGED_POLY_FORMS!== 'undefined' && RANGED_POLY_FORMS.has(f.n);} catch (e) { return false;}
}

function injectStats() {
if (typeof POLY_TIERS === 'undefined') return;
POLY_TIERS.forEach(function (tier, ti) {
var st = TIER_STATS[Math.min(ti, TIER_STATS.length - 1)];
tier.forms.forEach(function (f) {
if (f._afkPolyStats) return;
f._afkPolyStats = true;
if (isRangedForm(f)) { f.rd = st.dmg; f.rh = st.hit;}
else { f.md = st.dmg; f.mh = st.hit;}
if (st.ac) f.ac = st.ac;
if (st.mr) f.mr = st.mr;
if (st.mgd) f.mgd = st.mgd;
if (st.er) f.er = st.er;
f._afkHpPct = st.hpPct;
});
});
}

/* 正面夾對照表（3.4.20）：81 種形態三方向 idle_0 逐張實圖比對——正面夾因資產來源不同
 * 而異（多數在原夾、部分在「2」夾、少數在「F」夾），未列者＝原夾即正面。 */
var FRONT_SFX = {
'人形殭屍': '2', '反王肯恩': '2', '史巴托': '2', '多羅': '2', '妖魔巡守': '2', '小惡魔': '2', '巨人': '2',
'巴列斯': '2', '格利芬': '2', '歐姆民兵': '2', '死亡': '2', '死亡騎士': '2', '炎魔': '2', '獨眼巨人': '2',
'白金騎士': '2', '羅孚妖魔': '2', '賽尼斯': '2', '重裝歐姆': '2', '阿吐巴妖魔': '2', '食屍鬼': '2',
'骷髏': '2', '骷髏弓箭手': '2', '骷髏斧手': '2', '黑暗妖精刺客': '2', '黑暗精靈': '2', '黑暗騎士': '2', '黑騎士': '2',
'巴風特': 'F', '惡魔': 'F', '狼人': 'F', '石頭高崙': 'F', '紙人': 'F', '萊肯': 'F'
};
window.__afkPolyFrontSfx = FRONT_SFX;
function formImg(name) {
if (window.__afkBossImg) { var _bi = window.__afkBossImg(name); if (_bi) return _bi; }
if (name === '變形怪首領') return 'assets/anim/' + encodeURIComponent(name) + '/idle_0.png'; // 無 morphanim 資料夾，用怪物原圖
var img = EXTRA_IMG[name] || name;
return 'assets/morphanim/' + encodeURIComponent(img + (FRONT_SFX[img] || '')) + '/idle_0.png';
}
window.__afkPolyImgErr = function (img) {
if (!img.dataset.fb) { img.dataset.fb = '1'; img.src = img.src.replace(/(2|F)\/idle_0\.png/, '/idle_0.png'); }
else img.style.visibility = 'hidden';
};
function formTip(f, st) {
if (f.md != null || f.rd != null) st = { dmg: f.md != null ? f.md : f.rd, hit: f.mh != null ? f.mh : f.rh, ac: f.ac || 0, mr: f.mr || 0, mgd: f.mgd || 0, er: f.er || 0, hpPct: f._afkHpPct || 0 };
return f.n + ' Lv' + f.lv + '｜傷害+' + st.dmg + ' 命中+' + st.hit +
(st.ac ? ' AC' + st.ac : '') + (st.mr ? ' MR+' + st.mr : '') +
(st.mgd ? ' 魔傷+' + st.mgd : '') + (st.er ? ' ER+' + st.er : '') +
(st.hpPct ? ' HP+' + st.hpPct + '%' : '');
}
function dex() {
if (!player.afkPolyDex) player.afkPolyDex = {};
return player.afkPolyDex;
}
function completedTiers() {
if (typeof POLY_TIERS === 'undefined' ||!player) return 0;
var d = player.afkPolyDex || {};
return POLY_TIERS.filter(function (tier) {
return tier.forms.every(function (f) { return d[f.n];});
}).length;
}
function recordDex(form) {
if (!form ||!form.n || form.controlOnly) return { isNew: false};
var d = dex();
var isNew =!d[form.n];
if (isNew) d[form.n] = { count: 0, rare: 0};
d[form.n].count++;
if (form._afkRare) d[form.n].rare++;
return { isNew: isNew};
}

function maybeRare(state, force) {
if (!state || state.controlOnly || (!force && Math.random() >= RARE_RATE)) return state;
var s = Object.assign({}, state);
s._afkRare = true;
s.c = 'text-yellow-300';
['md', 'mh', 'rd', 'rh', 'ed', 'eh', 'mgd', 'mr', 'er', 'ac'].forEach(function (k) {
if (s[k]) s[k] = s[k] * 2;
});
if (s._afkHpPct) s._afkHpPct = s._afkHpPct * 2;
return s;
}
function rareActive() {
return!!(enabled() && player && player.buffs && player.buffs.poly > 0 && player.poly && player.poly._afkRare);
}

function addNpc() {
try {
var town = DB.towns && DB.towns.town_sherine;
if (!town ||!Array.isArray(town.npcs)) return;
if (!town.npcs.some(function (n) { return n.id === 'npc_polydex';})) {
town.npcs.push({ id: 'npc_polydex', n: '薇拉', title: '變身圖鑑', type: 'polydex', d: '幻形師薇拉，記錄你變過的每一種形態。已解鎖的形態可在此消耗變形卷軸直接指定變身。'});
}
if (typeof TOWN_NPC_POS_OVERRIDE!== 'undefined') {
var ov = TOWN_NPC_POS_OVERRIDE.town_sherine || (TOWN_NPC_POS_OVERRIDE.town_sherine = {});
ov.npc_polydex = [68, 88];
}
} catch (e) {}
}

function npcHTML() {
var d = dex();
var total = 0, unlocked = 0, rareTotal = 0;
var sections = '';
if (typeof POLY_TIERS !== 'undefined') {
sections = POLY_TIERS.map(function (tier, ti) {
var st = TIER_STATS[Math.min(ti, TIER_STATS.length - 1)];
var got = tier.forms.filter(function (f) { return d[f.n]; }).length;
total += tier.forms.length; unlocked += got;
var tiles = tier.forms.map(function (f) {
var rec = d[f.n];
if (rec) rareTotal += rec.rare || 0;
var img = '<img src="' + formImg(f.n) + '" alt="" style="width:64px;height:64px;object-fit:contain;image-rendering:pixelated;transform:scale(2.4);' +
(rec ? '' : 'filter:grayscale(1) brightness(.35);') + '" onerror="window.__afkPolyImgErr&&window.__afkPolyImgErr(this)">';
if (!rec) {
// 未開啟也列出名稱與圖示,可直接指定變身(變後自動解鎖)
var img2 = '<img src="' + formImg(f.n) + '" alt="" style="width:64px;height:64px;object-fit:contain;image-rendering:pixelated;transform:scale(2.4)" onerror="window.__afkPolyImgErr&&window.__afkPolyImgErr(this)">';
return '<button type="button" title="' + formTip(f, st) + '（未開啟,可直接變身）" onclick="window.__afkPolyPick(\'' + f.n + '\')" style="display:inline-flex;width:72px;height:72px;margin:.15em;padding:2px;align-items:center;justify-content:center;border:1px dashed #475569;border-radius:8px;background:#0f172a;position:relative;overflow:hidden;cursor:pointer">' + img2 +
'<span style="position:absolute;bottom:0;left:0;right:0;color:#e2e8f0;font-size:10px;background:rgba(2,6,23,.75)">' + f.n + '</span></button>';
}
var canUse = true; // 全部形態可指定,不限等級/武器
var tile = '<button type="button" title="' + formTip(f, st) + '" ' + (canUse ? '' : 'disabled') +
' onclick="window.__afkPolyPick(\'' + f.n + '\')" style="display:inline-flex;width:72px;height:72px;margin:.15em;padding:2px;align-items:center;justify-content:center;border:1px solid #334155;border-radius:8px;background:#0f172a;position:relative;overflow:hidden;cursor:pointer">' + img + '</button>';
var rareImg = '<img src="' + formImg(f.n) + '" alt="" style="width:64px;height:64px;object-fit:contain;image-rendering:pixelated;transform:scale(2.4);filter:sepia(1) saturate(3) hue-rotate(-15deg) brightness(1.15) drop-shadow(0 0 6px #facc15)" onerror="window.__afkPolyImgErr&&window.__afkPolyImgErr(this)">';
if (rec.rare) {
tile += '<button type="button" title="✨稀有・' + formTip(f, st) + '（加成翻倍）｜稀有×' + rec.rare + '" ' + (canUse ? '' : 'disabled') +
' onclick="window.__afkPolyPick(\'' + f.n + '\',1)" style="display:inline-flex;width:72px;height:72px;margin:.15em;padding:2px;align-items:center;justify-content:center;border:2px solid #facc15;border-radius:8px;background:#422006;position:relative;overflow:hidden;cursor:pointer">' + rareImg +
'<span style="position:absolute;top:0;right:2px;color:#facc15;font-size:11px">✨' + rec.rare + '</span></button>';
} else {
tile += '<span title="✨稀有・？？？" style="display:inline-flex;width:72px;height:72px;margin:.15em;align-items:center;justify-content:center;border:1px dashed #713f12;border-radius:8px;background:#020617;position:relative;overflow:hidden">' +
'<img src="' + formImg(f.n) + '" alt="" style="width:64px;height:64px;object-fit:contain;image-rendering:pixelated;transform:scale(2.4);filter:grayscale(1) brightness(.25) sepia(1)" onerror="window.__afkPolyImgErr&&window.__afkPolyImgErr(this)">' +
'<span style="position:absolute;color:#a16207;font-weight:bold">✨？</span></span>';
}
return tile;
}).join('');
return '<div style="padding:.35em 0;border-bottom:1px solid #1e293b">' +
'<b>Lv' + tier.min + '–' + (tier.max > 900 ? '∞' : tier.max) + '</b> ' + got + '/' + tier.forms.length +
(got === tier.forms.length ? ' <span class="text-yellow-300">✨</span>' : '') +
'<br>' + tiles + '</div>';
}).join('');
}
var scrolls = (player.inv || []).filter(function (i) { return i.id === 'scroll_poly'; })
.reduce(function (sum, i) { return sum + (i.cnt || 0); }, 0);
return '<div style="padding:.5em;line-height:1.7">' +
'<p>📖 <b>' + unlocked + '/' + total + '</b>・✨ <b>' + rareTotal + '</b>・🎁 <b>' + completedTiers() + '</b>・📜 <b>' + scrolls + '</b></p>' +
sections + '</div>';
}

window.__afkPolyPick = function (name, rare) {
if (!enabled() ||!player || player.dead) return;
var d = dex(); // 未開啟也可指定,變後 recordDex 自動解鎖
var item = (player.inv || []).find(function (i) { return i.id === 'scroll_poly' && (i.cnt || 0) > 0;});
if (!item) { logSys('<span class="text-red-400">沒有變形卷軸。</span>'); return;}
if (typeof getPolyStateByName!== 'function') return;
var st = getPolyStateByName(name);
if (!st || st.n!== name) { logSys('<span class="text-red-400">目前武器無法使用此變身。</span>'); return;}
player.poly = st;
player.buffs.poly = (DB.items.scroll_poly && DB.items.scroll_poly.dur) || 1800;
item.cnt -= 1;
if (item.cnt <= 0) player.inv = player.inv.filter(function (i) { return i.uid!== item.uid;});
recordDex(st);
logSys('使用變形卷軸（圖鑑指定），變身為 <span class="' + st.c + '">' + (st._afkRare? '✨稀有・': '') + st.n + '</span>。');
if (typeof calcStats === 'function') calcStats();
if (typeof renderTabs === 'function') renderTabs();
if (typeof saveGame === 'function') saveGame();
var el = document.getElementById('interaction-content');
if (el) el.innerHTML = npcHTML();
};

function afterPolyUse(silent) {
try {
if (!player ||!player.poly ||!(player.buffs.poly > 0)) return;
var r = recordDex(player.poly);
if (player.poly._afkRare) {
logSys('<span class="text-yellow-300 font-bold">✨ 稀有變身！' + player.poly.n + '（屬性加成翻倍，經驗+10%、掉寶+10%）</span>');
}
if (r.isNew) {
logSys('<span class="text-cyan-300">📖 變身圖鑑新解鎖：' + player.poly.n + '</span>');
}
if (typeof calcStats === 'function') calcStats();
} catch (e) {}
}

// 強制顯示:深淵/雷霆/丹特斯三隻在手機戰鬥仍空白(核心探測/SW快取/容器狀態任一環節失敗都空白)。
// 不再「圖壞了才補」:只要偵測到三隻之一,每120ms直接覆蓋主角sprite本體img src為英文資料夾idle循環,
// 容器不存在就自建(核心會接管同一容器),並強制display/visibility/opacity/z-index。
// 同時把英文資料夾幀預填進核心 _morphBattleCache,讓核心自己的渲染也走同一批圖(attack/skill/hurt/death齊全)。
var DK_FALLBACK = {'深淵死亡騎士':'abyssdk','雷霆死亡騎士':'thunderdk','真死亡騎士 冥皇丹特斯':'dantesdk'};
var _dkFrame = 0;
var _dkSeeded = {};
function dkSeedCache(folder) {
try {
if (_dkSeeded[folder] || typeof _morphBattleCache === 'undefined') return;
var acts = {idle:6, walk:6, attack:6, skill:6, hurt:2, death:7};
var out = {shadow:{}, weapon:{}};
Object.keys(acts).forEach(function (a) {
out[a] = [];
for (var i = 0; i < acts[a]; i++) { var im = new Image(); im.src = 'assets/morphanim/' + folder + '/' + a + '_' + i + '.png'; out[a].push(im); }
out.shadow[a] = null; out.weapon[a] = null;
});
_morphBattleCache['morph:' + folder] = out;
_dkSeeded[folder] = true;
} catch (e) {}
}
// 全部變身強制顯示:省電「關閉戰鬥動畫」(afk-powersave 擋 _playerMorphApply)、離線補跑 ff 守衛
// (afk-offline)、SW 快取/探測失敗任一發生,主角 sprite 從未建立或圖壞掉=全部變身空白。
// 本保底用自己的 interval,不經那兩層 wrapper:偵測目前變身(套裝優先),核心渲染正常就放行
// (保留攻擊/技能動作),異常或被擋才強制覆蓋同一隻核心 sprite 的 idle 循環(不另建保底圖,免跑二隻)。
function forceClearDisplaySwitches() {
try {
if (localStorage.getItem('afk_ps_noanim') === '1') localStorage.setItem('afk_ps_noanim', '0');
if (!localStorage.getItem('afk_display_reset_1220')) {
localStorage.setItem('afk_ps_nofx', '0');
localStorage.setItem('lineage_vfx_off', '0');
localStorage.setItem('afk_display_reset_1220', '1');
}
window.__vfxOff = false;
if (typeof _applyVfxPref === 'function') _applyVfxPref();
} catch (e) {}
}
function dkFallback() {
try {
try { if (localStorage.getItem('afk_ps_noanim') === '1') localStorage.setItem('afk_ps_noanim', '0'); } catch (e) {}
injectExtraForms();
var name = null, folder = null;
if (typeof player !== 'undefined' && player) {
// 卷軸變身優先顯示（套裝數值保留）；卷軸是夏納(keepClassAppearance)時維持職業外觀，不退套裝圖
var scrollPoly = (player.buffs && player.buffs.poly > 0) ? player.poly : null;
if (scrollPoly && scrollPoly.n) { if (!scrollPoly.keepClassAppearance) name = scrollPoly.n; }
else if (player._setPoly && player._setPoly.n && !player._setPoly.keepClassAppearance) name = player._setPoly.n;
}
if (name && window.__afkBossForms && window.__afkBossForms[name]) { var _bo = document.getElementById('afk-dk-fallback'); if (_bo) _bo.remove(); return; }
if (name) {
folder = DK_FALLBACK[name] || EXTRA_IMG[name] ||
(typeof MORPH_BATTLE_ALIAS !== 'undefined' && MORPH_BATTLE_ALIAS[name]) || name;
}
var bv = document.getElementById('battle-view');
var old = document.getElementById('afk-dk-fallback');
if (!folder || !bv || bv.classList.contains('hidden')) { if (old) old.remove(); return; }
var sp = bv.querySelector('#player-morph-sprite');
var bd = sp && sp.querySelector('img.pm-body');
var blocked = false;
try { blocked = localStorage.getItem('afk_ps_noanim') === '1'; } catch (e) {}
try { if (typeof state !== 'undefined' && state && state.ff && !state.ffSmall) blocked = true; } catch (e) {}
var bodyOk = false;
try {
var br = bd && bd.getBoundingClientRect(), vr = bv.getBoundingClientRect();
var cs = bd && window.getComputedStyle ? getComputedStyle(bd) : null;
var scs = sp && window.getComputedStyle ? getComputedStyle(sp) : null;
bodyOk = !!(sp && bd && bd.getAttribute('src') && bd.getAttribute('src').indexOf(encodeURIComponent(folder)) >= 0 && bd.complete && bd.naturalWidth > 0 &&   // src 必須是目前應顯示形態（卷軸優先），顯示套裝舊圖也算異常要強制換
br && br.width > 10 && br.height > 10 && vr && br.right > vr.left && br.left < vr.right &&
br.bottom > vr.top && br.top < vr.bottom &&
(!cs || (cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0)) &&
(!scs || (scs.display !== 'none' && scs.visibility !== 'hidden' && Number(scs.opacity) > 0)));
} catch (e) {}
var isDK = !!DK_FALLBACK[name];
if (!blocked && bodyOk) { if (old) old.remove(); return; } // 核心已登記三隻英文資料夾:正常渲染就放行,不干擾揮刀/技能動作
if (isDK) dkSeedCache(folder);
var idleN = 6;
try {
var tree = folder === '變形怪首領' ? 'anim' : 'morphanim';
var ent = (typeof ANIM_MANIFEST !== 'undefined') && ANIM_MANIFEST['assets/' + tree + '/' + folder];
if (ent && ent.idle_) idleN = ent.idle_;
} catch (e) {}
_dkFrame = (_dkFrame + 1) % Math.max(1, idleN);
var src = 'assets/' + tree + '/' + encodeURIComponent(folder) + '/idle_' + _dkFrame + '.png?afkshow=1220';
if (!sp) {
sp = document.createElement('div');
sp.id = 'player-morph-sprite';
bv.appendChild(sp);
}
if (sp.parentElement !== bv) bv.appendChild(sp);
sp.style.display = 'block';
sp.style.visibility = 'visible';
sp.style.opacity = '1';
sp.style.width = '184px';
sp.style.height = '150px';
if (!sp.style.left) sp.style.left = 'calc(45.5% - 92px)';
if (!sp.style.bottom) sp.style.bottom = '2px';
sp.style.zIndex = '29';
if (!bd) {
bd = document.createElement('img');
bd.className = 'pm-body';
bd.alt = ''; bd.draggable = false;
sp.appendChild(bd);
}
bd.onerror = function () { if (bd.getAttribute('src') !== 'assets/morphanim/%E6%AD%BB%E4%BA%A1%E9%A8%8E%E5%A3%AB/idle_0.png?afkshow=1220') bd.src = 'assets/morphanim/%E6%AD%BB%E4%BA%A1%E9%A8%8E%E5%A3%AB/idle_0.png?afkshow=1220'; };
if (bd.getAttribute('src') !== src) bd.src = src;
bd.style.display = 'block';
bd.style.visibility = 'visible';
bd.style.opacity = '1';
if (isDK) { bd.style.width = '184px'; bd.style.height = '150px'; }
else { bd.style.width = ''; bd.style.height = ''; }
if (old) old.remove(); // 不再建獨立保底圖:核心 sprite 已登記三隻英文資料夾,保底圖+核心會跑二隻
} catch (e) {}
}

function init() {
forceClearDisplaySwitches();
if (enabled()) { injectExtraForms(); injectStats(); purgeStaleMorphCache(); dkFallback(); setInterval(dkFallback, 120); }
addNpc();
if (typeof window.getPolyState === 'function' &&!window.getPolyState.__afkPoly) {
var origGet = window.getPolyState;
window.getPolyState = function (isDKSet, isKurtSet) {
var r = origGet.apply(this, arguments);
return (enabled() &&!isDKSet &&!isKurtSet)? maybeRare(r): r;
};
window.getPolyState.__afkPoly = true;
}
if (typeof window.getPolyStateByName === 'function' &&!window.getPolyStateByName.__afkPoly) {
var origByName = window.getPolyStateByName;
window.getPolyStateByName = function (name) {
var r = origByName.apply(this, arguments);
return enabled()? maybeRare(r): r;
};
window.getPolyStateByName.__afkPoly = true;
}
if (typeof window.useItem === 'function' &&!window.useItem.__afkPoly) {
var origUse = window.useItem;
window.useItem = function (u, silent) {
var isPoly = false;
try {
var item = player && player.inv.find(function (i) { return i.uid === u;});
isPoly =!!(item && item.id === 'scroll_poly');
} catch (e) {}
var r = origUse.apply(this, arguments);
if (isPoly && enabled()) afterPolyUse(silent);
return r;
};
window.useItem.__afkPoly = true;
}
if (typeof window.openPolySelect === 'function' &&!window.openPolySelect.__afkPolyIcon) {
var origOpen = window.openPolySelect;
window.openPolySelect = function () {
var r = origOpen.apply(this, arguments);
try {
// 做成圖鑑格子:依等級帶分組、4 格一排、圖示+名稱,全部形態含未開啟
var uid = arguments[0];
function tile(f) {
return '<button type="button" title="Lv' + f.lv + ' ' + f.n + '" onclick="confirmPolySelect(\'' + uid + '\',\'' + f.n + '\')" style="display:inline-flex;width:23%;aspect-ratio:1;margin:1%;padding:2px;align-items:center;justify-content:center;border:1px dashed #7c5a3a;border-radius:10px;background:#2a2320;position:relative;overflow:hidden;cursor:pointer;vertical-align:top">' +
 '<img src="' + formImg(f.n) + '" alt="" style="width:88%;height:88%;object-fit:contain;image-rendering:pixelated;transform:scale(1.9)' + '" onerror="window.__afkPolyImgErr&&window.__afkPolyImgErr(this)">' +
'<span style="position:absolute;bottom:0;left:0;right:0;color:#e2e8f0;font-size:11px;line-height:1.5;background:rgba(2,6,23,.8)">Lv' + f.lv + ' ' + f.n + '</span></button>';
}
var html = '';
if (typeof POLY_TIERS !== 'undefined') POLY_TIERS.slice().reverse().forEach(function (t) {
html += '<div style="padding:.35em 0;border-bottom:1px solid #1e293b"><b>Lv' + t.min + '–' + (t.max > 900 ? '∞' : t.max) + '</b><br>' +
t.forms.slice().sort(function(a,b){return b.lv-a.lv;}).map(tile).join('') + '</div>';
});
if (typeof CONTROL_ONLY_POLY_FORMS !== 'undefined') html += '<div style="padding:.35em 0"><b>戒指限定</b><br>' + CONTROL_ONLY_POLY_FORMS.map(tile).join('') + '</div>';
var list0 = document.getElementById('poly-modal-list');
if (list0 && html) { list0.style.display='block'; list0.innerHTML = html; }
} catch (e) {}
return r;
};
window.openPolySelect.__afkPolyIcon = true;
}
if (typeof window.confirmPolySelect === 'function' &&!window.confirmPolySelect.__afkPoly) {
var origConfirm = window.confirmPolySelect;
window.confirmPolySelect = function (uid, name) {
// 全部形態可指定:等級不足/武器不符/戒指限定也直接套用,不走核心限制
try {
var item = player.inv.find(function (i) { return i.uid === uid; });
var found = typeof findPolyForm === 'function' ? findPolyForm(name) : null;
if (item && found && (player.lv < found.form.lv || !polyFormMatchesEquippedWeapon(found.form))) {
var st = getPolyStateByName(name);
player.poly = st;
player.buffs.poly = DB.items[item.id].dur;
logSys('使用變形卷軸（指定），變身為 <span class="' + st.c + '">' + st.n + '</span>。');
if (typeof consume === 'function') consume(item);
if (typeof calcStats === 'function') calcStats();
if (typeof closePolyModal === 'function') closePolyModal();
var im = document.getElementById('item-modal');
if (im && !im.classList.contains('hidden') && typeof closeModal === 'function') closeModal();
if (typeof updateUI === 'function') updateUI();
if (enabled()) afterPolyUse(false);
return;
}
} catch (e) {}
var r = origConfirm.apply(this, arguments);
if (enabled()) afterPolyUse(false);
return r;
};
window.confirmPolySelect.__afkPoly = true;
}
if (typeof window.calcStats === 'function' &&!window.calcStats.__afkPoly) {
var origCalc = window.calcStats;
window.calcStats = function () {
var r = origCalc.apply(this, arguments);
try {
if (enabled() && player && player.d && player.cls) {
var tiers = completedTiers();
if (tiers > 0) {
player.d.extraDmg = (player.d.extraDmg || 0) + tiers;
player.d.extraHit = (player.d.extraHit || 0) + tiers;
}
var hpPct = tiers;
if (player.buffs && player.buffs.poly > 0 && player.poly && player.poly._afkHpPct) hpPct += player.poly._afkHpPct;
if (hpPct > 0) {
player.mhp = Math.floor(player.mhp * (1 + hpPct / 100));
if (player.hp > player.mhp) player.hp = player.mhp;
}
}
} catch (e) {}
return r;
};
window.calcStats.__afkPoly = true;
}
if (typeof window.getExpGainMult === 'function' &&!window.getExpGainMult.__afkPoly) {
var origExp = window.getExpGainMult;
window.getExpGainMult = function (lv) {
var r = origExp.apply(this, arguments);
return (r > 0 && rareActive())? r * 1.1: r;
};
window.getExpGainMult.__afkPoly = true;
}
if (typeof window.partyDropRate === 'function' &&!window.partyDropRate.__afkPoly) {
var origDrop = window.partyDropRate;
window.partyDropRate = function (rate) {
var r = origDrop.apply(this, arguments);
return rareActive()? Math.min(1, r * 1.1): r;
};
window.partyDropRate.__afkPoly = true;
}
if (typeof window.interactNPC === 'function' &&!window.interactNPC.__afkPoly) {
var origInteract = window.interactNPC;
window.interactNPC = function (npcId, townId) {
var r = origInteract.apply(this, arguments);
try {
if (npcId === 'npc_polydex' && enabled()) {
var el = document.getElementById('interaction-content');
if (el) el.innerHTML = npcHTML();
}
} catch (e) {}
return r;
};
window.interactNPC.__afkPoly = true;
}
try { if (DB.items.scroll_poly) DB.items.scroll_poly.img = 'assets/icons/items/變形卷軸.png'; } catch (e) {}
console.log('[AFK-poly] hooks OK — 變身卷軸大改版，入口席琳神殿薇拉。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
