/* ============================================================================
* afk-sherinedoom.js — 席琳的終焉世界（永久生效，取代已刪除的煉獄）
*
* 在席琳神殿祈禱開啟的最高階席琳模式（需 Lv40，與席琳的世界／瘋狂的
* 席琳世界互斥）。以瘋狂席琳倍率為底再疊加：
* 怪物 HP×8、傷害×4、AC 一般怪−15／頭目−30、MR 額外＋100（合計最高＋300）、
* 命中×2.5、經驗/金錢×15、掉落×8、席琳結晶×5；
* 怪物 10% 機率復活一次（50% 血量）；菁英變異怪額外獲得一項能力；
* 成長武器經驗加倍（隊長與傭兵的成長武器皆適用）。
* ========================================================================== */
(function () {
'use strict';

var REVIVE_RATE = 0.10;
var TRAITS = [
{ key: 'power', n: '巨力', apply: function (m) { if (Array.isArray(m.dmg)) m.dmg[1] = Math.ceil(m.dmg[1] * 1.3); m.db = Math.ceil((m.db || 0) * 1.3);}},
{ key: 'tough', n: '堅韌', apply: function (m) { m.dr = (m.dr || 0) + 5;}},
{ key: 'swift', n: '疾風', apply: function (m) { m.hit = Math.ceil((m.hit || 0) * 1.2);}},
{ key: 'regen', n: '再生', apply: function (m) { m._afkDoomRegen = Math.max(1, Math.floor((m.hp || 100) * 0.01));}}
];

function doomActive() {
return!!(typeof player!== 'undefined' && player && player.afkSherineDoom && player.sherineMad &&!player.classicMode);
}
function wg() { return window.__afkWeaponGrowth || null;}
function isWeapon(it) {
if (!it ||!it.id) return false;
try { var d = DB.items[it.id]; return!!(d && d.type === 'wpn');} catch (e) { return false;}
}
function totalExp(item) {
var g = wg(); if (!g ||!item) return 0;
var lv = g.lv(item), t = g.exp(item);
for (var i = 1; i < lv; i++) t += g.reqExp(i);
return t;
}
function addExpRaw(item, gain) {
var g = wg(); if (!g ||!item || gain <= 0) return 0;
var lv = g.lv(item), exp = g.exp(item) + gain, ups = 0;
while (lv < g.MAX_LV && exp >= g.reqExp(lv)) { exp -= g.reqExp(lv); lv++; ups++;}
if (lv >= g.MAX_LV) exp = 0;
item.wgLv = lv; item.wgExp = exp;
return ups;
}
function allWeapons() {
var list = [];
try {
if (player && player.eq && isWeapon(player.eq.wpn)) list.push({ ally: null, w: player.eq.wpn});
if (player && Array.isArray(player.allies)) player.allies.forEach(function (a) {
if (a && a.eq && isWeapon(a.eq.wpn)) list.push({ ally: a, w: a.eq.wpn});
});
} catch (e) {}
return list;
}
function updateHud() {
var hud = document.getElementById('afk-doom-hud');
if (!hud) {
hud = document.createElement('div');
hud.id = 'afk-doom-hud';
hud.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:60;background:rgba(69,10,10,.92);border:1px solid #b91c1c;color:#fecaca;font-size:11px;font-weight:700;padding:2px 10px;border-radius:999px;pointer-events:none;display:none';
hud.textContent = '席琳的終焉世界';
document.body.appendChild(hud);
}
hud.style.display = doomActive()? 'block': 'none';
document.body.classList.toggle('sherine-doom', doomActive());
}
function refreshPray() {
var div = document.getElementById('interaction-content');
if (div && typeof renderSherinePray === 'function') renderSherinePray(div);
}
window.afkToggleDoom = function () {
if (typeof player === 'undefined' ||!player || (player.lv || 1) < 40) return;
if (player.afkSherineDoom) {
player.afkSherineDoom = false;
player.sherineMad = false;
} else {
player.sherineWorld = false;
player.sherineMad = true;
player.afkSherineDoom = true;
}
if (typeof applySherineTheme === 'function') applySherineTheme();
if (typeof logSys === 'function') logSys(doomActive()? '<span class="c-sherine font-bold">已開啟。</span>': '已關閉。');
if (typeof saveGame === 'function') saveGame();
if (typeof renderMobs === 'function') renderMobs();
updateHud();
refreshPray();
};
function doomSectionHTML() {
var on = doomActive();
var lvOk = (player.lv || 1) >= 40;
return '<div class="bg-red-950/70 border ' + (on? 'border-red-500': 'border-red-900') + ' rounded p-3 text-sm leading-relaxed">' +
'<div class="font-bold mb-1 ' + (on? 'c-sherine': 'text-red-300') + '">席琳的終焉世界：目前 ' + (on? '<span class="text-red-300">開啟</span>': '<span class="text-slate-400">關閉</span>') + '</div>' +
'<div class="text-slate-200 text-xs">終局試煉。怪物 HP×8、傷害×4、AC 降低（一般怪−15、頭目−30）、MR 額外提高（最高＋300）、命中×2.5、經驗/金錢×15，掉落×8；<span class="c-sherine font-bold">席琳結晶掉率為一般席琳的 5 倍</span>。怪物有 10% 機率復活一次，菁英變異怪額外獲得一項能力。<span class="text-amber-300 font-bold">此模式下成長武器經驗加倍</span>（隊長與傭兵的成長武器皆適用）。</div>' +
'</div>' +
'<button class="btn py-3 text-base font-bold ' + (!lvOk? 'bg-slate-600 border-slate-500 opacity-60 cursor-not-allowed': (on? 'bg-slate-700 hover:bg-slate-600 border-slate-500': 'bg-red-950 hover:bg-red-900 border-red-700')) + '"' +
(!lvOk? ' disabled': '') + ' onclick="afkToggleDoom()">' + (!lvOk? '等級不足（需 Lv40）': (on? '祈禱：關閉席琳的終焉世界': '祈禱：開啟席琳的終焉世界')) + '</button>';
}
function grantTrait(m) {
var t = TRAITS[Math.floor(Math.random() * TRAITS.length)];
try { t.apply(m);} catch (e) {}
m._afkDoomTrait = t.key;
m.n = (m._afkOrigName || m.n) + '・' + t.n;
if (typeof logSys === 'function') logSys('<span class="text-red-300 font-bold">終焉之力：' + m.n + ' 獲得了「' + t.n + '」！</span>');
}
function init() {
// 神殿祈禱追加終焉區塊（排在 noinferno 的包裝之後）
if (typeof window.renderSherinePray === 'function' &&!window.renderSherinePray.__afkDoom) {
var origPray = window.renderSherinePray;
window.renderSherinePray = function (div) {
var r = origPray.apply(this, arguments);
try {
if (div) {
var wrap = div.querySelector('.flex.flex-col');
if (wrap) wrap.insertAdjacentHTML('beforeend', doomSectionHTML());
else div.insertAdjacentHTML('beforeend', doomSectionHTML());
}
} catch (e) {}
return r;
};
window.renderSherinePray.__afkDoom = true;
}
// 切換其他席琳模式時清除終焉旗標（互斥）
['toggleSherineWorld', 'toggleSherineMad'].forEach(function (fn) {
if (typeof window[fn] === 'function' &&!window[fn].__afkDoom) {
var orig = window[fn];
window[fn] = function () {
try { if (player) player.afkSherineDoom = false;} catch (e) {}
var r = orig.apply(this, arguments);
updateHud();
return r;
};
window[fn].__afkDoom = true;
}
});
// 怪物強化：瘋狂倍率之上再疊加（HP 5→8、經驗/金錢 10→15、命中 2→2.5、傷害 3→4、AC 再降、MR 再＋100）
if (typeof window.applySherineBuff === 'function' &&!window.applySherineBuff.__afkDoom) {
var origBuff = window.applySherineBuff;
window.applySherineBuff = function (idx) {
var r = origBuff.apply(this, arguments);
try {
var m = mapState.mobs[idx];
if (doomActive() && m && m._sherine &&!m._afkDoom) {
m._afkDoom = true;
m.hp = Math.floor(m.hp * 1.6); m.curHp = m.hp;
m.exp = Math.floor((m.exp || 0) * 1.5);
m.goldMin = Math.floor((m.goldMin || 0) * 1.5);
m.goldMax = Math.floor((m.goldMax || 0) * 1.5);
m.hit = Math.floor((m.hit || 0) * 1.25);
m.ac = (m.ac || 0) - (m.boss? 10: 5);
m.mr = Math.floor((m.mr || 0) + 100);
if (Array.isArray(m.dmg)) m.dmg[1] = Math.ceil(m.dmg[1] * 4 / 3);
m.db = Math.ceil((m.db || 0) * 4 / 3);
}
} catch (e) {}
return r;
};
window.applySherineBuff.__afkDoom = true;
}
// 掉落 5→8（partyDropRate 線性放大 1.6 倍）
if (typeof window.partyDropRate === 'function' &&!window.partyDropRate.__afkDoom) {
var origPdr = window.partyDropRate;
window.partyDropRate = function (rate) {
return origPdr.call(this, doomActive()? rate * 1.6: rate);
};
window.partyDropRate.__afkDoom = true;
}
// 擊殺：10% 復活攔截＋成長武器經驗加倍＋結晶補足至 ×5
if (typeof window.killMob === 'function' &&!window.killMob.__afkDoom) {
var origKill = window.killMob;
window.killMob = function (idx) {
var mob = null;
try { mob = mapState.mobs[idx];} catch (e) {}
if (doomActive() && mob &&!mob._dead &&!mob._afkDoomRevived &&!mob._infernoNoReward && mob.race!== '建築' &&!mob._afkWeeklyBoss && Math.random() < REVIVE_RATE) {
mob._afkDoomRevived = true;
mob.curHp = Math.max(1, Math.ceil((mob.hp || 1) * 0.5));
if (typeof logSys === 'function') logSys('<span class="text-red-300 font-bold">終焉不滅：' + (mob._afkOrigName || mob.n) + ' 復活了！</span>');
if (typeof renderMobs === 'function') renderMobs();
return;
}
var before = doomActive()? allWeapons().map(function (e) { return { ally: e.ally, w: e.w, t: totalExp(e.w)};}): null;
var r = origKill.apply(this, arguments);
try {
if (before && mob && mob._dead) {
before.forEach(function (e) {
var delta = totalExp(e.w) - e.t;
if (delta > 0) {
var ups = addExpRaw(e.w, delta);
if (ups > 0) {
if (e.ally && typeof _allyLevelRecompute === 'function') _allyLevelRecompute(e.ally);
if (!e.ally && typeof calcStats === 'function') calcStats();
if (typeof logSys === 'function') logSys('<span class="text-amber-300 font-bold">⚔ ' + (e.ally? (e.ally.name || '傭兵') + ' 的': '') + '武器成長 Lv.' + wg().lv(e.w) + '！（終焉加倍）</span>');
}
}
});
// 結晶：瘋狂 ×3 經掉落放大後為 ×4.8，補 0.2 倍份額至 ×5
if (mob._sherine &&!mob._infernoNoReward) {
var cr = (mob.boss? 0.0001: 0.00001) * (mob.lv || 1) * 0.2;
if (Math.random() < cr && typeof gainItem === 'function') {
gainItem('sherine_crystal', 1);
if (typeof logSys === 'function') logSys('<span class="c-sherine font-bold">✦✦ 席琳結晶 從 ' + mob.n + ' 的殘骸中浮現！✦✦</span>');
}
}
}
} catch (e) {}
return r;
};
window.killMob.__afkDoom = true;
}
// 席琳神殿排到地圖清單最下面並標注顏色
  if (typeof window.populateMapSelect === 'function' && !window.populateMapSelect.__afkDoom) {
    var origPop = window.populateMapSelect;
    window.populateMapSelect = function () {
      var r = origPop.apply(this, arguments);
      try {
        var sel = document.getElementById('map-select');
        if (sel) {
          // 自家新增地圖標金色
          ['afk_deepsea', 'afk_lava', 'afk_ice', 'afk_storm', 'afk_crypt', 'afk_desert', 'afk_sky'].forEach(function (id) {
            var o = sel.querySelector('option[value="' + id + '"]');
            if (o && !o.disabled) { o.style.color = '#fbbf24'; o.style.fontWeight = '700'; }
          });
          var opt = sel.querySelector('option[value="town_sherine"]');
          if (opt) {
            opt.style.color = '#ff5d8f';
            opt.style.fontWeight = '700';
            sel.appendChild(opt);
          }
        }
      } catch (e) {}
      return r;
    };
    window.populateMapSelect.__afkDoom = true;
  }
  // 菁英額外能力＋再生＋旗標同步
setInterval(function () {
try {
if (typeof player!== 'undefined' && player && player.afkSherineDoom &&!player.sherineMad) player.afkSherineDoom = false;
updateHud();
if (!doomActive() || typeof mapState === 'undefined' ||!mapState.mobs) return;
mapState.mobs.forEach(function (m) {
if (!m || m._dead) return;
if (m._afkElite &&!m._afkDoomTrait) grantTrait(m);
if (m._afkDoomRegen && m.curHp > 0 && m.curHp < m.hp) m.curHp = Math.min(m.hp, m.curHp + m._afkDoomRegen);
});
} catch (e) {}
}, 1000);
updateHud();
console.log('[AFK-sherinedoom] hooks OK — 席琳的終焉世界啟用。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
