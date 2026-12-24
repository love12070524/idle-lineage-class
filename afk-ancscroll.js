/* ============================================================================
 * afk-ancscroll.js — 賦予武器強化卷軸（遠古／太初／永恆／不朽／祝福／詛咒）
 *
 * 背景：遠古系詞綴（anc）與祝福／詛咒（bless）在核心一直完整支援——名稱前綴、
 * 配色、applyAncStats／applyBlessStats 數值、堆疊簽章都在——但玩家只能靠掉落
 * 隨機取得（afk-ancdrop／afk-relicaffix），想要特定一種只能一直刷。
 * 本外掛新增六張「賦予武器強化卷軸」，讓玩家指定把裝備中的武器賦予成
 * 遠古／太初／永恆／不朽／祝福／詛咒其中一種，效果完全比照遊戲原本內設：
 *   遠古 傷害+2、魔傷+1｜永恆 傷害+4｜不朽 命中+4｜太初 魔傷+2
 *   祝福 傷害+1、命中+1、額外魔法點數+2｜詛咒 為祝福的負鏡像
 * （數值由核心 applyAncStats／applyBlessStats 計算，本檔不複製一份。）
 *
 * 規則：
 *   - 背包直接使用，作用於「裝備中的主手武器」，成功率 15%（比照碧恩屬性卷軸）、
 *     消耗 1 張；失敗僅消耗卷軸，武器安然無恙。
 *   - 遠古系四種互斥（新賦予覆蓋舊的）；祝福／詛咒互斥；兩大家族可並存
 *     （例：「太初 祝福的」與掉落產出一致）。
 *   - 已是該詞綴時拒絕使用、不消耗卷軸。
 *   - 取得：所有怪物擊殺時 0.1% 機率掉落任一張（六種等機率）；不在任何 NPC 販售。
 *     核心不發獎的死亡不掉：安塔瑞斯已通關再殺、軍王之室小怪（比照核心掉落排除）。
 *     掉落掛 killMob，離線結算走同一條管線、機率一致；用 Math.random 而非
 *     committed lootRng，不位移既有掉落序列。
 *
 * 掛接：執行期把六件物品註冊進 DB.items（不改核心資料檔，同步上游不受影響）、
 * 包 useItem 攔截卷軸使用、包 killMob 擲掉落。
 * 圖示借用既有「對武器施法的卷軸」圖（d.img 覆寫），不新增素材檔。
 * ========================================================================== */
