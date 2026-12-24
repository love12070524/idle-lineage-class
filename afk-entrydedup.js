/* afk-entrydedup.js — 入口去重（永久，不設開關）
 * 原則：功能本身不刪，只移除「新功能總覽」裡與原指定入口重複的卡片；
 * 總覽只留無其他入口的新功能（每日任務、轉蛋、競技場、轉生技能樹等不動）。
 * 保留位置（本外掛絕不隱藏）：
 *   懸賞委託→席琳神殿 NPC 米拉；無盡試煉塔→地圖列地圖選項；
 *   今日熱點→地圖分類選項；惡搞幣商店→神殿 NPC 金幣婆婆；
 *   轉生→神殿 NPC 艾蕾娜；每日世界王討伐→地圖列左邊按鈕（本外掛確保存在）；
 *   菁英→NPC 凱恩；成就→NPC 賽拉；強化石鑲嵌/合成→NPC 魯比/熔爐婆婆；
 *   寵物/傭兵強化→NPC 馴獸師阿滿；本機紀錄→NPC 紀錄員。
 * 本地工作副本落後遠端、尚無 afk-hub，故以通用 DOM 辨識總覽容器
 * （id/class 含 hub/newfeature，或標題為「新功能總覽」的面板），
 * 只在該容器內依卡片標題比對隱藏；NPC 清單、地圖列、互動視窗一律不碰。
 * 接線：index.html </body> 前、afk-hub 與 afk-extras2 之後加
 *   <script src="afk-entrydedup.js"></script>（版號 query 依發版流程加）
 */
