/* afk-mobimgfix.js — 缺圖怪物補圖：老虎→黑虎、被侵蝕的狂怒/瘋狂安塔瑞斯→被侵蝕的安塔瑞斯、白目玩家→玩家圖
   另含惡搞幣掉落（一般怪 0.1%、頭目 1%）：核心不發獎的死亡不掉——
   安塔瑞斯已通關再殺、軍王之室小怪（比照核心掉落排除）。 */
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
    var dec = src;
    try { dec = decodeURIComponent(src); } catch (e) {}
    if (dec.indexOf('白目玩家') >= 0) {
      // 分職業借現有玩家職業圖（舊版一律男騎士，法師/妖精等全錯臉）：
      // 優先從圖路徑/alt 的「白目玩家(職業)」解析，解析不到再查場上白目怪的 _pvpAvatar。
      var CLS_DIR = { '王族': '玩家王子', '公主': '玩家公主', '騎士': '玩家男騎士', '妖精': '玩家男妖精',
        '法師': '玩家男法師', '黑妖': '玩家男黑暗妖精', '黑暗妖精': '玩家男黑暗妖精',
        '龍騎': '玩家男龍騎士', '龍騎士': '玩家男龍騎士', '幻術': '玩家男幻術士', '幻術士': '玩家男幻術士',
        '戰士': '玩家男戰士' };
      var mm = (dec + ' ' + (img.alt || '')).match(/白目玩家[（(]([^）)]+)[）)]/);
      var dir = (mm && CLS_DIR[mm[1]]) || null;
      if (!dir) {
        try {
          var t = (typeof mapState !== 'undefined' && mapState.mobs || []).find(function (x) { return x && x.trollPlayer && x._pvpAvatar; });
          if (t) dir = '玩家' + t._pvpAvatar;
        } catch (e) {}
      }
      img.dataset.afkImgFixed = '1';
      img.src = 'assets/anim/' + encodeURIComponent(dir || '玩家男騎士') + '/idle_0.png';
    }
  }
  // 惡搞幣入帳/扣款統一入口：先驗幣桶可解析（損壞時絕不覆寫、絕不吞物品），
  // 再走核心 pandoraAdjustSharedDiamonds（帶跨分頁鎖）；API 不在才退回原始桶讀寫。
  // 回 {ok, diamonds, busy?, corrupt?, error?}。
  function coinBucketCorrupt() {
    try {
      var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
      if (!raw) return false;
      var payload = raw;
      if (typeof _saveUnwrap === 'function') {
        var u = _saveUnwrap(raw);
        if (!u || u.ok === false) return true;
        payload = (u.payload != null) ? u.payload : raw;
      }
      JSON.parse(payload);
      return false;
    } catch (e) { return true; }
  }
  function adjustCoins(delta) {
    try {
      if (coinBucketCorrupt()) return { ok: false, corrupt: true, error: '惡搞幣資料損壞' };
      if (typeof window.pandoraAdjustSharedDiamonds === 'function') {
        var r = window.pandoraAdjustSharedDiamonds(delta) || {};
        return { ok: !!r.ok, diamonds: r.diamonds, busy: !!r.busy, error: r.error };
      }
      var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
      var st = raw ? JSON.parse(typeof _saveUnwrap === 'function' ? (_saveUnwrap(raw).payload || '{}') : raw) : { diamonds: 0 };
      st.diamonds = (st.diamonds || 0) + delta;
      if (st.diamonds < 0) return { ok: false, error: '惡搞幣不足' };
      if (typeof _lzSet === 'function') _lzSet('fb5_pandora_relic_market_v1', typeof _saveWrap === 'function' ? _saveWrap(JSON.stringify(st)) : JSON.stringify(st));
      return { ok: true, diamonds: st.diamonds };
    } catch (e) { return { ok: false, error: '惡搞幣入帳失敗' }; }
  }
  // 核心不發獎死亡守衛（須在 killMob 前判定：核心結算後地圖/state 已被改掉）：
  // 安塔瑞斯已通關再殺（核心提前 return 不發獎）、軍王之室小怪（核心 _kbNoReward）。
  function coreNoReward(mob) {
    try {
      if (!mob) return false;
      if (mob.noReward || mob._pvpDuelFoe || mob.siegeEnemy || mob.siegeV2 || mob._siegePlayer) return true; // 🚫 決鬥/攻城守軍零獎勵：外掛掉落/進度不發
      var map = (typeof mapState !== 'undefined' && mapState) ? mapState.current : null;
      if (map && typeof KING_ROOMS !== 'undefined' && KING_ROOMS[map] && !mob.boss) return true;
      var name = mob._afkOrigName || mob.n;
      if (map === 'antharas_lair' && name === '被侵蝕的瘋狂安塔瑞斯' &&
          typeof state !== 'undefined' && state && state.antharas) {
        if (typeof antharasPartyUsedToday === 'function') return antharasPartyUsedToday().length > 0;
        if (typeof antharasDayKey === 'function' && typeof player !== 'undefined' && player) {
          return Number(player.antharasClearDay) === antharasDayKey();
        }
        return true; // 最終頭目但查不到通關狀態：保守不掉外掛獎勵
      }
    } catch (e) { return true; }
    return false;
  }
  function coinFailText(r) {
    if (r && r.corrupt) return '惡搞幣資料損壞，已保留物品未販售（請先匯出/修復存檔）';
    if (r && r.busy) return '惡搞幣資料忙碌（其他分頁使用中），已保留物品，請稍後再試';
    return (r && r.error) || '惡搞幣入帳失敗，已保留物品';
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
        var m = player && player.pandoraMarket2, slot = m && m.slots && m.slots[i];
        var d = slot && typeof DB !== 'undefined' && DB.items[slot.id];
        if (!d || !d.relic || slot.sold) return origBuy.apply(this, arguments);
        var cost = Math.max(1, Math.round(slot.price / 200000));
        var pay = adjustCoins(-cost); // 先扣幣（損壞/忙碌/不足都不進購買，不吞幣也不吞貨）
        if (!pay.ok) {
          if (typeof logSys === 'function') logSys('<span class="text-red-400">' +
            (pay.corrupt || pay.busy ? coinFailText(pay).replace('已保留物品未販售', '未購買').replace('已保留物品，', '') :
              '惡搞幣不足！黑市遺物需 ' + cost + ' 顆惡搞幣。') + '</span>');
          return;
        }
        var goldBefore = player.gold || 0;
        player.gold = goldBefore + slot.price;
        var r;
        try { r = origBuy.apply(this, arguments); }
        finally { player.gold = goldBefore; }
        if (!slot.sold) { // 購買未成交 → 退幣
          adjustCoins(cost);
          if (typeof logSys === 'function') logSys('<span class="text-amber-300">黑市遺物購買未成交，惡搞幣 ×' + cost + ' 已退回。</span>');
          return r;
        }
        if (typeof logSys === 'function') logSys('<span class="text-cyan-300">黑市遺物以 ' + cost + ' 顆惡搞幣購買。</span>');
        if (typeof saveGame === 'function') saveGame();
        return r;
      };
      window.buyPandoraItem.__afkDia = true;
    }
    if (typeof window.killMob === 'function' && !window.killMob.__afkDiaDrop) {
      var origKill = window.killMob;
      var lastCoinWarnAt = 0;
      window.killMob = function (idx) {
        // ⚠ 怪在 mapState.mobs（舊寫法 state.mobs 恆 null，打怪掉惡搞幣 0.1%/頭目1% 從未發放）
        var mob = (typeof mapState !== 'undefined' && mapState.mobs) ? mapState.mobs[idx] : null;
        var wasDead = !mob || !!mob._dead;
        var isBoss = !!(mob && (mob.boss || mob.isBoss));
        var noReward = coreNoReward(mob);
        var r = origKill.apply(this, arguments);
        try {
          if (mob && !wasDead && mob._dead && !noReward && !mob._infernoReviveAt && !mob._infernoNoReward && mob.race !== '建築' &&
              Math.random() < (isBoss ? 0.01 : 0.001)) {
            var grant = function (tries) {
              var res = adjustCoins(1);
              if (res.ok) {
                if (typeof logSys === 'function') logSys('<span class="text-cyan-300 font-bold">✦ 獲得惡搞幣 ×1（目前 ' + res.diamonds + ' 顆）</span>');
              } else if (res.busy && tries < 3 && typeof setTimeout === 'function') {
                setTimeout(function () { grant(tries + 1); }, 700); // 跨分頁鎖忙碌稍後重試，不默默蒸發
              } else if (Date.now() - lastCoinWarnAt > 60000) {
                lastCoinWarnAt = Date.now();
                if (typeof logSys === 'function') logSys('<span class="text-amber-300">✦ 惡搞幣掉落入帳失敗（' + (res.corrupt ? '幣資料損壞' : '資料忙碌') + '），本次未發放。</span>');
              }
            };
            grant(0);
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
        var d = item && typeof DB !== 'undefined' && DB.items[item.id];
        // 非遺物、或核心本來就會擋下（鎖定/noSell 且非試煉例外）→ 原路徑（保留核心提示訊息）
        var blocked = !item || item.lock || (d && d.noSell && !(typeof trialDropBlocked === 'function' && trialDropBlocked(item.id)));
        if (!d || !d.relic || blocked) return origSell.apply(this, arguments);
        var cntBefore = Math.max(1, Math.floor(item.cnt) || 1);
        var idxBefore = (player.inv || []).indexOf(item);
        // 遺物回收固定每件 3 惡搞幣（不照金幣售價，避免轉蛋抽遺物再賣回的循環套利）。
        // 交易一致：先移除物品並 saveGame 成功、才入帳。舊順序先入幣後賣且存檔不查回傳，
        // 存檔失敗/當機重載後物品復活、幣已入共用桶 → 可重複販售。存檔或入帳失敗都還原物品。
        var goldBefore = player.gold || 0;
        var r = origSell.apply(this, arguments);
        var soldActual = cntBefore - Math.max(0, Math.floor(item.cnt) || 0);
        if (player.gold > goldBefore) player.gold = goldBefore; // 遺物不給金幣，只給惡搞幣
        if (soldActual <= 0) return r; // 未成交：不入幣
        var restoreItem = function () {
          item.cnt = cntBefore;
          if (player.inv && player.inv.indexOf(item) < 0) {
            player.inv.splice(Math.max(0, Math.min(idxBefore, player.inv.length)), 0, item);
          }
          if (typeof renderTabs === 'function') renderTabs();
          if (typeof updateUI === 'function') updateUI();
        };
        var saved = false;
        try { saved = typeof saveGame === 'function' && saveGame() === true; } catch (e) { saved = false; }
        if (!saved) {
          restoreItem();
          if (typeof logSys === 'function') logSys('<span class="text-red-400">遺物販售未完成：進度存檔未成功，已保留物品，請稍後再試。</span>');
          return r;
        }
        var coins = soldActual * 3;
        var pay = adjustCoins(coins);
        if (!pay.ok) {
          restoreItem();
          try { if (typeof saveGame === 'function') saveGame(); } catch (e) {} // 還原後的物品重新落盤
          if (typeof logSys === 'function') logSys('<span class="text-red-400">' + coinFailText(pay) + '。</span>');
          return r;
        }
        if (typeof logSys === 'function') {
          var bal = (typeof window.pandoraGetSharedDiamonds === 'function') ? window.pandoraGetSharedDiamonds() : pay.diamonds;
          logSys('<span class="text-cyan-300 font-bold">✦ 販售遺物獲得惡搞幣 ×' + coins + '（每件 3 顆，目前 ' + bal + ' 顆）</span>');
        }
        if (typeof updateUI === 'function') updateUI();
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
