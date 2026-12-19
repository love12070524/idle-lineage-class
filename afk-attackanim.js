/* afk-attackanim.js — 攻擊型態動畫：角色揮砍弧光/怪物撲擊/受擊後退（無開關） */
(function () {
  'use strict';
  var TAG = '[AFK-attackanim]';
  function slash() {
    var bv = document.getElementById('battle-view');
    if (!bv || bv.offsetParent === null) return;
    var mobs = bv.querySelectorAll('.mob-img-wrap img:not(.mob-anim-shadow):not(.mob-anim-weapon):not(.mob-anim-weapon2):not(.npc-clan-castle-crown)');
    if (!mobs.length) return;
    var target = mobs[Math.floor(Math.random() * mobs.length)];
    var r = target.getBoundingClientRect();
    if (!r.width) return;
    var arc = document.createElement('div');
    arc.style.cssText = 'position:fixed;left:' + (r.left + r.width / 2 - 45) + 'px;top:' + (r.top + r.height / 2 - 45) +
      'px;width:90px;height:90px;border-radius:50%;border:5px solid transparent;border-top-color:#fff7d6;border-right-color:#f5c542;' +
      'z-index:100003;pointer-events:none;transform:rotate(-60deg);opacity:1;transition:all .22s ease-out;filter:drop-shadow(0 0 8px #f5c542)';
    document.body.appendChild(arc);
    requestAnimationFrame(function () {
      arc.style.transform = 'rotate(120deg) scale(1.25)';
      arc.style.opacity = '0';
    });
    setTimeout(function () { arc.remove(); }, 260);
    /* 怪物受擊後退 */
    target.style.transition = 'transform .12s';
    var prev = target.style.transform;
    target.style.transform = (prev ? prev + ' ' : '') + 'translateX(10px)';
    setTimeout(function () { target.style.transform = prev; }, 130);
  }
  function mobLunge() {
    var bv = document.getElementById('battle-view');
    if (!bv || bv.offsetParent === null) return;
    var mobs = bv.querySelectorAll('.mob-img-wrap img:not(.mob-anim-shadow):not(.mob-anim-weapon):not(.mob-anim-weapon2):not(.npc-clan-castle-crown)');
    if (!mobs.length) return;
    var m = mobs[Math.floor(Math.random() * mobs.length)];
    m.style.transition = 'transform .16s';
    var prev = m.style.transform;
    m.style.transform = (prev ? prev + ' ' : '') + 'translateX(-16px) scale(1.08)';
    setTimeout(function () { m.style.transform = prev; }, 180);
  }
  function init() {
    var s = document.createElement('style');
    s.id = 'afk-attackanim-style';
    s.textContent =
      '#battle-view #player-morph-sprite,#battle-view .party-sprite{transition:transform 2.4s ease-in-out}' +
      '@keyframes afkWalkBob{0%,100%{margin-bottom:0}50%{margin-bottom:4px}}' +
      '#battle-view #player-morph-sprite .pm-body,#battle-view .party-sprite .pm-body{animation:afkWalkBob .45s ease-in-out infinite}';
    document.head.appendChild(s);
    setInterval(slash, 1100);
    setInterval(function () {
      var view = document.getElementById('battle-view');
      if (!view) return;
      var w = view.clientWidth || 360;
      document.querySelectorAll('#battle-view #player-morph-sprite, #battle-view .party-sprite').forEach(function (sp, i) {
        setTimeout(function () {
          var x = Math.round((Math.random() * 0.4 - 0.08) * w);
          var y = Math.round(Math.random() * 30 - 15);
          var prevX = sp.__afkX || 0;
          var flip = x < prevX ? -1 : 1;
          sp.__afkX = x;
          sp.style.transform = 'translate(' + x + 'px,' + y + 'px) scaleX(' + flip + ')';
        }, i * 220);
      });
    }, 1800);
    setInterval(mobLunge, 1700);
    console.log(TAG + ' hooks OK — 攻擊型態動畫已啟用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
