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
    '#poly-modal-list.afk-poly-grid{display:grid !important;grid-template-columns:repeat(6,1fr);gap:4px;grid-auto-rows:max-content;align-content:start;}' +
    '#poly-modal-list.afk-poly-grid>button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:5px 3px !important;text-align:center;height:auto !important;min-height:78px;}' +
    '#poly-modal-list.afk-poly-grid .afk-poly-imgwrap{height:48px;width:100%;overflow:hidden;position:relative;flex:none;}' +
    '#poly-modal-list.afk-poly-grid img{max-width:100%;max-height:48px;width:auto;height:auto;object-fit:contain;image-rendering:pixelated;}' +
    '#poly-modal-list.afk-poly-grid .afk-poly-lv{font-size:9px;color:#94a3b8;}' +
    '#poly-modal-list.afk-poly-grid .afk-poly-name{font-size:10px;font-weight:bold;line-height:1.15;}' +
    // 全形態盔甲改色分等級（小帆指定「全都改上」）：依等級帶偏色，同圖形態再疊組內階差；清單圖與戰鬥 sprite 同步（filter 由 JS 動態設定）
    '';
  (document.head || document.documentElement).appendChild(style);


  /* 正面夾對照表（3.4.20 實圖比對）：清單圖一律用正面圖 */
  var FLIP_LEFT = { '亞力安': 1, '人形殭屍': 1, '侏儒': 1, '克特': 1, '卡司特王': 1, '卡士柏': 1, '反王肯恩': 1, '史巴托': 1, '哥布林': 1, '地靈': 1, '多羅': 1, '獨眼巨人': 1, '死亡騎士': 1, '烈焰的死亡騎士': 1, '真死亡騎士 冥皇丹特斯': 1, '食屍鬼': 1, '騎士范德': 1, '骷髏': 1, '骷髏弓箭手': 1, '骷髏斧手': 1 }; // 小帆指定：側面圖統一面朝左，原圖朝右者水平翻轉
  var FRONT_SFX = { '死亡騎士': 'F', '烈焰的死亡騎士': 'F', '白金騎士': 'F', '真死亡騎士 冥皇丹特斯': 'F', '銀光騎士': 'F', '黃金騎士': 'F', '黑暗騎士': 'F' }; // 小帆指定：清單圖統一側面（原夾多為側面，騎士類原夾是正面故用 F 夾側面）

  var ANIM_FORMS = {'安塔瑞斯':1,'林德拜爾':1,'吉爾塔斯':1,'伊弗利特':1,'冰之女王':1,'傲慢的潔尼斯女王':1,'暗殺軍王史雷佛':1,'魔獸軍王巴蘭卡':1,'法令軍王蕾雅':1,'闇黑君王':1,'血騎士':1,'魂騎士':1,'暗黑火焰戰士':1,'暗黑火焰弓箭手':1,'黑暗復仇者':1,'黑法師':1,'魔族暗殺團':1,'哈汀之影':1,'邪惡的鐮刀死神':1,'不滅的巫妖':1,'不死的木乃伊王':1,'梅杜莎':1,'奇美拉':1,'骨龍':1,'翼龍':1,'白面金毛九尾狐・玉藻':1,'暗黑思克巴女皇':1,'大地荒龍':1,'深淵之主':1,'混沌':1};
  var FLAME_FORMS = {'烈焰死騎':1,'冰焰死騎':1,'雷焰死騎':1,'聖焰死騎':1,'血焰死騎':1,'幻紫焰死騎':1,'翡翠焰死騎':1,'櫻焰死騎':1,'暗影焰死騎':1,'星辰焰死騎':1};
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

  // 等級帶改色：等級越高偏色越多；同圖組內再加階差，確保同圖也分得開
  function armorFilter(name, lv) {
    var hue = 0, sat = 1.1, bri = 1.0;
    if (lv >= 80) { hue = 280; sat = 1.8; bri = 1.12; }
    else if (lv >= 70) { hue = 230; sat = 1.7; bri = 1.1; }
    else if (lv >= 60) { hue = 170; sat = 1.6; bri = 1.08; }
    else if (lv >= 50) { hue = 110; sat = 1.55; bri = 1.06; }
    else if (lv >= 40) { hue = 55; sat = 1.5; bri = 1.04; }
    else if (lv >= 30) { hue = 20; sat = 1.35; bri = 1.02; }
    hue += armorRank(name) * 45;
    return 'none'; // 小帆指定全部原色，不改色
  }
  function formLv(name) {
    var f = (typeof findPolyForm === 'function') ? findPolyForm(name) : null;
    return (f && f.form && f.form.lv) || 0;
  }

  // 戰鬥 sprite 同步改色（玩家＋傭兵）：依目前變身形態名判定
  function applyBattleArmor() {
    try {
      var apply = function (img, actor) {
        if (!img || !actor) return;
        var name = (typeof _actorMorphName === 'function') ? _actorMorphName(actor) : null;
        if (name && !ANIM_FORMS[name] && !/^flamedk\d+$/.test(name)) { var _f = armorFilter(name, formLv(name)); if (_f && _f !== 'none') img.style.setProperty('filter', _f, 'important'); else img.style.removeProperty('filter'); }
        else if (name) img.style.removeProperty('filter');
        else img.style.removeProperty('filter');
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
      var lv2 = lvM ? parseInt(lvM[1], 10) : 0;
      btn.setAttribute('data-afk-filter', (ANIM_FORMS[name] || FLAME_FORMS[name]) ? 'none' : armorFilter(name, lv2));
      var folder = formFolder(name);
      var _ff = (typeof findPolyForm === 'function') ? findPolyForm(name) : null; var _form = _ff && _ff.form;
      // 夏納（維持職業外觀）／真夏納（職業式變身）沒有 morphanim 圖，走 classanim：依玩家 avatar、正面（d5 南向）、unarmed 全職業皆有（3.4.64 修破圖）
      var _av = (typeof player !== 'undefined' && player && player.avatar) || (typeof ATK_AV_BY_CLS !== 'undefined' && typeof player !== 'undefined' && player && ATK_AV_BY_CLS[player.cls]) || '王子';
      var img, fbImg = '';
      if (_form && _form.classMorph) {
        img = 'assets/classanim/' + encodeURIComponent(name + _av + 'd5') + '/unarmed_idle_0.png';
        fbImg = 'assets/classanim/' + encodeURIComponent(name + _av) + '/unarmed_idle_0.png';
      } else if (_form && _form.keepClassAppearance) {
        img = 'assets/classanim/' + encodeURIComponent(_av + 'd5') + '/unarmed_idle_0.png';
        fbImg = 'assets/classanim/' + encodeURIComponent(_av) + '/unarmed_idle_0.png';
      } else if (name === '變形怪首領' || ANIM_FORMS[name]) {
        img = 'assets/anim/' + encodeURIComponent(name) + '/idle_0.png';
      } else {
        img = 'assets/morphanim/' + encodeURIComponent(folder + (FRONT_SFX[folder] || '')) + '/idle_0.png';
        if (FRONT_SFX[folder]) fbImg = 'assets/morphanim/' + encodeURIComponent(folder) + '/idle_0.png';
      }
      if (_form && (_form.classMorph || _form.keepClassAppearance)) btn.setAttribute('data-afk-filter', 'none'); // 職業圖不套盔甲改色（與戰鬥畫面一致）
      btn.innerHTML =
        '<span class="afk-poly-imgwrap"><img src="' + img + '" data-fb-src="' + fbImg + '" alt="" loading="lazy" style="filter:' + btn.getAttribute('data-afk-filter') + (FLIP_LEFT[folder] ? ';transform:scaleX(-1)' : '') + '" onerror="if(this.dataset.fbSrc&&!this.dataset.fb){this.dataset.fb=1;this.src=this.dataset.fbSrc;}else{this.style.display=\'none\';}"></span>' +
        '<span class="afk-poly-lv">Lv' + (lvM ? lvM[1] : '') + '</span>' +
        '<span class="afk-poly-name ' + ((_form && _form.c) || '') + '"' + ((_form && _form._afkColor) ? ' style="color:' + _form._afkColor + '"' : '') + '>' + name + '</span>';
      // 小帆指定：等級沒到的形態一樣顯示圖片，但不能使用（變灰＋標示等級不足）
      var _plv = (typeof player !== 'undefined' && player && player.lv) || 0;
      if (lv2 > _plv) {
        btn.removeAttribute('onclick');
        btn.style.opacity = '0.45';
        btn.style.filter = 'grayscale(0.6)';
        btn.style.cursor = 'not-allowed';
        var _nm = btn.querySelector('.afk-poly-name');
        if (_nm) _nm.innerHTML += '<span style="display:block;font-size:10px;color:#f87171">等級不足</span>';
      }
    });
    list.classList.add('afk-poly-grid');
    // 依每張圖的實際內容範圍縮放置中：不裁切、不忽大忽小（小帆 2026-12-22 回報圖片奇怪）
    list.querySelectorAll('.afk-poly-imgwrap img').forEach(function (img) {
      var fit = function () {
        try {
          var w = img.naturalWidth, h = img.naturalHeight;
          if (!w || !h) return;
          var cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          var cx = cv.getContext('2d');
          cx.drawImage(img, 0, 0);
          var data = cx.getImageData(0, 0, w, h).data;
          var minX = w, minY = h, maxX = -1, maxY = -1;
          for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
            if (data[(y * w + x) * 4 + 3] > 10) {
              if (x < minX) minX = x; if (x > maxX) maxX = x;
              if (y < minY) minY = y; if (y > maxY) maxY = y;
            }
          }
          if (maxX < 0) return;
          var bw = maxX - minX + 1, bh = maxY - minY + 1;
          var wrap = img.parentElement;
          var wrapW = wrap.clientWidth || 60, wrapH = wrap.clientHeight || 48;
          var s = Math.min(wrapH / bh, wrapW / bw, 3);
          var flip = (img.style.transform || '').indexOf('scaleX(-1)') >= 0;
          img.style.width = Math.round(w * s) + 'px';
          img.style.height = Math.round(h * s) + 'px';
          img.style.maxWidth = 'none';
          img.style.maxHeight = 'none';
          img.style.position = 'absolute';
          img.style.left = '50%';
          img.style.top = '50%';
          var cxOff = (minX + bw / 2) * s - (w * s) / 2;
          var cyOff = (minY + bh / 2) * s - (h * s) / 2;
          img.style.transform = 'translate(calc(-50% ' + (flip ? '+' : '-') + ' ' + Math.abs(Math.round(cxOff)) + 'px), calc(-50% - ' + Math.round(cyOff) + 'px))' + (flip ? ' scaleX(-1)' : '');
        } catch (e) {}
      };
      if (img.complete && img.naturalWidth) fit();
      else img.addEventListener('load', fit);
    });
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
    if (typeof window.confirmPolySelect === 'function' && !window.confirmPolySelect.__afkPolyLv) {
      var origConfirm = window.confirmPolySelect;
      window.confirmPolySelect = function (uid, name) {
        try {
          var f = (typeof findPolyForm === 'function') ? findPolyForm(name) : null;
          if (f && f.form && typeof player !== 'undefined' && player && (f.form.lv || 0) > (player.lv || 1)) {
            if (typeof logSys === 'function') logSys('<span class="text-red-400">等級不足（需 Lv' + f.form.lv + '），無法變身為「' + name + '」。</span>');
            return;
          }
        } catch (e) {}
        return origConfirm.apply(this, arguments);
      };
      window.confirmPolySelect.__afkPolyLv = true;
    }
    console.log('[AFK-polyimg] hooks OK — 變身清單圖片格子已就緒。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
