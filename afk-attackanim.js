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
      '#battle-view #player-morph-sprite,#battle-view .party-sprite{transition:none}' +
      '#battle-view #player-morph-sprite img,#battle-view .party-sprite img{transform:scale(.65);transform-origin:bottom center}';
    document.head.appendChild(s);
    setInterval(slash, 1100);
    // 走路:一步一步往目標走(不滑行、不小跳)
    setInterval(function () {
      var view = document.getElementById('battle-view');
      if (!view) return;
      var w = view.clientWidth || 360;
      document.querySelectorAll('#battle-view #player-morph-sprite, #battle-view .party-sprite').forEach(function (sp) {
        if (sp.__afkTX === undefined || Math.abs((sp.__afkTX || 0) - (sp.__afkX || 0)) < 4) {
          sp.__afkTX = Math.round((Math.random() * 0.4 - 0.08) * w);
          sp.__afkTY = Math.round(Math.random() * 70 - 35);
        }
        var x = sp.__afkX || 0, y = sp.__afkY || 0;
        var dx = sp.__afkTX - x, dy = (sp.__afkTY || 0) - y;
        var step = 5;
        x += Math.max(-step, Math.min(step, dx));
        y += Math.max(-2, Math.min(2, dy));
        sp.__afkX = x; sp.__afkY = y;
        var flip = dx < 0 ? -1 : 1;
        var sc = 1 + y / 350;
        sp.style.transform = 'translate(' + x + 'px,' + y + 'px) scaleX(' + flip + ') scale(' + sc.toFixed(3) + ')';
      });
    }, 160);
    setInterval(mobLunge, 1700);
    console.log(TAG + ' hooks OK — 攻擊型態動畫已啟用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
