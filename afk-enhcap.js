/* ============================================================================
 * afk-enhcap.js — 強化上限調整：武器 +20／防具 +20／飾品 +10／遺物 +20
 *
 * 核心上限表 ENHANCE_CAP 是 const 物件（屬性可改），直接改值即可讓顯示夾擠
 * (capEn)、能力計算(capWpnEn)、讀檔夾擠、強化上限判定全部跟著走，不改核心檔。
 * 武器命中曲線 WPN_EN_HIT_OVER10 原只到 +15，依原增量（+11 起每階 +2 命中）
 * 延伸到 +20；額外傷害核心本就以 +20 為頂。
 *
 * 遺物原本被核心排除強化（noEnhance＋doEnhance 的 isRelic 擋下）：執行期移除
 * 遺物的 noEnhance、安定值預設 6（原本無 safe 欄位＝0，武器 +0 就會 2/3 爆，
 * 不合理），並包 doEnhance 在結算期間暫時拿掉 relic 旗標、結束還原。
 * 遺物強化效果比照其類型（武器傷害/命中、防具 AC 等核心既有公式），上限 +15
 * （含飾品型遺物，包 enhanceCap 特判）。
 * 另新增三種遺物強化卷軸（武器／盔甲／飾品各自使用各自的）：
 *   遺物武器強化卷軸 → 只能強化武器型遺物
 *   遺物盔甲強化卷軸 → 只能強化盔甲（防具）型遺物
 *   遺物飾品強化卷軸 → 只能強化飾品型遺物
 * 全怪物掉落：武器 1%、盔甲 0.5%、飾品 0.5%（合計 2%），掛 killMob、離線結算
 * 同一管線，建築與無獎勵衍生怪不掉。道具欄使用後跳選目標清單
 * （裝備中＋背包中同類型的遺物），結算走核心 doEnhance：安定值內必成
 * （多數遺物安定值 6、變體遺物比照原型）、超過比照一般強化機率
 * （失敗可能爆裝），上限 +15。
 * 舊版共用「遺物強化卷軸」保留定義避免讀檔被當孤兒物品清掉；使用後可
 * 1:1 兌換成三種新卷軸任一種，不再掉落。
 * ⚠️ 關閉本外掛後，已超過舊上限（+15/+5）的裝備會在讀檔時被核心夾回舊上限，
 *    遺物強化卷軸也會變成未知物品（可能被讀檔清理）。
 * ========================================================================== */
