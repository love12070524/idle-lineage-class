/* ============================================================================
* afk-polydex.js — 變身圖鑑（恢復版）：席琳神殿 NPC 薇拉
* 變過的形態永久解鎖（player.afkPolyDex）；集滿一個等級帶，永久傷害/命中+1、HP+1%。
* 圖鑑格子全部用正面圖；可在薇拉消耗 1 張變形卷軸直接指定變身（不用戒指）。
* 只恢復圖鑑本身，不含已取消的稀有金色變身/新增形態/形態屬性加成。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return true; } // 永久生效，不設開關

/* 正面夾對照表（3.4.20 實圖比對）：未列者＝原夾即正面 */
var FRONT_SFX = {
'人形殭屍': '2', '反王肯恩': '2', '史巴托': '2', '多羅': '2', '妖魔巡守': '2', '小惡魔': '2', '巨人': '2',
'巴列斯': '2', '格利芬': '2', '歐姆民兵': '2', '死亡': '2', '死亡騎士': '2', '炎魔': '2', '獨眼巨人': '2',
'白金騎士': '2', '羅孚妖魔': '2', '賽尼斯': '2', '重裝歐姆': '2', '阿吐巴妖魔': '2', '食屍鬼': '2',
'骷髏': '2', '骷髏弓箭手': '2', '骷髏斧手': '2', '黑暗妖精刺客': '2', '黑暗精靈': '2', '黑暗騎士': '2', '黑騎士': '2',
'巴風特': 'F', '惡魔': 'F', '狼人': 'F', '石頭高崙': 'F', '紙人': 'F', '萊肯': 'F'
};
window.__afkPolyFrontSfx = FRONT_SFX;

function formFolder(name) {
try {
var f = (typeof findPolyForm === 'function') ? findPolyForm(name) : null;
var form = f && f.form;
if (form && form.img) return form.img;
if (typeof MORPH_BATTLE_ALIAS !== 'undefined' && MORPH_BATTLE_ALIAS[name]) return MORPH_BATTLE_ALIAS[name];
} catch (e) {}
return name;
}
var ANIM_FORMS = {'安塔瑞斯':1,'林德拜爾':1,'吉爾塔斯':1,'伊弗利特':1,'冰之女王':1,'傲慢的潔尼斯女王':1,'暗殺軍王史雷佛':1,'魔獸軍王巴蘭卡':1,'法令軍王蕾雅':1,'闇黑君王':1,'血騎士':1,'魂騎士':1,'暗黑火焰戰士':1,'暗黑火焰弓箭手':1,'黑暗復仇者':1,'黑法師':1,'魔族暗殺團':1,'哈汀之影':1,'邪惡的鐮刀死神':1,'不滅的巫妖':1,'不死的木乃伊王':1,'梅杜莎':1,'奇美拉':1,'骨龍':1,'翼龍':1,'白面金毛九尾狐・玉藻':1,'暗黑思克巴女皇':1,'大地荒龍':1,'深淵之主':1,'混沌':1};
function formImg(name) {
// 夏納（維持職業外觀）／真夏納（職業式變身）沒有 morphanim 圖，走 classanim：依玩家 avatar、正面（d5 南向）、unarmed 全職業皆有（3.4.64 修破圖）
try {
var _f = (typeof findPolyForm === 'function') ? findPolyForm(name) : null;
var _form = _f && _f.form;
if (_form && (_form.classMorph || _form.keepClassAppearance)) {
var _av = (typeof player !== 'undefined' && player && player.avatar) || (typeof ATK_AV_BY_CLS !== 'undefined' && typeof player !== 'undefined' && player && ATK_AV_BY_CLS[player.cls]) || '王子';
return 'assets/classanim/' + encodeURIComponent((_form.classMorph ? name : '') + _av + 'd5') + '/unarmed_idle_0.png';
}
} catch (e) {}
if (name === '變形怪首領' || ANIM_FORMS[name]) return 'assets/anim/' + encodeURIComponent(name) + '/idle_0.png';
var folder = formFolder(name);
return 'assets/morphanim/' + encodeURIComponent(folder + (FRONT_SFX[folder] || '')) + '/idle_0.png';
}
window.__afkPolyImgErr = function (img) {
if (!img.dataset.fb) {
img.dataset.fb = '1';
var src = img.src;
// classanim 正面夾 d5 載不到 → 退回基準夾
if (/classanim\/[^/]*d5\/unarmed_idle_0\.png/.test(src)) { img.src = src.replace(/d5\/unarmed_idle_0\.png/, '/unarmed_idle_0.png'); return; }
// 只對有正面夾（FRONT_SFX）的 morphanim 形態退尾綴，避免誤傷 flamedk2 等本身以 2 結尾的資料夾（3.4.64 修）
var m = src.match(/morphanim\/([^/]+)\/idle_0\.png/);
if (m) {
var folder = decodeURIComponent(m[1]);
var sfx = folder.slice(-1);
var base = folder.slice(0, -1);
if ((sfx === '2' || sfx === 'F') && FRONT_SFX[base] === sfx) { img.src = src.replace(encodeURIComponent(folder), encodeURIComponent(base)); return; }
}
img.style.visibility = 'hidden';
return;
}
img.style.visibility = 'hidden';
};

