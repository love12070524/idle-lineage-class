/* ============================================================================
 * afk-missingimg.js — 缺圖補圖（永久生效、不做開關、不手改核心/assets）
 *
 * 重查依據（工作副本 fork，落後遠端、只作參考）：
 *   - DB.skills 共 200 技，對照 assets/icons/skills/*.png（190 張）→ 缺 13 張。
 *   - DB.mobs 共 511 隻，帶 img: 欄位者 20 隻，全部指向不存在的
 *     assets/icons/monsters/<名>.png（該資料夾只有 14 張：12 寵物＋樓梯＋遺忘之島）。
 *   - 「往上層的樓梯」「遺忘之島」2 隻建築怪無動畫、靠靜態圖，圖檔存在
 *     （190×190 / 300×300 PNG），本包不動它們，僅在 error 時有通用後備。
 *   - js/30-siege-v2.js 的 fallback assets/icons/monsters/default.png 不存在。
 *   - 20 隻攻城/血盟怪本身有動畫（MOB_ANIM_NAMES＋MOB_ANIM_ALIAS，js/09），
 *     戰鬥/圖鑑主圖走 assets/anim/<alias>/idle_0.png 正常；缺的只是靜態後備圖
 *     （mobStillImg 的 fb、_cardMobImg、getIconUrl 直取 img 時會 404）。
 *
 * 作法（四層，任一層生效即可，其餘是安全網）：
 *   1. 補 DB 值：DB.skills[id].img / DB.mobs[id].img 指向相近既有圖
 *      （getIconUrl 優先讀 d.img，js/01；_cardMobImg 優先讀 mob.img，js/15）。
 *   2. 包 getIconUrl / mobStillImg / _cardMobImg：回傳值命中缺圖表就換掉
 *      （含 mobStillImg 的 data-fb 後備清單，避免 onerror 退到缺圖）。
 *   3. MutationObserver 掃描新插入/改 src 的 <img>，命中缺圖表直接換 src
 *      （涵蓋 afk-wiki 等自行拼 skills/<名>.png 的直寫路徑）。
 *   4. document capture 階段攔 img error：命中缺圖表換圖並 stopPropagation，
 *      不讓 inline onerror 把圖藏起來（display:none）或退到 placehold.co；
 *      未知缺圖（icons/skills|monsters/*.png、default.png）換內嵌 SVG data URI；
 *      assets/castle 城門/守護塔幀缺失時退回 anim 靜態幀（僅 error 時，
 *      線上若已有 castle 素材不受影響）。
 *
 * 掛接：index.html </body> 前、afk-mobimgfix.js 之後加一行
 *   <script src="afk-missingimg.js"></script>
 *   （?v= 版號戳由發版流程 stamp-code-versions 補。）
 * 日後上游若補上真圖：移除本外掛標籤即可，核心與 assets 未被改動。
 * ========================================================================== */
