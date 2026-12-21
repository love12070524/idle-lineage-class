/* ============================================================================
 * afk-invfilter.js — 道具欄篩選（永久生效）
 *
 * 在武器/防具/道具三個分頁上方加篩選列：全部/遺物/卷軸/強化石/藥水/技能書/材料/其他。
 * 點選後只顯示符合的物品；選擇會記住，重繪後自動套用。
 * ========================================================================== */
(function () {
'use strict';

var CATS = [
  { id: 'all', n: '全部' },
  { id: 'relic', n: '遺物' },
  { id: 'scroll', n: '卷軸' },
  { id: 'gem', n: '強化石' },
  { id: 'pot', n: '藥水' },
  { id: 'skillbk', n: '技能書' },
  { id: 'etc', n: '材料' },
  { id: 'other', n: '其他' }
];
var state = {}; // panelId -> catId

function catOf(id) {
  try {
    var d = DB.items[id];
    if (!d) return 'other';
    if (d.relic) return 'relic';
    if (id.indexOf('gem_') === 0) return 'gem';
    if (d.type === 'scroll' || id.indexOf('scroll') >= 0 || (d.eff && String(d.eff).indexOf('scroll') >= 0)) return 'scroll';
    if (d.type === 'pot') return 'pot';
    if (d.type === 'skillbk') return 'skillbk';
    if (d.type === 'etc') return 'etc';
    if (d.type === 'wpn' || d.type === 'arm' || d.type === 'acc') return 'equip';
    return 'other';
  } catch (e) { return 'other'; }
}
function matchCat(cat, id) {
  if (cat === 'all') return true;
  var c = catOf(id);
  if (cat === 'other') return c === 'other' || c === 'equip';
  return c === cat;
}
function itemIdOfEl(el) {
  try {
    var uid = el.getAttribute('data-tip-uid');
    if (!uid || typeof player === 'undefined' || !player) return null;
    var it = (player.inv || []).find(function (i) { return String(i.uid) === String(uid); });
    return it ? it.id : null;
  } catch (e) { return null; }
}
function applyFilter(panel) {
  if (!panel) return;
  var cat = state[panel.id] || 'all';
  panel.querySelectorAll('.list-item').forEach(function (el) {
    var id = itemIdOfEl(el);
    if (!id || matchCat(cat, id)) el.style.removeProperty('display');
    else el.style.setProperty('display', 'none', 'important');
  });
  panel.querySelectorAll('.classic-grid-empty').forEach(function (el) {
    if (cat === 'all') el.style.removeProperty('display');
    else el.style.setProperty('display', 'none', 'important');
  });
  panel.querySelectorAll('.afk-invfilter-btn').forEach(function (b) {
    var on = b.getAttribute('data-cat') === cat;
    b.style.background = on ? '#8b6a2f' : 'rgba(15,23,42,.85)';
    b.style.color = on ? '#fff7e0' : '#cbd5e1';
    b.style.borderColor = on ? '#d4a94e' : '#475569';
  });
}
function injectBar(panel) {
  if (!panel || panel.querySelector('.afk-invfilter-bar')) return;
  var bar = document.createElement('div');
  bar.className = 'afk-invfilter-bar classic-list-toolbar';
  bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;padding:6px 4px 2px';
  CATS.forEach(function (c) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'afk-invfilter-btn';
    b.setAttribute('data-cat', c.id);
    b.textContent = c.n;
    b.style.cssText = 'font-size:12px;padding:3px 9px;border-radius:999px;border:1px solid #475569;background:rgba(15,23,42,.85);color:#cbd5e1;cursor:pointer';
    b.addEventListener('click', function (ev) {
      ev.stopPropagation();
      state[panel.id] = c.id;
      applyFilter(panel);
    });
    bar.appendChild(b);
  });
  panel.insertBefore(bar, panel.firstChild);
}
function refreshAll() {
  ['tab-weapons', 'tab-armors', 'tab-items'].forEach(function (pid) {
    var panel = document.getElementById(pid);
    if (!panel) return;
    injectBar(panel);
    applyFilter(panel);
  });
}
window.__afkInvFilterSet = function (panelId, cat) { state[panelId] = cat; var p = document.getElementById(panelId); if (p) applyFilter(p); };
window.__afkInvFilterRefresh = function () { refreshAll(); };

function init() {
  if (typeof window.renderTabs === 'function' && !window.renderTabs.__afkInvFilter) {
    var orig = window.renderTabs;
    window.renderTabs = function () { var r = orig.apply(this, arguments); try { refreshAll(); } catch (e) {} return r; };
    window.renderTabs.__afkInvFilter = true;
  }
  console.log('[AFK-invfilter] hooks OK — 道具欄篩選已就緒。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
