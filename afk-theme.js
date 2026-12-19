/* afk-theme.js — 介面風格主題（暗黑哥德/清新明亮/賽博霓虹/復古像素/原版）
 * 入口：首頁「⚙ 其他功能 → 🎨 介面風格」。選擇存 localStorage，手機電腦各自記住。
 * 覆蓋範圍：首頁主按鈕、遊戲面板/標題列/按鈕/分頁、戰鬥框底色、日誌、手機導覽列與日誌抽屜。
 */
(function () {
  'use strict';
  var TAG = '[AFK-theme]';
  function css(t) {
    return 'body,#creation-screen{background:' + t.bg + ' !important}' +
      '#game-screen{background:' + t.bg + ' !important;color:' + t.text + ' !important' + (t.font ? ';font-family:' + t.font + ' !important' : '') + '}' +
      '#game-screen .panel,.panel{background:linear-gradient(180deg,' + t.panel + ',' + t.panel2 + ') !important;border:2px solid ' + t.border + ' !important;border-radius:' + t.radius + ' !important;color:' + t.text + ' !important;box-shadow:' + t.shadow + ' !important}' +
      '#game-screen .panel-header,.panel-header{background:' + t.panel2 + ' !important;color:' + t.head + ' !important;border-bottom:1px solid ' + t.border + ' !important;letter-spacing:1px}' +
      '.btn,#main-menu>button,#game-screen .tab-bar .btn,#game-screen #btn-pandora-shortcut,#game-screen #btn-return-town{background:' + t.btn + ' !important;color:' + t.btnText + ' !important;border:1px solid ' + t.btnBorder + ' !important;border-radius:' + t.radius + ' !important}' +
      '#game-screen .tab-bar .btn.active,.btn.active{background:' + t.head + ' !important;color:' + t.btnText + ' !important}' +
      '#game-screen #status-panel{background:linear-gradient(180deg,' + t.panel + ',' + t.panel2 + ') !important;background-image:none !important;color:' + t.text + ' !important}' +
      '#battle-view{background:' + t.panel2 + ' !important}' +
      '#combat-log,#sys-log{background:' + t.logBg + ' !important;color:' + t.text + ' !important}' +
      '#game-screen select,#game-screen input{background:' + t.panel + ' !important;color:' + t.text + ' !important;border:1px solid ' + t.border + ' !important}' +
      '#mobile-vitals{background:' + t.panel2 + ' !important;color:' + t.text + ' !important;border-bottom:1px solid ' + t.border + ' !important}' +
      'body.m-mobile #m-nav{background:' + t.panel2 + ' !important;border-top:1px solid ' + t.border + ' !important}' +
      'body.m-mobile #m-nav .m-nav-btn{color:' + t.text + ' !important}' +
      'body.m-mobile #m-nav .m-nav-btn.on{color:' + t.head + ' !important;background:' + t.panel + ' !important}' +
      'body.m-mobile #m-log-sheet{background:' + t.logBg + ' !important;color:' + t.text + ' !important;border-top:2px solid ' + t.border + ' !important}' +
      'body.m-mobile #m-log-hd button{background:' + t.panel + ' !important;color:' + t.text + ' !important;border:1px solid ' + t.border + ' !important}' +
      (t.extra || '');
  }
  var THEMES = {
    gothic: { name: '🩸 暗黑哥德', css: css({ bg:'#0d0508', panel:'#1a0f14', panel2:'#0d0508', border:'#8b1a1a', text:'#e8d5c4', head:'#e05252', btn:'linear-gradient(180deg,#5a0f0f,#2a0505)', btnText:'#f5d7a1', btnBorder:'#b8860b', logBg:'#14060a', radius:'10px', shadow:'0 0 14px rgba(139,26,26,.45)' }) },
    light: { name: '☀️ 清新明亮', css: css({ bg:'#eaf6ff', panel:'#ffffff', panel2:'#eaf6ff', border:'#7cc4ff', text:'#223344', head:'#1d7fd1', btn:'#2f9df4', btnText:'#ffffff', btnBorder:'#2f9df4', logBg:'#ffffff', radius:'14px', shadow:'0 4px 14px rgba(47,157,244,.25)',
      extra:'#game-screen .text-slate-100,#game-screen .text-slate-200,#game-screen .text-slate-300,#game-screen .text-slate-400{color:#33475c !important}' }) },
    neon: { name: '🌃 賽博霓虹', css: css({ bg:'#050510', panel:'#0a0a20', panel2:'#050510', border:'#00f0ff', text:'#c8fbff', head:'#ff2fd6', btn:'rgba(0,240,255,.08)', btnText:'#00f0ff', btnBorder:'#00f0ff', logBg:'#050510', radius:'10px', shadow:'0 0 12px rgba(0,240,255,.35)' }) },
    pixel: { name: '👾 復古像素', css: css({ bg:'#2b2118', panel:'#3a2c1e', panel2:'#2b2118', border:'#8a6d3b', text:'#f0e0c0', head:'#e8b64c', btn:'#8a6d3b', btnText:'#fff8e7', btnBorder:'#5c4520', logBg:'#2b2118', radius:'3px', shadow:'none', font:'monospace' }) }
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
