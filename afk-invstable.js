/* ============================================================================
 * afk-invstable.js — 道具欄操作穩定 v2（蘋果手機選東西亂跳修正，永久生效）
 *
 * 亂跳根因（遊戲本體機制疊加，非外掛強碰）：
 * 1) 快速廢品/快速強化每點一下就 renderTabs(true) 整表重建；
 * 2) 打怪撿物觸發「自動整理」重排物品順序；
 * 3) 自動販賣定時重建。
 * 三者讓列表在手指底下重排 → 點到的東西跑掉。
 *
 * v2 修正：
 * - 凍結：道具分頁開著且（快速廢品/快速強化模式中，或 3 秒內有觸控/捲動）時，
 *   所有列表重建一律延後；安靜滿 3 秒、或結束快速模式、或切離分頁才補重建。
 * - 即時回饋：凍結期間點選勾選框，立刻翻轉勾選外觀（勾＋框線），不等重建。
 * - 原地更新：凍結期間每秒只更新數量文字（名稱後綴/角落數字），列的位置不動。
 * - 補重建時以第一個可見物品為錨點還原捲動位置。
 * - 說明小卡：捲動/滑動時隱藏，且不攔截觸控。
 * ========================================================================== */
(function () {
'use strict';

var pointerDown = false;
var lastScrollAt = 0;
var lastTouchAt = 0;
var pending = false;
var flushTimer = null;
var renderedQuick = false;
var QUIET_MS = 3000;

// 道具名稱露出 HTML 標籤修正（核心 escHtml 跳脫了 getItemFullName 的 span；共用倉庫、傭兵裝備管理）：渲染後把跳脫文字還原成 HTML
function fixEscapedNames(host) {
  try {
    (host || document).querySelectorAll('button, div, span').forEach(function (el) {
      if (el.children.length === 0 && el.textContent && el.textContent.indexOf('<span') !== -1) {
        el.innerHTML = el.textContent;
      }
    });
  } catch (e) {}
}
['renderWarehouseNPC', 'renderAllyEquipmentManager'].forEach(function (fn) {
  if (typeof window[fn] === 'function' && !window[fn].__afkFix) {
    var orig = window[fn];
    window[fn] = function (div) {
      var r = orig.apply(this, arguments);
      // 核心 renderWarehouseNPC 在浮動倉庫開啟時會把渲染改道 #warehouse-window-content，
      // 傳入的 div（interaction-content）是空的，修正必須掃實際渲染的那一面
      fixEscapedNames(div || document);
      var floating = document.getElementById('warehouse-window-content');
      if (floating && floating !== div) fixEscapedNames(floating);
      return r;
    };
    window[fn].__afkFix = true;
  }
});

// 固定分類整理（小帆拍板拿掉排序鈕）：排序模式永遠回 category
if (typeof window.inventorySortMode === 'function' && !window.inventorySortMode.__afkFixed) {
  window.inventorySortMode = function () { return 'category'; };
  window.inventorySortMode.__afkFixed = true;
}

function invVisible() {
  var ids = ['tab-weapons', 'tab-armors', 'tab-items', 'tab-equip']; // 裝備分頁也要凍結（真機打怪重建重置捲動）
  for (var i = 0; i < ids.length; i++) {
    var el = document.getElementById(ids[i]);
    if (el && el.offsetParent !== null) return true;
  }
  return false;
}
function quickActive() {
  try {
    if (typeof quickJunk !== 'undefined' && Object.values(quickJunk).some(function (x) { return x.active; })) return true;
    if (typeof quickEnh !== 'undefined' && Object.values(quickEnh).some(function (x) { return x.active; })) return true;
  } catch (e) {}
  return false;
}
function frozen() {
  if (!invVisible()) return false;
  var now = Date.now();
  return pointerDown || quickActive() || (now - lastScrollAt < QUIET_MS) || (now - lastTouchAt < QUIET_MS);
}
function hideTip() {
  try { document.querySelectorAll('.game-tooltip').forEach(function (t) { t.style.display = 'none'; }); } catch (e) {}
}
function scrollerOf(panel) {
  var vp = panel.querySelector('.classic-inventory-viewport');
  if (vp) return vp;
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
      if (r.bottom > vTop + 2) return { vp: vp, uid: items[i].getAttribute('data-tip-uid'), delta: r.top - vTop, scrollTop: vp.scrollTop };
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
        a.vp.scrollTop += (el.getBoundingClientRect().top - vTop) - a.delta;
        return;
      }
    }
    a.vp.scrollTop = a.scrollTop;
  } catch (e) {}
}
function doRender(orig, thisArg, args) {
  var anchors = [];
  ['tab-weapons', 'tab-armors', 'tab-items', 'tab-equip'].forEach(function (id) {
    var p = document.getElementById(id);
    if (p) { var a = anchorOf(p); if (a) anchors.push(a); }
  });
  var sheet = document.getElementById('col-right');
  var sheetTop = sheet ? sheet.scrollTop : 0;
  var r = orig.apply(thisArg, args);
  anchors.forEach(restoreAnchor);
  if (sheet && sheet.scrollTop !== sheetTop) sheet.scrollTop = sheetTop; // pipi sheet 實際捲動容器
  return r;
}
function scheduleFlush(orig) {
  if (flushTimer) return;
  flushTimer = setTimeout(function () {
    flushTimer = null;
    if (!pending) return;
    if (frozen()) { scheduleFlush(orig); return; }
    pending = false;
    try { renderedQuick = quickActive(); doRender(orig, window, []); } catch (e) {}
  }, 300);
}
// 凍結期間原地更新數量（不動列的位置）
function refreshCounts() {
  if (!pending || !invVisible()) return;
  try {
    if (typeof player === 'undefined' || !player || !player.inv) return;
    var byUid = {};
    player.inv.forEach(function (it) { byUid[String(it.uid)] = it; });
    document.querySelectorAll('#tab-weapons .list-item, #tab-armors .list-item, #tab-items .list-item, #tab-equip .list-item').forEach(function (el) {
      var it = byUid[String(el.getAttribute('data-tip-uid'))];
      if (!it) return;
      var nameSpan = el.querySelector('.classic-name-box > span');
      if (nameSpan && typeof getItemFullName === 'function') {
        // getItemFullName 回傳 HTML（含詞綴彩色 span），必須用 innerHTML，textContent 會露出標籤文字
        var nm = getItemFullName(it);
        if (nameSpan.innerHTML !== nm) nameSpan.innerHTML = nm;
      }
      var corner = el.querySelector('.classic-icon-corner-value.is-count');
      if (corner && (it.cnt || 1) > 1) corner.textContent = (it.cnt || 1).toLocaleString();
    });
  } catch (e) {}
}

