/* afk-allypoly.js — 傭兵變身清單：隊伍傭兵可選全部139隻變身（同變卷/變戒清單，不受等級/武器限制），到期自動買卷維持同形態 */
(function () {
  'use strict';
  function formsFor(a) {
    // 同變卷/變戒清單：POLY_TIERS 全部139隻，不受傭兵等級/武器限制
    var out = [], seen = {};
    if (typeof POLY_TIERS !== 'undefined') POLY_TIERS.forEach(function (t) { (t.forms || []).forEach(function (f) { if (f && f.n && !seen[f.n]) { seen[f.n] = 1; out.push(f); } }); });
    out.sort(function (x, y) { return (y.lv - x.lv) || ((x.atk || 0) - (y.atk || 0)) || x.n.localeCompare(y.n, 'zh-Hant'); });
    return out;
  }
  window.__afkSetAllyPoly = function (slot, name) {
    var a = (typeof _findAlly === 'function') ? _findAlly(slot) : null;
    if (!a) return;
    if (!a.buffs) a.buffs = {};
    var an = a._allyName || (typeof allyName === 'function' ? allyName(a) : '傭兵');
    if (!name) {
      a.poly = null; a._mercPolyAuto = false; a._mercPolyName = ''; a.buffs.poly = 0;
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