(function () {
  'use strict';
  if (window.AFK_MISSINGIMG) return;   // 冪等：重複載入不疊包裝/監聽

  var SKILL_DIR = 'assets/icons/skills/';
  var MON_DIR = 'assets/icons/monsters/';
  var ANIM_DIR = 'assets/anim/';

  // ── 13 技能圖示 → 遊戲內相近既有圖（目標檔皆已確認存在於 assets/icons/skills/）──
  var SKILL_MAP = {
    '爆裂的火球': '燃燒的火球',   // 同 VFX 沿用先例（js/09 SPELL_FX）
    '闇黑波動':   '黑闇之影',
    '致命落雷':   '極道落雷',     // 同 VFX 沿用審判落雷系（js/09）
    '惡魔之吻':   '吸血鬼之吻',   // 同音效編號先例（js/17）
    '復仇尖石':   '地裂術',       // 同 VFX 沿用先例（js/09）
    '大地崩裂':   '震裂術',
    '暈眩':       '衝擊之暈',     // 遺物技能 sk_relic_stun
    '冰凍':       '寒冰氣息',     // sk_relic_freeze
    '麻痺':       '附加劇毒',     // sk_relic_paralyze
    '沉默':       '魔法封印',     // sk_relic_silence（效果本體即 magicseal）
    '緩速':       '緩速術',       // sk_relic_slow
    '石化':       '木乃伊的詛咒', // sk_relic_stone（該技 type:stone）
    '損壞':       '破壞盔甲'      // sk_relic_broken
  };
  var SKILL_ID_MAP = {
    sk_fireball_burst: '爆裂的火球', sk_darkwave: '闇黑波動',
    sk_holy_lightning: '致命落雷', sk_demon_kiss: '惡魔之吻',
    sk_revenge_spike: '復仇尖石', sk_earth_collapse: '大地崩裂',
    sk_relic_stun: '暈眩', sk_relic_freeze: '冰凍', sk_relic_paralyze: '麻痺',
    sk_relic_silence: '沉默', sk_relic_slow: '緩速', sk_relic_stone: '石化',
    sk_relic_broken: '損壞'
  };

  // ── 20 血盟/攻城靜態圖 → 本人動畫 idle_0（alias 依 js/09 MOB_ANIM_ALIAS；
  //    塔/門用自身 anim 資料夾，anim-manifest 確認 idle_:1）──
  var MON_MAP = {
    '依詩蒂': '玩家女騎士', '阿頓': '玩家男騎士',
    '朱利安': '玩家男妖精', '歐薇': '玩家女妖精',
    '喬': '玩家男法師', '賽尼斯': '玩家女法師',
    '特羅斯王子': '玩家王子', '依詩蒂公主': '玩家公主',
    '鋼鐵阿頓': '玩家男騎士', '月光朱利安': '玩家男妖精',
    '月之精靈歐薇': '玩家女妖精', '魔法師喬': '玩家男法師',
    '魔女賽尼斯': '玩家女法師', '闇影格立特': '玩家男黑暗妖精',
    '肯特守護塔': '肯特守護塔', '肯特城門': '肯特城門',
    '海音守護塔': '海音守護塔', '海音城門': '海音城門',
    '風木守護塔': '風木守護塔', '風木城門': '風木城門'
  };
  var MON_ID_MAP = {
    esti_enemy: '依詩蒂', aton_enemy: '阿頓', julian_enemy: '朱利安',
    ovi_enemy: '歐薇', joe_enemy: '喬', senis_enemy: '賽尼斯',
    siege_tower: '肯特守護塔', siege_gate: '肯特城門',
    siege_tower_heine: '海音守護塔', siege_gate_heine: '海音城門',
    siege_tower_ww: '風木守護塔', siege_gate_ww: '風木城門',
    siege_tros: '特羅斯王子', siege_esti: '依詩蒂公主',
    siege_aton: '鋼鐵阿頓', siege_julian: '月光朱利安',
    siege_ovi: '月之精靈歐薇', siege_joe: '魔法師喬',
    siege_senis: '魔女賽尼斯', siege_grit: '闇影格立特'
  };

  // ── 額外安全網：白目玩家 8 職業無動畫名/無靜態圖（js/03 動態註冊動畫，
  //    afk-mobimgfix 只補戰鬥區）；靜態路徑命中時依職業換玩家 idle_0 ──
  var TROLL_MAP = {
    '白目玩家(王族)': '玩家王子', '白目玩家(騎士)': '玩家男騎士',
    '白目玩家(妖精)': '玩家男妖精', '白目玩家(法師)': '玩家男法師',
    '白目玩家(黑妖)': '玩家男黑暗妖精', '白目玩家(龍騎)': '玩家男龍騎士',
    '白目玩家(幻術)': '玩家男幻術士', '白目玩家(戰士)': '玩家男戰士'
  };

  // 未知缺圖通用後備（內嵌 SVG，不依賴外部 placehold.co）
  var PLACEHOLDER = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">' +
    '<rect width="64" height="64" fill="#1e293b"/>' +
    '<text x="32" y="42" font-size="32" fill="#64748b" text-anchor="middle">?</text></svg>');

  // 缺圖完整路徑 → 替代路徑
  var PATH_MAP = {};
  Object.keys(SKILL_MAP).forEach(function (n) {
    PATH_MAP[SKILL_DIR + n + '.png'] = SKILL_DIR + SKILL_MAP[n] + '.png';
  });
  [MON_MAP, TROLL_MAP].forEach(function (table) {
    Object.keys(table).forEach(function (n) {
      PATH_MAP[MON_DIR + n + '.png'] = ANIM_DIR + table[n] + '/idle_0.png';
    });
  });

  function normalize(url) {
    if (!url || typeof url !== 'string') return '';
    var s = url.split('#')[0].split('?')[0];
    try { s = decodeURIComponent(s); } catch (e) { /* 壞 % 序列照原樣比對 */ }
    s = s.replace(/^\.\//, '');
    // 絕對 URL（img.src 讀回時）→ 取 assets/ 起的相對段
    var i = s.indexOf('assets/');
    return i > 0 ? s.slice(i) : s;
  }
  function mapUrl(url) {
    var hit = PATH_MAP[normalize(url)];
    return hit || null;
  }

  function fixImg(img) {
    if (!img || img.tagName !== 'IMG') return false;
    var changed = false;
    var fb = img.getAttribute && img.getAttribute('data-fb');
    if (fb) {
      var parts = fb.split('|').map(function (u) { return mapUrl(u) || u; });
      var joined = parts.join('|');
      if (joined !== fb) { img.setAttribute('data-fb', joined); changed = true; }
    }
    var cur = (img.getAttribute && img.getAttribute('src')) || img.src || '';
    var rep = mapUrl(cur);
    if (rep && normalize(cur) !== rep) {
      img.dataset.afkMissingImg = '1';
      if (img.style && img.style.display === 'none') img.style.display = '';
      img.src = rep;
      changed = true;
    }
    return changed;
  }

  function scan(root) {
    if (!root) return;
    if (root.tagName === 'IMG') fixImg(root);
    if (root.querySelectorAll) {
      var imgs = root.querySelectorAll('img');
      for (var i = 0; i < imgs.length; i++) fixImg(imgs[i]);
    }
  }

  // ── 1. 補 DB 值 ──
  try {
    if (typeof DB !== 'undefined' && DB.skills) {
      Object.keys(SKILL_ID_MAP).forEach(function (id) {
        var sk = DB.skills[id];
        if (sk && !sk.img) sk.img = SKILL_DIR + SKILL_MAP[SKILL_ID_MAP[id]] + '.png';
      });
    }
    if (typeof DB !== 'undefined' && DB.mobs) {
      Object.keys(MON_ID_MAP).forEach(function (id) {
        var mob = DB.mobs[id];
        if (mob) mob.img = ANIM_DIR + MON_MAP[MON_ID_MAP[id]] + '/idle_0.png';
      });
      Object.keys(DB.mobs).forEach(function (id) {
        var mob = DB.mobs[id];
        if (mob && TROLL_MAP[mob.n] && !mob.img) {
          mob.img = ANIM_DIR + TROLL_MAP[mob.n] + '/idle_0.png';
        }
      });
    }
  } catch (e) { /* DB 未就緒時靠下面三層 */ }

  // ── 2. 包核心取圖函式 ──
  function wrap(name, fn) {
    if (typeof window[name] !== 'function' || window[name].__afkMissingImg) return;
    var orig = window[name];
    var wrapped = fn(orig);
    wrapped.__afkMissingImg = true;
    window[name] = wrapped;
  }
  wrap('getIconUrl', function (orig) {
    return function () {
      var url = orig.apply(this, arguments);
      return mapUrl(url) || url;
    };
  });
  wrap('_cardMobImg', function (orig) {
    return function () {
      var url = orig.apply(this, arguments);
      return mapUrl(url) || url;
    };
  });
  wrap('mobStillImg', function (orig) {
    return function () {
      var r = orig.apply(this, arguments);
      if (r && typeof r === 'object') {
        if (r.src) r.src = mapUrl(r.src) || r.src;
        if (Array.isArray(r.fb)) {
          r.fb = r.fb.map(function (u) { return mapUrl(u) || u; });
        }
      }
      return r;
    };
  });

  // ── 4. img error capture 攔截（先於 inline onerror）──
  document.addEventListener('error', function (e) {
    var img = e.target;
    if (!img || img.tagName !== 'IMG') return;
    var cur = normalize((img.getAttribute && img.getAttribute('src')) || img.src || '');
    var rep = PATH_MAP[cur];
    if (!rep && cur === MON_DIR + 'default.png') rep = PLACEHOLDER;   // js/30 fallback
    if (!rep && /^assets\/castle\/(城門|守護塔)\//.test(cur)) {
      rep = ANIM_DIR + (cur.indexOf('城門') >= 0 ? '肯特城門' : '肯特守護塔') + '/idle_0.png';
    }
    if (!rep && /^assets\/icons\/(skills|monsters)\/.+\.png$/.test(cur)) rep = PLACEHOLDER;
    if (!rep || img.dataset.afkMissingImg === 'done') return;
    img.dataset.afkMissingImg = 'done';
    img.removeAttribute && img.removeAttribute('data-fb');
    img.onerror = null;
    if (img.style && img.style.display === 'none') img.style.display = '';
    img.src = rep;
    if (e.stopPropagation) e.stopPropagation();   // 不讓 inline onerror 藏圖/退 placehold
    if (e.preventDefault) e.preventDefault();
  }, true);

  // ── 3. MutationObserver 掃新圖 ──
  function init() {
    scan(document);
    if (typeof MutationObserver !== 'undefined' && document.body) {
      var mo = new MutationObserver(function (records) {
        records.forEach(function (r) {
          if (r.type === 'attributes') fixImg(r.target);
          else if (r.addedNodes) {
            for (var i = 0; i < r.addedNodes.length; i++) scan(r.addedNodes[i]);
          }
        });
      });
      mo.observe(document.body, {
        childList: true, subtree: true, attributes: true,
        attributeFilter: ['src', 'data-fb']
      });
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else init();

  window.AFK_MISSINGIMG = {
    version: 1, pathMap: PATH_MAP, skillMap: SKILL_MAP, monMap: MON_MAP,
    trollMap: TROLL_MAP, placeholder: PLACEHOLDER, mapUrl: mapUrl, fixImg: fixImg
  };
  console.log('[AFK-missingimg] hooks OK — 缺圖補圖已啟用（技能13＋攻城靜態20＋白目玩家8＋default後備）。');
})();
