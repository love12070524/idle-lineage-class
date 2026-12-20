/* afk-attackanim.js — 攻擊型態動畫：角色揮砍弧光/怪物撲擊/受擊後退（無開關）
 * 角色與傭兵定點站位（小帆 2026-12-20 指定）：不再走來走去，站位由核心
 * _partySpritePos 固定位置決定；本檔只保留弧光與怪物受擊/撲擊效果。
 * 抬手揮刀/施法動作：核心 attack/skill 幀動畫照常播放；另補兩件事確保動作看得見——
 * ① 核心 sprite ticker 只有 8fps，攻速快時每幀 45ms，抬手那幀常被跳過（實測高攻速下
 *    多數攻擊只閃 2 幀），故本檔以 30ms 間隔補呼叫核心 apply 逐幀取樣，並把每幀下限
 *    拉到 65ms，讓抬手幀每次攻擊都出現。
 * ② 每次攻擊/施法開始時，角色與傭兵在原地做一次揮砍/施法前傾動作（不移動站位），
 *    就算某形態缺攻擊幀也看得出有出手。 */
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
  /* ── 抬手揮刀/施法動作補強 ── */
  function battleReady() {
    var bv = document.getElementById('battle-view');
    return !!(bv && !bv.classList.contains('hidden') && bv.classList.contains('area-fit'));
  }
  function dirToTarget(el, actor) {
    try {
      var er = el.getBoundingClientRect();
      var cx = er.left + er.width / 2;
      var tgt = null;
      if (typeof mapState !== 'undefined' && mapState && mapState.mobs) {
        var alive = mapState.mobs.filter(function (m) { return m && m.curHp > 0 && !m._dead; });
        if (actor && actor._faceTgtUid != null) tgt = alive.find(function (m) { return m.uid === actor._faceTgtUid; }) || null;
        if (!tgt) tgt = alive[0] || null;
      }
      if (tgt && typeof _vfxSlotRect === 'function') {
        var r = _vfxSlotRect(tgt.uid);
        if (r && r.width) return (r.left + r.width / 2) < cx - 4 ? -1 : 1;
      }
    } catch (e) {}
    return 1;
  }
  function runMotion(el, kind, actor) {
    if (!el) return;
    var imgs = [];
    var bd = el.querySelector('img.pm-body');
    var wp = el.querySelector('img.pm-weapon');
    if (bd) imgs.push(bd);
    if (wp) imgs.push(wp);
    if (!imgs.length) return;
    var dir = dirToTarget(el, actor);
    var frames = kind === 'skill' ? [
      { transform: 'translate(0px,0px) rotate(0deg) scale(.65)', offset: 0 },
      { transform: 'translate(0px,-5px) rotate(' + (-3 * dir) + 'deg) scale(.69)', offset: 0.38 },
      { transform: 'translate(0px,-2px) rotate(' + (2 * dir) + 'deg) scale(.70)', offset: 0.68 },
      { transform: 'translate(0px,0px) rotate(0deg) scale(.65)', offset: 1 }
    ] : [
      { transform: 'translate(0px,0px) rotate(0deg) scale(.65)', offset: 0 },
      { transform: 'translate(' + (-2 * dir) + 'px,-3px) rotate(' + (-7 * dir) + 'deg) scale(.67)', offset: 0.34 },
      { transform: 'translate(' + (7 * dir) + 'px,1px) rotate(' + (6 * dir) + 'deg) scale(.67)', offset: 0.62 },
      { transform: 'translate(0px,0px) rotate(0deg) scale(.65)', offset: 1 }
    ];
    var dur = kind === 'skill' ? 360 : 300;
    imgs.forEach(function (im) {
      try { if (im.getAnimations) im.getAnimations().forEach(function (a) { try { a.cancel(); } catch (e) {} }); } catch (e) {}
      if (im.animate) {
        try { im.animate(frames, { duration: dur, easing: 'ease-out', fill: 'none' }); return; } catch (e) {}
      }
      im.style.transform = frames[1].transform;
      setTimeout(function () { im.style.transform = ''; }, dur);
    });
  }
  var lastPlayerAct = null, lastPlayerT = 0;
  var allySeen = {};
  function pollActions() {
    try {
      if (typeof _pmState !== 'undefined' && _pmState && _pmState.el) {
        if ((_pmState.act === 'attack' || _pmState.act === 'skill') && _pmState.t !== lastPlayerT) {
          lastPlayerT = _pmState.t;
          lastPlayerAct = _pmState.act;
          runMotion(_pmState.el, _pmState.act, (typeof player !== 'undefined' ? player : null));
        } else if (_pmState.act !== lastPlayerAct) {
          lastPlayerAct = _pmState.act;
        }
      }
    } catch (e) {}
    try {
      if (typeof _allySpriteStates !== 'undefined' && _allySpriteStates) {
        var allies = (typeof player !== 'undefined' && player && player.allies) || [];
        Object.keys(_allySpriteStates).forEach(function (slot) {
          var st = _allySpriteStates[slot];
          if (!st || !st.el) return;
          var seen = allySeen[slot] || (allySeen[slot] = { act: null, t: 0 });
          if ((st.act === 'attack' || st.act === 'skill') && st.t !== seen.t) {
            seen.t = st.t;
            seen.act = st.act;
            var ally = allies.find(function (a) { return a && String(a._slot) === slot; }) || null;
            runMotion(st.el, st.act, ally);
          } else if (st.act !== seen.act) {
            seen.act = st.act;
          }
        });
      }
    } catch (e) {}
  }
  function fastFrames() {
    if (document.hidden) return;
    try { if (typeof catchupActive === 'function' && catchupActive()) return; } catch (e) {}
    if (!battleReady()) return;
    try { if (typeof window._playerMorphApply === 'function') window._playerMorphApply(); } catch (e) {}
    try { if (typeof window._allySpritesApply === 'function') window._allySpritesApply(); } catch (e) {}
    pollActions();
  }
  function installFrameFloor() {
    try {
      if (typeof window._atkFrameMs === 'function' && !window._atkFrameMs.__afkSwing) {
        var orig = window._atkFrameMs;
        window._atkFrameMs = function (intervalSec, seqLen) {
          var v = orig.apply(this, arguments);
          return Math.max(65, Math.min(125, v));
        };
        window._atkFrameMs.__afkSwing = true;
      }
    } catch (e) {}
  }
  function init() {
    var s = document.createElement('style');
    s.id = 'afk-attackanim-style';
    s.textContent =
      '#battle-view #player-morph-sprite,#battle-view .party-sprite{transition:none}' +
      '#battle-view #player-morph-sprite img,#battle-view .party-sprite img{transform:scale(.65);transform-origin:bottom center}';
    document.head.appendChild(s);
    setInterval(slash, 1100);
    // 定點站位：角色與傭兵不走動（原走路 interval 已移除）。清掉可能殘留的位移 transform，站位回核心固定位置。
    document.querySelectorAll('#battle-view #player-morph-sprite, #battle-view .party-sprite').forEach(function (sp) {
      sp.style.transform = '';
    });
    // 抬手揮刀/施法動作：逐幀取樣＋每幀下限＋原地出手動作（站位不變）。
    installFrameFloor();
    setInterval(fastFrames, 30);
    setInterval(mobLunge, 1700);
    console.log(TAG + ' hooks OK — 攻擊型態動畫已啟用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
