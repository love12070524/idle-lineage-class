/* afk-mobimgfix.js — 缺圖怪物補圖：老虎→黑虎、被侵蝕的狂怒/瘋狂安塔瑞斯→被侵蝕的安塔瑞斯、白目玩家→玩家圖 */
(function () {
  'use strict';
  var MAP = [
    ['assets/anim/%E8%80%81%E8%99%8E/', 'assets/anim/%E9%BB%91%E8%99%8E/'],
    ['assets/anim/老虎/', 'assets/anim/黑虎/'],
    ['狂怒安塔瑞斯', '安塔瑞斯'],
    ['瘋狂安塔瑞斯', '安塔瑞斯'],
    ['%E7%8B%82%E6%80%92%E5%AE%89%E5%A1%94%E7%91%9E%E6%96%AF', '%E5%AE%89%E5%A1%94%E7%91%9E%E6%96%AF'],
    ['%E7%98%8B%E7%8B%82%E5%AE%89%E5%A1%94%E7%91%9E%E6%96%AF', '%E5%AE%89%E5%A1%94%E7%91%9E%E6%96%AF']
  ];
  function fix(img) {
    if (!img || img.dataset.afkImgFixed) return;
    var src = img.getAttribute('src') || '';
    for (var i = 0; i < MAP.length; i++) {
      if (src.indexOf(MAP[i][0]) >= 0) {
        img.dataset.afkImgFixed = '1';
        img.src = src.replace(MAP[i][0], MAP[i][1]);
        return;
      }
    }
    var m = src.match(/assets\/anim\/([^/]+)\/(.+)$/);
    if (m) {
      try {
        var folder = decodeURIComponent(m[1]);
        var stripped = folder.replace(/^【[^】]*】/, '').replace(/^(菁英|狂暴|堅硬|迅捷|吸血)[・·]/, '');
        if (stripped !== folder) {
          img.dataset.afkImgFixed = '1';
          img.src = 'assets/anim/' + encodeURIComponent(stripped) + '/' + m[2];
          return;
        }
      } catch (e) {}
    }
    if (src.indexOf('白目玩家') >= 0 || src.indexOf('%E7%99%BD%E7%9B%AE%E7%8E%A9%E5%AE%B6') >= 0) {
      img.dataset.afkImgFixed = '1';
      img.src = 'assets/anim/' + encodeURIComponent('玩家男騎士') + '/idle_0.png';
    }
  }
  function init() {
    document.addEventListener('error', function (e) {
      if (e.target && e.target.tagName === 'IMG') fix(e.target);
    }, true);
    setInterval(function () {
      document.querySelectorAll('#battle-view img').forEach(function (img) {
        if (img.complete && img.naturalWidth === 0) fix(img);
      });
    }, 1200);
    try {
      if (typeof DB !== 'undefined' && DB.items) Object.values(DB.items).forEach(function (d) {
        if (d && d.n === '龍之鑽石') d.n = '惡搞幣';
      });
    } catch (e) {}
    if (typeof window.buyPandoraItem === 'function' && !window.buyPandoraItem.__afkDia) {
      var origBuy = window.buyPandoraItem;
      window.buyPandoraItem = function (i) {
        try {
          var m = player.pandoraMarket2, slot = m && m.slots && m.slots[i];
          var d = slot && DB.items[slot.id];
          if (d && d.relic && !slot.sold) {
            var cost = Math.max(1, Math.round(slot.price / 200000));
            var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
            var st = raw ? JSON.parse(typeof _saveUnwrap === 'function' ? (_saveUnwrap(raw).payload || '{}') : raw) : null;
            if (!st || (st.diamonds || 0) < cost) {
              if (typeof logSys === 'function') logSys('<span class="text-red-400">惡搞幣不足！黑市遺物需 ' + cost + ' 顆惡搞幣。</span>');
              return;
            }
            st.diamonds -= cost;
            if (typeof _lzSet === 'function') _lzSet('fb5_pandora_relic_market_v1', typeof _saveWrap === 'function' ? _saveWrap(JSON.stringify(st)) : JSON.stringify(st));
            var goldBefore = player.gold || 0;
            player.gold = goldBefore + slot.price;
            var r = origBuy.apply(this, arguments);
            player.gold = goldBefore;
            if (typeof logSys === 'function') logSys('<span class="text-cyan-300">黑市遺物以 ' + cost + ' 顆惡搞幣購買。</span>');
            if (typeof saveGame === 'function') saveGame();
            return r;
          }
        } catch (e) {}
        return origBuy.apply(this, arguments);
      };
      window.buyPandoraItem.__afkDia = true;
    }
    if (typeof window.killMob === 'function' && !window.killMob.__afkDiaDrop) {
      var origKill = window.killMob;
      window.killMob = function (idx) {
        var mob = (typeof state !== 'undefined' && state.mobs) ? state.mobs[idx] : null;
        var isBoss = !!(mob && (mob.boss || mob.isBoss));
        var r = origKill.apply(this, arguments);
        try {
          if (mob && !mob._infernoNoReward && Math.random() < (isBoss ? 0.01 : 0.001)) {
            var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
            var st = raw ? JSON.parse(typeof _saveUnwrap === 'function' ? (_saveUnwrap(raw).payload || '{}') : raw) : { diamonds: 0 };
            st.diamonds = (st.diamonds || 0) + 1;
            if (typeof _lzSet === 'function') _lzSet('fb5_pandora_relic_market_v1', typeof _saveWrap === 'function' ? _saveWrap(JSON.stringify(st)) : JSON.stringify(st));
            if (typeof logSys === 'function') logSys('<span class="text-cyan-300 font-bold">✦ 獲得惡搞幣 ×1（目前 ' + st.diamonds + ' 顆）</span>');
          }
        } catch (e) {}
        return r;
      };
      window.killMob.__afkDiaDrop = true;
    }
    if (typeof window.sellItem === 'function' && !window.sellItem.__afkDia) {
      var origSell = window.sellItem;
      window.sellItem = function (uid, count, unitPrice) {
        var item = (player && player.inv || []).find(function (x) { return x.uid === uid; });
        var d = item && DB.items[item.id];
        var cntBefore = item ? (item.cnt || 1) : 1;
        var goldBefore = player ? (player.gold || 0) : 0;
        var r = origSell.apply(this, arguments);
        try {
          if (d && d.relic && player && player.gold > goldBefore) {
            player.gold = goldBefore;
            // 遺物回收固定每件 3 惡搞幣（不照金幣售價，避免轉蛋抽遺物再賣回的循環套利）
            var sold = Math.min(Math.max(1, Math.floor(count) || 1), Math.max(1, Math.floor(cntBefore) || 1));
            var coins = sold * 3;
            var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
            var st = raw ? JSON.parse(typeof _saveUnwrap === 'function' ? (_saveUnwrap(raw).payload || '{}') : raw) : { diamonds: 0 };
            st.diamonds = (st.diamonds || 0) + coins;
            if (typeof _lzSet === 'function') _lzSet('fb5_pandora_relic_market_v1', typeof _saveWrap === 'function' ? _saveWrap(JSON.stringify(st)) : JSON.stringify(st));
            if (typeof logSys === 'function') logSys('<span class="text-cyan-300 font-bold">✦ 販售遺物獲得惡搞幣 ×' + coins + '（每件 3 顆，目前 ' + st.diamonds + ' 顆）</span>');
            if (typeof saveGame === 'function') saveGame();
            if (typeof updateUI === 'function') updateUI();
          }
        } catch (e) {}
        return r;
      };
      window.sellItem.__afkDia = true;
    }
    if (typeof window.rollAffixesNew === 'function' && !window.rollAffixesNew.__afkNoAffix) {
      window.rollAffixesNew = function () { return { attr: null, anc: false }; };
      window.rollAffixesNew.__afkNoAffix = true;
    }
    setInterval(function () {
      try {
        var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        var node;
        while ((node = walker.nextNode())) {
          if (!node.nodeValue) continue;
          var v = node.nodeValue;
          if (v.indexOf('龍之鑽石') >= 0 || v.indexOf('龍鑽') >= 0 || v.indexOf('市售價') >= 0 || v.indexOf('販售價') >= 0) {
            node.nodeValue = v.split('龍之鑽石').join('惡搞幣').split('龍鑽').join('惡搞幣').split('市售價').join('惡搞幣價').split('販售價').join('惡搞幣價');
            v = node.nodeValue;
          }
          if (v.indexOf('無法強化') >= 0 || v.indexOf('不可強化') >= 0) {
            var p = node.parentElement, ctx = '';
            for (var k = 0; k < 4 && p; k++) { ctx = p.textContent || ''; if (ctx.indexOf('遺物') >= 0) break; p = p.parentElement; }
            if (ctx.indexOf('遺物') >= 0) node.nodeValue = v.split('無法強化').join('遺物專用卷軸強化').split('不可強化').join('遺物專用卷軸強化');
          }
        }
      } catch (e) {}
    }, 1500);
    // 萬能藥上限 100、六屬性自然值上限 100（核心寫死 60：使用期間暫時把已用瓶數與該屬性 base 各減 40，結算後還原）
    function panaceaShift(d, fn, thisArg, args) {
      var before = player.panaceaUsed || 0;
      var shifted = Math.max(0, before - 40);
      var st = d.pstat;
      var baseBefore = (player.base && player.base[st]) || 0;
      player.panaceaUsed = shifted;
      if (player.base && st) player.base[st] = baseBefore - 40;
      try { return fn.apply(thisArg, args); }
      finally {
        player.panaceaUsed = before + Math.max(0, (player.panaceaUsed || 0) - shifted);
        if (player.base && st) player.base[st] = baseBefore;
        if (typeof calcStats === 'function') calcStats();
        if (typeof updateUI === 'function') updateUI();
      }
    }
    if (typeof window.useItem === 'function' && !window.useItem.__afkPanacea) {
      var origUse = window.useItem;
      window.useItem = function (u) {
        var item = (player && player.inv || []).find(function (x) { return x.uid === u; });
        var d = item && DB.items[item.id];
        if (d && d.eff === 'panacea' && player) return panaceaShift(d, origUse, this, arguments);
        return origUse.apply(this, arguments);
      };
      window.useItem.__afkPanacea = true;
    }
    if (typeof window.batchUseItem === 'function' && !window.batchUseItem.__afkPanacea) {
      var origBatch = window.batchUseItem;
      window.batchUseItem = function (u) {
        var item = (player && player.inv || []).find(function (x) { return x.uid === u; });
        var d = item && DB.items[item.id];
        if (d && d.eff === 'panacea' && player) return panaceaShift(d, origBatch, this, arguments);
        return origBatch.apply(this, arguments);
      };
      window.batchUseItem.__afkPanacea = true;
    }
    if (typeof window.adjBonusStat === 'function' && !window.adjBonusStat.__afkCap100) {
      window.adjBonusStat = function (s) {
        if (player && player.bonus > 0 && typeof naturalStat === 'function' && naturalStat(s) < 100) {
          player.alloc[s]++; player.bonus--;
          if (typeof calcStats === 'function') calcStats();
        }
      };
      window.adjBonusStat.__afkCap100 = true;
    }
    console.log('[AFK-mobimgfix] hooks OK — 缺圖怪物補圖已啟用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