(function () {
  'use strict';
  function enabled() { return true; } // 永久生效，不設開關


  // ── 遺物強化卷軸三種：武器/盔甲/飾品各自使用各自的 ──
  var RELIC_SCROLLS = {
    scroll_relic_weapon: { type: 'wpn', label: '武器', name: '遺物武器強化卷軸', img: 'assets/icons/items/對武器施法的卷軸.png' },
    scroll_relic_armor:  { type: 'arm', label: '盔甲', name: '遺物盔甲強化卷軸', img: 'assets/icons/items/對盔甲施法的卷軸.png' },
    scroll_relic_acc:    { type: 'acc', label: '飾品', name: '遺物飾品強化卷軸', img: 'assets/icons/items/對飾品施法的卷軸.png' }
  };
  var RELIC_SCROLL_IDS = Object.keys(RELIC_SCROLLS);
  var LEGACY_SCROLL_ID = 'scroll_relic_enhance';   // 舊版共用卷軸：不再掉落，使用後兌換新卷軸
  var RELIC_DROP_RATES = { scroll_relic_weapon: 0.01, scroll_relic_armor: 0.005, scroll_relic_acc: 0.005 }; // 合計 2%

  function registerRelicScrolls() {
    if (typeof DB === 'undefined' || !DB.items) return;
    RELIC_SCROLL_IDS.forEach(function (id) {
      if (DB.items[id]) return;
      var s = RELIC_SCROLLS[id];
      DB.items[id] = {
        // eff 是讓核心道具欄顯示「使用」按鈕／雙擊可用的關鍵（misc 無 eff 不顯示）；
        // 實際使用由本檔包 useItem 攔截，不會落到核心的 eff 分派。
        n: s.name, type: 'misc', eff: 'relic_enhance', p: 0, c: 'c-relic', gachaWeight: 0, noJunk: true,
        img: s.img,
        d: '使用後選擇一件遺物' + s.label + '進行強化，上限 +15。安定值內必成（多數遺物安定值 6、少數比照原型），超過安定值機率比照一般強化、失敗可能爆裝。只能強化遺物' + s.label + '。'
      };
    });
    if (!DB.items[LEGACY_SCROLL_ID]) {
      DB.items[LEGACY_SCROLL_ID] = {
        n: '遺物強化卷軸（舊版）', type: 'misc', eff: 'relic_enhance', p: 0, c: 'c-relic', gachaWeight: 0, noJunk: true,
        img: 'assets/icons/items/對武器施法的卷軸.png',
        d: '舊版共用遺物強化卷軸，已停產。使用後可兌換成遺物武器／盔甲／飾品強化卷軸任一種。'
      };
    }
  }

  window.__afkRelicEnhPick = function (uidv, isEq, scrollId) {
    var ov = document.getElementById('afk-relic-enh-overlay');
    if (ov) ov.remove();
    if (!enabled()) return;
    var cfg = RELIC_SCROLLS[scrollId];
    if (!cfg) return;
    var scroll = player.inv.find(function (i) { return i.id === scrollId && (i.cnt || 0) > 0; });
    if (!scroll) { logSys('<span class="text-red-400">' + cfg.name + '不足。</span>'); return; }
    var target = isEq
      ? Object.values(player.eq || {}).find(function (e) { return e && e.uid === uidv; })
      : (player.inv || []).find(function (i) { return i.uid === uidv; });
    if (!target || !DB.items[target.id] || !DB.items[target.id].relic) return;
    if (DB.items[target.id].type !== cfg.type) {
      logSys('<span class="text-red-400">' + cfg.name + '只能強化遺物' + cfg.label + '。</span>');
      return;
    }
    if ((Number(target.en) || 0) >= 15) { logSys('<span class="text-amber-300">該遺物已達強化上限（+15）。</span>'); return; }
    // 走核心 executeEnhance（由核心自己設 activeScroll 再呼叫 doEnhance），
    // 不從外掛直接碰核心的頂層 let。
    if (typeof executeEnhance === 'function') executeEnhance(scroll.uid, uidv, !!isEq);
  };

  window.__afkRelicLegacyPick = function (scrollId) {
    var ov = document.getElementById('afk-relic-enh-overlay');
    if (ov) ov.remove();
    if (!enabled() || !RELIC_SCROLLS[scrollId]) return;
    var legacy = player.inv.find(function (i) { return i.id === LEGACY_SCROLL_ID && (i.cnt || 0) > 0; });
    if (!legacy) { logSys('<span class="text-red-400">舊版遺物強化卷軸不足。</span>'); return; }
    legacy.cnt -= 1;
    if (legacy.cnt <= 0) player.inv = player.inv.filter(function (i) { return i.uid !== legacy.uid; });
    if (typeof gainItem === 'function') gainItem(scrollId, 1, true);
    logSys('舊版遺物強化卷軸兌換為 <span class="c-relic">' + RELIC_SCROLLS[scrollId].name + '</span>。');
    if (typeof renderTabs === 'function') renderTabs();
    if (typeof saveGame === 'function') saveGame();
  };

  function openOverlay(title, btns) {
    var old = document.getElementById('afk-relic-enh-overlay');
    if (old) old.remove();
    var ov = document.createElement('div');
    ov.id = 'afk-relic-enh-overlay';
    ov.style.cssText = 'position:fixed;inset:0;z-index:10001;background:rgba(2,6,23,.75);display:flex;align-items:center;justify-content:center;padding:20px';
    ov.innerHTML = '<div style="background:#0f172a;border:1px solid #334155;border-radius:12px;padding:16px;max-width:420px;width:100%;max-height:80vh;overflow:auto">' +
      '<div style="font-weight:bold;margin-bottom:.5em">' + title + '</div>' + btns +
      '<button type="button" class="btn" style="width:100%;margin-top:.5em" onclick="document.getElementById(\'afk-relic-enh-overlay\').remove()">取消</button></div>';
    ov.addEventListener('click', function (e) { if (e.target === ov) ov.remove(); });
    document.body.appendChild(ov);
  }

  function openRelicPicker(scrollId) {
    var cfg = RELIC_SCROLLS[scrollId];
    if (!cfg) return;
    var list = [];
    Object.keys(player.eq || {}).forEach(function (k) {
      var e = player.eq[k];
      if (e && DB.items[e.id] && DB.items[e.id].relic && DB.items[e.id].type === cfg.type) list.push({ it: e, isEq: 1 });
    });
    (player.inv || []).forEach(function (i) {
      if (DB.items[i.id] && DB.items[i.id].relic && DB.items[i.id].type === cfg.type) list.push({ it: i, isEq: 0 });
    });
    list = list.filter(function (x) { return (Number(x.it.en) || 0) < 15; });
    if (!list.length) { logSys('<span class="text-amber-300">沒有可強化的遺物' + cfg.label + '。</span>'); return; }
    var btns = list.map(function (x) {
      var name = (typeof getItemFullName === 'function') ? getItemFullName(x.it) : DB.items[x.it.id].n;
      return '<button type="button" class="btn" style="display:block;width:100%;margin:.3em 0;text-align:left" ' +
        'onclick="window.__afkRelicEnhPick(\'' + x.it.uid + '\',' + x.isEq + ',\'' + scrollId + '\')">' + name +
        ' <span class="text-slate-400">安定 ' + (DB.items[x.it.id].safe == null ? 6 : DB.items[x.it.id].safe) + (x.isEq ? '・裝備中' : '') + '</span></button>';
    }).join('');
    openOverlay('選擇要強化的遺物' + cfg.label + '（上限 +15，超過安定值可能爆裝）', btns);
  }

  function openLegacyPicker() {
    var btns = RELIC_SCROLL_IDS.map(function (id) {
      return '<button type="button" class="btn" style="display:block;width:100%;margin:.3em 0;text-align:left" ' +
        'onclick="window.__afkRelicLegacyPick(\'' + id + '\')">兌換成 ' + RELIC_SCROLLS[id].name + '</button>';
    }).join('');
    openOverlay('舊版共用卷軸已停產，選擇要兌換的新卷軸（1:1）', btns);
  }

  // 標記全部遺物可強化至 +20：移除 noEnhance、安定值預設 6、補 _afkRelicCap。
  // ⚠️ 本檔載入早於 afk-relics2/afk-deepsea 等（同在 DOMContentLoaded 註冊，
  // 依 script 順序本檔先跑），晚註冊的遺物（深海之心/鑰匙/耳環等 acc 型）
  // 當下不在 DB.items、沒被標記：結算時 d.relic 被暫時拿掉又無標記，
  // enhanceCap 落回飾品上限 +10，與 UI 顯示 +20 不一致。故 init 後排
  // setTimeout(0)（必在本次 DOMContentLoaded 派發、即所有外掛註冊結束後）
  // 與 window load 各補掃一次；doEnhance 包裝另在結算當下補標記兜底。
  function markRelics() {
    if (typeof DB === 'undefined' || !DB.items) return;
    Object.keys(DB.items).forEach(function (id) {
      var d = DB.items[id];
      if (d && d.relic) {
        delete d.noEnhance; if (d.safe == null) d.safe = 6;
        // doEnhance 結算期間會暫時拿掉 d.relic，enhanceCap 靠這個標記
        // 仍認得它是遺物（否則飾品型遺物會被夾到飾品上限 +10）。
        d._afkRelicCap = true;
      }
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
    if (!enabled()) { console.log('[AFK-enhcap] 已關閉，維持核心上限'); return; }
    try {
      if (typeof ENHANCE_CAP !== 'undefined') { ENHANCE_CAP.wpn = 15; ENHANCE_CAP.arm = 15; ENHANCE_CAP.acc = 15; }
      if (typeof WPN_EN_HIT_OVER10 !== 'undefined') {
        WPN_EN_HIT_OVER10[16] = 10; WPN_EN_HIT_OVER10[17] = 12; WPN_EN_HIT_OVER10[18] = 14;
        WPN_EN_HIT_OVER10[19] = 16; WPN_EN_HIT_OVER10[20] = 18;
      }
      markRelics();
      if (typeof setTimeout === 'function') setTimeout(markRelics, 0); // 補掃晚註冊遺物（見 markRelics 註解）
      if (typeof window !== 'undefined' && window.addEventListener &&
          typeof document !== 'undefined' && document.readyState !== 'complete') {
        window.addEventListener('load', markRelics);
      }
    } catch (e) { console.warn('[AFK-enhcap] 上限調整失敗', e); return; }

    if (typeof window.enhanceCap === 'function' && !window.enhanceCap.__afkEnhCap) {
      var origCap = window.enhanceCap;
      window.enhanceCap = function (d) {
        if (d && (d.relic || d._afkRelicCap)) return 15;
        return origCap.apply(this, arguments);
      };
      window.enhanceCap.__afkEnhCap = true;
    }
    /* 已超過 +15 的既有裝備不削弱：能力計算不夾擠（只是不能再往上強化） */
    if (typeof window.capEn === 'function' && !window.capEn.__afkKeep15) {
      var origCapEn = window.capEn;
      window.capEn = function (en, d) { var n = Number(en) || 0; return n > 15 ? n : origCapEn.apply(this, arguments); };
      window.capEn.__afkKeep15 = true;
    }
    if (typeof window.capWpnEn === 'function' && !window.capWpnEn.__afkKeep15) {
      var origCapWpn = window.capWpnEn;
      window.capWpnEn = function (en) { var n = Number(en) || 0; return n > 15 ? n : origCapWpn.apply(this, arguments); };
      window.capWpnEn.__afkKeep15 = true;
    }
    /* 存/讀檔 sanitizeState 會把 >+15 夾回 +15；快照後還原，既有裝備不削弱 */
    if (typeof window.sanitizeState === 'function' && !window.sanitizeState.__afkKeep15) {
      var origSan = window.sanitizeState;
      window.sanitizeState = function () {
        var keep = {};
        try {
          var scan = function (it) { if (it && it.uid && (Number(it.en) || 0) > 15) keep[it.uid] = Number(it.en); };
          (player.inv || []).forEach(scan);
          if (player.eq) Object.values(player.eq).forEach(scan);
          (player.allies || []).forEach(function (a) { if (a && a.eq) Object.values(a.eq).forEach(scan); });
        } catch (e) {}
        var r = origSan.apply(this, arguments);
        try {
          var restore = function (it) { if (it && it.uid && keep[it.uid]) it.en = keep[it.uid]; };
          (player.inv || []).forEach(restore);
          if (player.eq) Object.values(player.eq).forEach(restore);
          (player.allies || []).forEach(function (a) { if (a && a.eq) Object.values(a.eq).forEach(restore); });
        } catch (e) {}
        return r;
      };
      window.sanitizeState.__afkKeep15 = true;
    }
    /* 核心讀檔會把 >+15 武器實體降為 +15；讀檔前快照、讀檔後還原，既有裝備不消失不削弱 */
    if (typeof window.loadGame === 'function' && !window.loadGame.__afkKeep15) {
      var origLoad = window.loadGame;
      window.loadGame = function () {
        var keep = {};
        try {
          var raw = (typeof _lzGet === 'function') ? _lzGet('lineage_idle_save_' + currentSlot) : null;
          var payload = raw && typeof _saveUnwrap === 'function' ? _saveUnwrap(raw).payload : null;
          var p = payload ? JSON.parse(payload).p : null;
          var scan = function (it) { if (it && it.uid && (Number(it.en) || 0) > 15) keep[it.uid] = Number(it.en); };
          if (p) {
            (p.inv || []).forEach(scan);
            if (p.eq) Object.values(p.eq).forEach(scan);
            (p.allies || []).forEach(function (a) { if (a && a.eq) Object.values(a.eq).forEach(scan); });
          }
        } catch (e) {}
        var r = origLoad.apply(this, arguments);
        try {
          var restore = function (it) { if (it && it.uid && keep[it.uid]) it.en = keep[it.uid]; };
          (player.inv || []).forEach(restore);
          if (player.eq) Object.values(player.eq).forEach(restore);
          (player.allies || []).forEach(function (a) { if (a && a.eq) Object.values(a.eq).forEach(restore); });
          if (Object.keys(keep).length && typeof calcStats === 'function') calcStats();
        } catch (e) {}
        return r;
      };
      window.loadGame.__afkKeep15 = true;
    }
    if (typeof window.doEnhance === 'function' && !window.doEnhance.__afkEnhCap) {
      var origDo = window.doEnhance;
      window.doEnhance = function (targetUid, isEq) {
        var d = null;
        try {
          var target = isEq
            ? Object.values(player.eq).find(function (e) { return e && e.uid === targetUid; })
            : player.inv.find(function (i) { return i.uid === targetUid; });
          d = target && DB.items[target.id];
        } catch (e) {}
        if (d && d.relic) {
          var scId = '';
          try { scId = (typeof activeScroll !== 'undefined' && activeScroll && activeScroll.id) || ''; } catch (e) {}
          if (scId.indexOf('scroll_relic_') !== 0) {
            if (typeof logSys === 'function') logSys('<span class="text-red-400">遺物只能用遺物專用強化卷軸強化。</span>');
            return;
          }
          // 結算當下補標記兜底：晚註冊遺物可能沒被 markRelics 掃到，
          // 無 _afkRelicCap 時 acc 型會被夾到 +10（UI 卻顯示 +20）；
          // noEnhance 未移除也會被核心擋下「無法強化」。
          d._afkRelicCap = true; delete d.noEnhance; if (d.safe == null) d.safe = 6;
          d.relic = false;   // 結算期間暫時拿掉遺物旗標，繞過核心「遺物無法強化」
          try { return origDo.apply(this, arguments); }
          finally { d.relic = true; }
        }
        return origDo.apply(this, arguments);
      };
      window.doEnhance.__afkEnhCap = true;
    }
    if (typeof window._qeCanSelect === 'function' && !window._qeCanSelect.__afkRelic) {
      var origQe = window._qeCanSelect;
      window._qeCanSelect = function (d, i, type) { if (d && d.relic) return false; return origQe.apply(this, arguments); };
      window._qeCanSelect.__afkRelic = true;
    }
    if (typeof window.showEnhanceOptions === 'function' && !window.showEnhanceOptions.__afkRelic) {
      var origShow = window.showEnhanceOptions;
      window.showEnhanceOptions = function (uid, isEq) {
        var item = isEq ? Object.values(player.eq).find(function (e) { return e && e.uid === uid; }) : (player.inv || []).find(function (i) { return i.uid === uid; });
        var d = item && DB.items[item.id];
        if (!d || !d.relic) return origShow.apply(this, arguments);
        var typeMap = { wpn: 'scroll_relic_weapon', arm: 'scroll_relic_armor', acc: 'scroll_relic_acc' };
        var scrollId = typeMap[d.type];
        var scroll = (player.inv || []).find(function (i) { return i.id === scrollId; });
        var nameEl = document.getElementById('modal-item-name');
        var descEl = document.getElementById('modal-item-desc');
        var actEl = document.getElementById('modal-actions');
        if (nameEl) nameEl.innerHTML = '強化 ' + (typeof getItemFullName === 'function' ? getItemFullName(item) : d.n);
        if (descEl) descEl.innerHTML = '遺物只能用遺物專用強化卷軸強化：';
        var act = '';
        if (scroll) {
          act += '<button class="col-span-2 w-full btn border-slate-600 bg-slate-800 hover:bg-slate-700 py-3 text-base font-bold text-white shadow" onclick="executeEnhance(\'' + scroll.uid + '\', \'' + uid + '\', ' + isEq + ')">使用 ' + DB.items[scrollId].n + ' (擁有: ' + (scroll.cnt || 1) + ')</button>';
          var safe = d.safe || 6; var cur = Number(item.en) || 0;
          var max = Math.min(15, Math.max(safe, cur) + 6);
          var def = Math.min(max, Math.max(safe, cur + 1));
          var opts = '';
          for (var t = cur + 1; t <= max; t++) opts += '<option value="' + t + '"' + (t === def ? ' selected' : '') + '>+' + t + (t <= safe ? '（安定）' : '') + '</option>';
          act += '<div class="col-span-2 w-full btn border-slate-600 bg-slate-800 shadow" style="display:flex;align-items:stretch;gap:0;padding:0;overflow:hidden;box-sizing:border-box"><button class="flex-1 hover:bg-slate-700 py-3 text-base font-bold text-blue-300" style="background:transparent;border:0;cursor:pointer" onclick="executeAutoSafeEnhance(\'' + uid + '\', ' + isEq + ', \'' + scrollId + '\', Number(document.getElementById(\'auto-enh-target\').value))">一鍵強化到指定值</button><select id="auto-enh-target" class="text-blue-200 font-bold px-2 py-3" style="background:rgba(15,23,42,.65);border:0;border-left:1px solid #475569;cursor:pointer;text-align:center">' + opts + '</select></div>';
        } else {
          act += '<div class="col-span-2 text-center text-red-400 font-bold py-3">沒有' + (DB.items[scrollId] ? DB.items[scrollId].n : '遺物專用卷軸') + '。</div>';
        }
        if (scroll) act += '<label class="col-span-2 w-full btn border-slate-600 bg-slate-800 hover:bg-slate-700 py-3 text-base font-bold text-white shadow" style="display:flex;align-items:center;gap:10px;justify-content:center;cursor:pointer;box-sizing:border-box"><input type="checkbox" id="afk-same-name-enh" style="width:20px;height:20px;accent-color:#eab308;cursor:pointer" onchange="this.parentNode.style.borderColor=this.checked?\'#eab308\':\'\';this.parentNode.style.color=this.checked?\'#fde047\':\'\'"> 同名稱裝備一起強化到指定值</label>';
        act += '<button class="col-span-2 w-full btn py-3 bg-slate-700 text-lg font-bold mt-2" onclick="returnToItemModal(\'' + uid + '\', ' + isEq + ')">返回</button>';
        if (actEl) actEl.innerHTML = act;
      };
      window.showEnhanceOptions.__afkRelic = true;
    }
    registerRelicScrolls();
    if (typeof window.useItem === 'function' && !window.useItem.__afkEnhCap) {
      var origUse = window.useItem;
      window.useItem = function (u, silent) {
        try {
          if (!silent && enabled() && player && !player.dead) {
            var item = player.inv.find(function (i) { return i.uid === u; });
            if (item && RELIC_SCROLLS[item.id]) { openRelicPicker(item.id); return; }
            if (item && item.id === LEGACY_SCROLL_ID) { openLegacyPicker(); return; }
          }
        } catch (e) {}
        return origUse.apply(this, arguments);
      };
      window.useItem.__afkEnhCap = true;
    }
    if (typeof window.killMob === 'function' && !window.killMob.__afkEnhCap) {
      var origKill = window.killMob;
      window.killMob = function (idx) {
        var mob = null, wasDead = true;
        try { mob = mapState.mobs[idx]; wasDead = !mob || !!mob._dead; } catch (e) {}
        var noReward = coreNoReward(mob);
        var r = origKill.apply(this, arguments);
        try {
          if (enabled() && mob && !wasDead && mob._dead && !noReward && !mob._infernoReviveAt && mob.race !== '建築' && !mob._infernoNoReward &&
              typeof gainItem === 'function') {
            // 單次擲骰、一次掉一種：武器 1%、盔甲 0.5%、飾品 0.5%（合計 2%）
            var roll = Math.random(), acc = 0;
            for (var i = 0; i < RELIC_SCROLL_IDS.length; i++) {
              acc += RELIC_DROP_RATES[RELIC_SCROLL_IDS[i]] || 0;
              if (roll < acc) { gainItem(RELIC_SCROLL_IDS[i], 1); break; }
            }
          }
        } catch (e) {}
        return r;
      };
      window.killMob.__afkEnhCap = true;
    }
    console.log('[AFK-enhcap] hooks OK — 武器/防具/飾品/遺物全 +15、遺物強化卷軸全怪物掉落（武器 1%、盔甲 0.5%、飾品 0.5%）。');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
