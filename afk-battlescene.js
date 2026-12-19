/* afk-battlescene.js — 戰鬥背景主題/怪物型態變化/角色外觀光效
 * 入口：首頁「⚙ 其他功能 → 🌄 戰鬥場景」。無開關，選了就生效、可切回原版。
 */
(function () {
  'use strict';
  var TAG = '[AFK-battlescene]';
  var BGS = {
    lava: { name: '🌋 熔岩地獄', css: '#battle-view{box-shadow:inset 0 0 120px #2a0505 !important}' },
    snow: { name: '❄️ 冰雪荒原', css: '#battle-view{box-shadow:inset 0 0 120px #5b8fc4 !important}' },
    sakura: { name: '🌸 櫻花庭園', css: '#battle-view{box-shadow:inset 0 0 120px #c47ba3 !important}' },
    space: { name: '🌌 星空宇宙', css: '#battle-view{box-shadow:inset 0 0 120px #0a0620 !important}' },
    sea: { name: '🌊 深海神殿', css: '#battle-view{box-shadow:inset 0 0 120px #07303f !important}' }
  };
  var AURAS = {
    gold: { name: '👑 黃金光環', color: 'rgba(245,197,66,.85)' },
    flame: { name: '🔥 烈焰光環', color: 'rgba(255,106,0,.85)' },
    frost: { name: '❄️ 冰霜光環', color: 'rgba(56,189,248,.85)' },
    shadow: { name: '⚡ 紫電光環', color: 'rgba(168,85,247,.85)' }
  };
  function applyBg(key) {
    var old = document.getElementById('afk-scene-bg');
    if (old) old.remove();
    if (BGS[key]) {
      var s = document.createElement('style');
      s.id = 'afk-scene-bg';
      s.textContent = BGS[key].css;
      document.head.appendChild(s);
    }
    try { localStorage.setItem('afkSceneBg', key); } catch (e) {}
  }
  function applyAura(key) {
    var old = document.getElementById('afk-scene-aura');
    if (old) old.remove();
    if (AURAS[key]) {
      var s = document.createElement('style');
      s.id = 'afk-scene-aura';
      s.textContent = '#game-screen #battle-view #player-morph-sprite .pm-body,#game-screen #battle-view .party-sprite .pm-body{filter:drop-shadow(0 0 14px ' + AURAS[key].color + ') drop-shadow(0 0 30px ' + AURAS[key].color + ') !important}';
      document.head.appendChild(s);
    }
    try { localStorage.setItem('afkSceneAura', key); } catch (e) {}
  }
  window.__afkScenePick = function (kind, key) {
    if (kind === 'bg') applyBg(key); else applyAura(key);
    openPicker();
  };
  function openPicker() {
    var old = document.getElementById('afk-scene-ov');
    if (old) old.remove();
    var curBg = 'none', curAura = 'none';
    try { curBg = localStorage.getItem('afkSceneBg') || 'none'; curAura = localStorage.getItem('afkSceneAura') || 'none'; } catch (e) {}
    var BTN = 'display:block;width:100%;margin:.35em 0;padding:.7em;border-radius:10px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;cursor:pointer;text-align:left';
    var bgBtns = Object.keys(BGS).map(function (k) {
      return '<button type="button" style="' + BTN + '" onclick="window.__afkScenePick(\'bg\',\'' + k + '\')">' + BGS[k].name + (curBg === k ? ' ✓' : '') + '</button>';
    }).join('') + '<button type="button" style="' + BTN + '" onclick="window.__afkScenePick(\'bg\',\'none\')">原版背景' + (curBg === 'none' ? ' ✓' : '') + '</button>';
    var auraBtns = Object.keys(AURAS).map(function (k) {
      return '<button type="button" style="' + BTN + '" onclick="window.__afkScenePick(\'aura\',\'' + k + '\')">' + AURAS[k].name + (curAura === k ? ' ✓' : '') + '</button>';
    }).join('') + '<button type="button" style="' + BTN + '" onclick="window.__afkScenePick(\'aura\',\'none\')">無光環' + (curAura === 'none' ? ' ✓' : '') + '</button>';
    var ov = document.createElement('div');
    ov.id = 'afk-scene-ov';
    ov.style.cssText = 'position:fixed;inset:0;z-index:100002;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:18px';
    ov.innerHTML = '<div style="background:#0f172a;border:1px solid #b8860b;border-radius:14px;padding:20px;width:min(400px,94vw);max-height:88vh;overflow:auto;color:#e2e8f0">' +
      '<div style="font-weight:bold;font-size:1.1em">🌄 戰鬥背景</div>' + bgBtns +
      '<div style="font-weight:bold;font-size:1.1em;margin-top:.8em">✨ 角色光環</div>' + auraBtns +
      '<div style="color:#94a3b8;font-size:.9em;margin-top:.6em">怪物型態變化（隨機染色/體型）自動生效。</div>' +
      '<button type="button" onclick="document.getElementById(\'afk-scene-ov\').remove()" style="display:block;width:100%;margin-top:.9em;padding:.7em;border-radius:10px;border:none;background:#334155;color:#e2e8f0;cursor:pointer">關閉</button></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { if (e.target === ov) ov.remove(); });
  }
  /* 怪物型態：新出現的怪物隨機染色與體型 */
  var TINTS = ['', 'hue-rotate(90deg)', 'hue-rotate(180deg)', 'hue-rotate(270deg) saturate(1.6)', 'sepia(1) saturate(3) hue-rotate(-20deg)', 'grayscale(.6) brightness(.8)'];
  function tagMobs() {
    var imgs = document.querySelectorAll('#battle-view .mob-img-wrap img:not([data-afk-tint]):not(.mob-anim-shadow):not(.mob-anim-weapon):not(.mob-anim-weapon2):not(.npc-clan-castle-crown)');
    imgs.forEach(function (img) {
      img.setAttribute('data-afk-tint', '1');
      var t = TINTS[Math.floor(Math.random() * TINTS.length)];
      if (t) img.style.setProperty('filter', t, 'important');
      var scale = 0.9 + Math.random() * 0.35;
      img.style.transform = 'scale(' + scale.toFixed(2) + ')';
    });
  }
  function init() {
    var bg = 'none', aura = 'none';
    try { bg = localStorage.getItem('afkSceneBg') || 'none'; aura = localStorage.getItem('afkSceneAura') || 'none'; } catch (e) {}
    if (BGS[bg]) applyBg(bg);
    if (AURAS[aura]) applyAura(aura);
    window.AFK_SETTINGS = window.AFK_SETTINGS || { _items: [], add: function (it) { this._items.push(it); } };
    AFK_SETTINGS.add({ label: '🌄 戰鬥場景', onClick: openPicker });
    setInterval(tagMobs, 900);
    console.log(TAG + ' hooks OK — 戰鬥場景已就緒。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
