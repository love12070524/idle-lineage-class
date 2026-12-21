/* ============================================================================
 * afk-invstable.js — 道具欄操作穩定（蘋果手機選東西亂跳修正，永久生效）
 *
 * 問題：戰鬥中自動撿物/自動販賣會重建道具列表；手指滑動（慣性捲動）或點選
 * 勾選時重建，列表位置跳動、點到的東西跑掉；說明小卡（tooltip）在觸控時
 * 會卡在畫面上擋住列表。
 * 修正：
 * 1) 手指按著、慣性捲動中、或剛放開 0.7 秒內，延後列表重建（最多延 2.5 秒）。
 * 2) 重建前後以「第一個可見物品」為錨點還原捲動位置，物品重排也不跳。
 * 3) 觸控裝置：列表捲動或點別處時隱藏說明小卡，小卡不攔截觸控。
 * ========================================================================== */
(function () {
'use strict';

var pointerDown = false;
var lastScrollAt = 0;
var lastTouchAt = 0;
var pendingSince = 0;
var flushTimer = null;

function invVisible() {
  var ids = ['tab-weapons', 'tab-armors', 'tab-items'];
  for (var i = 0; i < ids.length; i++) {
    var el = document.getElementById(ids[i]);
    if (el && el.offsetParent !== null) return true;
  }
  return false;
}
function busy() {
  var now = Date.now();
  return pointerDown || (now - lastScrollAt < 700) || (now - lastTouchAt < 350);
}
function hideTip() {
  try {
    document.querySelectorAll('.game-tooltip').forEach(function (t) { t.style.display = 'none'; });
  } catch (e) {}
}
function scrollerOf(panel) {
  var vp = panel.querySelector('.classic-inventory-viewport');
  if (vp) return vp;
  // 列表模式（非經典格子皮膚）：找面板內可捲動的容器
  var cands = [panel].concat(Array.from(panel.querySelectorAll('div')));
  for (var i = 0; i < cands.length; i++) {
    var c = cands[i];
    if (c.scrollHeight > c.clientHeight + 4 && c.querySelector('.list-item')) return c;
  }
  return panel.querySelector('.list-item') ? panel : null;
}
function anchorOf(panel) {
  try {
    var vp = scrollerOf(panel);
    if (!vp) return null;
    var vTop = vp.getBoundingClientRect().top;
    var items = vp.querySelectorAll('.list-item');
    for (var i = 0; i < items.length; i++) {
      var r = items[i].getBoundingClientRect();
      if (r.bottom > vTop + 2) {
        return { vp: vp, uid: items[i].getAttribute('data-tip-uid'), delta: r.top - vTop, scrollTop: vp.scrollTop };
      }
    }
    return { vp: vp, uid: null, delta: 0, scrollTop: vp.scrollTop };
  } catch (e) { return null; }
}
function restoreAnchor(a) {
  if (!a || !a.vp || !a.vp.isConnected) return;
  try {
    if (a.uid) {
      var el = a.vp.querySelector('.list-item[data-tip-uid="' + a.uid + '"]');
      if (el) {
        var vTop = a.vp.getBoundingClientRect().top;
        var r = el.getBoundingClientRect();
        a.vp.scrollTop += (r.top - vTop) - a.delta;
        return;
      }
    }
    a.vp.scrollTop = a.scrollTop;
  } catch (e) {}
}
function doRender(orig, thisArg, args) {
  var anchors = [];
  ['tab-weapons', 'tab-armors', 'tab-items'].forEach(function (id) {
    var p = document.getElementById(id);
    if (p) { var a = anchorOf(p); if (a) anchors.push(a); }
  });
  var r = orig.apply(thisArg, args);
  anchors.forEach(restoreAnchor);
  return r;
}
function scheduleFlush(orig) {
  if (flushTimer) return;
  flushTimer = setTimeout(function () {
    flushTimer = null;
    if (!invVisible()) { pendingSince = 0; return; }
    if (busy() && Date.now() - pendingSince < 2500) { scheduleFlush(orig); return; }
    pendingSince = 0;
    try { doRender(orig, window, []); } catch (e) {}
  }, 160);
}

function init() {
  document.addEventListener('pointerdown', function () { pointerDown = true; lastTouchAt = Date.now(); }, true);
  document.addEventListener('pointerup', function () { pointerDown = false; lastTouchAt = Date.now(); }, true);
  document.addEventListener('pointercancel', function () { pointerDown = false; lastTouchAt = Date.now(); }, true);
  document.addEventListener('touchstart', function () { lastTouchAt = Date.now(); }, { passive: true, capture: true });
  document.addEventListener('scroll', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('#tab-weapons,#tab-armors,#tab-items')) {
      lastScrollAt = Date.now();
      hideTip();
    }
  }, true);
  document.addEventListener('touchmove', function () { hideTip(); }, { passive: true, capture: true });

  // 說明小卡不攔截觸控
  var st = document.createElement('style');
  st.textContent = '.game-tooltip{pointer-events:none !important}';
  document.head.appendChild(st);

  if (typeof window.renderTabs === 'function' && !window.renderTabs.__afkInvStable) {
    var orig = window.renderTabs;
    window.renderTabs = function () {
      if (invVisible() && busy()) {
        if (!pendingSince) pendingSince = Date.now();
        scheduleFlush(orig);
        return;
      }
      pendingSince = 0;
      return doRender(orig, this, arguments);
    };
    window.renderTabs.__afkInvStable = true;
  }
  console.log('[AFK-invstable] hooks OK — 道具欄操作穩定已啟用。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
