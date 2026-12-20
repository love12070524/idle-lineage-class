/* ============================================================================
 * afk-polyimg.js — 變身選擇清單改圖片格子（小帆 2026-12-20 指定，永久生效）
 *
 * 變形控制戒指／變形卷軸「指定變身」清單（核心 openPolySelect）原本是純文字按鈕列，
 * 改成圖片格子：每格顯示形態圖＋等級＋名稱，點圖直接選。形態範圍與核心完全一致
 * （原版 POLY_TIERS＋戒指專屬形態、等級與武器限制不變），只換呈現方式。
 * 圖走 morphanim/<形態>/idle_0.png（原版方向）；載入失敗退回純文字格。
 * ========================================================================== */
(function () {
  'use strict';

  var style = document.createElement('style');
  style.textContent =
    '#poly-modal-list.afk-poly-grid{display:grid !important;grid-template-columns:repeat(3,1fr);gap:8px;}' +
    '#poly-modal-list.afk-poly-grid>button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 4px !important;text-align:center;}' +
    '#poly-modal-list.afk-poly-grid img{height:84px;width:100%;object-fit:cover;object-position:center 58%;image-rendering:pixelated;}' +
    '#poly-modal-list.afk-poly-grid .afk-poly-lv{font-size:11px;color:#94a3b8;}' +
    '#poly-modal-list.afk-poly-grid .afk-poly-name{font-size:13px;font-weight:bold;line-height:1.2;}' +
    // 同圖形態盔甲改色分等級（小帆指定）：同組最低等原色，往上依序偏色；清單圖與戰鬥 sprite 同步
    '#poly-modal-list.afk-poly-grid button.afk-armor-1 img{filter:hue-rotate(35deg) saturate(1.6) brightness(1.08);}' +
    '#poly-modal-list.afk-poly-grid button.afk-armor-2 img{filter:hue-rotate(120deg) saturate(1.6) brightness(1.08);}' +
    '#poly-modal-list.afk-poly-grid button.afk-armor-3 img{filter:hue-rotate(210deg) saturate(1.7) brightness(1.1);}' +
    '#poly-modal-list.afk-poly-grid button.afk-armor-4 img{filter:hue-rotate(290deg) saturate(1.8) brightness(1.12);}' +
    '#battle-view .party-sprite img.pm-body.afk-armor-1,#battle-view #player-morph-sprite img.pm-body.afk-armor-1{filter:hue-rotate(35deg) saturate(1.6) brightness(1.08) !important;}' +
    '#battle-view .party-sprite img.pm-body.afk-armor-2,#battle-view #player-morph-sprite img.pm-body.afk-armor-2{filter:hue-rotate(120deg) saturate(1.6) brightness(1.08) !important;}' +
    '#battle-view .party-sprite img.pm-body.afk-armor-3,#battle-view #player-morph-sprite img.pm-body.afk-armor-3{filter:hue-rotate(210deg) saturate(1.7) brightness(1.1) !important;}' +
    '#battle-view .party-sprite img.pm-body.afk-armor-4,#battle-view #player-morph-sprite img.pm-body.afk-armor-4{filter:hue-rotate(290deg) saturate(1.8) brightness(1.12) !important;}';
  (document.head || document.documentElement).appendChild(style);

  function formFolder(name) {
    try {
      var f = (typeof findPolyForm === 'function') ? findPolyForm(name) : null;
      var form = f && f.form;
      if (form && form.img) return form.img;
      if (typeof MORPH_BATTLE_ALIAS !== 'undefined' && MORPH_BATTLE_ALIAS[name]) return MORPH_BATTLE_ALIAS[name];
    } catch (e) { /* 退回名稱 */ }
    return name;
  }

  // 同圖形態分組（2026-12-20 以 idle 圖輪廓比對實測）：同組依等級排序給改色階（0=最低等原色）
  var DUP_GROUPS = [
    ['人形殭屍', '食屍鬼'],
    ['骷髏', '史巴托'],
    ['羅孚妖魔', '阿吐巴妖魔'],
    ['都達瑪拉妖魔', '那魯加妖魔'],
    ['西瑪', '巴土瑟', '黑長者'],
    ['卡士柏', '馬庫爾'],
    ['黑暗巡守', '銀光巡守'],
    ['銀光法師', '黃金法師'],
    ['黃金騎士', '白金騎士']
  ];
  var _rankCache = null;
  function armorRank(name) {
    if (!_rankCache) {
      _rankCache = {};
      DUP_GROUPS.forEach(function (g) {
        var withLv = g.map(function (n) {
          var f = (typeof findPolyForm === 'function') ? findPolyForm(n) : null;
          return { n: n, lv: (f && f.form && f.form.lv) || 0 };
        }).sort(function (a, b) { return a.lv - b.lv; });
        withLv.forEach(function (e, i) { _rankCache[e.n] = i; });
      });
    }
    return _rankCache[name] || 0;
  }

  // 戰鬥 sprite 同步改色（玩家＋傭兵）：依目前變身形態名判定
  function applyBattleArmor() {
    try {
      var apply = function (img, actor) {
        if (!img || !actor) return;
        var name = (typeof _actorMorphName === 'function') ? _actorMorphName(actor) : null;
        var rank = name ? armorRank(name) : 0;
        for (var i = 1; i <= 4; i++) img.classList.toggle('afk-armor-' + i, rank === i);
      };
      var pimg = document.querySelector('#player-morph-sprite img.pm-body');
      if (typeof player !== 'undefined') apply(pimg, player);
      var sprites = document.querySelectorAll('.party-sprite img.pm-body');
      if (typeof party !== 'undefined' && party) sprites.forEach(function (img, i) { apply(img, party[i]); });
    } catch (e) { /* 靜默 */ }
  }

  function toGrid() {
    var list = document.getElementById('poly-modal-list');
    if (!list) return;
    var btns = list.querySelectorAll('button');
    btns.forEach(function (btn) {
      var oc = btn.getAttribute('onclick') || '';
      var m = oc.match(/confirmPolySelect\('[^']*','([^']*)'\)/);
      if (!m) return;
      var name = m[1];
      var lvM = btn.textContent.match(/Lv(\d+)/);
      var rank = armorRank(name);
      if (rank > 0) btn.classList.add('afk-armor-' + Math.min(rank, 4));
      var folder = formFolder(name);
      var img = 'assets/morphanim/' + encodeURIComponent(folder) + '/idle_0.png';
      btn.innerHTML =
        '<img src="' + img + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' +
        '<span class="afk-poly-lv">Lv' + (lvM ? lvM[1] : '') + '</span>' +
        '<span class="afk-poly-name">' + name + '</span>';
    });
    list.classList.add('afk-poly-grid');
  }

  function init() {
    if (typeof window.openPolySelect === 'function' && !window.openPolySelect.__afkPolyImg) {
      var orig = window.openPolySelect;
      window.openPolySelect = function (uid) {
        orig(uid);
        toGrid();
      };
      window.openPolySelect.__afkPolyImg = true;
    }
    setInterval(applyBattleArmor, 300);
    console.log('[AFK-polyimg] hooks OK — 變身清單圖片格子已就緒。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
