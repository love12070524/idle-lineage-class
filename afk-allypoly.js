/* afk-allypoly.js — 傭兵變身清單：隊伍傭兵可選全部141隻變身（同變戒清單：POLY_TIERS 139隻＋戒指限定夏納/真夏納，不受等級/武器限制），到期自動買卷維持同形態 */
(function () {
  'use strict';
  function formsFor(a) {
    // 同變戒清單：POLY_TIERS 全部139隻＋CONTROL_ONLY_POLY_FORMS（夏納/真夏納，不在 POLY_TIERS）＝141隻，不受傭兵等級/武器限制
    var out = [], seen = {};
    if (typeof POLY_TIERS !== 'undefined') POLY_TIERS.forEach(function (t) { (t.forms || []).forEach(function (f) { if (f && f.n && !seen[f.n]) { seen[f.n] = 1; out.push(f); } }); });
    if (typeof CONTROL_ONLY_POLY_FORMS !== 'undefined') CONTROL_ONLY_POLY_FORMS.forEach(function (f) { if (f && f.n && !seen[f.n]) { seen[f.n] = 1; out.push(f); } });
    out.sort(function (x, y) { return (y.lv - x.lv) || ((x.atk || 0) - (y.atk || 0)) || x.n.localeCompare(y.n, 'zh-Hant'); });
    return out;
  }
  window.__afkAllyPolyForms = formsFor;   // 驗證/診斷用：回傳傭兵可選變身清單（應為141隻，含夏納/真夏納）
  // 取消變身的「墓碑」：把選擇同步寫進 player.mercPrefs[enSeed]._mercPolyName（取消=''、指定=形態名）。
  //   只清 ally 本身不夠：解散重招時 buildAlly 會從來源存檔帶回仍生效的卷軸變身並設 _mercPolyAuto=true，
  //   applyMercPrefs 看到 _mercPolyName='' 原本什麼都不做 → 變身復活、到期又自動買卷扣款。
  //   snapshotMercPrefs 解散時會把 ally._mercPolyName（含 ''）抄回 mercPrefs，故墓碑跨解散/重招/存檔都留得住。
  function syncMercPolyPref(a, name) {
    try {
      if (!a || !a.enSeed || typeof player === 'undefined' || !player) return;
      if (!player.mercPrefs || typeof player.mercPrefs !== 'object') player.mercPrefs = {};
      if (!player.mercPrefs[a.enSeed] || typeof player.mercPrefs[a.enSeed] !== 'object') player.mercPrefs[a.enSeed] = {};
      player.mercPrefs[a.enSeed]._mercPolyName = name || '';
    } catch (e) {}
  }
  // applyMercPrefs 後置守衛（不改 js/06）：記憶裡明寫 _mercPolyName=''＝玩家取消過 → 清掉 buildAlly 從來源存檔帶回的變身，不復活、不扣款。
  //   沒有記憶/記憶無此欄（首次招募、舊存檔）→ 不動，來源存檔生效中的變身照原設計維持。
  if (typeof applyMercPrefs === 'function' && !window.applyMercPrefs.__afkAllyPolyOff) {
    var _applyMercPrefs = window.applyMercPrefs;
    window.applyMercPrefs = function (ally) {
      var r = _applyMercPrefs.apply(this, arguments);
      try {
        var pref = (ally && ally.enSeed && typeof player !== 'undefined' && player && player.mercPrefs) ? player.mercPrefs[ally.enSeed] : null;
        if (pref && pref._mercPolyName === '' && (ally.poly || ally._mercPolyAuto || (ally.buffs && ally.buffs.poly > 0))) {
          ally.poly = null; ally._mercPolyAuto = false; ally._mercPolyName = '';
          if (!ally.buffs) ally.buffs = {};
          ally.buffs.poly = 0;
          if (typeof _allyLevelRecompute === 'function') _allyLevelRecompute(ally);   // buildAlly 已用帶回的變身算過衍生值，清掉要重算
        }
      } catch (e) {}
      return r;
    };
    window.applyMercPrefs.__afkAllyPolyOff = true;
  }
  window.__afkSetAllyPoly = function (slot, name) {
    var a = (typeof _findAlly === 'function') ? _findAlly(slot) : null;
    if (!a) return;
    if (!a.buffs) a.buffs = {};
    var an = a._allyName || (typeof allyName === 'function' ? allyName(a) : '傭兵');
    if (!name) {
      a.poly = null; a._mercPolyAuto = false; a._mercPolyName = ''; a.buffs.poly = 0;
      syncMercPolyPref(a, '');   // 墓碑：解散重招不復活來源存檔的變身、不再自動買卷扣款（見上方守衛）
      logSys('協力·' + an + ' 取消變身。');
    } else {
      var def = DB.items && DB.items.scroll_poly;
      var price = def ? ((typeof shopPrice === 'function') ? shopPrice(def.p || 0) : (def.p || 0)) : 0;
      if ((player.gold || 0) < price) {
        logSys('<span class="text-amber-300">金幣不足，購買變形卷軸需要 ' + price.toLocaleString() + ' 金幣。</span>');
        if (typeof updateUI === 'function') updateUI();
        return;
      }
      player.gold -= price;
      a.poly = (typeof getPolyStateByName === 'function') ? getPolyStateByName(name) : { n: name };
      a._mercPolyAuto = true; a._mercPolyName = a.poly.n; a.poly._afkAllyPoly = true;
      syncMercPolyPref(a, a.poly.n);   // 蓋掉先前取消的墓碑，之後解散重招照常還原此形態
      a.buffs.poly = Math.max(1, Math.floor((def && def.dur) || 1800));
      logSys('花費 ' + price.toLocaleString() + ' 金幣購買變形卷軸，協力·' + an + ' 變身為 <span class="' + (a.poly.c || 'text-gray-300') + '">' + a.poly.n + '</span>（到期自動續買）。');
    }
    if (typeof _allyLevelRecompute === 'function') _allyLevelRecompute(a);
    if (typeof saveGame === 'function') saveGame();
    if (typeof updateUI === 'function') updateUI();
  };
  function rowHtml(a, slot) {
    var cur = (a.poly && a.poly.n) || '';
    var opts = '<option value=""' + (cur ? '' : ' selected') + '>不變身</option>';
    formsFor(a).forEach(function (f) {
      opts += '<option value="' + f.n + '"' + (f.n === cur ? ' selected' : '') + '>Lv' + f.lv + ' ' + f.n + '</option>';
    });
    return '<div class="afk-allypoly-row flex items-center gap-1 text-xs"><span class="text-amber-400 font-bold shrink-0" style="width:3rem;">變身</span>' +
      '<select class="flex-1 min-w-0 bg-slate-900 border border-slate-600 text-amber-300 px-1 py-1 rounded text-xs outline-none" onchange="__afkSetAllyPoly(\'' + slot + '\', this.value)">' + opts + '</select></div>';
  }
  function inject() {
    var sels = document.querySelectorAll('select[onchange^="setAllyAtkSkill"]');
    sels.forEach(function (sel) {
      var m = /setAllyAtkSkill\('([^']+)'/.exec(sel.getAttribute('onchange') || '');
      if (!m) return;
      var slot = m[1];
      var a = (typeof _findAlly === 'function') ? _findAlly(slot) : null;
      if (!a) return;
      var row = sel.closest('div');
      var block = row && row.parentNode;
      if (!block || block.querySelector('.afk-allypoly-row')) return;
      var conv = block.querySelector('select[onchange^="setAllyConvertSkill"]');
      var anchor = conv ? conv.closest('div') : row;
      var wrap = document.createElement('div');
      wrap.innerHTML = rowHtml(a, slot);
      anchor.parentNode.insertBefore(wrap.firstChild, anchor.nextSibling);
    });
  }
  function init() {
    setInterval(inject, 800);
    console.log('[AFK-allypoly] hooks OK — 傭兵變身設定已啟用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
