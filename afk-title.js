/* afk-title.js — 角色頭上顯示:稱號(自訂封號)/成就稱號小字+角色名稱/HP·MP 血條,開關在設定「外掛」框內。 */
(function () {
  'use strict';
  function pref(k) { try { return localStorage.getItem(k) !== '0'; } catch (e) { return true; } }
  function setPref(k, v) { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) {} }
  function titleText() { try { return localStorage.getItem('afkCustomTitle') || ''; } catch (e) { return ''; } }
  // 成就點數與 afk-achieve.js 的 ACHS pts 同步;稱號門檻同該檔 title()
  var ACH_PTS = { lv30: 10, lv50: 10, lv70: 15, lv90: 20, lv100: 30, rb1: 20, rb3: 25, rb5: 30, rb10: 50, k1k: 10, k10k: 15, k50k: 25, k200k: 40, b10: 10, b100: 20, b500: 35, e1: 10, e20: 15, e100: 30, t10: 15, t25: 25, t50: 40, q10: 10, q50: 20, enh10: 10, enh15: 20, enh20: 40, g1m: 10, g10m: 20, g100m: 35 };
  function achTitle() {
    try {
      var claimed = (typeof player !== 'undefined' && player && player.afkAchClaimed) || {};
      var pts = 0;
      Object.keys(ACH_PTS).forEach(function (id) { if (claimed[id]) pts += ACH_PTS[id]; });
      if (pts >= 400) return '神話';
      if (pts >= 250) return '傳說';
      if (pts >= 150) return '千錘百鍊';
      if (pts >= 80) return '百戰';
      if (pts >= 30) return '初露鋒芒';
    } catch (e) {}
    return ''; // 未達 30 點不顯示,避免頭上多一行「無名冒險者」
  }
  function nameColor() {
    try {
      var v = (player && player.alignmentValue) || 0, t = Math.min(1, Math.abs(v) / 32767);
      if (v > 0) return 'rgb(' + Math.round(255 - 155 * t) + ',' + Math.round(255 - 55 * t) + ',255)';
      if (v < 0) return 'rgb(255,' + Math.round(255 - 175 * t) + ',' + Math.round(255 - 175 * t) + ')';
    } catch (e) {}
    return '#fff';
  }
  function ensureEl() {
    var el = document.getElementById('afk-overhead');
    if (!el || !document.getElementById('afk-oh-ach')) {
      if (!el) {
        el = document.createElement('div');
        el.id = 'afk-overhead';
        document.body.appendChild(el);
      }
      el.style.cssText = 'position:fixed;z-index:9400;pointer-events:none;transform:translate(-50%,-100%);text-align:center;width:max-content;min-width:48px';
      el.innerHTML =
        // 稱號/名稱/血條共用同一條置中軸:letter-spacing 會在最後一字後多留 2px,
        // padding-left:2px 補回,視覺中心才落在血條正上方。
        '<div id="afk-oh-title" style="color:#ffffff;font-size:13px;font-weight:900;letter-spacing:2px;padding-left:2px;text-align:center;text-shadow:0 1px 2px #000;white-space:nowrap"></div>' +
        // 成就稱號獨立一行橫向置中(不再掛在名稱左邊),與自訂稱號/名稱/血條
        // 共用同一條置中軸;無成就稱號時整行隱藏,不留空行。
        '<div id="afk-oh-ach" style="display:none;text-align:center;line-height:1.15;color:#ffd700;font-size:8px;font-weight:900;letter-spacing:0;white-space:nowrap;text-shadow:0 1px 2px #000"></div>' +
        '<div id="afk-oh-name" style="display:flex;justify-content:center;align-items:flex-start;width:max-content;margin:0 auto;white-space:nowrap;line-height:1.25;text-shadow:0 1px 2px #000">' +
        '<span id="afk-oh-player" style="font-size:13px;font-weight:bold"></span></div>' +
        '<div id="afk-oh-bars" style="width:48px;margin:0 auto">' +
        '<div style="height:6px;background:rgba(0,0,0,.65);border:1px solid rgba(255,255,255,.5);border-radius:3px;overflow:hidden;margin-top:2px"><div id="afk-oh-hp" style="height:100%;background:linear-gradient(90deg,#e11d48,#fb7185)"></div></div>' +
        '<div style="height:5px;background:rgba(0,0,0,.65);border:1px solid rgba(255,255,255,.5);border-radius:3px;overflow:hidden;margin-top:1px"><div id="afk-oh-mp" style="height:100%;background:linear-gradient(90deg,#0284c7,#38bdf8)"></div></div>' +
        '</div>';
    }
    return el;
  }
  // 圖框上緣多半是透明留白(揮刀空間),名稱貼圖框上緣會離頭很遠。
  // 掃 idle_0 的實際不透明上緣(頭頂)比例並快取,同形態只掃一次;
  // 用 idle 而非目前幀,攻擊舉刀時名稱才不會上下跳。
  var _headCache = {};
  function headTopFrac(img) {
    if (!img || !img.src) return 0.22;
    var key = img.src.split('?')[0].replace(/(idle|walk|attack|skill|hurt|death|morph)_\d+(\.png)/, 'idle_0$2');
    var hit = _headCache[key];
    if (typeof hit === 'number') return hit;
    if (hit) return 0.22; // 掃描中,先用中位數留白比例
    _headCache[key] = true;
    var probe = new Image();
    probe.onload = function () {
      try {
        var w = probe.naturalWidth, h = probe.naturalHeight;
        if (!w || !h) throw 0;
        var sc = Math.min(1, 256 / Math.max(w, h));
        var cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(w * sc)); cv.height = Math.max(1, Math.round(h * sc));
        var cx = cv.getContext('2d');
        cx.drawImage(probe, 0, 0, cv.width, cv.height);
        var data = cx.getImageData(0, 0, cv.width, cv.height).data;
        var top = -1;
        for (var y = 0; y < cv.height && top < 0; y++) {
          var cnt = 0;
          for (var x = 0; x < cv.width; x++) if (data[(y * cv.width + x) * 4 + 3] > 16 && ++cnt >= 2) { top = y; break; }
        }
        _headCache[key] = top < 0 ? 0.22 : Math.max(0, Math.min(0.6, top / cv.height));
      } catch (e) { _headCache[key] = 0.22; }
    };
    probe.onerror = function () { _headCache[key] = 0.22; };
    probe.src = key;
    return 0.22;
  }
  function anchorRect() {
    // 容器 #player-morph-sprite 原生 height:1px、保底自建時也可能 width:0,
    // 只看容器 rect 會把名稱稱號一起藏掉。改找實際本體圖/保底圖的有效 rect,
    // 都沒有就用戰鬥框底部中央當錨點,名稱稱號永遠顯示。
    var bv = document.getElementById('battle-view');
    if (!bv || bv.classList.contains('hidden')) return null;
    var vr = bv.getBoundingClientRect();
    if (!vr.width || !vr.height) return null;
    var cands = bv.querySelectorAll('#player-morph-sprite img.pm-body, #afk-dk-fallback, #player-morph-sprite');
    var best = null;
    for (var i = 0; i < cands.length; i++) {
      var r = cands[i].getBoundingClientRect();
      if (r.width > 10 && r.height > 10 && r.right > vr.left && r.left < vr.right && r.bottom > vr.top && r.top < vr.bottom) {
        if (!best || r.width * r.height > best.width * best.height) {
          best = { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height,
                   _img: cands[i].tagName === 'IMG' ? cands[i] : null };
        }
      }
    }
    if (best) return best;
    return { left: vr.left + vr.width * 0.455 - 60, right: vr.left + vr.width * 0.455 + 60,
             top: vr.bottom - 102, bottom: vr.bottom - 2, width: 120, height: 100 };
  }
  function render() {
    var gs = document.getElementById('game-screen');
    var el = document.getElementById('afk-overhead');
    var r = anchorRect();
    if (!gs || gs.classList.contains('hidden') || !r || typeof player === 'undefined' || !player) {
      if (el) el.style.display = 'none';
      return;
    }
    el = ensureEl();
    if (el.parentNode !== document.body) document.body.appendChild(el);
    el.style.display = 'block';
    el.style.visibility = 'visible';
    el.style.opacity = '1';
    // 自訂稱號/成就稱號+名稱/血條整組置中在人物正上方,不偏左不偏右。
    el.style.left = (r.left + r.width / 2) + 'px';
    // 頭上顯示底端(血條下緣)距實際頭頂 0.2 公分 ≈ 8px,不貼圖框透明上緣
    el.style.top = (r.top + headTopFrac(r._img) * r.height - 8) + 'px';
    var t = document.getElementById('afk-oh-title');
    t.style.display = pref('afkOhTitle') && titleText() ? 'block' : 'none';
    t.textContent = titleText();
    var n = document.getElementById('afk-oh-name');
    n.style.display = pref('afkOhName') ? 'flex' : 'none';
    var at = achTitle();
    var achEl = document.getElementById('afk-oh-ach');
    achEl.textContent = at ? '【' + at + '】' : '';
    achEl.style.display = at && pref('afkOhName') ? 'block' : 'none'; // 獨立一行置中;無稱號不留空行
    var pn = document.getElementById('afk-oh-player');
    pn.textContent = player.n || player.name || '';
    pn.style.color = nameColor();
    var bars = document.getElementById('afk-oh-bars');
    bars.style.display = pref('afkOhBars') ? 'block' : 'none';
    document.getElementById('afk-oh-hp').style.width = Math.max(0, Math.min(100, (player.hp / (player.mhp || 1)) * 100)) + '%';
    document.getElementById('afk-oh-mp').style.width = Math.max(0, Math.min(100, (player.mp / (player.mmp || 1)) * 100)) + '%';
  }
  function openPicker() {
    var cur = titleText();
    var name = prompt('輸入你的封號（留空清除）：', cur);
    if (name === null) return;
    try {
      if (name.trim()) localStorage.setItem('afkCustomTitle', name.trim().slice(0, 16));
      else localStorage.removeItem('afkCustomTitle');
    } catch (e) {}
    render();
    if (typeof logSys === 'function') logSys(name.trim() ? '👑 封號已設定：' + name.trim() : '封號已清除。');
  }
  function injectToggles() {
    var box = document.getElementById('afk-autobuy-box');
    if (!box || document.getElementById('set-oh-bars')) return;
    var host = box.querySelector('.flex.flex-col') || box;
    [['set-oh-bars', 'afkOhBars', '角色頭上 HP/MP 血條'],
     ['set-oh-title', 'afkOhTitle', '角色頭上稱號顯示'],
     ['set-oh-name', 'afkOhName', '角色頭上名稱顯示']].forEach(function (cfg) {
      var lbl = document.createElement('label');
      lbl.className = 'cursor-pointer flex items-center gap-2';
      lbl.innerHTML = '<input type="checkbox" id="' + cfg[0] + '" class="w-4 h-4"><span class="text-amber-200">' + cfg[2] + '</span>';
      host.appendChild(lbl);
      var cb = lbl.querySelector('input');
      cb.checked = pref(cfg[1]);
      cb.addEventListener('change', function () { setPref(cfg[1], cb.checked); render(); });
    });
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn';
    btn.textContent = '稱號設定';
    btn.addEventListener('click', openPicker);
    host.appendChild(btn);
  }
  function init() {
    // 強制清除舊的頭上顯示關閉狀態(名稱/稱號/血條),避免 localStorage 卡住不見
    try { localStorage.setItem('afkOhTitle', '1'); localStorage.setItem('afkOhName', '1'); localStorage.setItem('afkOhBars', '1'); } catch (e) {}
    render();
    setInterval(function () {
      var panel = document.getElementById('tab-content-panel');
      if (panel && panel.parentNode) {
        // 與管理員面板共用同一排容器(afk-admin.js 亦同):稱號左、管理右,各佔一半
        var row = document.getElementById('afk-title-admin-row');
        if (!row) {
          row = document.createElement('div');
          row.id = 'afk-title-admin-row';
          row.style.cssText = 'display:flex;gap:6px;margin:6px 0';
        }
        if (row.parentNode !== panel.parentNode) panel.parentNode.insertBefore(row, panel);
        var btn = document.getElementById('afk-title-entry');
        if (!btn) {
          btn = document.createElement('button');
          btn.id = 'afk-title-entry'; btn.type = 'button';
          btn.textContent = '自訂封號';
          btn.addEventListener('click', openPicker);
        }
        btn.style.cssText = 'flex:1 1 0;min-width:0;margin:0;padding:.6em;border-radius:10px;border:1px solid #b8860b;background:linear-gradient(180deg,#3a2c1e,#211a12);color:#ffe27a;font-size:14px;font-weight:bold;cursor:pointer;white-space:nowrap';
        if (btn.parentNode !== row || row.firstChild !== btn) row.insertBefore(btn, row.firstChild);
      }
      injectToggles();
    }, 800);
    setInterval(render, 200);
    console.log('[AFK-title] hooks OK — 頭上顯示就緒。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
