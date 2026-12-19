/* afk-hastepot.js — 二段／三段加速藥水（全職業、雜貨商人販售）
 * 二段 +66%（50,000）、三段 +100%（200,000），持續 300 秒（同自我加速藥水）。
 * 與一段加速／加速術／裝備常駐加速不疊加，取最高段：
 *   喝二／三段時同時寫入 buffs.haste（核心加速狀態、圖示與自動邏輯共用），
 *   攻速與移速再依段數修正為總 +66%／+100%（不是在 +33% 上再疊）。
 * 自動使用：沿用「自我加速藥水」勾選框，優先喝背包內最高段；
 *   背包沒有二／三段時維持原邏輯（喝／自動購買一段），不自動購買高價二／三段。
 * 圖示：以強化綠色藥水（翡翠藥水.png）瓶身改色，二段紫色、三段金色
 *   （assets/icons/items/二段加速藥水.png／三段加速藥水.png）。
 */
(function () {
  'use strict';
  var TAG = '[AFK-hastepot]';
  var DUR = 300;
  var TIERS = {
    afk_potion_haste2: { tier: 2, mult: 1.66, pct: 66, price: 50000,
      n: '二段加速藥水', eff: 'afk_haste2', c: 'text-purple-300',
      img: 'assets/icons/items/二段加速藥水.png' },
    afk_potion_haste3: { tier: 3, mult: 2.0, pct: 100, price: 200000,
      n: '三段加速藥水', eff: 'afk_haste3', c: 'text-yellow-300',
      img: 'assets/icons/items/三段加速藥水.png' }
  };
  var TIER_OF_ITEM = { potion_haste: 1, afk_potion_haste2: 2, afk_potion_haste3: 3 };

  function registerItems() {
    if (typeof DB === 'undefined' || !DB.items) return false;
    Object.keys(TIERS).forEach(function (id) {
      var t = TIERS[id];
      DB.items[id] = {
        n: t.n, type: 'pot', req: 'all', p: t.price, c: t.c, img: t.img,
        eff: t.eff, dur: DUR, gachaWeight: 0,
        d: '【' + (t.tier === 3 ? '三段加速' : '二段加速') + '】飲下後身體變得極為輕盈，' +
           '攻擊速度與移動速度 +' + t.pct + '%，持續 ' + DUR + ' 秒（5 分鐘）。' +
           '全職業皆可使用，雜貨商人販售，售價 ' + t.price.toLocaleString() + ' 金幣。' +
           '與自我加速藥水（一段 +33%）／加速術／強力加速術／裝備常駐加速不疊加，永遠取最高段生效' +
           '（本藥水生效時總加速為 +' + t.pct + '%，不是再往上疊加）；' +
           '高段加速生效期間，較低段加速藥水不會被消耗。' +
           '自動使用：勾選設定中的「自我加速藥水」後，會優先喝背包內最高段加速藥水' +
           '（三段優先於二段、二段優先於一段），背包沒有二／三段時維持原一段自動使用邏輯；' +
           '本藥水價格較高，不會被自動購買，需自行向雜貨商人購買備貨。'
      };
    });
    return true;
  }

  function registerShop() {
    if (typeof SHOP_LISTS === 'undefined' || !SHOP_LISTS) return;
    Object.keys(SHOP_LISTS).forEach(function (k) {
      var list = SHOP_LISTS[k];
      if (!Array.isArray(list) || list.indexOf('potion_haste') < 0) return;
      ['afk_potion_haste3', 'afk_potion_haste2'].forEach(function (id) {
        if (list.indexOf(id) >= 0) return;
        list.splice(list.indexOf('potion_haste') + 1, 0, id);
      });
    });
  }

  function activeTier(p) {
    var b = (p && p.buffs) || {};
    if ((b.afk_haste3 || 0) > 0) return 3;
    if ((b.afk_haste2 || 0) > 0) return 2;
    return 0;
  }
  function tierMult(tier) { return tier === 3 ? 2.0 : (tier === 2 ? 1.66 : 1); }
  // 核心已套用的加速倍率（一段 +33%）：buffs.haste／裝備常駐／傭兵常駐藥水
  function coreFactor(p, forMove) {
    var b = (p && p.buffs) || {};
    if ((b.haste || 0) > 0 || (p && p._equipHaste)) return 1.33;
    if (!forMove && p && p._mercPermanentPotions) return 1.33;
    return 1;
  }
  // 把核心結果修正到目標段數：間隔 ×（核心倍率／目標倍率）
  function correction(p, forMove) {
    var tier = activeTier(p);
    if (!tier) return 1;
    return coreFactor(p, forMove) / tierMult(tier);
  }

  function install() {
    if (!registerItems()) return false;
    registerShop();
    if (typeof BUFF_NAMES !== 'undefined' && BUFF_NAMES) {
      BUFF_NAMES.afk_haste2 = '二段加速';
      BUFF_NAMES.afk_haste3 = '三段加速';
    }
    // 自動使用勾選框文字同步
    try {
      var chk = document.getElementById('set-haste');
      var label = chk && chk.parentElement && chk.parentElement.querySelector('span');
      if (label) label.textContent = '自我加速藥水（二段紫／三段金優先）';
    } catch (e) {}

    // 攻速：recomputeStats 後修正 d.aspd／d.aspdOff
    if (typeof recomputeStats === 'function' && !recomputeStats.__afkHastePot) {
      var origRecompute = recomputeStats;
      window.recomputeStats = function () {
        var r = origRecompute.apply(this, arguments);
        try {
          if (typeof player !== 'undefined' && player && player.d) {
            var f = correction(player, false);
            if (f !== 1) {
              if (player.d.aspd > 0) player.d.aspd *= f;
              if (player.d.aspdOff > 0) player.d.aspdOff *= f;
            }
          }
        } catch (e) {}
        return r;
      };
      window.recomputeStats.__afkHastePot = true;
    }

    // 移速：playerMoveDelayMultiplier 後修正（回傳延遲倍率，越小越快）
    if (typeof playerMoveDelayMultiplier === 'function' && !playerMoveDelayMultiplier.__afkHastePot) {
      var origMove = playerMoveDelayMultiplier;
      window.playerMoveDelayMultiplier = function () {
        var r = origMove.apply(this, arguments);
        try {
          if (typeof player !== 'undefined' && player) r *= correction(player, true);
        } catch (e) {}
        return r;
      };
      window.playerMoveDelayMultiplier.__afkHastePot = true;
    }

    // 使用：低段不浪費（高段生效中擋下、不消耗）；二／三段成功後同步 buffs.haste
    if (typeof useItem === 'function' && !useItem.__afkHastePot) {
      var origUse = useItem;
      window.useItem = function (u, silent, keepModal) {
        var item = null, tier = 0, before = 0;
        try {
          if (typeof player !== 'undefined' && player && player.inv) {
            item = player.inv.find(function (i) { return i.uid === u; }) || null;
            if (item) { tier = TIER_OF_ITEM[item.id] || 0; before = item.cnt || 1; }
          }
        } catch (e) {}
        if (tier && activeTier(player) > tier) {
          if (!silent && typeof logSys === 'function') {
            logSys('<span class="text-slate-300">目前已有' +
              (activeTier(player) === 3 ? '三段' : '二段') +
              '加速生效中，不消耗較低段加速藥水。</span>');
          }
          return;
        }
        var r = origUse.apply(this, arguments);
        try {
          if (tier >= 2 && item) {
            var after = player.inv.find(function (i) { return i.uid === u; });
            var consumed = !after || (after.cnt || 1) < before;
            if (consumed) {
              player.buffs = player.buffs || {};
              player.buffs.haste = Math.max(player.buffs.haste || 0, DUR);
              if (typeof calcStats === 'function') calcStats();
            }
          }
        } catch (e) {}
        return r;
      };
      window.useItem.__afkHastePot = true;
    }

    // 自動使用：勾選時優先喝背包最高段（只喝已有庫存，不自動購買高價藥水）
    if (typeof autoActions === 'function' && !autoActions.__afkHastePot) {
      var origAuto = autoActions;
      window.autoActions = function () {
        try {
          var chk = document.getElementById('set-haste');
          if (chk && chk.checked && typeof player !== 'undefined' && player &&
              !player.dead && player.inv) {
            var cur = activeTier(player);
            var best = null, bestTier = cur;
            player.inv.forEach(function (i) {
              var t = TIER_OF_ITEM[i.id] || 0;
              if (t >= 2 && t > bestTier && (i.cnt || 1) > 0) { best = i; bestTier = t; }
            });
            if (best && typeof useItem === 'function') useItem(best.uid, true);
          }
        } catch (e) {}
        return origAuto.apply(this, arguments);
      };
      window.autoActions.__afkHastePot = true;
    }
    return true;
  }

  if (!install()) {
    var tries = 0;
    var iv = setInterval(function () {
      if (install() || ++tries > 50) clearInterval(iv);
    }, 200);
  }
  console.log(TAG + ' hooks OK — 二段紫 +66%／三段金 +100%，雜貨商人販售，取最高不疊加。');
})();
