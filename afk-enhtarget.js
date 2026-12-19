/* ============================================================================
 * afk-enhtarget.js — 快速強化目標到目前上限＋同名稱一起強化
 *
 * 快速強化目標下拉永久補到目前上限 +20,不設開關:武器/防具/遺物上限 +20、
 * 飾品上限 +10(核心執行時以 enhanceCap 逐件夾擠,飾品選 +20 也只衝到 +10;
 * 遺物仍走遺物專用卷軸,不納入快速強化勾選)。
 * 另保留「同名稱一起強化」:快速強化表頭勾選後勾一件同 id 全勾/全取消;
 * 單件自動強化彈窗勾選後,背包同 id 裝備一起強化到指定值。
 *
 * 掛接:在 index.html 的 </body> 前 <script src="afk-enhtarget.js">。
 * ========================================================================== */
(function () {
  'use strict';

  function init() {
    if (typeof window.buildQuickEnhanceHeader !== 'function' || typeof quickEnh === 'undefined') {
      console.warn('[AFK-enhtarget] 缺少核心函式/狀態(buildQuickEnhanceHeader/quickEnh),同名稱一起強化停用。');
      return;
    }
    try {
      var origHdr = window.buildQuickEnhanceHeader;
      window.buildQuickEnhanceHeader = function (type) {
        var hdr = origHdr.apply(this, arguments);
        try {
          // 目標下拉補到目前上限 +20(核心只給 +1~+12);飾品實際上限 +10 由核心逐件夾擠。
          var sel = hdr.querySelector('#qe-target-' + type);
          if (sel) {
            var cur = Number(quickEnh[type] && quickEnh[type].target) || 6;
            for (var t = 13; t <= 20; t++) {
              if (!sel.querySelector('option[value="' + t + '"]')) {
                var opt = document.createElement('option');
                opt.value = String(t); opt.textContent = '+' + t;
                sel.appendChild(opt);
              }
            }
            sel.value = String(Math.min(20, Math.max(1, cur)));
          }
        } catch (e) {}
        try {
          var lab = document.createElement('label');
          lab.style.cssText = 'display:flex;align-items:center;gap:4px;font-size:12px;color:#cbd5e1;cursor:pointer;white-space:nowrap';
          var cb = document.createElement('input'); cb.type = 'checkbox';
          cb.checked = localStorage.getItem('afk_qe_samename') === '1';
          cb.onchange = function () { localStorage.setItem('afk_qe_samename', cb.checked ? '1' : '0'); };
          lab.appendChild(cb); lab.appendChild(document.createTextNode('同名稱一起強化'));
          hdr.appendChild(lab);
        } catch (e) {}
        return hdr;
      };
      if (typeof window.toggleQuickItem === 'function' && !window.toggleQuickItem.__afkSame) {
        var origTog = window.toggleQuickItem;
        window.toggleQuickItem = function (type, uid) {
          var r = origTog.apply(this, arguments);
          try {
            if (localStorage.getItem('afk_qe_samename') === '1' && typeof player !== 'undefined' && player) {
              var it = (player.inv || []).find(function (x) { return x.uid === uid; });
              if (it) {
                var st = quickEnh[type]; var on2 = !!st.sel[uid];
                (player.inv || []).forEach(function (x) {
                  if (x.id === it.id && x.uid !== uid) { if (on2) st.sel[x.uid] = true; else delete st.sel[x.uid]; }
                });
                if (typeof renderTabs === 'function') renderTabs(true);
              }
            }
          } catch (e) {}
          return r;
        };
        window.toggleQuickItem.__afkSame = true;
      }
    } catch (e) {}
    try {
      var origShow2 = window.showEnhanceOptions;
      if (typeof origShow2 === 'function' && !origShow2.__afkSameName) {
        window.showEnhanceOptions = function () {
          var r = origShow2.apply(this, arguments);
          try {
            // 一鍵強化改成跟上面卷軸/同名稱一樣的整體框框:外框單一全寬框,
            // 按鈕與目標下拉收進框內(下拉以分隔線區隔),不再是兩個分開的藍框。
            var sel = document.getElementById('auto-enh-target');
            var row = sel && sel.parentNode;
            if (row && row.tagName === 'DIV') {
              row.className = 'col-span-2 w-full btn border-slate-600 bg-slate-800 shadow';
              row.style.cssText = 'display:flex;align-items:stretch;gap:0;padding:0;overflow:hidden;box-sizing:border-box';
              var btn = row.querySelector('button');
              if (btn) {
                btn.className = 'flex-1 hover:bg-slate-700 py-3 text-base font-bold text-blue-300';
                btn.style.cssText = 'background:transparent;border:0;cursor:pointer';
              }
              sel.className = 'text-blue-200 font-bold px-2 py-3';
              sel.style.cssText = 'background:rgba(15,23,42,.65);border:0;border-left:1px solid #475569;cursor:pointer;text-align:center';
            }
          } catch (e) {}
          try {
            var actEl = document.getElementById('modal-actions');
            if (actEl && !document.getElementById('afk-same-name-enh')) {
              var lab = document.createElement('label');
              lab.className = 'col-span-2 w-full btn border-slate-600 bg-slate-800 hover:bg-slate-700 py-3 text-base font-bold text-white shadow';
              lab.style.cssText = 'display:flex;align-items:center;gap:10px;justify-content:center;cursor:pointer;box-sizing:border-box';
              lab.innerHTML = '<input type="checkbox" id="afk-same-name-enh" style="width:20px;height:20px;accent-color:#eab308;cursor:pointer" onchange="this.parentNode.style.borderColor=this.checked?\'#eab308\':\'\';this.parentNode.style.color=this.checked?\'#fde047\':\'\'"> 同名稱裝備一起強化到指定值';
              actEl.appendChild(lab);
            }
          } catch (e) {}
          return r;
        };
        window.showEnhanceOptions.__afkSameName = true;
      }
      if (typeof window.executeAutoSafeEnhance === 'function' && !window.executeAutoSafeEnhance.__afkSame) {
        var origAuto = window.executeAutoSafeEnhance;
        window.executeAutoSafeEnhance = function (targetUid, isEq, scrollId, goal) {
          var cb = document.getElementById('afk-same-name-enh');
          var same = cb && cb.checked;
          var target = isEq ? Object.values(player.eq).find(function (e) { return e && e.uid === targetUid; }) : (player.inv || []).find(function (i) { return i.uid === targetUid; });
          var r = origAuto.apply(this, arguments);
          if (same && target && typeof player !== 'undefined' && player) {
            (player.inv || []).filter(function (x) { return x.id === target.id && x.uid !== targetUid; }).forEach(function (x) {
              try { origAuto.call(window, x.uid, false, scrollId, goal); } catch (e) {}
            });
          }
          return r;
        };
        window.executeAutoSafeEnhance.__afkSame = true;
      }
    } catch (e) {}
    console.log('[AFK-enhtarget] hooks OK — 快速強化目標 +1~+20（飾品實際上限 +10）、同名稱一起強化。');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
