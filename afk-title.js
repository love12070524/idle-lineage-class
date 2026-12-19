/* afk-title.js — 自訂封號（背包分頁列下方輸入，顯示於戰鬥畫面上方） */
(function () {
  'use strict';
  function render() {
    var el = document.getElementById('afk-custom-title');
    var title = '';
    try { title = localStorage.getItem('afkCustomTitle') || ''; } catch (e) {}
    var gs = document.getElementById('game-screen');
    if (!title || !gs || gs.classList.contains('hidden')) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div');
      el.id = 'afk-custom-title';
      el.style.cssText = 'position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:9500;color:#ffe27a;font-size:18px;font-weight:900;letter-spacing:3px;text-shadow:0 0 12px #f5c542,0 2px 2px #000;pointer-events:none;white-space:nowrap';
      document.body.appendChild(el);
    }
    el.textContent = '👑 ' + title;
  }
  function openPicker() {
    var cur = '';
    try { cur = localStorage.getItem('afkCustomTitle') || ''; } catch (e) {}
    var name = prompt('輸入你的封號（留空清除）：', cur);
    if (name === null) return;
    try {
      if (name.trim()) localStorage.setItem('afkCustomTitle', name.trim().slice(0, 16));
      else localStorage.removeItem('afkCustomTitle');
    } catch (e) {}
    render();
    if (typeof logSys === 'function') logSys(name.trim() ? '👑 封號已設定：' + name.trim() : '封號已清除。');
  }
  function init() {
    setInterval(function () {
      var panel = document.getElementById('tab-content-panel');
      if (!panel || document.getElementById('afk-title-entry')) return;
      var btn = document.createElement('button');
      btn.id = 'afk-title-entry';
      btn.type = 'button';
      btn.textContent = '👑 自訂封號';
      btn.style.cssText = 'display:block;width:100%;margin:6px 0;padding:.6em;border-radius:10px;border:1px solid #b8860b;background:linear-gradient(180deg,#3a2c1e,#211a12);color:#ffe27a;font-size:14px;font-weight:bold;cursor:pointer';
      btn.addEventListener('click', openPicker);
      panel.parentNode.insertBefore(btn, panel);
    }, 800);
    render();
    setInterval(render, 3000);
    console.log('[AFK-title] hooks OK — 自訂封號已就緒。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
