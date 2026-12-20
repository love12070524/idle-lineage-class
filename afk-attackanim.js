/* afk-attackanim.js — 攻擊型態動畫：角色揮砍弧光/怪物撲擊/受擊後退（無開關）
 * 角色與傭兵定點站位（小帆 2026-12-20 指定）：不再走來走去，站位由核心
 * _partySpritePos 固定位置決定；本檔只保留弧光與怪物受擊/撲擊效果。
 * 抬手揮刀/施法動作：核心 attack/skill 幀動畫照常播放；另補兩件事確保動作看得見——
 * ① 核心 sprite ticker 只有 8fps，攻速快時每幀 45ms，抬手那幀常被跳過（實測高攻速下
 *    多數攻擊只閃 2 幀），故本檔以 30ms 間隔補呼叫核心 apply 逐幀取樣，並把每幀下限
 *    拉到 65ms，讓抬手幀每次攻擊都出現。
 * ② 每次攻擊/施法開始時，角色與傭兵在原地做一次揮砍/施法前傾動作（不移動站位），
 *    就算某形態缺攻擊幀也看得出有出手。
 * ③ 受擊保護（3.4.16 補）：狩獵時玩家頻繁受擊，核心 hurt 權重高於 attack，會在抬手幀
 *    出現前就打斷揮砍（實測受擊間隔 150ms 時攻擊幀全滅）；攻擊/施法開始後 420ms 內
 *    的受擊先擋下，讓揮砍先抬手完成，出手動作改由 trigger 當下直接觸發（不靠狀態輪詢）。 */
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
  /* 揮砍弧光跟著攻擊觸發：打在攻擊者當前目標身上（取代舊版隨機怪物弧光） */
  function slashAt(actor) {
    try {
      var bv = document.getElementById('battle-view');
      if (!bv || bv.offsetParent === null) return;
      var r = null;
      if (actor && actor._faceTgtUid != null && typeof _vfxSlotRect === 'function') r = _vfxSlotRect(actor._faceTgtUid);
      if (!r || !r.width) {
        var mobs = bv.querySelectorAll('.mob-img-wrap img:not(.mob-anim-shadow):not(.mob-anim-weapon):not(.mob-anim-weapon2):not(.npc-clan-castle-crown)');
        if (!mobs.length) return;
        r = mobs[0].getBoundingClientRect();
        if (!r.width) return;
      }
      var arc = document.createElement('div');
      arc.style.cssText = 'position:fixed;left:' + (r.left + r.width / 2 - 55) + 'px;top:' + (r.top + r.height / 2 - 55) +
        'px;width:110px;height:110px;border-radius:50%;border:6px solid transparent;border-top-color:#fff7d6;border-right-color:#f5c542;' +
        'z-index:100003;pointer-events:none;transform:rotate(-60deg);opacity:1;transition:all .22s ease-out;filter:drop-shadow(0 0 8px #f5c542)';
      document.body.appendChild(arc);
      requestAnimationFrame(function () {
        arc.style.transform = 'rotate(120deg) scale(1.25)';
        arc.style.opacity = '0';
      });
      setTimeout(function () { arc.remove(); }, 260);
      // 第二道弧光延遲 90ms 補上，讓揮砍軌跡更明顯
      setTimeout(function () {
        try {
          var arc2 = document.createElement('div');
          arc2.style.cssText = 'position:fixed;left:' + (r.left + r.width / 2 - 45) + 'px;top:' + (r.top + r.height / 2 - 45) +
            'px;width:90px;height:90px;border-radius:50%;border:5px solid transparent;border-top-color:#ffffff;border-right-color:#fbbf24;' +
            'z-index:100003;pointer-events:none;transform:rotate(-90deg);opacity:1;transition:all .2s ease-out;filter:drop-shadow(0 0 6px #fbbf24)';
          document.body.appendChild(arc2);
          requestAnimationFrame(function () {
            arc2.style.transform = 'rotate(90deg) scale(1.2)';
            arc2.style.opacity = '0';
          });
          setTimeout(function () { arc2.remove(); }, 240);
        } catch (e) {}
      }, 90);
    } catch (e) {}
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
      { transform: 'translate(0px,-10px) rotate(' + (-9 * dir) + 'deg) scale(.74)', offset: 0.38 },
      { transform: 'translate(' + (8 * dir) + 'px,-2px) rotate(' + (8 * dir) + 'deg) scale(.75)', offset: 0.68 },
      { transform: 'translate(0px,0px) rotate(0deg) scale(.65)', offset: 1 }
    ] : [
      { transform: 'translate(0px,0px) rotate(0deg) scale(.65)', offset: 0 },
      { transform: 'translate(' + (-8 * dir) + 'px,-8px) rotate(' + (-21 * dir) + 'deg) scale(.72)', offset: 0.32 },
      { transform: 'translate(' + (21 * dir) + 'px,4px) rotate(' + (18 * dir) + 'deg) scale(.72)', offset: 0.60 },
      { transform: 'translate(0px,0px) rotate(0deg) scale(.65)', offset: 1 }
    ];
    var dur = kind === 'skill' ? 460 : 420;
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
          var seen = allySeen[slot] || (allySeen[slot] = { act: null, t: 0, actT: 0, actKind: null });
          // 傭兵受擊保護：核心 apply 會直接把 act 改成 hurt，420ms 內先還原成攻擊/施法讓抬手幀播完
          if (st.act === 'hurt' && seen.actT && (Date.now() - seen.actT) < 420 && (seen.actKind === 'attack' || seen.actKind === 'skill')) {
            st.act = seen.actKind;
            st.t = seen.actT;
          }
          if ((st.act === 'attack' || st.act === 'skill') && st.t !== seen.t) {
            seen.t = st.t;
            seen.act = st.act;
            seen.actT = st.t;
            seen.actKind = st.act;
            var ally = allies.find(function (a) { return a && String(a._slot) === slot; }) || null;
            runMotion(st.el, st.act, ally);
          } else if (st.act !== seen.act) {
            seen.act = st.act;
          }
        });
      }
    } catch (e) {}
  }
  /* 朝向守衛（3.4.17）：核心每幀重算朝向，朝向資料夾未探測完成時 apply 直接 return，
   * sprite 凍結在上一幀、只剩轉向（小帆影片實況）。守衛三件事：
   * ① 攻擊/施法進行中鎖定朝向，讓揮砍在同一朝向播完；
   * ② 朝向變更至少間隔 300ms，擋掉目標邊界抖動造成的連續轉向；
   * ③ 新朝向資料夾未探測完成時先不轉向（背景探測，好了再轉），sprite 不凍結。 */
  function installFacingGuard() {
    try {
      if (typeof window._classFacing8 !== 'function' || window._classFacing8.__afkSwing) return;
      var origF = window._classFacing8;
      window._classFacing8 = function (who, el) {
        try {
          var cur = (who && who._faceD != null) ? who._faceD : 2;
          if (typeof player !== 'undefined' && who === player && typeof _pmState !== 'undefined' && _pmState && (_pmState.act === 'attack' || _pmState.act === 'skill')) return cur;
          if (who && who._slot != null && typeof _allySpriteStates !== 'undefined' && _allySpriteStates) {
            var st = _allySpriteStates[String(who._slot)];
            if (st && (st.act === 'attack' || st.act === 'skill')) return cur;
          }
          var cand = origF.apply(this, arguments);
          if (cand === cur) return cand;
          var now = Date.now();
          if (who._afkFaceT && now - who._afkFaceT < 300) { who._faceD = cur; return cur; }
          if (typeof _actorBattleForm === 'function' && typeof _morphBattleCache !== 'undefined') {
            var allyGrp = false;
            if (who && who._slot != null && typeof player !== 'undefined' && player && player.allies) {
              allyGrp = player.allies.findIndex(function (a) { return a === who; }) > 0;
            }
            var form = _actorBattleForm(who, allyGrp);
            if (form) {
              var a = _morphBattleCache[form.key];
              if (a === undefined && typeof _battleSpriteProbe === 'function') _battleSpriteProbe(form);
              if (!a || a === 'probing') { who._faceD = cur; return cur; }
            }
          }
          who._afkFaceT = now;
          return cand;
        } catch (e) {
          try { return origF.apply(this, arguments); } catch (e2) { return (who && who._faceD != null) ? who._faceD : 2; }
        }
      };
      window._classFacing8.__afkSwing = true;
    } catch (e) {}
  }
  /* 預探測全部朝向資料夾：進戰鬥後背景把 8 朝向（變身 3 朝向）都探測完，
   * 之後轉向即時生效、不再凍結。探測走核心 _battleSpriteProbe，圖由 SW 快取。 */
  function warmProbeActor(actor, allyGrp) {
    try {
      if (!actor || typeof _actorBattleForm !== 'function' || typeof _morphBattleCache === 'undefined' || typeof _battleSpriteProbe !== 'function') return;
      var save = actor._faceD;
      var seen = {};
      for (var d = 0; d < 8; d++) {
        actor._faceD = d;
        var form = _actorBattleForm(actor, allyGrp);
        if (!form || seen[form.key]) continue;
        seen[form.key] = 1;
        if (_morphBattleCache[form.key] === undefined) _battleSpriteProbe(form);
      }
      actor._faceD = save;
    } catch (e) {}
  }
  var warmTick = 0;
  function fastFrames() {
    if (document.hidden) return;
    try { if (typeof catchupActive === 'function' && catchupActive()) return; } catch (e) {}
    if (!battleReady()) return;
    try { if (typeof window._playerMorphApply === 'function') window._playerMorphApply(); } catch (e) {}
    try { if (typeof window._allySpritesApply === 'function') window._allySpritesApply(); } catch (e) {}
    pollActions();
    if (++warmTick % 33 === 0) {
      try {
        if (typeof player !== 'undefined' && player) {
          warmProbeActor(player, false);
          (player.allies || []).forEach(function (a, i) { warmProbeActor(a, i > 0); });
        }
      } catch (e) {}
    }
  }
  function installTriggerMotion() {
    try {
      if (typeof window._playerMorphTrigger === 'function' && !window._playerMorphTrigger.__afkSwing) {
        var origP = window._playerMorphTrigger;
        window._playerMorphTrigger = function (k, skId) {
          try {
            // 受擊保護：攻擊/施法開始後 420ms 內的受擊先擋下，讓抬手幀先播出來；
            // 已有排隊中的攻擊（pendAtk）時也擋下受擊重啟，否則 hurt 一直重播、排隊攻擊永遠輪不到
            if (k === 'hurt' && typeof _pmState !== 'undefined' && _pmState && (((_pmState.act === 'attack' || _pmState.act === 'skill') && (Date.now() - _pmState.t) < 420) || _pmState.pendAtk)) return;
            // 重啟守衛（3.4.19）：高攻速/連續施法時核心每次觸發都重啟動畫計時，
            // 揮砍還沒播到抬手幀就被下一刀重啟、永遠只看到起手幀。同動作未播完
            // （攻擊 430ms／施法 550ms 內）不重啟，讓這一刀完整播完抬手→揮下。
            if (typeof _pmState !== 'undefined' && _pmState && _pmState.el && _pmState.act === k && (k === 'attack' || k === 'skill')) {
              var holdMs = k === 'attack' ? 430 : 550;
              if ((Date.now() - _pmState.t) < holdMs) {
                var pl0 = (typeof player !== 'undefined' ? player : null);
                runMotion(_pmState.el, k, pl0);
                if (k === 'attack') slashAt(pl0);
                return;
              }
            }
          } catch (e) {}
          var r = origP.apply(this, arguments);
          try {
            if ((k === 'attack' || k === 'skill') && typeof _pmState !== 'undefined' && _pmState && _pmState.act !== 'death' && _pmState.el) {
              lastPlayerT = _pmState.t;
              lastPlayerAct = k;
              var pl = (typeof player !== 'undefined' ? player : null);
              runMotion(_pmState.el, k, pl);
              if (k === 'attack') slashAt(pl);
            }
          } catch (e) {}
          return r;
        };
        window._playerMorphTrigger.__afkSwing = true;
      }
    } catch (e) {}
    try {
      if (typeof window._allySpriteTrigger === 'function' && !window._allySpriteTrigger.__afkSwing) {
        var origA = window._allySpriteTrigger;
        window._allySpriteTrigger = function (ally, k, skId) {
          try {
            // 重啟守衛（傭兵版）：同動作未播完不重啟，讓揮砍完整播完
            if (ally && ally._slot != null && typeof _allySpriteStates !== 'undefined' && _allySpriteStates) {
              var st0 = _allySpriteStates[String(ally._slot)];
              if (st0 && st0.el && st0.act === k && (k === 'attack' || k === 'skill')) {
                var holdMs0 = k === 'attack' ? 430 : 550;
                if ((Date.now() - st0.t) < holdMs0) {
                  runMotion(st0.el, k, ally);
                  if (k === 'attack') slashAt(ally);
                  return;
                }
              }
            }
          } catch (e) {}
          var r = origA.apply(this, arguments);
          try {
            if ((k === 'attack' || k === 'skill') && ally && ally._slot != null && typeof _allySpriteStates !== 'undefined' && _allySpriteStates) {
              var st = _allySpriteStates[String(ally._slot)];
              if (st && st.el && st.act !== 'death') {
                var seen = allySeen[String(ally._slot)] || (allySeen[String(ally._slot)] = { act: null, t: 0, actT: 0, actKind: null });
                seen.t = st.t;
                seen.act = k;
                seen.actT = st.t;
                seen.actKind = k;
                runMotion(st.el, k, ally);
                if (k === 'attack') slashAt(ally);
              }
            }
          } catch (e) {}
          return r;
        };
        window._allySpriteTrigger.__afkSwing = true;
      }
    } catch (e) {}
  }
  function installFrameFloor() {
    try {
      if (typeof window._atkFrameMs === 'function' && !window._atkFrameMs.__afkSwing) {
        var orig = window._atkFrameMs;
        window._atkFrameMs = function (intervalSec, seqLen) {
          var v = orig.apply(this, arguments);
          return Math.max(80, Math.min(125, v));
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
    // 揮砍弧光已改由攻擊觸發（slashAt），不再隨機出現。
    // 定點站位：角色與傭兵不走動（原走路 interval 已移除）。清掉可能殘留的位移 transform，站位回核心固定位置。
    document.querySelectorAll('#battle-view #player-morph-sprite, #battle-view .party-sprite').forEach(function (sp) {
      sp.style.transform = '';
    });
    // 抬手揮刀/施法動作：逐幀取樣＋每幀下限＋原地出手動作（站位不變）。
    installFrameFloor();
    installTriggerMotion();
    installFacingGuard();
    setInterval(fastFrames, 30);
    setInterval(mobLunge, 1700);
    console.log(TAG + ' hooks OK — 攻擊型態動畫已啟用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
