/* afk-battlefx.js — 戰鬥表現：傷害數字彈跳/命中閃白/螢幕震動/擊殺粒子/連擊計數/頭目討伐橫幅 */
(function () {
  'use strict';
  var TAG = '[AFK-battlefx]';
  var combo = 0, comboTimer = null;
  function shake() {
    var bv = document.getElementById('battle-view');
    if (!bv) return;
    bv.style.transition = 'transform .05s';
    bv.style.transform = 'translate(3px,-2px)';
    setTimeout(function () { bv.style.transform = 'translate(-3px,2px)'; }, 50);
    setTimeout(function () { bv.style.transform = ''; }, 110);
  }
  function banner(text) {
    var d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:50%;top:30%;transform:translate(-50%,-50%) scale(1.4);z-index:100004;color:#ffe27a;font-size:42px;font-weight:900;text-shadow:0 0 24px #f5c542,0 3px 3px #000;pointer-events:none;transition:all .5s;opacity:1';
    d.textContent = text;
    document.body.appendChild(d);
    requestAnimationFrame(function () { d.style.transform = 'translate(-50%,-50%) scale(1)'; });
    setTimeout(function () { d.style.opacity = '0'; }, 1400);
    setTimeout(function () { d.remove(); }, 2000);
  }
  function particles() {
    var bv = document.getElementById('battle-view');
    if (!bv) return;
    var r = bv.getBoundingClientRect();
    for (var i = 0; i < 14; i++) {
      var p = document.createElement('div');
      var x = r.left + r.width / 2, y = r.top + r.height / 2;
      p.style.cssText = 'position:fixed;left:' + x + 'px;top:' + y + 'px;width:7px;height:7px;border-radius:50%;background:#f5c542;z-index:100003;pointer-events:none;transition:all .7s ease-out';
      document.body.appendChild(p);
      (function (el) {
        requestAnimationFrame(function () {
          el.style.transform = 'translate(' + (Math.random() * 220 - 110) + 'px,' + (Math.random() * -160 - 20) + 'px)';
          el.style.opacity = '0';
        });
        setTimeout(function () { el.remove(); }, 750);
      })(p);
    }
  }
  function showCombo() {
    var el = document.getElementById('afk-combo');
    if (!el) {
      el = document.createElement('div');
      el.id = 'afk-combo';
      el.style.cssText = 'position:fixed;right:16px;top:22%;z-index:100003;color:#ff9500;font-weight:900;text-shadow:0 0 14px #ff6a00,0 2px 2px #000;pointer-events:none;text-align:center';
      document.body.appendChild(el);
    }
    el.style.fontSize = Math.min(44, 20 + combo) + 'px';
    el.innerHTML = combo + '<div style="font-size:14px">COMBO</div>';
    el.style.display = combo >= 5 ? 'block' : 'none';
  }
  function init() {
    var s = document.createElement('style');
    s.id = 'afk-battlefx-style';
    s.textContent =
      '@keyframes afkDmgPop{0%{transform:scale(1.7)}40%{transform:scale(1)}100%{transform:scale(1) translateY(-26px);opacity:0}}' +
      '.vfx-dmg{animation:afkDmgPop .9s ease-out !important;text-shadow:0 0 8px currentColor,0 2px 2px #000 !important;font-weight:900 !important}' +
      '.vfx-crit,.vfx-critical{font-size:38px !important}' +
      '@keyframes afkHitFlash{0%{filter:brightness(2.4)}100%{filter:brightness(1)}}' +
      '#battle-view .mob-img-wrap img:not(.mob-anim-shadow):not(.mob-anim-weapon):not(.mob-anim-weapon2):not(.npc-clan-castle-crown){animation:afkHitFlash .18s ease-out}';
    document.head.appendChild(s);
    if (typeof window.killMob === 'function' && !window.killMob.__afkBattleFx) {
      var origKill = window.killMob;
      window.killMob = function (idx) {
        var mob = null;
        try { mob = (typeof mobs !== 'undefined' && mobs[idx]) || null; } catch (e) {}
        var r = origKill.apply(this, arguments);
        try {
          combo += 1;
          showCombo();
          clearTimeout(comboTimer);
          comboTimer = setTimeout(function () { combo = 0; showCombo(); }, 4000);
          particles();
          if (mob && mob.boss) { banner('👑 頭目討伐！'); shake(); }
          else if (combo % 25 === 0) shake();
        } catch (e) {}
        return r;
      };
      window.killMob.__afkBattleFx = true;
    }
    console.log(TAG + ' hooks OK — 戰鬥表現特效已啟用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