function dex() {
if (!player.afkPolyDex) player.afkPolyDex = {};
return player.afkPolyDex;
}
function completedTiers() {
if (typeof POLY_TIERS === 'undefined' || !player) return 0;
var d = player.afkPolyDex || {};
return POLY_TIERS.filter(function (tier) {
return tier.forms.every(function (f) { return d[f.n]; });
}).length;
}
function recordDex(form) {
if (!form || !form.n || form.controlOnly) return { isNew: false };
var d = dex();
var isNew = !d[form.n];
if (isNew) d[form.n] = { count: 0 };
d[form.n].count++;
return { isNew: isNew };
}
function afterPolyUse() {
try {
if (!player || !player.poly || !(player.buffs.poly > 0)) return;
var r = recordDex(player.poly);
if (r.isNew) logSys('<span class="text-cyan-300">📖 變身圖鑑新解鎖：' + player.poly.n + '</span>');
if (typeof calcStats === 'function') calcStats();
} catch (e) {}
}

function addNpc() {
try {
var town = DB.towns && DB.towns.town_sherine;
if (!town || !Array.isArray(town.npcs)) return;
if (!town.npcs.some(function (n) { return n.id === 'npc_polydex'; })) {
town.npcs.push({ id: 'npc_polydex', n: '薇拉', title: '變身圖鑑', type: 'polydex', d: '幻形師薇拉，記錄你變過的每一種形態。已解鎖的形態可在此消耗變形卷軸直接指定變身。' });
}
if (typeof TOWN_NPC_POS_OVERRIDE !== 'undefined') {
var ov = TOWN_NPC_POS_OVERRIDE.town_sherine || (TOWN_NPC_POS_OVERRIDE.town_sherine = {});
ov.npc_polydex = [68, 88];
}
} catch (e) {}
}

