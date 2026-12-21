/* ============================================================================
 * afk-wgmerc.js — 傭兵成長武器（永久生效）
 *
 * 武器成長原本只有隊長主手武器會累積經驗、吃成長加成。本外掛讓傭兵的
 * 主手武器也一起成長：每次擊殺比照隊長（一般怪+1、菁英+10、頭目+50、
 * 世界王+200）累積經驗，升級時重算傭兵屬性並套用成長加成（傷害/命中/
 * 魔傷比照隊長）。等級/經驗存武器欄位 wgLv/wgExp，跟著武器走。
 * ========================================================================== */
(function () {
'use strict';

function wg() { return window.__afkWeaponGrowth || null; }
function isWeapon(it) {
  if (!it || !it.id) return false;
  try { var d = DB.items[it.id]; return !!(d && d.type === 'wpn'); } catch (e) { return false; }
}
function gainFor(mob) {
  if (!mob) return 0;
  if (mob._afkWeeklyBoss || (mob.n && mob.n.indexOf('世界王') === 0)) return 200;
  if (mob._afkElite) return 10;
  if (mob.boss) return 50;
  return 1;
}
function addExp(item, gain) {
  var g = wg(); if (!g || !item || gain <= 0) return 0;
  var lv = g.lv(item), exp = g.exp(item) + gain, ups = 0;
  while (lv < g.MAX_LV && exp >= g.reqExp(lv)) { exp -= g.reqExp(lv); lv++; ups++; }
  if (lv >= g.MAX_LV) exp = 0;
  item.wgLv = lv; item.wgExp = exp;
  return ups;
}
function applyBonus(ally) {
  var g = wg(); if (!g || !ally || !ally.d || !ally.eq) return;
  var w = ally.eq.wpn; if (!isWeapon(w)) return;
  var b = g.bonus(g.lv(w));
  ally.d.extraDmg = (ally.d.extraDmg || 0) + b.dmg;
  ally.d.extraHit = (ally.d.extraHit || 0) + b.hit;
  ally.d.magicDmg = (ally.d.magicDmg || 0) + b.mdmg;
}
function init() {
  if (typeof window.killMob === 'function' && !window.killMob.__afkWgMerc) {
    var origKill = window.killMob;
    window.killMob = function (idx) {
      var mob = null, wasDead = true;
      try { mob = mapState.mobs[idx]; wasDead = !mob || !!mob._dead; } catch (e) {}
      var gain = (!wasDead && mob && !mob._infernoNoReward && mob.race !== '建築') ? gainFor(mob) : 0;
      var r = origKill.apply(this, arguments);
      try {
        if (gain > 0 && mob && mob._dead && typeof player !== 'undefined' && player && Array.isArray(player.allies)) {
          player.allies.forEach(function (a) {
            if (!a || !a.eq || !isWeapon(a.eq.wpn)) return;
            var ups = addExp(a.eq.wpn, gain);
            if (ups > 0) {
              if (typeof _allyLevelRecompute === 'function') _allyLevelRecompute(a);
              if (typeof logSys === 'function') {
                var g = wg();
                logSys('<span class="text-amber-300 font-bold">⚔ ' + (a.name || '傭兵') + ' 的武器成長 Lv.' + g.lv(a.eq.wpn) + '！（傷害+' + g.bonus(g.lv(a.eq.wpn)).dmg + '）</span>');
              }
              if (typeof saveGame === 'function') saveGame();
            }
          });
        }
      } catch (e) {}
      return r;
    };
    window.killMob.__afkWgMerc = true;
  }
  if (typeof window._allyLevelRecompute === 'function' && !window._allyLevelRecompute.__afkWgMerc) {
    var origRec = window._allyLevelRecompute;
    window._allyLevelRecompute = function (ally) {
      var r = origRec.apply(this, arguments);
      try { applyBonus(ally); } catch (e) {}
      return r;
    };
    window._allyLevelRecompute.__afkWgMerc = true;
  }
  if (typeof window.buildAlly === 'function' && !window.buildAlly.__afkWgMerc) {
    var origBuild = window.buildAlly;
    window.buildAlly = function () {
      var r = origBuild.apply(this, arguments);
      try { if (r && r.d) applyBonus(r); } catch (e) {}
      return r;
    };
    window.buildAlly.__afkWgMerc = true;
  }
  // 物品詳情（點開視窗）顯示成長經驗值與趴數
  if (typeof window.openModal === 'function' && !window.openModal.__afkWgMerc) {
    var origModal = window.openModal;
    window.openModal = function (item, isEq, slot) {
      var r = origModal.apply(this, arguments);
      try {
        var g = wg();
        if (g && item && isWeapon(item)) {
          var desc = document.getElementById('modal-item-desc');
          if (desc && !desc.querySelector('.afk-wg-modal')) {
            var lv = g.lv(item), exp = g.exp(item), stage = g.stage(lv), b = g.bonus(lv);
            var req = lv >= g.MAX_LV ? 0 : g.reqExp(lv);
            var pct = lv >= g.MAX_LV ? 100 : Math.min(100, Math.floor(exp * 100 / req));
            var block = document.createElement('div');
            block.className = 'afk-wg-modal';
            block.style.cssText = 'margin:0 0 8px;padding:6px 8px;border:1px solid #475569;border-radius:.35rem;background:rgba(15,23,42,.65);font-size:13px;line-height:1.5';
            block.innerHTML = '<div>⚔ 武器成長 <span class="' + stage.cls + ' font-bold">Lv.' + lv + '</span>' +
              (lv >= g.MAX_LV ? '（滿級・彩虹）' : '（' + stage.name + '色・下一進化 Lv.' + (Math.floor(lv / 5) * 5 + 5) + '）') +
              ' 傷害+' + b.dmg + ' 命中+' + b.hit + ' 魔傷+' + b.mdmg + (b.vamp ? ' 吸血+2%' : '') + '</div>' +
              '<div style="height:8px;border-radius:4px;background:#1e293b;overflow:hidden;margin-top:3px"><div style="height:100%;width:' + pct + '%;background:' + stage.color + '"></div></div>' +
              '<div style="color:#94a3b8">' + (lv >= g.MAX_LV ? '經驗 MAX（100%）' : '經驗 ' + exp.toLocaleString() + ' / ' + req.toLocaleString() + '（' + pct + '%）') + '</div>';
            desc.insertBefore(block, desc.firstChild);
          }
        }
      } catch (e) {}
      return r;
    };
    window.openModal.__afkWgMerc = true;
  }
  console.log('[AFK-wgmerc] hooks OK — 傭兵成長武器啟用。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
