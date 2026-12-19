/* afk-battlestyle.js — 打怪介面風格（烈焰戰場/冰霜水晶/黃金榮耀/暗影紫電/原版）
 * 入口：首頁「⚙ 其他功能 → ⚔️ 打怪風格」。套用怪物光暈、血條漸層、傷害數字發光、戰鬥框邊框。
 */
(function () {
  'use strict';
  var TAG = '[AFK-battlestyle]';
  function css(c1, c2, c3, glow) {
    return '#battle-view{border:2px solid ' + c2 + ' !important;box-shadow:0 0 18px ' + glow + ' !important;border-radius:14px !important}' +
      '.mob-hp-bar>div{background:#1a1a1a !important;border:1px solid ' + c2 + ' !important;height:8px !important;border-radius:5px !important}' +
      '.mob-hp-bar>div>div{background:linear-gradient(90deg,' + c1 + ',' + c2 + ',' + c3 + ') !important}' +
      '.vfx-dmg{color:' + c3 + ' !important;text-shadow:0 0 10px ' + c2 + ',0 2px 2px #000 !important;font-weight:900 !important}' +
      '.vfx-crit,.vfx-critical{color:' + c2 + ' !important;text-shadow:0 0 16px ' + c2 + ',0 2px 2px #000 !important}' +
      '#battle-view .mob-img-wrap img,#battle-view .mob-img-inner img{filter:drop-shadow(0 0 10px ' + glow + ') !important}';
  }
  var STYLES = {
    flame: { name: '🔥 烈焰戰場', css: css('#ff2200', '#ff9500', '#ffd60a', 'rgba(255,106,0,.55)') },
    frost: { name: '❄️ 冰霜水晶', css: css('#0284c7', '#38bdf8', '#e0f2fe', 'rgba(56,189,248,.55)') },
    gold: { name: '👑 黃金榮耀', css: css('#b8860b', '#f5c542', '#fff0b3', 'rgba(245,197,66,.55)') },
    shadow: { name: '⚡ 暗影紫電', css: css('#7c3aed', '#c084fc', '#f0abfc', 'rgba(168,85,247,.55)') }
  };
  function apply(key) {
    var old = document.getElementById('afk-battlestyle-style');
    if (old) old.remove();
    if (STYLES[key]) {
      var s = document.createElement('style');
      s.id = 'afk-battlestyle-style';
      s.textContent = STYLES[key].css;
      document.head.appendChild(s);
    }
    try { localStorage.setItem('afkBattleStyle', key); } catch (e) {}
  }
  window.__afkBattlePick = function (key) {
    apply(key);
    var ov = document.getElementById('afk-battle-overlay');
    if (ov) ov.remove();
    if (typeof logSys === 'function') logSys('⚔️ 打怪風格已切換：' + (STYLES[key] ? STYLES[key].name : '原版'));
  };
  function openPicker() {
    if (document.getElementById('afk-battle-overlay')) return;
    var cur = 'none';
    try { cur = localStorage.getItem('afkBattleStyle') || 'none'; } catch (e) {}
    var ov = document.createElement('div');
    ov.id = 'afk-battle-overlay';
    ov.style.cssText = 'position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;padding:20px';
    var btns = Object.keys(STYLES).map(function (k) {
      return '<button type="button" onclick="window.__afkBattlePick(\'' + k + '\')" style="display:block;width:100%;margin:.4em 0;padding:.8em;border-radius:10px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;font-size:1em;cursor:pointer">' +
        STYLES[k].name + (cur === k ? ' ✓' : '') + '</button>';
    }).join('');
    ov.innerHTML = '<div style="background:#0f172a;border:1px solid #334155;border-radius:14px;padding:20px;width:min(360px,92vw);color:#e2e8f0">' +
      '<div style="font-weight:bold;font-size:1.1em;margin-bottom:.6em">⚔️ 打怪風格</div>' + btns +
      '<button type="button" onclick="window.__afkBattlePick(\'none\')" style="display:block;width:100%;margin:.4em 0;padding:.8em;border-radius:10px;border:1px solid #475569;background:#334155;color:#e2e8f0;font-size:1em;cursor:pointer">原版' + (cur === 'none' ? ' ✓' : '') + '</button>' +
      '<button type="button" id="afk-battle-close" style="display:block;width:100%;margin-top:.8em;padding:.6em;border-radius:10px;border:none;background:transparent;color:#94a3b8;cursor:pointer">關閉</button></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { if (e.target === ov) ov.remove(); });
    ov.querySelector('#afk-battle-close').addEventListener('click', function () { ov.remove(); });
  }
  function init() {
    if (window.AFK_TOGGLES) {
      AFK_TOGGLES.register({
        id: 'battlestyle', name: '打怪介面風格', group: '系統與其他', defaultOn: true,
        desc: '烈焰/冰霜/黃金/紫電四種打怪風格：怪物光暈、血條漸層、傷害數字發光。'
      });
    }
    var saved = 'none';
    try { saved = localStorage.getItem('afkBattleStyle') || 'none'; } catch (e) {}
    if (STYLES[saved]) apply(saved);
    window.AFK_SETTINGS = window.AFK_SETTINGS || { _items: [], add: function (it) { this._items.push(it); } };
    AFK_SETTINGS.add({ label: '⚔️ 打怪風格', onClick: openPicker });
    console.log(TAG + ' hooks OK — 打怪介面風格已就緒（目前：' + saved + '）。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