function init() {
  document.addEventListener('pointerdown', function () { pointerDown = true; lastTouchAt = Date.now(); }, true);
  document.addEventListener('pointerup', function () { pointerDown = false; lastTouchAt = Date.now(); }, true);
  document.addEventListener('pointercancel', function () { pointerDown = false; lastTouchAt = Date.now(); }, true);
  document.addEventListener('touchstart', function () { lastTouchAt = Date.now(); }, { passive: true, capture: true });
  document.addEventListener('scroll', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('#tab-weapons,#tab-armors,#tab-items,#tab-equip,#col-right')) { lastScrollAt = Date.now(); hideTip(); }
  }, true);
  document.addEventListener('touchmove', function () { hideTip(); }, { passive: true, capture: true });

  // 快速模式勾選即時回饋：核心的 onclick 會更新勾選狀態並要求重建（被凍結延後），
  // 這裡先把外觀翻過來，使用者立刻看得到自己勾了什麼。
  document.addEventListener('click', function (e) {
    if (!quickActive()) return;
    var row = e.target && e.target.closest ? e.target.closest('#tab-weapons .list-item, #tab-armors .list-item, #tab-items .list-item, #tab-equip .list-item') : null;
    if (!row) return;
    var cb = row.querySelector('input[type="checkbox"]');
    if (!cb) return;
    cb.checked = !cb.checked;
    row.classList.toggle('ring-2', cb.checked);
    if (cb.checked) {
      row.classList.add('ring-amber-500/70');
    } else {
      row.classList.remove('ring-amber-500/70', 'ring-blue-500/70');
    }
  }, true);

  var st = document.createElement('style');
  st.textContent = '.game-tooltip{pointer-events:none !important}' +
    // 排序鈕（↕）縮成右上角小鈕，避免被殼高度拉成長條（小帆 2026-12-22 回報圈起來太大）
    '.classic-sort-wrap{display:none !important}' + // 小帆拍板：拿掉排序鈕，固定分類整理
    '.classic-sort-menu{left:auto !important;right:115% !important;top:0 !important}' +
    '.classic-inventory-scroll{width:30px !important;height:30px !important;right:6px !important}';
  document.head.appendChild(st);

  var wasVisible = false;
  function chromeRefresh() {
    try { if (typeof window.__afkInvFilterRefresh === 'function') window.__afkInvFilterRefresh(); } catch (e) {}
    try { if (typeof window.__afkISearchRefresh === 'function') window.__afkISearchRefresh(); } catch (e) {}
  }

  if (typeof window.renderTabs === 'function' && !window.renderTabs.__afkInvStable) {
    var orig = window.renderTabs;
    window.renderTabs = function () {
      // 快速模式開/關的切換要立刻重建（勾選欄出現/消失），不凍結
      if (quickActive() !== renderedQuick) {
        renderedQuick = quickActive();
        pending = false;
        wasVisible = invVisible();
        return doRender(orig, this, arguments);
      }
      // 分頁剛切入（搜尋框/篩選列要出現）立刻重建，不被凍結擋住
      var vis = invVisible();
      if (vis && !wasVisible) { wasVisible = true; pending = false; return doRender(orig, this, arguments); }
      wasVisible = vis;
      if (frozen()) { pending = true; chromeRefresh(); scheduleFlush(orig); return; }
      pending = false;
      return doRender(orig, this, arguments);
    };
    window.renderTabs.__afkInvStable = true;
  }
  setInterval(refreshCounts, 1000);
  console.log('[AFK-invstable] hooks OK — 道具欄操作穩定 v2 已啟用。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
