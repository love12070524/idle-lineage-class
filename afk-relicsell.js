/* ============================================================================
 * afk-relicsell.js — 所有遺物可販售＋可標廢品批次販售（永久生效、不設開關）
 *
 * 小帆 2026-12-22 回報「很多遺物不能販售廢品」。查證原因（核心遺物 370 件本身
 * p=10000、無 noSell/noJunk，逐件販賣本來就可以）：
 *   1. 自家新增遺物被寫死 noJunk：afk-relics2.js 註冊時 d.noJunk=true（20 件），
 *      另一裝置的 relics3／成長聖劍同類寫法 → 物品視窗不顯示「標記為廢品」、
 *      快速廢品勾不到、掉落也不會自動標廢品。
 *   2. afk-relicguard（開關預設開）：快速廢品「全選」刻意跳過所有遺物，
 *      只能逐件手勾 → 批次清遺物等於不能用全選。
 *   3. 廢品批次販售 autoSellJunk 直接給金幣，只有逐件 sellItem 被
 *      afk-mobimgfix 轉成惡搞幣 → 批次賣遺物拿錯貨幣。
 *
 * 本外掛作法（不手改核心、不動其他物品）：
 *   - 執行期把所有遺物定義的 noJunk/noSell 拿掉、p 缺失時補 10000（比照核心
 *     遺物定價，賣價 30%＝3000 起）；每 1.5 秒重掃，晚註冊的遺物也涵蓋。
 *     鎖定（lock）保護不動：上鎖的遺物照樣賣不掉、標不了廢品。
 *   - 包 quickJunkSelectAll／buildQuickHeader（排在 afk-relicguard 之後＝最外層）：
 *     全選與全選框狀態回到「含遺物」的核心行為。
 *   - 包 autoSellJunk：賣出前後比對背包遺物廢品堆疊的減少量，遺物那份金幣
 *     改發惡搞幣（數量比照金幣賣價，與逐件販售同規則）；非遺物照給金幣。
 *   - 包 sellItem 作保險：afk-mobimgfix 在時它已轉換（金幣不增加、本包不重複
 *     轉）；不在時本包自行轉惡搞幣。
 *   - 不動自動販賣規則的「保護遺物」（protectRelic 預設開）：規則不會自動把
 *     遺物標廢品，只有玩家手動標記／快速廢品勾選的才會賣，避免整包遺物被
 *     規則掃掉。要改這條另行拍板。
 *
 * 接線：index.html＋scripts/afk-plugin-block.html 在 afk-mobimgfix.js 後插入
 *   （須在 afk-relicguard 與 afk-mobimgfix 之後），smoke need 加 [AFK-relicsell]。
 * ========================================================================== */
