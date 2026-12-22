/* afk-relicanc.js — 所有遺物可賦予
 * 現況補齊：afk-ancscroll 使用卷軸時只列裝備中裝備，背包遺物選不到。
 * 本外掛接管賦予卷軸選單：裝備中武器/防具/飾品 + 背包所有可裝備遺物
 * （武器/防具/飾品型；etc 型遺物不可裝備、不套詞綴）。
 * 成功率維持線上現行 15%（小帆 2026-12-22 拍板，原 7%），失敗僅消耗卷軸。
 * 成功六屬性等機率隨機其一，遠古系與祝福/詛咒各自覆蓋同家族。
 * 背包遺物若堆疊 cnt>1，成功時拆出 1 件賦予，不影響同疊其他件。
 * 永久生效、不設開關；不手改核心。
 */
(function () {
  'use strict';
  var SCROLL_ID = 'scroll_anc_weapon';
  var SUCCESS_RATE = 0.15;
  var POOL = [
    { family: 'anc', value: true, label: '遠古' },
    { family: 'anc', value: 'primordial', label: '太初' },
    { family: 'anc', value: 'eternal', label: '永恆' },
    { family: 'anc', value: 'immortal', label: '不朽' },
    { family: 'bless', value: true, label: '祝福' },
    { family: 'bless', value: 'cursed', label: '詛咒' }
  ];
  var EFFECT = {
    wpn: { '遠古':'傷害+2、魔法傷害+1', '太初':'魔法傷害+2', '永恆':'傷害+4', '不朽':'命中+4', '祝福':'傷害+1、命中+1、額外魔法點數+2', '詛咒':'傷害-1、命中-1、額外魔法點數-2' },
    arm: { '遠古':'傷害減免+2', '太初':'魔防+4', '永恆':'AC-2', '不朽':'迴避+2', '祝福':'AC-1、傷害減免+1', '詛咒':'AC+1、傷害減免-1' },
    acc: { '遠古':'傷害減免+1、魔防+1', '太初':'魔防+2、額外魔法點數+2', '永恆':'傷害+1、AC-1', '不朽':'傷害+1、命中+1', '祝福':'AC-1、魔防+1', '詛咒':'AC+1、魔防-1' }
  };
  function isEquipType(d) { return d && (d.type === 'wpn' || d.type === 'arm' || d.type === 'acc') && !d.remains && !d.doll && d.slot !== 'doll'; }
  function catOf(d) { return d.type === 'wpn' ? 'wpn' : (d.type === 'acc' ? 'acc' : 'arm'); }
  function targets() {
    var out = [];
    if (typeof player === 'undefined' || !player) return out;
    Object.keys(player.eq || {}).forEach(function (k) {
      var e = player.eq[k]; if (!e || !e.id) return;
      var d = DB.items[e.id]; if (!isEquipType(d)) return;
      out.push({ key: k, item: e, d: d, cat: catOf(d), where: '裝備中', isEq: true });
    });
    (player.inv || []).forEach(function (e) {
      if (!e || !e.id || e.id === SCROLL_ID) return;
      var d = DB.items[e.id];
      if (!d || !d.relic || !isEquipType(d)) return;
      out.push({ key: null, item: e, d: d, cat: catOf(d), where: '背包遺物', isEq: false });
    });
    return out;
  }
  function refresh() {
    try { if (typeof calcStats === 'function') calcStats(); } catch (e) {}
    try { if (typeof updateUI === 'function') updateUI(); } catch (e) {}
    try { if (typeof renderTabs === 'function') renderTabs(true); } catch (e) {}
    try { if (typeof saveGame === 'function') saveGame(); } catch (e) {}
  }
  function stillThere(t) {
    if (t.isEq) return player.eq && player.eq[t.key] === t.item;
    return (player.inv || []).indexOf(t.item) >= 0;
  }
  function applyTo(scrollItem, t, rng) {
    rng = rng || Math.random;
    if (!scrollItem || (player.inv || []).indexOf(scrollItem) < 0 || !stillThere(t)) return false;
    scrollItem.cnt = (scrollItem.cnt || 1) - 1;
    if (scrollItem.cnt <= 0) player.inv = player.inv.filter(function (i) { return i !== scrollItem; });
    if (rng() >= SUCCESS_RATE) {
      if (typeof logSys === 'function') logSys('賦予失敗……僅消耗 1 張卷軸，裝備安然無恙。');
      refresh(); return true;
    }
    var got = POOL[Math.floor(rng() * POOL.length) % POOL.length];
    var target = t.item;
    if (!t.isEq && (target.cnt || 1) > 1) {
      target.cnt -= 1;
      target = Object.assign({}, target, { cnt: 1 });
      if (typeof uid === 'function') target.uid = uid();
      else target.uid = 'relicanc-' + Date.now() + '-' + Math.floor(Math.random() * 1e9);
      player.inv.push(target);
    }
    target[got.family] = got.value;
    var name = (typeof getItemFullName === 'function') ? getItemFullName(target) : t.d.n;
    if (typeof logSys === 'function') logSys('賦予成功！' + name + ' （' + got.label + '：' + EFFECT[t.cat][got.label] + '）');
    refresh(); return true;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }
  function plainName(t) {
    var pre = '';
    if (t.item.anc) pre += ({true:'遠古',primordial:'太初',eternal:'永恆',immortal:'不朽'}[t.item.anc] || '') + ' ';
    if (t.item.bless) pre += (t.item.bless === 'cursed' ? '詛咒的 ' : '祝福的 ');
    return pre + t.d.n + ((t.item.en || 0) ? ' +' + t.item.en : '') + (!t.isEq && (t.item.cnt || 1) > 1 ? ' ×' + t.item.cnt : '');
  }
  function closePick() { var m = document.getElementById('afk-relicanc-modal'); if (m) m.style.display = 'none'; }
  function openPicker(scrollItem) {
    var list = targets();
    if (!list.length) { if (typeof logSys === 'function') logSys('沒有可賦予的裝備或背包遺物。'); return; }
    var m = document.getElementById('afk-relicanc-modal');
    if (!m) {
      m = document.createElement('div'); m.id = 'afk-relicanc-modal';
      m.style.cssText = 'position:fixed;inset:0;z-index:10002;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.65);padding:12px;box-sizing:border-box;';
      m.addEventListener('pointerdown', function (e) { if (e.target === m) closePick(); });
      document.body.appendChild(m);
    }
    var rows = list.map(function (t, i) {
      return '<button type="button" data-i="' + i + '" data-name="' + esc(plainName(t)) + '" style="display:block;width:100%;text-align:left;margin:4px 0;padding:8px;background:#1e293b;border:1px solid #475569;border-radius:6px;color:#e2e8f0;">' +
        '<span style="color:#fbbf24;">' + esc(t.where) + '</span> ' + esc(plainName(t)) + '</button>';
    }).join('');
    m.innerHTML = '<div style="background:#0f172a;border:1px solid #b45309;border-radius:10px;max-width:480px;width:100%;max-height:88dvh;overflow-y:auto;padding:12px;box-sizing:border-box;">' +
      '<div style="color:#fde68a;font-weight:bold;margin-bottom:6px;">選擇要賦予的裝備／背包遺物（成功率 15%）</div>' +
      '<input type="search" placeholder="搜尋遺物名稱" style="width:100%;box-sizing:border-box;margin-bottom:6px;padding:8px;border-radius:6px;border:1px solid #475569;background:#020617;color:#e2e8f0;">' +
      rows + '<button type="button" data-cancel="1" style="display:block;width:100%;margin-top:8px;padding:8px;background:#334155;border:1px solid #475569;border-radius:6px;color:#e2e8f0;">取消</button></div>';
    m.style.display = 'flex';
    var input = m.querySelector('input');
    if (input) input.addEventListener('input', function () {
      var q = input.value.trim();
      m.querySelectorAll('button[data-i]').forEach(function (b) { b.style.display = (!q || b.dataset.name.indexOf(q) >= 0) ? 'block' : 'none'; });
    });
    m.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        closePick();
        if (b.dataset.cancel) return;
        applyTo(scrollItem, list[Number(b.dataset.i)]);
      });
    });
  }
  function registerScroll() {
    if (typeof DB === 'undefined' || !DB.items || DB.items[SCROLL_ID]) return;
    DB.items[SCROLL_ID] = { n:'賦予卷軸', type:'misc', eff:'anc_scroll', p:0, c:'c-ancient', noJunk:true,
      img:'assets/icons/items/對武器施法的卷軸.png', gachaWeight:0,
      d:'使用後選擇一件裝備中的武器／防具／飾品或背包遺物賦予詞綴，成功率 15%，成功後隨機獲得遠古／太初／永恆／不朽／祝福／詛咒其一。失敗僅消耗卷軸、裝備不變。' };
  }
  function init() {
    registerScroll();
    if (typeof window.useItem === 'function' && !window.useItem.__afkRelicAnc) {
      var origUse = window.useItem;
      window.useItem = function (u, silent) {
        try {
          if (!silent && typeof player !== 'undefined' && player && !player.dead) {
            var item = (player.inv || []).find(function (i) { return i.uid === u; });
            if (item && item.id === SCROLL_ID) { openPicker(item); return; }
          }
        } catch (e) {}
        return origUse.apply(this, arguments);
      };
      window.useItem.__afkRelicAnc = true;
    }
    window.__afkRelicAncEnhance = function (uidv, isEq) {
      var item = isEq ? Object.values(player.eq || {}).find(function (e) { return e && e.uid === uidv; })
                      : (player.inv || []).find(function (i) { return i.uid === uidv; });
      var d = item && DB.items[item.id];
      if (!item || !isEquipType(d)) return;
      var scrollItem = (player.inv || []).find(function (i) { return i.id === SCROLL_ID && (i.cnt || 0) > 0; });
      if (!scrollItem) { if (typeof logSys === 'function') logSys('沒有賦予卷軸。'); return; }
      var key = isEq ? Object.keys(player.eq || {}).find(function (k) { return player.eq[k] === item; }) : null;
      applyTo(scrollItem, { key:key, item:item, d:d, cat:catOf(d), where:isEq?'裝備中':'背包遺物', isEq:!!isEq });
      if (typeof showEnhanceOptions === 'function') showEnhanceOptions(uidv, isEq);
    };
    if (typeof window.showEnhanceOptions === 'function' && !window.showEnhanceOptions.__afkRelicAnc) {
      var origShow = window.showEnhanceOptions;
      window.showEnhanceOptions = function (uidv, isEq) {
        var r = origShow.apply(this, arguments);
        try {
          var item = isEq ? Object.values(player.eq || {}).find(function (e) { return e && e.uid === uidv; })
                          : (player.inv || []).find(function (i) { return i.uid === uidv; });
          var d = item && DB.items[item.id];
          var act = document.getElementById('modal-actions');
          if (act && d && d.relic && isEquipType(d) && !act.querySelector('.afk-anc-enh,.afk-relicanc-enh')) {
            var scrollItem = (player.inv || []).find(function (i) { return i.id === SCROLL_ID; });
            var cnt = scrollItem ? (scrollItem.cnt || 1) : 0;
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'afk-relicanc-enh col-span-2 w-full btn border-amber-600 bg-amber-900 hover:bg-amber-800 py-3 text-base font-bold text-amber-200 shadow';
            btn.textContent = '使用賦予卷軸（擁有: ' + cnt + '，成功率 15%）';
            btn.disabled = cnt <= 0;
            if (cnt <= 0) btn.style.opacity = '.45';
            btn.addEventListener('click', function () { window.__afkRelicAncEnhance(uidv, isEq); });
            var back = act.querySelector('button[onclick*="returnToItemModal"]');
            if (back) act.insertBefore(btn, back); else act.appendChild(btn);
          }
        } catch (e) {}
        return r;
      };
      window.showEnhanceOptions.__afkRelicAnc = true;
    }
    console.log('[AFK-relicanc] hooks OK — 所有可裝備遺物（含背包）可賦予。');
  }
  window.__afkRelicAnc = { targets: targets, applyTo: applyTo, SUCCESS_RATE: SUCCESS_RATE, POOL: POOL };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
