/* afk-theme.js — 介面風格主題（暗黑哥德/清新明亮/賽博霓虹/復古像素/原版）
 * 入口：首頁「⚙ 其他功能 → 🎨 介面風格」。選擇存 localStorage，手機電腦各自記住。
 */
(function () {
  'use strict';
  var TAG = '[AFK-theme]';
  var THEMES = {
    gothic: { name: '🩸 暗黑哥德', css:
      'body{background:#0d0508 !important;background-image:none !important}' +
      '.panel{background:linear-gradient(180deg,#1a0f14,#0d0508) !important;border:2px solid #8b1a1a !important;border-radius:12px !important;color:#e8d5c4 !important}' +
      '.panel-header{color:#c0392b !important;border-bottom:1px solid #8b1a1a !important;letter-spacing:2px}' +
      '.btn{background:linear-gradient(180deg,#5a0f0f,#2a0505) !important;color:#f5d7a1 !important;border:1px solid #b8860b !important;border-radius:6px !important}' +
      '.btn:hover:not(:disabled){background:linear-gradient(180deg,#7a1515,#3a0808) !important}' +
      '#combat-log{background:#14060a !important;color:#e8d5c4 !important}' },
    light: { name: '☀️ 清新明亮', css:
      'body{background:#eaf6ff !important;background-image:none !important}' +
      '.panel{background:linear-gradient(180deg,#ffffff,#eaf6ff) !important;border:2px solid #7cc4ff !important;border-radius:16px !important;color:#223344 !important}' +
      '.panel-header{color:#1d7fd1 !important;border-bottom:1px solid #bfe3ff !important}' +
      '.btn{background:#2f9df4 !important;color:#ffffff !important;border:none !important;border-radius:999px !important}' +
      '.btn:hover:not(:disabled){background:#1d7fd1 !important}' +
      '#combat-log{background:#ffffff !important;color:#223344 !important}' },
    neon: { name: '🌃 賽博霓虹', css:
      'body{background:#050510 !important;background-image:none !important}' +
      '.panel{background:#0a0a20 !important;border:2px solid #00f0ff !important;border-radius:12px !important;color:#c8fbff !important;box-shadow:0 0 12px rgba(0,240,255,.35) !important}' +
      '.panel-header{color:#ff2fd6 !important;border-bottom:1px solid #ff2fd6 !important;text-shadow:0 0 8px #ff2fd6;letter-spacing:2px}' +
      '.btn{background:transparent !important;color:#00f0ff !important;border:1px solid #00f0ff !important;border-radius:6px !important;box-shadow:0 0 8px rgba(0,240,255,.5) !important}' +
      '.btn:hover:not(:disabled){background:rgba(0,240,255,.15) !important}' +
      '#combat-log{background:#050510 !important;color:#c8fbff !important}' },
    pixel: { name: '👾 復古像素', css:
      'body{background:#2b2118 !important;background-image:none !important;font-family:monospace !important}' +
      '.panel{background:#3a2c1e !important;border:3px solid #8a6d3b !important;border-radius:4px !important;color:#f0e0c0 !important;font-family:monospace !important}' +
      '.panel-header{color:#e8b64c !important;border-bottom:2px solid #8a6d3b !important;letter-spacing:2px}' +
      '.btn{background:#8a6d3b !important;color:#fff8e7 !important;border:2px solid #5c4520 !important;border-radius:2px !important;font-family:monospace !important}' +
      '.btn:hover:not(:disabled){background:#a8844a !important}' +
      '#combat-log{background:#2b2118 !important;color:#f0e0c0 !important;font-family:monospace !important}' }
  };
  function apply(key) {
    var old = document.getElementById('afk-theme-style');
    if (old) old.remove();
    if (THEMES[key]) {
      var s = document.createElement('style');
      s.id = 'afk-theme-style';
      s.textContent = THEMES[key].css;
      document.head.appendChild(s);
    }
    try { localStorage.setItem('afkTheme', key); } catch (e) {}
  }
  window.__afkThemePick = function (key) {
    apply(key);
    var ov = document.getElementById('afk-theme-overlay');
    if (ov) ov.remove();
    if (typeof logSys === 'function') logSys('🎨 介面風格已切換：' + (THEMES[key] ? THEMES[key].name : '原版'));
  };
  function openPicker() {
    if (document.getElementById('afk-theme-overlay')) return;
    var cur = 'none';
    try { cur = localStorage.getItem('afkTheme') || 'none'; } catch (e) {}
    var ov = document.createElement('div');
    ov.id = 'afk-theme-overlay';
    ov.style.cssText = 'position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;padding:20px';
    var btns = Object.keys(THEMES).map(function (k) {
      return '<button type="button" onclick="window.__afkThemePick(\'' + k + '\')" style="display:block;width:100%;margin:.4em 0;padding:.8em;border-radius:10px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;font-size:1em;cursor:pointer">' +
        THEMES[k].name + (cur === k ? ' ✓' : '') + '</button>';
    }).join('');
    ov.innerHTML = '<div style="background:#0f172a;border:1px solid #334155;border-radius:14px;padding:20px;width:min(360px,92vw);color:#e2e8f0">' +
      '<div style="font-weight:bold;font-size:1.1em;margin-bottom:.6em">🎨 介面風格</div>' + btns +
      '<button type="button" onclick="window.__afkThemePick(\'none\')" style="display:block;width:100%;margin:.4em 0;padding:.8em;border-radius:10px;border:1px solid #475569;background:#334155;color:#e2e8f0;font-size:1em;cursor:pointer">原版' + (cur === 'none' ? ' ✓' : '') + '</button>' +
      '<button type="button" id="afk-theme-close" style="display:block;width:100%;margin-top:.8em;padding:.6em;border-radius:10px;border:none;background:transparent;color:#94a3b8;cursor:pointer">關閉</button></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { if (e.target === ov) ov.remove(); });
    ov.querySelector('#afk-theme-close').addEventListener('click', function () { ov.remove(); });
  }
  function init() {
    if (window.AFK_TOGGLES) {
      AFK_TOGGLES.register({
        id: 'theme', name: '介面風格主題', group: '系統與其他', defaultOn: true,
        desc: '暗黑哥德/清新明亮/賽博霓虹/復古像素四種介面主題自由切換。'
      });
    }
    var saved = 'none';
    try { saved = localStorage.getItem('afkTheme') || 'none'; } catch (e) {}
    if (THEMES[saved]) apply(saved);
    window.AFK_SETTINGS = window.AFK_SETTINGS || { _items: [], add: function (it) { this._items.push(it); } };
    AFK_SETTINGS.add({ label: '🎨 介面風格', onClick: openPicker });
    console.log(TAG + ' hooks OK — 介面風格主題已就緒（目前：' + saved + '）。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