(function () {
'use strict';
var TAG = '[AFK-entrydedup]';

/* ---- 去重清單：key / 保留位置 / 標題比對（正規化後） ---- */
var RULES = [
  { key: 'bounty',    keep: '席琳神殿 NPC 米拉（懸賞委託）',
    test: function (t) { return t.indexOf('懸賞') >= 0 || t.indexOf('米拉') >= 0; } },
  { key: 'tower',     keep: '地圖列地圖選項「無盡試煉塔」',
    test: function (t) { return t.indexOf('試煉塔') >= 0; } },
  { key: 'worldboss', keep: '地圖列左邊按鈕「每日世界王討伐」',
    test: function (t) { return t.indexOf('世界王') >= 0; } },
  { key: 'hotspot',   keep: '地圖分類選項「今日熱點」',
    test: function (t) { return t.indexOf('熱點') >= 0; } },
  { key: 'coinshop',  keep: '席琳神殿 NPC 金幣婆婆（惡搞幣商店）',
    test: function (t) { return t.indexOf('惡搞幣商店') >= 0 || t.indexOf('金幣婆婆') >= 0; } },
  { key: 'rebirth',   keep: '席琳神殿 NPC 艾蕾娜（轉生）',
    test: function (t) {
      if (t.indexOf('技能樹') >= 0 || t.indexOf('被動') >= 0) return false; /* 轉生技能樹/被動是總覽獨有，保留 */
      return t === '轉生' || t.indexOf('轉生') === 0 || t.indexOf('艾蕾娜') >= 0 || t.indexOf('輪迴祭司') >= 0;
    } },
  { key: 'elite',     keep: '席琳神殿 NPC 凱恩（菁英獵手）',
    test: function (t) { return /菁英(變異|獵手|誘餌|討伐)/.test(t) || t.indexOf('凱恩') >= 0; } },
  { key: 'achieve',   keep: '席琳神殿 NPC 賽拉（成就紀錄）',
    test: function (t) { return t.indexOf('成就') >= 0 || t.indexOf('賽拉') >= 0; } },
  { key: 'gems',      keep: '席琳神殿 NPC 魯比（強化石鑲嵌）/熔爐婆婆（強化石合成）',
    test: function (t) { return t.indexOf('強化石鑲嵌') >= 0 || t.indexOf('強化石合成') >= 0 || t.indexOf('熔爐婆婆') >= 0; } },
  { key: 'petenh',    keep: '席琳神殿 NPC 馴獸師阿滿（寵物傭兵強化）',
    test: function (t) { return t.indexOf('寵物傭兵強化') >= 0 || t.indexOf('寵物強化') >= 0 || t.indexOf('傭兵強化') >= 0 || t.indexOf('阿滿') >= 0; } },
  { key: 'records',   keep: '席琳神殿 NPC 紀錄員（本機紀錄）',
    test: function (t) { return t.indexOf('本機紀錄') >= 0 || t.indexOf('紀錄員') >= 0; } }
];

function norm(s) {
  return String(s || '').replace(/[\s　:：·・\-—_\/\\|()（）【】\[\]<>「」『』!！?？,，。、;；~～+＋*＊#＃@＠]/g, '')
    .replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, ''); /* 去 emoji/圖示字元，只留中英數 */
}
function walk(root, out) {
  if (!root) return out;
  var kids = root.children || [];
  for (var i = 0; i < kids.length; i++) { out.push(kids[i]); walk(kids[i], out); }
  return out;
}
function attr(el, name) {
  try { return (el.getAttribute && el.getAttribute(name)) || el[name] || ''; } catch (e) { return ''; }
}
function isClickable(el) {
  var tag = (el.tagName || '').toUpperCase();
  if (tag === 'BUTTON' || tag === 'A') return true;
  if (attr(el, 'onclick') || typeof el.onclick === 'function') return true;
  if (attr(el, 'role') === 'button') return true;
  var cls = String(el.className || '');
  return /(^|[\s_-])(hub-item|hub-card|feature-item|feature-card|menu-item|card|item|btn)([\s_-]|$)/.test(cls);
}
function titleOf(el) {
  /* 優先取標題子元素，避免說明文字提到關鍵字就誤藏（例：每日任務說明含「懸賞」） */
  var desc = walk(el, []);
  for (var i = 0; i < desc.length; i++) {
    var d = desc[i], tag = (d.tagName || '').toUpperCase(), cls = String(d.className || '');
    if (/^H[1-6]$/.test(tag) || tag === 'STRONG' || tag === 'B' ||
        /(^|[\s_-])(title|name|label|head)([\s_-]|$)/.test(cls)) {
      var t = norm(d.textContent);
      if (t) return t;
    }
  }
  var lines = String(el.textContent || '').split(/\n+/);
  for (var j = 0; j < lines.length; j++) { var n = norm(lines[j]); if (n) return n; }
  return '';
}
function matchRule(title) {
  if (!title) return null;
  for (var i = 0; i < RULES.length; i++) if (RULES[i].test(title)) return RULES[i];
  return null;
}
function containsEl(ancestor, el) {
  var n = el;
  while (n) { if (n === ancestor) return true; n = n.parentNode; }
  return false;
}
function isProtected(el) {
  /* 保留入口所在區絕不當總覽：地圖列、神殿 NPC、互動視窗 */
  var ids = ['map-category', 'map-select', 'town-npc-map', 'town-view', 'interaction-content'];
  for (var i = 0; i < ids.length; i++) {
    var p = document.getElementById(ids[i]);
    if (p && containsEl(el, p)) return true;
  }
  return false;
}
function findHubs() {
  var all = walk(document.body, []), cands = [], i, el;
  for (i = 0; i < all.length; i++) {
    el = all[i];
    var tag = (el.tagName || '').toUpperCase();
    if (tag === 'BUTTON' || tag === 'A' || tag === 'SELECT' || tag === 'OPTION') continue;
    var idcls = (String(el.id || '') + ' ' + String(el.className || '')).toLowerCase();
    if (/(hub|new[-_]?feature)/.test(idcls) || attr(el, 'data-hub') || attr(el, 'data-afk-hub')) cands.push(el);
  }
  /* 標題辨識：標題文字為「新功能總覽/新功能」的面板，往上找含多個可點項的最小容器 */
  for (i = 0; i < all.length; i++) {
    el = all[i];
    var t2 = (el.tagName || '').toUpperCase();
    if (t2 === 'BUTTON' || t2 === 'A') continue;
    if ((el.children || []).length > 2) continue;
    var txt = norm(el.textContent);
    if (txt !== '新功能總覽' && txt !== '新功能') continue;
    var node = el.parentNode, hops = 0;
    while (node && node !== document.body && hops < 6) {
      var clicks = walk(node, []).filter(isClickable);
      if (clicks.length >= 3 && !isProtected(node)) { cands.push(node); break; }
      node = node.parentNode; hops++;
    }
  }
  /* 去掉被其他候選包住的內層、受保護區、以及可點項太少的 */
  cands = cands.filter(function (c, idx) {
    if (isProtected(c)) return false;
    if (walk(c, []).filter(isClickable).length < 2) return false;
    return !cands.some(function (o, j) { return j !== idx && o !== c && containsEl(o, c); });
  });
  return cands;
}
function hideCard(el, hub, rule) {
  var node = el;
  /* 往上包到卡片層：父層只含這一項（或文字幾乎相同）才一起藏，避免留空格；
     父層含其他可點項就停，不誤藏鄰居。 */
  while (node.parentNode && node.parentNode !== hub) {
    var p = node.parentNode;
    var clicks = walk(p, []).filter(isClickable);
    if (clicks.length > 1) break;
    if ((p.children || []).length > 1 && norm(p.textContent) !== norm(el.textContent)) break;
    node = p;
  }
  if (node.getAttribute && node.getAttribute('data-afk-dedup')) return false;
  try { node.setAttribute('data-afk-dedup', rule.key); } catch (e) {}
  try { node.setAttribute('aria-hidden', 'true'); } catch (e) {}
  node.style.display = 'none';
  return true;
}
function hideEmptySections(hub) {
  walk(hub, []).forEach(function (el) {
    var idcls = (String(el.id || '') + ' ' + String(el.className || '')).toLowerCase();
    if (!/(section|category|group)/.test(idcls)) return;
    if (el.style && el.style.display === 'none') return;
    var clicks = walk(el, []).filter(isClickable);
    if (!clicks.length) return;
    var visible = clicks.some(function (c) {
      var n = c;
      while (n && n !== hub) { if (n.style && n.style.display === 'none') return false; n = n.parentNode; }
      return true;
    });
    if (!visible) el.style.display = 'none';
  });
}
function dedupHubs() {
  var hidden = [];
  findHubs().forEach(function (hub) {
    walk(hub, []).filter(isClickable).forEach(function (el) {
      if (el.id === 'afk-worldboss-btn') return;
      var title = titleOf(el);
      var rule = matchRule(title);
      if (rule && hideCard(el, hub, rule)) hidden.push(rule.key + ':' + title);
    });
    hideEmptySections(hub);
  });
  return hidden;
}

/* ---- 每日世界王討伐：回地圖列左邊原指定 ---- */
function todayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function openBossOverlay() {
  var old = document.getElementById('afk-worldboss-ov');
  if (old && old.remove) old.remove();
  var done = (typeof player !== 'undefined' && player && player.afkWeeklyBoss === todayKey());
  var ov = document.createElement('div');
  ov.id = 'afk-worldboss-ov';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9999;display:flex;align-items:center;justify-content:center';
  ov.innerHTML = '<div style="background:#0f172a;border:1px solid #7f1d1d;border-radius:12px;max-width:420px;width:92%">' +
    '<div style="padding:1em;line-height:1.9"><h3>每日世界王討伐</h3>' +
    '<p>每日可挑戰一次強化頭目，勝利獎勵惡搞幣 150,000～300,000（依當日世界王種類）＋遺物卷軸隨機一張，每日更新種類與獎勵、每日重置挑戰次數。</p>' +
    (done ? '<p class="text-slate-400">今日已挑戰，明天再來。</p>'
          : '<button type="button" class="btn" onclick="window.__afkWeeklyBoss&&window.__afkWeeklyBoss();var o=document.getElementById(\'afk-worldboss-ov\');if(o)o.remove()">挑戰世界王</button>') +
    '</div><button type="button" class="btn" style="display:block;width:92%;margin:0 auto 1em" onclick="document.getElementById(\'afk-worldboss-ov\').remove()">關閉</button></div>';
  document.body.appendChild(ov);
}
function ensureWorldBossBtn() {
  var sel = document.getElementById('map-category');
  if (!sel || !sel.parentNode) return false;
  var btn = document.getElementById('afk-worldboss-btn');
  if (!btn) {
    btn = document.createElement('button');
    btn.id = 'afk-worldboss-btn'; btn.type = 'button';
    btn.className = 'bg-red-950 hover:bg-red-900 px-3 py-1 text-red-200 font-bold border border-red-700 rounded text-sm shadow-md whitespace-nowrap';
    btn.onclick = openBossOverlay;
  }
  /* 名稱固定、前面不要圖片/emoji：清掉子元素只留純文字 */
  if (btn.textContent !== '每日世界王討伐' || (btn.children || []).length) btn.textContent = '每日世界王討伐';
  if (!btn.onclick && !attr(btn, 'onclick')) btn.onclick = openBossOverlay;
  if (btn.style && btn.style.display === 'none') btn.style.display = '';
  try { btn.removeAttribute && btn.removeAttribute('aria-hidden'); } catch (e) {}
  try { btn.removeAttribute && btn.removeAttribute('data-afk-dedup'); } catch (e) {}
  /* 地圖列左邊：緊貼 map-category 之前（extras2 原指定位置） */
  if (btn.parentNode !== sel.parentNode || btn.nextSibling !== sel) sel.parentNode.insertBefore(btn, sel);
  /* 地圖列若有第二顆同名按鈕（無 id 的複製品）移除，只留這一顆 */
  walk(sel.parentNode, []).forEach(function (el) {
    if (el !== btn && (el.tagName || '').toUpperCase() === 'BUTTON' && norm(el.textContent) === '每日世界王討伐' && el.remove) el.remove();
  });
  return true;
}

var scanning = false;
function scan() {
  if (scanning || !document.body) return [];
  scanning = true;
  try {
    var hidden = dedupHubs();
    ensureWorldBossBtn();
    return hidden;
  } catch (e) {
    try { console.warn(TAG + ' scan 失敗', e); } catch (e2) {}
    return [];
  } finally { scanning = false; }
}
window.__afkEntryDedup = { scan: scan, rules: RULES.map(function (r) { return { key: r.key, keep: r.keep }; }) };

function init() {
  scan();
  /* 總覽多半是點開才渲染：MutationObserver 跟上重繪；自身隱藏造成的變動由 scanning 擋掉重入，
     且已藏卡片有 data-afk-dedup 標記不會重複處理。 */
  if (typeof MutationObserver === 'function' && document.body) {
    var timer = null;
    var ob = new MutationObserver(function () {
      if (timer) return;
      timer = setTimeout(function () { timer = null; scan(); }, 120);
    });
    ob.observe(document.body, { childList: true, subtree: true });
  }
  /* 有界重試：涵蓋地圖列/總覽晚載入，不留常駐 interval（手機效能） */
  var tries = 0;
  var iv = setInterval(function () { scan(); if (++tries >= 10) clearInterval(iv); }, 600);
  console.log(TAG + ' hooks OK — 總覽重複入口隱藏，保留 NPC/地圖列原指定，世界王回地圖列左邊。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