(function () {
  'use strict';

  var DROP_RATE = 0.001;   // 所有怪物 0.1% 掉落
  var SUCCESS_RATE = 0.15;   // 賦予成功率 15%（小帆 2026-12-22 拍板，原 7%；失敗僅消耗卷軸，武器安然無恙）

  // key → 卷軸定義。anc 值比照核心：true=遠古、eternal/immortal/primordial；
  // bless 值：true=祝福、'cursed'=詛咒。
  // 六屬性合併一張：成功後六種等機率隨機獲得其中之一
  // （遠古系覆蓋原遠古系、祝福／詛咒覆蓋原祝福／詛咒，另一家族不動）
  var POOL = [
    { family: 'anc',   value: true,         label: '遠古', effect: '傷害+2、魔法傷害+1' },
    { family: 'anc',   value: 'primordial', label: '太初', effect: '魔法傷害+2' },
    { family: 'anc',   value: 'eternal',    label: '永恆', effect: '傷害+4' },
    { family: 'anc',   value: 'immortal',   label: '不朽', effect: '命中+4' },
    { family: 'bless', value: true,         label: '祝福', effect: '傷害+1、命中+1、額外魔法點數+2' },
    { family: 'bless', value: 'cursed',     label: '詛咒', effect: '傷害-1、命中-1、額外魔法點數-2' }
  ];
  var SCROLLS = {
    all: { id: 'scroll_anc_weapon', label: '賦予', pool: POOL, cls: 'c-ancient',
           effect: '遠古／太初／永恆／不朽／祝福／詛咒隨機其一' }
  };
  var BY_ID = {};
  Object.keys(SCROLLS).forEach(function (k) { BY_ID[SCROLLS[k].id] = SCROLLS[k]; });

  function enabled() { return true; } // 永久生效，不設開關

  if (window.AFK_TOGGLES) {
  }

  function registerItems() {
    if (typeof DB === 'undefined' || !DB.items) return false;
    Object.keys(SCROLLS).forEach(function (k) {
      var s = SCROLLS[k];
      if (DB.items[s.id]) return;
      DB.items[s.id] = {
        // eff 讓核心道具欄顯示「使用」按鈕／雙擊可用（misc 無 eff 不顯示）；
        // 實際使用由本檔包 useItem 攔截。
        n: '賦予卷軸', type: 'misc', eff: 'anc_scroll', p: 0, c: s.cls, noJunk: true,
        img: 'assets/icons/items/對武器施法的卷軸.png', gachaWeight: 0,
        d: '使用後選擇一件裝備中的武器／防具／飾品（含遺物）賦予詞綴，成功率 15%，成功後隨機獲得遠古／太初／永恆／不朽／祝福／詛咒其一，效果依部位套用。失敗僅消耗卷軸、裝備不變；遠古系與祝福／詛咒各自覆蓋同家族詞綴。'
      };
    });
    return true;
  }

  function refresh() {
    try { if (typeof calcStats === 'function') calcStats(); } catch (e) {}
    try { if (typeof updateUI === 'function') updateUI(); } catch (e) {}
    try { if (typeof renderTabs === 'function') renderTabs(true); } catch (e) {}
    try { if (typeof saveGame === 'function') saveGame(); } catch (e) {}
  }

  var SLOT_LABEL = { wpn:'武器', offwpn:'副手武器', helm:'頭盔', armor:'盔甲', shield:'盾牌', cloak:'斗篷',
    tshirt:'T恤', gloves:'手套', boots:'靴子', ring1:'戒指1', ring2:'戒指2', ring3:'戒指3', ring4:'戒指4',
    amulet:'項鍊', ear1:'耳環1', ear2:'耳環2', belt:'腰帶' };
  var EFFECT = {
    wpn: { '遠古':'傷害+2、魔法傷害+1', '太初':'魔法傷害+2', '永恆':'傷害+4', '不朽':'命中+4',
           '祝福':'傷害+1、命中+1、額外魔法點數+2', '詛咒':'傷害-1、命中-1、額外魔法點數-2' },
    arm: { '遠古':'傷害減免+2', '太初':'魔防+4', '永恆':'AC-2', '不朽':'迴避+2',
           '祝福':'AC-1、傷害減免+1', '詛咒':'AC+1、傷害減免-1' },
    acc: { '遠古':'傷害減免+1、魔防+1', '太初':'魔防+2、額外魔法點數+2', '永恆':'傷害+1、AC-1', '不朽':'傷害+1、命中+1',
           '祝福':'AC-1、魔防+1', '詛咒':'AC+1、魔防-1' }
  };
  function catOf(key, d) {
    if (key === 'wpn' || key === 'offwpn' || d.type === 'wpn') return 'wpn';
    if (d.type === 'acc') return 'acc';
    return 'arm';
  }
  function targets() {
    var out = [];
    if (!player || !player.eq) return out;
    Object.keys(player.eq).forEach(function (k) {
      var e = player.eq[k]; if (!e || !e.id) return;
      var d = DB.items[e.id]; if (!d) return;
      if (d.remains || d.doll || d.slot === 'doll') return;
      if (d.type !== 'wpn' && d.type !== 'arm' && d.type !== 'acc') return;
      out.push({ key: k, item: e, d: d, cat: catOf(k, d) });
    });
    return out;
  }
  function applyTo(item, scroll, t) {
    item.cnt = (item.cnt || 1) - 1;
    if (item.cnt <= 0) player.inv = player.inv.filter(function (i) { return i.uid !== item.uid; });
    if (Math.random() >= SUCCESS_RATE) {
      logSys('<span class="text-slate-400">賦予失敗……僅消耗 1 張卷軸，裝備安然無恙。</span>');
      refresh(); return;
    }
    var got = scroll.pool[Math.floor(Math.random() * scroll.pool.length)];
    // 背包堆疊（cnt>1）先拆出 1 件再賦予，不影響同疊其他件（3.4.105 修整疊賦予）
    if ((t.item.cnt || 1) > 1 && (player.inv || []).indexOf(t.item) >= 0) {
      t.item.cnt -= 1;
      var one = Object.assign({}, t.item, { cnt: 1 });
      if (typeof uid === 'function') one.uid = uid();
      else one.uid = 'ancscroll-' + Date.now() + '-' + Math.floor(Math.random() * 1e9);
      player.inv.push(one);
      t.item = one;
    }
    t.item[got.family] = got.value;
    logSys('<span class="text-yellow-300 font-bold">賦予成功！</span>' +
      (typeof getItemFullName === 'function' ? getItemFullName(t.item) : t.d.n) +
      ' <span class="text-slate-400">（' + (EFFECT[t.cat][got.label] || got.effect) + '）</span>');
    refresh();
  }
  function closePick() { var m = document.getElementById('afk-ancscroll-modal'); if (m) m.style.display = 'none'; }
  function useScroll(item, scroll) {
    if (typeof player === 'undefined' || !player || player.dead) return;
    var list = targets();
    if (!list.length) { logSys('<span class="text-red-400">沒有裝備中的武器／防具／飾品，無法賦予。</span>'); return; }
    var m = document.getElementById('afk-ancscroll-modal');
    if (!m) {
      m = document.createElement('div'); m.id = 'afk-ancscroll-modal';
      m.style.cssText = 'position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.65);padding:12px;box-sizing:border-box;';
      m.addEventListener('pointerdown', function (e) { if (e.target === m) closePick(); });
      document.body.appendChild(m);
    }
    var rows = list.map(function (t, i) {
      var name = (typeof getItemFullName === 'function') ? getItemFullName(t.item) : t.d.n;
      return '<button data-i="' + i + '" style="display:block;width:100%;text-align:left;margin:4px 0;padding:8px;background:#1e293b;border:1px solid #475569;border-radius:6px;color:#e2e8f0;">'
        + '<span style="color:#fbbf24;">' + (SLOT_LABEL[t.key] || t.key) + '</span> ' + name + '</button>';
    }).join('');
    m.innerHTML = '<div style="background:#0f172a;border:1px solid #b45309;border-radius:10px;max-width:480px;width:100%;max-height:88dvh;overflow-y:auto;padding:12px;box-sizing:border-box;">'
      + '<div style="color:#fde68a;font-weight:bold;margin-bottom:6px;">選擇要賦予的裝備（成功率 15%）</div>' + rows
      + '<button data-cancel="1" style="display:block;width:100%;margin-top:8px;padding:8px;background:#334155;border:1px solid #475569;border-radius:6px;color:#e2e8f0;">取消</button></div>';
    m.style.display = 'flex';
    m.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        closePick();
        if (b.dataset.cancel) return;
        var t = list[Number(b.dataset.i)];
        // 重新確認卷軸與目標仍在（防彈窗期間狀態變動）
        if (!player.inv.some(function (i) { return i.uid === item.uid; })) return;
        if (player.eq[t.key] !== t.item) { logSys('<span class="text-red-400">裝備已變動，請重新使用卷軸。</span>'); return; }
        applyTo(item, scroll, t);
      });
    });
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

  function init() {
    if (!registerItems() || typeof window.useItem !== 'function') {
      console.warn('[AFK-ancscroll] 缺 DB.items/useItem，賦予卷軸停用');
      return;
    }
    if (!window.useItem.__afkAncScroll) {
      var origUse = window.useItem;
      window.useItem = function (u, silent) {
        try {
          if (!silent && enabled() && typeof player !== 'undefined' && player && !player.dead) {
            var item = player.inv.find(function (i) { return i.uid === u; });
            var scroll = item && BY_ID[item.id];
            if (scroll) { useScroll(item, scroll); return; }
          }
        } catch (e) { /* 攔截失敗就走原版 */ }
        return origUse.apply(this, arguments);
      };
      window.useItem.__afkAncScroll = true;
    }
    if (typeof window.killMob === 'function' && !window.killMob.__afkAncScroll) {
      var origKill = window.killMob;
      window.killMob = function (idx) {
        var mob = null, wasDead = true;
        try { mob = mapState.mobs[idx]; wasDead = !mob || !!mob._dead; } catch (e) {}
        var noReward = coreNoReward(mob);
        var r = origKill.apply(this, arguments);
        try {
          // 真死亡才擲：變身/復活/木人場攔截後 _dead 會被還原；建築、無獎勵衍生怪與核心不發獎死亡不掉
          if (enabled() && mob && !wasDead && mob._dead && !noReward && !mob._infernoReviveAt && mob.race !== '建築' && !mob._infernoNoReward &&
              Math.random() < DROP_RATE && typeof gainItem === 'function') {
            var keys = Object.keys(SCROLLS);
            gainItem(SCROLLS[keys[Math.floor(Math.random() * keys.length)]].id, 1);
          }
        } catch (e) { /* 掉落失敗不影響擊殺結算 */ }
        return r;
      };
      window.killMob.__afkAncScroll = true;
    }
    // 強化視窗新增「賦予卷軸」使用（武器/防具/飾品，背包或身上皆可）
    window.__afkAncEnhance = function (uid, isEq) {
      try {
        var item = isEq ? Object.values(player.eq || {}).find(function (e) { return e && e.uid === uid; }) : (player.inv || []).find(function (i) { return i.uid === uid; });
        if (!item) return;
        var d = DB.items[item.id]; if (!d) return;
        var scrollItem = (player.inv || []).find(function (i) { return BY_ID[i.id]; });
        if (!scrollItem) { logSys('<span class="text-red-400">沒有賦予卷軸。</span>'); return; }
        var scroll = BY_ID[scrollItem.id];
        var key = isEq ? Object.keys(player.eq || {}).find(function (k) { return player.eq[k] === item; }) : null;
        var t = { key: key, item: item, d: d, cat: catOf(key, d) };
        applyTo(scrollItem, scroll, t);
        if (typeof showEnhanceOptions === 'function') showEnhanceOptions(uid, isEq);
      } catch (e) {}
    };
    if (typeof window.showEnhanceOptions === 'function' && !window.showEnhanceOptions.__afkAnc) {
      var origEnh = window.showEnhanceOptions;
      window.showEnhanceOptions = function (uid, isEq) {
        var r = origEnh.apply(this, arguments);
        try {
          var item = isEq ? Object.values(player.eq || {}).find(function (e) { return e && e.uid === uid; }) : (player.inv || []).find(function (i) { return i.uid === uid; });
          var d = item && DB.items[item.id];
          var act = document.getElementById('modal-actions');
          if (act && d && (d.type === 'wpn' || d.type === 'arm' || d.type === 'acc') && !act.querySelector('.afk-anc-enh')) {
            var scrollItem = (player.inv || []).find(function (i) { return BY_ID[i.id]; });
            var cnt = scrollItem ? (scrollItem.cnt || 1) : 0;
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'afk-anc-enh col-span-2 w-full btn border-amber-600 bg-amber-900 hover:bg-amber-800 py-3 text-base font-bold text-amber-200 shadow';
            btn.textContent = '使用賦予卷軸（擁有: ' + cnt + '，成功率 15%）';
            btn.disabled = cnt <= 0;
            if (cnt <= 0) btn.style.opacity = '.45';
            btn.addEventListener('click', function () { window.__afkAncEnhance(uid, isEq); });
            var back = act.querySelector('button[onclick*="returnToItemModal"]');
            if (back) act.insertBefore(btn, back); else act.appendChild(btn);
          }
        } catch (e) {}
        return r;
      };
      window.showEnhanceOptions.__afkAnc = true;
    }
    console.log('[AFK-ancscroll] hooks OK — 賦予武器強化卷軸已註冊（全怪物 0.1% 掉落）。');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
