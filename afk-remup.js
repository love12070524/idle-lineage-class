/* afk-remup.js — 遺骸升級（入口：席琳神殿 NPC 伊奧，兌換清單下方）
 * 規格 B：上限 +20；成功率遞減（見 RATE，索引=目標等級）；
 * 每級消耗：席琳結晶 = 目標等級顆（背包優先、不足扣倉庫，同伊奧兌換）
 *           + 煉獄碎片 ×1（瘋狂席琳模式怪物 0.01% 掉落，背包優先、不足扣倉庫）。
 * 失敗：遺骸不消失、不降級，只扣材料。
 * 等級存於已裝備遺骸物件的 afkRemLv 欄位（隨存檔保存）。
 * 加成：遺骸本身無基礎屬性（DB.items rem_* 只有 seteff 套裝詞綴），
 *       故每級全屬性（力/敏/體/智/精/魅）+1：包裝 recomputeStats，
 *       重算期間暫時把總等級加進 player.base，衍生值與 100 上限一併正確套用，重算後還原。
 * 名稱：包裝 getItemFullName，升級過的遺骸顯示 +N 前綴。
 * 保護：包裝 _invStackFind，已升級遺骸卸下時不併入同簽章堆疊（避免等級被合併吃掉）。
 */
(function () {
  'use strict';
  var TAG = '[AFK-remup]';
  var MAX = 20;
  // 成功率%（索引 1..20 = 升到該等級）
  var RATE = [0, 90, 80, 70, 60, 50, 45, 40, 35, 30, 25, 20, 18, 15, 12, 10, 8, 6, 5, 4, 3];
  var STATS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

  function lvOf(item) { return Math.max(0, Math.min(MAX, Math.floor(Number(item && item.afkRemLv) || 0))); }
  function remainsList() { return (typeof SHERINE_REMAINS !== 'undefined') ? SHERINE_REMAINS : []; }
  function isRem(id) { return remainsList().some(function (r) { return r.id === id; }); }

  var SHARD = 'afk_inferno_shard';
  function registerShard() {
    if (typeof DB === 'undefined' || !DB.items) return false;
    if (!DB.items[SHARD]) DB.items[SHARD] = { n: '煉獄碎片', type: 'etc', noUse: true, gachaWeight: 0, p: 0, img: 'assets/icons/items/席琳結晶.png', d: '遺骸升級材料。瘋狂席琳模式怪物掉落。' };
    else if (!DB.items[SHARD].img) DB.items[SHARD].img = 'assets/icons/items/席琳結晶.png';
    return true;
  }
  function shardCount() { return (typeof questCountId === 'function') ? questCountId(SHARD) : 0; }
  function crystalCount() { return (typeof questCountId === 'function') ? questCountId('sherine_crystal') : 0; }

  window.afkRemUp = function (remId) {
    if (!isRem(remId) || typeof player === 'undefined' || !player.eq) return;
    var e = player.eq[remId];
    var d = (typeof DB !== 'undefined') && DB.items[remId];
    if (!e) { logSys('<span class="text-red-400 font-bold">尚未裝備該部位遺骸，無法升級。</span>'); return; }
    var cur = lvOf(e), target = cur + 1;
    if (cur >= MAX) { logSys('<span class="text-amber-300 font-bold">該遺骸已達升級上限 +' + MAX + '。</span>'); return; }
    if (crystalCount() < target) {
      logSys('<span class="text-red-400 font-bold">材料不足，無法升級。</span><span class="text-red-300">（需要席琳結晶 ×' + target + '，目前 ' + crystalCount() + '）</span>');
      return;
    }
    if (shardCount() < 1) {
      logSys('<span class="text-red-400 font-bold">材料不足，無法升級。</span><span class="text-red-300">（需要煉獄碎片 ×1，目前 ' + shardCount() + '）</span>');
      return;
    }
    questConsumeId('sherine_crystal', target);
    questConsumeId(SHARD, 1);
    var rate = RATE[target];
    var name = (typeof getItemFullName === 'function') ? getItemFullName(e) : (d ? d.n : remId);
    if (Math.random() * 100 < rate) {
      e.afkRemLv = target;
      logSys('<span class="c-sherine font-bold">✦ 遺骸升級成功！</span>' + name + ' → <span class="text-yellow-300 font-bold">+' + target + '</span>（成功率 ' + rate + '%，全屬性 +' + target + '）');
    } else {
      logSys('<span class="text-red-400 font-bold">遺骸升級失敗…</span>' + name + ' 維持 +' + cur + '（成功率 ' + rate + '%，材料已消耗，遺骸不消失）');
    }
    if (typeof calcStats === 'function') calcStats();
    if (typeof renderTabs === 'function') renderTabs(true);
    if (typeof saveGame === 'function') saveGame();
    var c = document.getElementById('interaction-content');
    if (c && typeof renderIoExchange === 'function') renderIoExchange(c);
  };

  function upgradeHtml() {
    var html = '<div class="text-slate-200 font-bold text-base mt-4 mb-1 px-1">遺骸升級（上限 +' + MAX + '）</div>' +
      '<div class="text-slate-400 text-xs mb-3 px-1">升級<span class="c-sherine">已裝備</span>的遺骸：每級消耗<span class="c-sherine font-bold">席琳結晶 = 目標等級顆</span>＋<span class="text-orange-300 font-bold">煉獄碎片 ×1</span>（瘋狂席琳模式怪物掉落）。' +
      '成功率隨等級遞減（+1：90% → +20：3%）；失敗遺骸不消失、不降級，只扣材料。每級<span class="text-yellow-300 font-bold">全屬性 +1</span>（力/敏/體/智/精/魅）。' +
      '目前席琳結晶：<span class="c-sherine font-bold">' + crystalCount() + '</span> 顆、煉獄碎片：<span class="text-orange-300 font-bold">' + shardCount() + '</span> 個。</div>';
    remainsList().forEach(function (r) {
      var d = DB.items[r.id];
      var e = player.eq && player.eq[r.id];
      var cur = e ? lvOf(e) : 0, target = cur + 1;
      var nameHtml = e ? getItemFullName(e) : '<span class="text-slate-500">未裝備' + (d ? d.n : r.n) + '</span>';
      var info, btn;
      if (!e) {
        info = '<span class="text-slate-500 text-sm">先裝備遺骸才能升級</span>';
        btn = '<button class="btn bg-slate-800 border-slate-600 py-2 px-6 font-bold opacity-50" disabled>升級</button>';
      } else if (cur >= MAX) {
        info = '<span class="text-yellow-300 text-sm font-bold">已達上限 +' + MAX + '（全屬性 +' + MAX + '）</span>';
        btn = '<button class="btn bg-slate-800 border-slate-600 py-2 px-6 font-bold opacity-50" disabled>MAX</button>';
      } else {
        var okC = crystalCount() >= target, okM = shardCount() >= 1;
        info = '<span class="text-slate-400 text-sm">+' + cur + ' → <span class="text-yellow-300 font-bold">+' + target + '</span>' +
          '｜成功率 <span class="text-amber-300 font-bold">' + RATE[target] + '%</span>' +
          '｜材料：<span class="' + (okC ? 'c-sherine' : 'text-red-400') + ' font-bold">席琳結晶 ×' + target + '</span>' +
          '＋<span class="' + (okM ? 'text-orange-300' : 'text-red-400') + ' font-bold">煉獄碎片 ×1</span>（有 ' + shardCount() + '）</span>';
        btn = '<button class="btn bg-purple-900 hover:bg-purple-800 border-purple-600 py-2 px-6 font-bold shadow" onclick="afkRemUp(\'' + r.id + '\')"><span class="c-sherine">升級</span></button>';
      }
      html += '<div class="list-item bg-slate-800 rounded mb-2 border border-slate-700 p-3" style="display:flex !important; justify-content:space-between !important; align-items:center !important; width:100% !important; box-sizing:border-box !important;">' +
        '<div class="flex items-center gap-4 min-w-0 flex-1">' +
        '<div class="w-12 h-12 bg-slate-900 rounded border border-slate-600 flex items-center justify-center shrink-0">' +
        (d && typeof getIconUrl === 'function' ? '<img src="' + getIconUrl(d) + '" onerror="this.style.display=\'none\';" class="w-10 h-10 object-contain pointer-events-none">' : '') +
        '</div><div class="flex flex-col items-start gap-1.5">' +
        '<span class="font-bold text-lg leading-none truncate">' + nameHtml + '</span>' + info +
        '</div></div><div class="flex items-center gap-2 shrink-0">' + btn + '</div></div>';
    });
    return html;
  }

  function init() {
    registerShard();
    // 伊奧入口：兌換清單下方加升級區
    if (typeof renderIoExchange === 'function' && !renderIoExchange.__afkRemUp) {
      var origRender = renderIoExchange;
      window.renderIoExchange = function (div) {
        origRender(div);
        try {
          var wrap = div.querySelector('div.p-2') || div;
          var sec = document.createElement('div');
          sec.id = 'afk-remup-section';
          sec.innerHTML = upgradeHtml();
          wrap.appendChild(sec);
        } catch (err) { console.warn(TAG, err); }
      };
      window.renderIoExchange.__afkRemUp = true;
    }
    // 名稱顯示 +N
    if (typeof getItemFullName === 'function' && !getItemFullName.__afkRemUp) {
      var origName = getItemFullName;
      window.getItemFullName = function (item) {
        var s = origName(item);
        var lv = item && isRem(item.id) ? lvOf(item) : 0;
        if (lv > 0) s = '<span class="text-yellow-300 font-bold">+' + lv + ' </span>' + s;
        return s;
      };
      window.getItemFullName.__afkRemUp = true;
    }
    // 全屬性加成：重算期間暫加 player.base（衍生值/上限一併套用），重算後還原
    if (typeof recomputeStats === 'function' && !recomputeStats.__afkRemUp) {
      var origRecompute = recomputeStats;
      var busy = false;
      window.recomputeStats = function () {
        if (busy || typeof player === 'undefined' || !player || !player.eq || !player.base) return origRecompute();
        var total = 0;
        remainsList().forEach(function (r) {
          var e = player.eq[r.id];
          if (e) total += lvOf(e);
        });
        if (!total) return origRecompute();
        busy = true;
        STATS.forEach(function (k) { player.base[k] = (player.base[k] || 0) + total; });
        try { return origRecompute(); }
        finally {
          STATS.forEach(function (k) { player.base[k] -= total; });
          busy = false;
        }
      };
      window.recomputeStats.__afkRemUp = true;
    }
    // 已升級遺骸卸下不併堆疊，保護等級
    if (typeof _invStackFind === 'function' && !_invStackFind.__afkRemUp) {
      var origFind = _invStackFind;
      window._invStackFind = function (e, includeJunk) {
        if (e && lvOf(e) > 0) return null;
        var ex = origFind(e, includeJunk);
        if (ex && lvOf(ex) > 0) return null; // 不併入已升級堆疊
        return ex;
      };
      window._invStackFind.__afkRemUp = true;
    }
    // 同簽章判定排除已升級遺骸（新遺骸不併入升級堆疊）
    if (typeof sameItemSig === 'function' && !sameItemSig.__afkRemUp) {
      var origSig = sameItemSig;
      window.sameItemSig = function (a, b) {
        if (lvOf(a) !== lvOf(b)) return false;
        return origSig(a, b);
      };
      window.sameItemSig.__afkRemUp = true;
    }
    console.log(TAG + ' hooks OK — 遺骸升級已啟用（伊奧）。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
/* 瘋狂席琳模式:全怪物 0.01% 掉煉獄碎片(遺骸升級材料) */
(function(){var _k=window.killMob;if(typeof _k!=='function')return;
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

window.killMob=function(idx){var mob=(idx&&typeof idx==='object')?idx:((typeof mapState!=='undefined'&&mapState.mobs)?mapState.mobs[idx]:null); /* killMob 傳 idx 不是 mob（舊寫法碎片 0.01% 從未掉） */ var wasDead=!mob||!!mob._dead; var noReward=coreNoReward(mob); var r=_k.apply(this,arguments);
try{if(mob&&!wasDead&&mob._dead && !noReward && !mob._infernoReviveAt&&!mob._infernoNoReward&&mob._sherineMad&&typeof gainItem==='function'&&Math.random()<0.0001){
if(typeof DB!=='undefined'&&DB.items&&!DB.items.afk_inferno_shard)DB.items.afk_inferno_shard={n:'煉獄碎片',type:'etc',noUse:true,gachaWeight:0,p:0,img:'assets/icons/items/席琳結晶.png',d:'遺骸升級材料。瘋狂席琳模式怪物掉落。'};
gainItem('afk_inferno_shard',1);
if(typeof logSys==='function')logSys('<span class="text-orange-300 font-bold">✦✦ 煉獄碎片 從 '+mob.n+' 的殘骸中浮現！✦✦</span>');
}}catch(e){}
return r;};})();
