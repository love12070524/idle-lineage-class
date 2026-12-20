// afk-clancommon.js — 血盟等級上限 Lv.30 + 貢獻點共通池 + BUFF 吸血/吸魔（永久，不設開關）
// 核心 js/25：等級上限 10、貢獻依角色分開（members[id].contribution），
// 且 _clanNormalizeState 是白名單制，新欄位會被剃掉，故共通池存獨立 key，
// 再鏡像回每位成員的 contribution，核心 BUFF 開關/扣款/結算邏輯不動、
// 任一角色捐的點數所有角色都能開 BUFF。
(function () {
  'use strict';
  var STORE_KEY = 'afk_clan_common_v1';
  var MAX_LEVEL = 30;
  // Lv.11→30 升級經驗（接續原 1→10 的 1000..250000，約 ×1.5 成長）
  var EXTRA_COSTS = [375000, 560000, 840000, 1260000, 1890000, 2835000, 4250000,
    6380000, 9570000, 14350000, 21500000, 32300000, 48400000, 72600000,
    108900000, 163300000, 245000000, 367500000, 551000000, 826500000];

  // ---- 1. 等級上限 30：延伸核心陣列（const 陣列可 push）+ 包 clanLevelInfo ----
  try {
    if (typeof CLAN_LEVEL_COSTS !== 'undefined' && CLAN_LEVEL_COSTS.length < MAX_LEVEL - 1) {
      for (var i = 0; i < EXTRA_COSTS.length; i++) CLAN_LEVEL_COSTS.push(EXTRA_COSTS[i]);
    }
    if (typeof CLAN_BUFF_BY_LEVEL !== 'undefined') {
      for (var lv = CLAN_BUFF_BY_LEVEL.length; lv <= MAX_LEVEL; lv++) {
        var d = lv - 10;
        CLAN_BUFF_BY_LEVEL[lv] = {
          hp: 150 + 15 * d, mp: 50 + 5 * d,
          extraDmg: 5 + Math.floor(d / 2), extraHit: 5 + Math.floor(d / 2),
          mr: 10 + d, magicDmg: 5 + Math.floor(d / 2),
          hpR: 10 + Math.floor(d / 2), mpR: 10 + Math.floor(d / 2),
          ac: -5 - Math.floor(d / 4),
          vampPct: lv / 100, mpVampPct: lv / 100
        };
      }
    }
    // BUFF 吸血/吸魔：Lv.1 起各 +1%，每級 +1%，Lv.30 各 +30%（含核心原 1-10 級表）
    if (typeof CLAN_BUFF_BY_LEVEL !== 'undefined') {
      for (var vlv = 1; vlv <= MAX_LEVEL; vlv++) {
        if (CLAN_BUFF_BY_LEVEL[vlv]) {
          CLAN_BUFF_BY_LEVEL[vlv].vampPct = vlv / 100;
          CLAN_BUFF_BY_LEVEL[vlv].mpVampPct = vlv / 100;
        }
      }
    }
  } catch (e) {}
  if (typeof window.clanLevelInfo === 'function' && !window.clanLevelInfo.__afkClanCommon) {
    var wrappedLevel = function (xp) {
      xp = Math.max(0, Math.floor(Number(xp) || 0));
      var costs = (typeof CLAN_LEVEL_COSTS !== 'undefined') ? CLAN_LEVEL_COSTS : [];
      var level = 1, spent = 0;
      for (var i = 0; i < costs.length && level < MAX_LEVEL; i++) {
        if (xp - spent < costs[i]) break;
        spent += costs[i]; level++;
      }
      var next = level >= MAX_LEVEL ? 0 : (costs[level - 1] || 0);
      return { level: level, current: Math.max(0, xp - spent), next: next, total: xp };
    };
    wrappedLevel.__afkClanCommon = true;
    window.clanLevelInfo = wrappedLevel;
  }

  // ---- 2. 共通池 ----
  function loadStore() {
    try { var s = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); return (s && typeof s === 'object') ? s : null; }
    catch (e) { return null; }
  }
  function saveStore(s) { try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e) {} }
  function readState() {
    try { return (typeof _clanReadState === 'function') ? _clanReadState() : null; } catch (e) { return null; }
  }
  function mirror(pool) {
    if (typeof _clanWithLock !== 'function') return;
    _clanWithLock(function (st) {
      Object.keys(st.members || {}).forEach(function (id) { st.members[id].contribution = pool; });
      return {};
    });
  }
  // 讀池 + 遷移 + 外部增益偵測 + 鏡像到全員；回傳 pool（無血盟資料回 null）
  function syncIn() {
    var st = readState(); if (!st) return null;
    var members = st.members || {};
    var ids = Object.keys(members);
    var store = loadStore();
    if (!store || !store.migrated) {
      // 遷移：舊存檔各角色貢獻加總進共通池，不遺失
      var sum = 0;
      ids.forEach(function (id) { sum += Math.max(0, Math.floor(Number(members[id].contribution) || 0)); });
      store = { pool: sum, migrated: true };
      saveStore(store);
    }
    var pool = Math.max(0, Math.floor(Number(store.pool) || 0));
    // 未經本外掛的增益（如其他外掛直接加某角色貢獻）：超出池的部分併入池
    var maxDelta = 0;
    ids.forEach(function (id) {
      var c = Math.max(0, Math.floor(Number(members[id].contribution) || 0));
      if (c - pool > maxDelta) maxDelta = c - pool;
    });
    if (maxDelta > 0) { pool += maxDelta; store.pool = pool; saveStore(store); }
    var needMirror = ids.some(function (id) { return members[id].contribution !== pool; });
    if (needMirror && ids.length) mirror(pool);
    return pool;
  }
  // 核心扣款後：以該角色被扣後的值為新池，鏡像全員
  function syncOutFrom(id) {
    if (!id) return null;
    var st = readState(); if (!st || !st.members || !st.members[id]) return null;
    var store = loadStore(); if (!store || !store.migrated) return syncIn();
    var pool = Math.max(0, Math.floor(Number(store.pool) || 0));
    var c = Math.max(0, Math.floor(Number(st.members[id].contribution) || 0));
    if (c < pool) { store.pool = c; saveStore(store); mirror(c); return c; }
    return pool;
  }
  function currentId(p) {
    try { return (typeof clanRoleId === 'function') ? clanRoleId(p || player) : ''; } catch (e) { return ''; }
  }
  window.__afkClanCommonPool = function () { return syncIn(); };

  // 捐獻/調整：核心先加到該角色與血盟經驗，本外掛同步共通池並鏡像全員
  if (typeof window._clanAdjustContribution === 'function' && !window._clanAdjustContribution.__afkClanCommon) {
    var origAdjust = window._clanAdjustContribution;
    var wrappedAdjust = function (points) {
      syncIn();
      var r = origAdjust(points);
      if (r && r.ok) {
        var store = loadStore() || { pool: 0, migrated: true };
        store.pool = Math.max(0, Math.floor(Number(store.pool) || 0) + Math.trunc(Number(points) || 0));
        store.migrated = true; saveStore(store); mirror(store.pool);
        r.contribution = store.pool;
      }
      return r;
    };
    wrappedAdjust.__afkClanCommon = true;
    window._clanAdjustContribution = wrappedAdjust;
  }
  // BUFF 開關：開前先鏡像（沒捐過的角色也能用共通池開），關閉扣款後同步池
  if (typeof window.clanToggleBuff === 'function' && !window.clanToggleBuff.__afkClanCommon) {
    var origToggle = window.clanToggleBuff;
    var wrappedToggle = function (on) {
      syncIn();
      var before = loadStore() ? loadStore().pool : null;
      origToggle(on);
      var after = syncOutFrom(currentId());
      if (after !== null && before !== null && after !== before &&
          typeof window.renderClanTab === 'function') window.renderClanTab();
    };
    wrappedToggle.__afkClanCommon = true;
    window.clanToggleBuff = wrappedToggle;
  }
  // 每小時結算扣款後同步池
  if (typeof window._clanSettleRole === 'function' && !window._clanSettleRole.__afkClanCommon) {
    var origSettle = window._clanSettleRole;
    var wrappedSettle = function (p) {
      var r = origSettle(p);
      if (r && r.ok && (r.paid || r.turnedOff)) syncOutFrom(currentId(p));
      return r;
    };
    wrappedSettle.__afkClanCommon = true;
    window._clanSettleRole = wrappedSettle;
  }
  // BUFF 屬性查詢（含結算副作用）：節流同步，避免每次 calcStats 都讀寫
  if (typeof window.getClanBuffStats === 'function' && !window.getClanBuffStats.__afkClanCommon) {
    var origBuff = window.getClanBuffStats;
    var lastSync = 0;
    var wrappedBuff = function (p) {
      var now = Date.now();
      if (now - lastSync >= 10000) { lastSync = now; syncIn(); }
      var r = origBuff(p);
      if (now - lastSync < 1000) syncOutFrom(currentId(p));
      return r;
    };
    wrappedBuff.__afkClanCommon = true;
    window.getClanBuffStats = wrappedBuff;
  }
  // ---- 2b. BUFF 吸血/吸魔：普攻/施法造成傷害的 % 回 HP/MP（BUFF 開啟才生效） ----
  var leechCache = { at: 0, vamp: 0, mpVamp: 0 };
  function leechPct() {
    var now = Date.now();
    if (now - leechCache.at < 1000) return leechCache;
    leechCache.at = now; leechCache.vamp = 0; leechCache.mpVamp = 0;
    try {
      if (typeof window.getClanBuffStats === 'function' && typeof player !== 'undefined' && player && !player.dead) {
        var b = window.getClanBuffStats(player);
        if (b) { leechCache.vamp = b.vampPct || 0; leechCache.mpVamp = b.mpVampPct || 0; }
      }
    } catch (e) {}
    return leechCache;
  }
  window.__afkClanLeechPct = leechPct;
  function mobHpSnapshot() {
    var snap = {};
    try {
      if (typeof mapState !== 'undefined' && mapState && mapState.mobs) {
        mapState.mobs.forEach(function (m) { if (m && m.uid != null) snap[m.uid] = m.curHp; });
      }
    } catch (e) {}
    return snap;
  }
  function applyLeech(before) {
    try {
      if (typeof player === 'undefined' || !player || player.dead) return;
      var pct = leechPct();
      if (!pct.vamp && !pct.mpVamp) return;
      var dmg = 0, seen = {};
      if (typeof mapState !== 'undefined' && mapState && mapState.mobs) {
        mapState.mobs.forEach(function (m) {
          if (m && m.uid != null && before[m.uid] != null) {
            seen[m.uid] = true;
            if (before[m.uid] > m.curHp) dmg += before[m.uid] - m.curHp;
          }
        });
      }
      // 已被擊殺移除的怪：以擊殺前剩餘 HP 計（不計 overkill）
      Object.keys(before).forEach(function (uid) { if (!seen[uid] && before[uid] > 0) dmg += before[uid]; });
      if (dmg <= 0) return;
      if (pct.vamp) player.hp = Math.min(player.mhp, player.hp + Math.floor(dmg * pct.vamp));
      if (pct.mpVamp) player.mp = Math.min(player.mmp, player.mp + Math.floor(dmg * pct.mpVamp));
    } catch (e) {}
  }
  ['playerAttack', 'castSkill'].forEach(function (fnName) {
    if (typeof window[fnName] === 'function' && !window[fnName].__afkClanLeech) {
      var origFn = window[fnName];
      var wrappedFn = function () {
        var before = mobHpSnapshot();
        var r = origFn.apply(this, arguments);
        applyLeech(before);
        return r;
      };
      wrappedFn.__afkClanLeech = true;
      window[fnName] = wrappedFn;
    }
  });
  // BUFF 說明文字補吸血/吸魔%
  if (typeof window._clanBuffText === 'function' && !window._clanBuffText.__afkClanCommon) {
    var origBuffText = window._clanBuffText;
    var wrappedBuffText = function (buff) {
      var t = origBuffText(buff);
      if (buff && (buff.vampPct || buff.mpVampPct)) {
        t += '、吸血 +' + Math.round((buff.vampPct || 0) * 100) + '%、吸魔 +' +
          Math.round((buff.mpVampPct || 0) * 100) + '%（普攻/技能傷害回 HP/MP，Buff 開啟生效）';
      }
      return t;
    };
    wrappedBuffText.__afkClanCommon = true;
    window._clanBuffText = wrappedBuffText;
  }

  // ---- 3. 介面：共通貢獻點數量顯示 + 等級上限文字修正 ----
  if (typeof window.renderClanTab === 'function' && !window.renderClanTab.__afkClanCommon) {
    var origRender = window.renderClanTab;
    var wrappedRender = function () {
      syncIn();
      origRender();
      var pool = syncIn(); // render 可能新建成員（貢獻 0），再鏡像一次
      var div = (typeof document !== 'undefined') ? document.getElementById('tab-clan') : null;
      if (!div || pool === null) return;
      var poolText = pool.toLocaleString();
      // 成員列與 BUFF 區的貢獻數字統一顯示共通池
      div.querySelectorAll('span, div').forEach(function (el) {
        if (el.children.length) return;
        var t = el.textContent || '';
        if (/^[\d,]+ 貢獻$/.test(t.trim())) el.textContent = '共通 ' + poolText + ' 貢獻';
        else if (t.indexOf('目前 ') >= 0 && t.indexOf('貢獻') >= 0) {
          el.textContent = t.replace(/目前 [\d,]+ 貢獻/, '共通貢獻點 ' + poolText + ' 點（所有角色共用）');
        }
      });
      // 經驗文字：Lv.10-29 不再顯示「最高等級」
      try {
        var st = readState();
        if (st && typeof window.clanLevelInfo === 'function') {
          var info = window.clanLevelInfo(st.xp);
          if (info.level < MAX_LEVEL) {
            div.querySelectorAll('div').forEach(function (el) {
              if (!el.children.length && (el.textContent || '').indexOf('（最高等級）') >= 0) {
                el.textContent = '經驗 ' + info.current.toLocaleString() + ' / ' + info.next.toLocaleString() +
                  '（上限 Lv.' + MAX_LEVEL + '）';
              }
            });
          }
        }
      } catch (e) {}
      // 共通貢獻點剩餘點數：放在 BUFF 欄位裡面（開啟 BUFF 時同一欄看得到）
      if (!div.querySelector('#afk-clan-common-remaining')) {
        var buffTitle = null;
        div.querySelectorAll('div').forEach(function (el) {
          if (!buffTitle && !el.children.length && (el.textContent || '').trim() === '血盟 Buff') buffTitle = el;
        });
        var section = buffTitle;
        for (var up = 0; section && up < 3; up++) section = section.parentElement;
        if (section) {
          var remain = document.createElement('div');
          remain.id = 'afk-clan-common-remaining';
          remain.className = 'mt-2 border border-cyan-700 bg-cyan-950/60 rounded px-3 py-2 text-sm';
          var clanLv = 1;
          try { var st2 = readState(); if (st2) clanLv = window.clanLevelInfo(st2.xp).level; } catch (e) {}
          remain.innerHTML = '<span class="text-cyan-200 font-bold">血盟共通貢獻點剩餘：' + poolText + ' 點</span>' +
            '<span class="text-rose-200 font-bold">　吸血 +' + clanLv + '%／吸魔 +' + clanLv + '%</span>' +
            '<span class="text-slate-400">　所有角色共用，任一角色捐獻、全員都能開 Buff（每小時消耗 5 點）；血盟等級上限 Lv.' + MAX_LEVEL + '。</span>';
          section.appendChild(remain);
        }
      }
    };
    wrappedRender.__afkClanCommon = true;
    window.renderClanTab = wrappedRender;
  }

  // 載入即遷移（有血盟資料才動）
  try { syncIn(); } catch (e) {}
  console.log('[AFK-clancommon] hooks OK');
})();