(function () {
'use strict';
var TAG = '[AFK-relicsell]';

function items() { try { return (typeof DB !== 'undefined' && DB.items) ? DB.items : null; } catch (e) { return null; } }
function isRelicDef(d) { return !!(d && d.relic); }
// 獨有遺物：快速廢品「全選」排除，避免誤批次販售（逐件手動賣照常；3.4.105）
var SELECT_ALL_EXCLUDE = { 'relic2_frost_dragon_sword': true, 'relic_romance_ring': true };
function selectAllList(type) {
  return _qjEligibleItems(type).filter(function (i) { return !SELECT_ALL_EXCLUDE[i.id]; });
}

// ---- 1. 遺物定義解禁：noJunk/noSell 拿掉、定價補齊 ----
function unblockRelics() {
  var it = items(); if (!it) return 0;
  var n = 0;
  Object.keys(it).forEach(function (id) {
    var d = it[id];
    if (!isRelicDef(d)) return;
    if (d.noJunk) { d.noJunk = false; n++; }
    if (d.noSell) { d.noSell = false; n++; }
    if (!(d.p > 0)) { d.p = 10000; n++; }
  });
  return n;
}

// ---- 惡搞幣入帳（與 afk-mobimgfix 同一本帳：fb5_pandora_relic_market_v1） ----
function addCoins(coins) {
  if (!(coins > 0)) return null;
  var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
  var st = raw ? JSON.parse(typeof _saveUnwrap === 'function' ? _saveUnwrap(raw) : raw) : { diamonds: 0 };
  st.diamonds = (st.diamonds || 0) + coins;
  if (typeof _lzSet === 'function') _lzSet('fb5_pandora_relic_market_v1', typeof _saveWrap === 'function' ? _saveWrap(JSON.stringify(st)) : JSON.stringify(st));
  return st.diamonds;
}
function logCoins(coins, total, batch) {
  if (typeof logSys === 'function') logSys('<span class="text-cyan-300 font-bold">✦ ' + (batch ? '批次販售遺物' : '販售遺物') + '獲得惡搞幣 ×' + coins + '（目前 ' + total + ' 顆）</span>');
}

function init() {
  unblockRelics();
  setInterval(unblockRelics, 1500); // 晚註冊的遺物（relics3/成長聖劍等）也解禁

  // ---- 2. 快速廢品全選含遺物（蓋過 afk-relicguard 的跳過行為） ----
  if (typeof window.quickJunkSelectAll === 'function' && !window.quickJunkSelectAll.__afkRelicSell) {
    var origSelectAll = window.quickJunkSelectAll;
    window.quickJunkSelectAll = function (type, checked) {
      try {
        if (typeof _qjEligibleItems === 'function' && typeof quickJunk !== 'undefined' && quickJunk[type]) {
          var st = quickJunk[type];
          if (!checked) st.sel = {};
          else selectAllList(type).forEach(function (i) { st.sel[i.uid] = true; });
          if (typeof renderTabs === 'function') renderTabs(true);
          return;
        }
      } catch (e) {}
      return origSelectAll.apply(this, arguments);
    };
    window.quickJunkSelectAll.__afkRelicSell = true;
  }
  if (typeof window.buildQuickHeader === 'function' && !window.buildQuickHeader.__afkRelicSell) {
    var origHeader = window.buildQuickHeader;
    window.buildQuickHeader = function (type) {
      var hdr = origHeader.apply(this, arguments);
      try {
        if (typeof quickJunk !== 'undefined' && quickJunk[type] && quickJunk[type].active && typeof _qjEligibleItems === 'function') {
          var cb = hdr.querySelector('label input[type="checkbox"]');
          if (cb) {
            var list = selectAllList(type), sel = quickJunk[type].sel;
            var all = list.length > 0 && list.every(function (i) { return sel[i.uid]; });
            cb.checked = all;
            cb.indeterminate = !all && list.some(function (i) { return sel[i.uid]; });
          }
        }
      } catch (e) {}
      return hdr;
    };
    window.buildQuickHeader.__afkRelicSell = true;
  }

  // ---- 3. 廢品批次販售：遺物那份改惡搞幣 ----
  if (typeof window.autoSellJunk === 'function' && !window.autoSellJunk.__afkRelicSell) {
    var origAutoSell = window.autoSellJunk;
    window.autoSellJunk = function (manual) {
      var snap = null, goldBefore = 0;
      try {
        unblockRelics();
        if (typeof player !== 'undefined' && player && Array.isArray(player.inv)) {
          goldBefore = player.gold || 0;
          snap = {};
          player.inv.forEach(function (i) {
            var d = items() && items()[i.id];
            if (i.junk && !i.lock && isRelicDef(d)) {
              snap[i.uid] = { cnt: i.cnt || 0, price: (typeof getSellPrice === 'function') ? getSellPrice(i) : Math.floor((d.p || 0) * 0.3) };
            }
          });
        }
      } catch (e) { snap = null; }
      var r = origAutoSell.apply(this, arguments);
      try {
        if (snap && typeof player !== 'undefined' && player) {
          var coins = 0;
          Object.keys(snap).forEach(function (uid) {
            var now = (player.inv || []).find(function (x) { return x.uid === uid; });
            var sold = snap[uid].cnt - (now ? (now.cnt || 0) : 0);
            if (sold > 0) coins += sold * snap[uid].price;
          });
          var gained = (player.gold || 0) - goldBefore;
          if (coins > 0 && gained > 0) {
            coins = Math.min(coins, gained);
            player.gold -= coins;
            var total = addCoins(coins);
            if (total != null) logCoins(coins, total, true);
            if (typeof saveGame === 'function') saveGame();
            if (typeof updateUI === 'function') updateUI();
          }
        }
      } catch (e) {}
      return r;
    };
    window.autoSellJunk.__afkRelicSell = true;
  }

  // ---- 4. 逐件販售保險轉惡搞幣（mobimgfix 已轉時金幣不增加、不重複轉） ----
  if (typeof window.sellItem === 'function' && !window.sellItem.__afkRelicSell) {
    var origSell = window.sellItem;
    window.sellItem = function (uid, count, unitPrice) {
      var item = null, d = null, goldBefore = 0;
      try {
        unblockRelics();
        item = (typeof player !== 'undefined' && player && player.inv || []).find(function (x) { return x.uid === uid; });
        d = item && items() && items()[item.id];
        goldBefore = (typeof player !== 'undefined' && player) ? (player.gold || 0) : 0;
      } catch (e) {}
      var r = origSell.apply(this, arguments);
      try {
        if (isRelicDef(d) && typeof player !== 'undefined' && player && (player.gold || 0) > goldBefore) {
          var coins = player.gold - goldBefore;
          player.gold = goldBefore;
          var total = addCoins(coins);
          if (total != null) logCoins(coins, total, false);
          if (typeof saveGame === 'function') saveGame();
          if (typeof updateUI === 'function') updateUI();
        }
      } catch (e) {}
      return r;
    };
    window.sellItem.__afkRelicSell = true;
  }

  console.log(TAG + ' hooks OK — 所有遺物可販售/標廢品，批次販售遺物給惡搞幣。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
