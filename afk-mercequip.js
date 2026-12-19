/* afk-mercequip.js — 隊伍傭兵長按換裝（永久生效，無開關）
 * 長按（約 500ms）隊伍頁傭兵卡片或戰鬥畫面傭兵圖 → 跳出裝備替換介面，
 * 直接從隊長背包選裝備穿戴／卸下，不用找傭兵公會 NPC。
 * 重用核心 renderAllyEquipmentManager／allyEquipItem／allyUnequipItem
 * （含職業資格判定、舊裝備退回隊長背包、寫回來源存檔、刷新隊員能力）。
 * 核心原本限定安全區管理；本外掛僅在長按介面操作期間放寬地點限制，
 * 其餘保護（來源角色在其他分頁開啟、存檔身分核對）維持不變。
 * 野外換裝會保留傭兵當前 HP/MP/倒地/異常狀態/buff，避免刷新快照變滿血。
 */
(function () {
'use strict';
var LONG_MS = 500;
var modalSlot = null;      // 目前彈窗顯示的傭兵存檔位（null＝未開）
var bypassTown = false;    // 僅長按介面操作期間放寬安全區限制
var pressTimer = null, pressXY = null, suppressClick = false;

function allyOf(slot) {
  return (typeof player !== 'undefined' && player && player.allies || [])
    .find(function (a) { return a && String(a._slot) === String(slot); }) || null;
}

/* ---------- 彈窗 ---------- */
function ensureModal() {
  var m = document.getElementById('afk-mercequip-modal');
  if (m) return m;
  m = document.createElement('div');
  m.id = 'afk-mercequip-modal';
  m.style.cssText = 'position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.65);padding:12px;box-sizing:border-box;';
  m.innerHTML = '<div style="background:#0f172a;border:1px solid #b45309;border-radius:10px;max-width:560px;width:100%;max-height:88dvh;overflow-y:auto;padding:10px;box-sizing:border-box;">'
    + '<div id="afk-mercequip-body"></div></div>';
  m.addEventListener('pointerdown', function (e) { if (e.target === m) closeModal(); });
  document.body.appendChild(m);
  return m;
}
function closeModal() {
  modalSlot = null;
  var m = document.getElementById('afk-mercequip-modal');
  if (m) m.style.display = 'none';
}
function renderModal(slot) {
  slot = String(slot);
  var m = ensureModal(), body = document.getElementById('afk-mercequip-body');
  modalSlot = slot;
  m.style.display = 'flex';
  bypassTown = true;
  try {
    var ctx = (typeof _allyManagerSource === 'function') ? _allyManagerSource(slot, true) : null;
    if (!ctx) {
      body.innerHTML = '<div class="text-sm text-slate-300 p-2">目前無法管理這名傭兵的裝備（原因見系統日誌）。</div>'
        + '<button onclick="window.__afkMercEquipClose()" class="btn py-1 px-3 text-xs bg-slate-700 border-slate-500 text-slate-100">關閉</button>';
      return;
    }
    renderAllyEquipmentManager(body, slot);
  } finally { bypassTown = false; }
}
window.__afkMercEquipClose = closeModal;
window.__afkMercEquipOpen = renderModal;

/* ---------- 包裝核心函式 ---------- */
function wrapCore() {
  if (typeof window._allyManagerInTown === 'function' && !window._allyManagerInTown.__afkMerc) {
    var origTown = window._allyManagerInTown;
    window._allyManagerInTown = function () { return bypassTown || origTown.apply(this, arguments); };
    window._allyManagerInTown.__afkMerc = true;
  }
  if (typeof window.openAllyEquipmentManager === 'function' && !window.openAllyEquipmentManager.__afkMerc) {
    var origOpen = window.openAllyEquipmentManager;
    window.openAllyEquipmentManager = function (slot) {
      if (modalSlot !== null) { renderModal(slot); return; }
      return origOpen.apply(this, arguments);
    };
    window.openAllyEquipmentManager.__afkMerc = true;
  }
  if (typeof window.closeAllyEquipmentManager === 'function' && !window.closeAllyEquipmentManager.__afkMerc) {
    var origClose = window.closeAllyEquipmentManager;
    window.closeAllyEquipmentManager = function () {
      if (modalSlot !== null) { closeModal(); return; }
      return origClose.apply(this, arguments);
    };
    window.closeAllyEquipmentManager.__afkMerc = true;
  }
  ['allyEquipItem', 'allyUnequipItem'].forEach(function (name) {
    if (typeof window[name] !== 'function' || window[name].__afkMerc) return;
    var orig = window[name];
    window[name] = function (slot) {
      if (modalSlot === null) return orig.apply(this, arguments);
      var before = allyOf(slot), keep = null;
      if (before) keep = {
        curHp: before.curHp, mp: before.mp, downed: !!before._downed,
        reviveCd: before._reviveCd || 0,
        statuses: before.statuses ? JSON.parse(JSON.stringify(before.statuses)) : null,
        buffs: before.buffs ? JSON.parse(JSON.stringify(before.buffs)) : null
      };
      bypassTown = true;
      try { orig.apply(this, arguments); } finally { bypassTown = false; }
      var after = allyOf(slot);
      if (after && keep) {
        after._downed = keep.downed;
        after._reviveCd = keep.reviveCd;
        after.curHp = keep.downed ? 0 : Math.max(1, Math.min(keep.curHp != null ? keep.curHp : after.mhp, after.mhp || 1));
        after.mp = Math.max(0, Math.min(keep.mp != null ? keep.mp : after.mmp, after.mmp || 0));
        if (keep.statuses) after.statuses = keep.statuses;
        if (keep.buffs) after.buffs = keep.buffs;
        try { if (typeof renderSquadPanel === 'function') renderSquadPanel(); } catch (e) {}
        try { if (typeof updateUI === 'function') updateUI(); } catch (e) {}
      }
      if (modalSlot !== null) renderModal(slot);
    };
    window[name].__afkMerc = true;
  });
}

/* ---------- 長按偵測 ---------- */
function tagSprites() {
  try {
    if (typeof _allySpriteStates === 'undefined') return;
    Object.keys(_allySpriteStates).forEach(function (slot) {
      var st = _allySpriteStates[slot];
      if (st && st.el) { st.el.dataset.afkSlot = slot; st.el.title = '長按換裝'; }
    });
  } catch (e) {}
}
function slotFromTarget(t) {
  if (!t || !t.closest) return null;
  if (t.closest('#afk-mercequip-modal')) return null;
  var sp = t.closest('.party-sprite');
  if (sp) { tagSprites(); return sp.dataset.afkSlot || null; }
  var card = t.closest('#squad-tab-team > div');
  if (card) {
    if (t.closest('button,select,input,a')) return null;
    var el = card.querySelector('[id^="squad-hp-"],[id^="squad-rez-"]');
    if (el) return el.id.replace(/^squad-(hp|rez)-/, '');
  }
  return null;
}
function cancelPress() {
  if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
  pressXY = null;
}
function init() {
  wrapCore();
  setInterval(tagSprites, 800);
  document.addEventListener('pointerdown', function (e) {
    var slot = slotFromTarget(e.target);
    if (!slot || !allyOf(slot)) return;
    cancelPress();
    pressXY = { x: e.clientX, y: e.clientY };
    var el = e.target.closest('.party-sprite, #squad-tab-team > div');
    pressTimer = setTimeout(function () {
      pressTimer = null;
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 600);
      try { if (navigator.vibrate) navigator.vibrate(30); } catch (err) {}
      if (el) { var o = el.style.outline; el.style.outline = '2px solid #f59e0b'; setTimeout(function () { el.style.outline = o; }, 350); }
      renderModal(slot);
    }, LONG_MS);
  }, true);
  document.addEventListener('pointermove', function (e) {
    if (pressTimer && pressXY && Math.hypot(e.clientX - pressXY.x, e.clientY - pressXY.y) > 12) cancelPress();
  }, true);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
    document.addEventListener(ev, cancelPress, true);
  });
  document.addEventListener('click', function (e) {
    if (suppressClick && slotFromTarget(e.target)) { e.preventDefault(); e.stopPropagation(); suppressClick = false; }
  }, true);
  document.addEventListener('contextmenu', function (e) {
    if (slotFromTarget(e.target)) e.preventDefault();
  }, true);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