function npcHTML() {
var d = dex();
var total = 0, unlocked = 0;
var sections = '';
if (typeof POLY_TIERS !== 'undefined') {
sections = POLY_TIERS.map(function (tier) {
var got = tier.forms.filter(function (f) { return d[f.n]; }).length;
total += tier.forms.length; unlocked += got;
var tiles = tier.forms.map(function (f) {
var rec = d[f.n];
var img = '<img src="' + formImg(f.n) + '" alt="" style="width:64px;height:64px;object-fit:contain;image-rendering:pixelated;transform:scale(2.4);' +
(rec ? '' : 'filter:grayscale(1) brightness(.45);') + '" onerror="window.__afkPolyImgErr&&window.__afkPolyImgErr(this)">';
return '<button type="button" title="Lv' + f.lv + ' ' + f.n + (rec ? '（已變身 ' + rec.count + ' 次）' : '（未開啟,可直接變身）') + '" onclick="window.__afkPolyDexPick(\'' + f.n + '\')" style="display:inline-flex;width:72px;height:72px;margin:.15em;padding:2px;align-items:center;justify-content:center;position:relative;overflow:hidden;border:1px solid ' + (rec ? '#b45309' : '#334155') + ';border-radius:6px;background:#0f172a">' +
img + '<span class="' + (f.c || '') + '" style="position:absolute;bottom:0;left:0;right:0;' + (f._afkColor ? 'color:' + f._afkColor + ';' : 'color:#e2e8f0;') + 'font-size:10px;background:rgba(2,6,23,.75)">' + f.n + '</span></button>';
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
'<p>📖 <b>' + unlocked + '/' + total + '</b>・🎁 集滿等級帶 <b>' + completedTiers() + '</b>（每帶傷害/命中+1、HP+1%）・📜 <b>' + scrolls + '</b></p>' +
'<p class="text-slate-400">點形態消耗 1 張變形卷軸直接指定變身，變過即永久解鎖。</p>' +
sections + '</div>';
}

window.__afkPolyDexPick = function (name) {
if (!enabled() || !player || player.dead) return;
var item = (player.inv || []).find(function (i) { return i.id === 'scroll_poly' && (i.cnt || 0) > 0; });
if (!item) { logSys('<span class="text-red-400">沒有變形卷軸。</span>'); return; }
if (typeof getPolyStateByName !== 'function') return;
var st = getPolyStateByName(name);
if (!st || st.n !== name) { logSys('<span class="text-red-400">目前武器無法使用此變身。</span>'); return; }
player.poly = st;
player.buffs.poly = (DB.items.scroll_poly && DB.items.scroll_poly.dur) || 1800;
item.cnt -= 1;
if (item.cnt <= 0) player.inv = player.inv.filter(function (i) { return i.uid !== item.uid; });
recordDex(st);
logSys('使用變形卷軸（圖鑑指定），變身為 <span class="' + st.c + '">' + st.n + '</span>。');
if (typeof calcStats === 'function') calcStats();
if (typeof renderTabs === 'function') renderTabs();
if (typeof saveGame === 'function') saveGame();
var el = document.getElementById('interaction-content');
if (el) el.innerHTML = npcHTML();
};

function init() {
addNpc();
if (typeof window.useItem === 'function' && !window.useItem.__afkPolyDex) {
var origUse = window.useItem;
window.useItem = function (u, silent) {
var isPoly = false;
try {
var item = player && player.inv.find(function (i) { return i.uid === u; });
isPoly = !!(item && item.id === 'scroll_poly');
} catch (e) {}
var r = origUse.apply(this, arguments);
if (isPoly && enabled()) afterPolyUse();
return r;
};
window.useItem.__afkPolyDex = true;
}
if (typeof window.confirmPolySelect === 'function' && !window.confirmPolySelect.__afkPolyDex) {
var origConfirm = window.confirmPolySelect;
window.confirmPolySelect = function () {
var r = origConfirm.apply(this, arguments);
if (enabled()) afterPolyUse();
return r;
};
window.confirmPolySelect.__afkPolyDex = true;
}
if (typeof window.calcStats === 'function' && !window.calcStats.__afkPolyDex) {
var origCalc = window.calcStats;
window.calcStats = function () {
var r = origCalc.apply(this, arguments);
try {
if (enabled() && player && player.d && player.cls) {
var tiers = completedTiers();
if (tiers > 0) {
player.d.extraDmg = (player.d.extraDmg || 0) + tiers;
player.d.extraHit = (player.d.extraHit || 0) + tiers;
player.mhp = Math.floor(player.mhp * (1 + tiers / 100));
if (player.hp > player.mhp) player.hp = player.mhp;
}
}
} catch (e) {}
return r;
};
window.calcStats.__afkPolyDex = true;
}
if (typeof window.interactNPC === 'function' && !window.interactNPC.__afkPolyDex) {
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
window.interactNPC.__afkPolyDex = true;
}
console.log('[AFK-polydex] hooks OK — 變身圖鑑，入口席琳神殿薇拉。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
