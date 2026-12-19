/* afk-hastepot.js — 二段／三段加速藥水（全職業、雜貨商人販售）
 * 二段 +66%（50,000）、三段 +100%（200,000），持續 300 秒（同自我加速藥水）。
 * 一／二／三段可共存疊加（百分比相加）：一段 +33%、二段 +66%、三段 +100%，
 *   三段全開合計 +199%（攻速與移速 ×2.99）。加速術／裝備常駐與一段同屬 +33% 通道、不重複計。
 *   二／三段各有獨立 buff 與右上圖示（紫／金藥水），不再借 buffs.haste。
 * 自動使用：沿用「自我加速藥水」勾選框，背包有二／三段就各喝一瓶補齊；
 *   一段維持原邏輯（喝／自動購買），不自動購買高價二／三段。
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
           '一／二／三段加速藥水可共存疊加（百分比相加）：一段 +33%、二段 +66%、三段 +100%，' +
           '三段全開合計 +199%（攻速與移速 ×2.99）；加速術／強力加速術／裝備常駐加速與一段同屬 +33% 通道、不重複計。' +
           '自動使用：勾選設定中的「自我加速藥水」後，背包內的二／三段會各喝一瓶補齊、與一段一起疊加；' +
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
  // 二／三段額外百分比（與一段 +33% 相加疊加）
  function extraPct(p) {
    var b = (p && p.buffs) || {};
    return ((b.afk_haste2 || 0) > 0 ? 0.66 : 0) + ((b.afk_haste3 || 0) > 0 ? 1.0 : 0);
  }
  // 核心已套用的加速倍率（一段 +33%）：buffs.haste／裝備常駐／傭兵常駐藥水
  function coreFactor(p, forMove) {
    var b = (p && p.buffs) || {};
    if ((b.haste || 0) > 0 || (p && p._equipHaste)) return 1.33;
    if (!forMove && p && p._mercPermanentPotions) return 1.33;
    return 1;
  }
  // 把核心結果修正到目標段數：間隔 ×（核心倍率／目標倍率）
  function correction(p, forMove) {
    var extra = extraPct(p);
    if (!extra) return 1;
    var core = coreFactor(p, forMove);
    var target = core + extra;   // 一段通道 1.33（含 +33%）再加二段 0.66／三段 1.0；無一段時 core=1
    return core / target;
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
      if (label) label.textContent = '自我加速藥水（一／二／三段疊加）';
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

    // 使用：一／二／三段可共存，不擋低段；核心 useItem 以 eff 寫入各自 buff，不借 buffs.haste。

    // 自動使用：勾選時二／三段各補一瓶（只喝已有庫存，不自動購買高價藥水）；一段交核心原邏輯
    if (typeof autoActions === 'function' && !autoActions.__afkHastePot) {
      var origAuto = autoActions;
      window.autoActions = function () {
        try {
          var chk = document.getElementById('set-haste');
          if (chk && chk.checked && typeof player !== 'undefined' && player &&
              !player.dead && player.inv) {
            [2, 3].forEach(function (t) {
              if ((player.buffs && player.buffs['afk_haste' + t] || 0) > 0) return;
              var it = player.inv.find(function (i) {
                return TIER_OF_ITEM[i.id] === t && (i.cnt || 1) > 0;
              });
              if (it && typeof useItem === 'function') useItem(it.uid, true);
            });
          }
        } catch (e) {}
        return origAuto.apply(this, arguments);
      };
      window.autoActions.__afkHastePot = true;
    }

    // 右上 buff 圖示登記：核心 renderStatusIconBar 只認 buffs.haste 與 STATUS_ICON_SKILLS，
    // 二／三段 buff 不在白名單 → 包裝後補紫／金藥水圖示（與一段圖示共存），到期自動移除。
    if (typeof renderStatusIconBar === 'function' && !renderStatusIconBar.__afkHastePot) {
      var origIconBar = renderStatusIconBar;
      window.renderStatusIconBar = function () {
        var r = origIconBar.apply(this, arguments);
        try {
          var bar = document.getElementById('status-icon-bar');
          if (bar && typeof player !== 'undefined' && player && player.buffs) {
            [2, 3].forEach(function (t) {
              var key = 'afk_haste' + t;
              var remain = player.buffs[key] || 0;
              var el = bar.querySelector('[data-afk-haste-tier="' + t + '"]');
              if (remain <= 0) { if (el) el.remove(); return; }
              var name = t === 3 ? '三段加速' : '二段加速';
              var title = name + '｜剩餘 ' + Math.ceil(remain) + ' 秒';
              if (!el) {
                el = document.createElement('div');
                el.className = 'status-icon';
                el.setAttribute('data-afk-haste-tier', String(t));
                var img = document.createElement('img');
                img.src = TIERS['afk_potion_haste' + t].img;
                img.alt = name;
                el.appendChild(img);
              }
              // 排在一段加速圖示之後，順序一→二→三；沒有一段就排最前（位置不對才移動）
              var anchor = bar.querySelector('[data-afk-haste-tier="' + (t - 1) + '"]');
              if (!anchor) Array.prototype.forEach.call(bar.children, function (c) {
                if (!anchor && c !== el && /^(加速|強力加速術)/.test(c.title || '')) anchor = c;
              });
              if (anchor) { if (el.previousSibling !== anchor) bar.insertBefore(el, anchor.nextSibling); }
              else if (bar.firstChild !== el) bar.insertBefore(el, bar.firstChild);
              el.title = title;
            });
          }
        } catch (e) {}
        return r;
      };
      window.renderStatusIconBar.__afkHastePot = true;
    }

    // 村莊（圖示列隱藏）狀態文字同步顯示二／三段；戰鬥中看右上圖示不重複
    if (typeof renderStatusEffects === 'function' && !renderStatusEffects.__afkHastePot) {
      var origStatus = renderStatusEffects;
      window.renderStatusEffects = function () {
        var r = origStatus.apply(this, arguments);
        try {
          var bv = document.getElementById('battle-view');
          var inBattle = !!(bv && !bv.classList.contains('hidden'));
          var el = document.getElementById('dt-buffs');
          if (!inBattle && el && typeof player !== 'undefined' && player && player.buffs) {
            [2, 3].forEach(function (t) {
              var name = t === 3 ? '三段加速' : '二段加速';
              if ((player.buffs['afk_haste' + t] || 0) > 0 && el.innerHTML.indexOf(name) < 0) {
                el.innerHTML += ' / <span class="' + (t === 3 ? 'text-yellow-300' : 'text-purple-300') +
                  ' font-bold">' + name + '</span>';
              }
            });
          }
        } catch (e) {}
        return r;
      };
      window.renderStatusEffects.__afkHastePot = true;
    }
    return true;
  }

  if (!install()) {
    var tries = 0;
    var iv = setInterval(function () {
      if (install() || ++tries > 50) clearInterval(iv);
    }, 200);
  }
  console.log(TAG + ' hooks OK — 一+33%／二段紫+66%／三段金+100% 可疊加（全開+199%），右上圖示已登記。');
})();
