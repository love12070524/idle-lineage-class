// afk-weapongrowth.js — 武器成長 A：經驗等級 Lv1-30 + 每五級進化外觀顏色（永久，不設開關）
// 主手武器打怪累積經驗：一般怪+1、菁英+10、頭目+50、世界王+200（離線同 killMob 管線）。
// 經驗需求 100×Lv^1.6；每級傷害+1、每5級命中+1、Lv10/20/30 魔傷+2、Lv30 吸血+2%。
// 不失敗不掉級；等級/經驗存物品欄位 wgLv/wgExp，跟著武器走，每把各自保留。
// 外觀進化：Lv1白（死騎手持武器 Lv1 起染色）、Lv5綠、10藍、15紫、20橘、25金、30彩虹（名稱 Lv.X 顏色 + 圖示外框光暈同步）。
(function () {
  'use strict';
  var MAX_LV = 30;
  var STAGES = [
    { min: 30, name: '彩虹', color: '#ff7ad9', cls: 'afk-wg-t6' },
    { min: 25, name: '金', color: '#ffd700', cls: 'afk-wg-t5' },
    { min: 20, name: '橘', color: '#ff8c1a', cls: 'afk-wg-t4' },
    { min: 15, name: '紫', color: '#b45cff', cls: 'afk-wg-t3' },
    { min: 10, name: '藍', color: '#3fa9ff', cls: 'afk-wg-t2' },
    { min: 5, name: '綠', color: '#3ddc5a', cls: 'afk-wg-t1' },
    { min: 1, name: '白', color: '#e8e8e8', cls: 'afk-wg-t0' }
  ];
  function reqExp(lv) { return Math.floor(100 * Math.pow(lv, 1.6)); }
  function wgLv(item) {
    var lv = item ? Math.floor(Number(item.wgLv) || 1) : 1;
    return Math.max(1, Math.min(MAX_LV, lv));
  }
  function wgExp(item) { return item ? Math.max(0, Math.floor(Number(item.wgExp) || 0)) : 0; }
  function stageOf(lv) {
    for (var i = 0; i < STAGES.length; i++) if (lv >= STAGES[i].min) return STAGES[i];
    return STAGES[STAGES.length - 1];
  }
  function isWeapon(item) {
    try { var d = item && typeof DB !== 'undefined' && DB.items[item.id]; return !!(d && d.type === 'wpn'); }
    catch (e) { return false; }
  }
  function mainWeapon() {
    try {
      var w = (typeof player !== 'undefined' && player && player.eq) ? player.eq.wpn : null;
      return isWeapon(w) ? w : null;
    } catch (e) { return null; }
  }
  function bonusOf(lv) {
    return {
      dmg: lv,
      hit: Math.floor(lv / 5),
      mdmg: (lv >= 10 ? 2 : 0) + (lv >= 20 ? 2 : 0) + (lv >= 30 ? 2 : 0),
      vamp: lv >= 30 ? 0.02 : 0
    };
  }
  window.__afkWeaponGrowth = { reqExp: reqExp, lv: wgLv, exp: wgExp, stage: stageOf, bonus: bonusOf, MAX_LV: MAX_LV };

  // ---- 樣式：進化顏色 ----
  try {
    var st = document.createElement('style');
    st.textContent =
      '.afk-wg-t0{color:#e8e8e8}.afk-wg-t1{color:#3ddc5a;text-shadow:0 0 6px rgba(61,220,90,.8)}' +
      '.afk-wg-t2{color:#3fa9ff;text-shadow:0 0 6px rgba(63,169,255,.8)}' +
      '.afk-wg-t3{color:#b45cff;text-shadow:0 0 7px rgba(180,92,255,.9)}' +
      '.afk-wg-t4{color:#ff8c1a;text-shadow:0 0 7px rgba(255,140,26,.9)}' +
      '.afk-wg-t5{color:#ffd700;text-shadow:0 0 8px rgba(255,215,0,1)}' +
      '.afk-wg-t6{font-weight:700;background:linear-gradient(90deg,#ff5a5a,#ffb84d,#ffe14d,#5aff7a,#4dc3ff,#b45cff,#ff7ad9);' +
      '-webkit-background-clip:text;background-clip:text;color:transparent;animation:afkWgRainbow 2.4s linear infinite;background-size:200% 100%}' +
      '@keyframes afkWgRainbow{0%{background-position:0 0}100%{background-position:200% 0}}';
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}

  // ---- 經驗累積：包 killMob ----
  function gainFor(mob) {
    if (!mob) return 0;
    if (mob._afkWeeklyBoss || (mob.n && mob.n.indexOf('世界王') === 0)) return 200;
    if (mob._afkElite) return 10;
    if (mob.boss) return 50;
    return 1;
  }
  function addExp(item, gain) {
    if (!item || gain <= 0) return 0;
    var lv = wgLv(item), exp = wgExp(item) + gain, ups = 0;
    while (lv < MAX_LV && exp >= reqExp(lv)) { exp -= reqExp(lv); lv++; ups++; }
    if (lv >= MAX_LV) exp = 0;
    item.wgLv = lv; item.wgExp = exp;
    return ups;
  }
  if (typeof window.killMob === 'function' && !window.killMob.__afkWeaponGrowth) {
    var origKill = window.killMob;
    window.killMob = function (idx) {
      var mob = null, wasDead = true;
      try { mob = mapState.mobs[idx]; wasDead = !mob || !!mob._dead; } catch (e) {}
      var gain = (!wasDead && mob && !mob._infernoNoReward && mob.race !== '建築') ? gainFor(mob) : 0;
      var r = origKill.apply(this, arguments);
      try {
        if (gain > 0 && mob && mob._dead) {
          var w = mainWeapon();
          if (w) {
            var before = wgLv(w);
            var ups = addExp(w, gain);
            if (ups > 0) {
              var lv = wgLv(w), stage = stageOf(lv), evolved = stageOf(before).cls !== stage.cls;
              if (typeof logSys === 'function') {
                logSys('<span class="' + stage.cls + ' font-bold">⚔ 武器成長 Lv.' + lv + '！' +
                  (evolved ? '外觀進化為' + stage.name + '色！' : '') +
                  '（傷害+' + bonusOf(lv).dmg + '）</span>');
              }
              if (typeof calcStats === 'function') calcStats();
              if (typeof renderTabs === 'function') renderTabs(true);
              if (typeof saveGame === 'function') saveGame();
            }
          }
        }
      } catch (e) {}
      return r;
    };
    window.killMob.__afkWeaponGrowth = true;
  }

  // ---- 屬性：包 calcStats 後處理（核心每算重置，冪等）----
  if (typeof window.calcStats === 'function' && !window.calcStats.__afkWeaponGrowth) {
    var origCalc = window.calcStats;
    window.calcStats = function () {
      var r = origCalc.apply(this, arguments);
      try {
        var w = mainWeapon();
        if (w && player.d) {
          var b = bonusOf(wgLv(w));
          player.d.extraDmg = (player.d.extraDmg || 0) + b.dmg;
          player.d.extraHit = (player.d.extraHit || 0) + b.hit;
          player.d.magicDmg = (player.d.magicDmg || 0) + b.mdmg;
        }
      } catch (e) {}
      return r;
    };
    window.calcStats.__afkWeaponGrowth = true;
  }

  // ---- Lv30 吸血+2%：包 playerAttack，以怪物 HP 差結算（不計 overkill）----
  function mobHpSnapshot() {
    var snap = {};
    try {
      var mobs = (typeof mapState !== 'undefined' && mapState.mobs) || [];
      for (var i = 0; i < mobs.length; i++) if (mobs[i]) snap[i] = Math.max(0, mobs[i].curHp || 0);
    } catch (e) {}
    return snap;
  }
  if (typeof window.playerAttack === 'function' && !window.playerAttack.__afkWeaponGrowth) {
    var origAtk = window.playerAttack;
    window.playerAttack = function () {
      var w = mainWeapon();
      var vamp = w ? bonusOf(wgLv(w)).vamp : 0;
      var before = vamp > 0 ? mobHpSnapshot() : null;
      var r = origAtk.apply(this, arguments);
      try {
        if (vamp > 0 && before && player && !player.dead) {
          var dealt = 0, mobs = (typeof mapState !== 'undefined' && mapState.mobs) || [];
          for (var i = 0; i < mobs.length; i++) {
            var b = before[i] || 0;
            var a = mobs[i] ? Math.max(0, mobs[i].curHp || 0) : 0;
            if (b > a) dealt += b - a;
          }
          if (dealt > 0) player.hp = Math.min(player.mhp, player.hp + Math.floor(dealt * vamp));
        }
      } catch (e) {}
      return r;
    };
    window.playerAttack.__afkWeaponGrowth = true;
  }

  // ---- 名稱後加 Lv.X（進化顏色）：包 getItemFullName ----
  if (typeof window.getItemFullName === 'function' && !window.getItemFullName.__afkWeaponGrowth) {
    var origName = window.getItemFullName;
    window.getItemFullName = function (item) {
      var html = origName.apply(this, arguments);
      try {
        if (item && item.uid != null && isWeapon(item)) {
          var lv = wgLv(item);
          html += ' <span class="' + stageOf(lv).cls + ' font-bold">Lv.' + lv + '</span>';
        }
      } catch (e) {}
      return html;
    };
    window.getItemFullName.__afkWeaponGrowth = true;
  }

  // ---- 堆疊保護：成長過的武器不與未成長同名武器合併（防卸裝併疊遺失等級）----
  if (typeof window.itemSig === 'function' && !window.itemSig.__afkWeaponGrowth) {
    var origSig = window.itemSig;
    window.itemSig = function (it) {
      var s = origSig.apply(this, arguments);
      try {
        if (it && isWeapon(it) && (wgLv(it) > 1 || wgExp(it) > 0)) s += '|wg' + wgLv(it) + '.' + wgExp(it);
      } catch (e) {}
      return s;
    };
    window.itemSig.__afkWeaponGrowth = true;
  }

  // ---- 裝備分頁經驗條 + 圖示外框顏色 ----
  function decorate() {
    try {
      var w = mainWeapon();
      var panel = document.getElementById('tab-equip');
      if (panel && w) {
        var lv = wgLv(w), exp = wgExp(w), stage = stageOf(lv);
        var req = lv >= MAX_LV ? 0 : reqExp(lv);
        var pct = lv >= MAX_LV ? 100 : Math.min(100, Math.floor(exp * 100 / req));
        var b = bonusOf(lv);
        var bar = document.getElementById('afk-wg-bar');
        if (!bar) {
          bar = document.createElement('div');
          bar.id = 'afk-wg-bar';
          bar.style.cssText = 'margin:4px 0;padding:6px 8px;border:1px solid #475569;border-radius:.35rem;background:rgba(15,23,42,.65);font-size:12px;line-height:1.5';
          panel.insertBefore(bar, panel.firstChild);
        }
        var html = '<div>⚔ 武器成長 <span class="' + stage.cls + ' font-bold">Lv.' + lv + '</span>' +
          (lv >= MAX_LV ? '（滿級・彩虹）' : '（' + stage.name + '色・下一進化 Lv.' + (Math.floor(lv / 5) * 5 + 5) + '）') +
          ' 傷害+' + b.dmg + ' 命中+' + b.hit + ' 魔傷+' + b.mdmg + (b.vamp ? ' 吸血+2%' : '') + '</div>' +
          '<div style="height:8px;border-radius:4px;background:#1e293b;overflow:hidden;margin-top:3px">' +
          '<div style="height:100%;width:' + pct + '%;background:' + stage.color + '"></div></div>' +
          '<div style="color:#94a3b8">' + (lv >= MAX_LV ? '經驗 MAX' : '經驗 ' + exp.toLocaleString() + ' / ' + req.toLocaleString()) + '</div>';
        if (bar.__html !== html) { bar.innerHTML = html; bar.__html = html; }
        if (bar.parentNode !== panel) panel.insertBefore(bar, panel.firstChild);
      }
      // 圖示外框：所有帶 data-tip-uid 的武器格，依其等級上色
      var owned = {};
      try {
        (player.inv || []).forEach(function (it) { if (isWeapon(it)) owned[it.uid] = it; });
        if (player.eq) for (var k in player.eq) { var e = player.eq[k]; if (e && isWeapon(e)) owned[e.uid] = e; }
      } catch (e2) {}
      var els = document.querySelectorAll('[data-tip-uid]');
      for (var i = 0; i < els.length; i++) {
        var it2 = owned[els[i].getAttribute('data-tip-uid')];
        if (!it2) continue;
        var lv2 = wgLv(it2);
                var c = stageOf(lv2).color;
        els[i].style.boxShadow = 'inset 0 0 0 2px ' + c + ', 0 0 8px ' + c;
        els[i].style.borderRadius = '6px';
      }
    } catch (e) {}
  }
  if (typeof window.renderTabs === 'function' && !window.renderTabs.__afkWeaponGrowth) {
    var origTabs = window.renderTabs;
    window.renderTabs = function () {
      var r = origTabs.apply(this, arguments);
      try { decorate(); } catch (e) {}
      return r;
    };
    window.renderTabs.__afkWeaponGrowth = true;
  }
  setInterval(decorate, 2000);


  // ---- 變身手持武器染色：死騎等變身的武器層（.pm-weapon）依成長顏色光暈 ----
  // 手機效能：mobileperf 的 filter:none 排除 [data-afk-tint]，故標記後用 inline drop-shadow；
  // powersave 的 filter:none 無 !important，inline 勝出。無武器層的死騎形態退回本體輪廓光暈。
  var RAINBOW = ['#ff5a5a', '#ffb84d', '#ffe14d', '#5aff7a', '#4dc3ff', '#b45cff', '#ff7ad9'];
  function morphName() {
    try {
      var p = (typeof player !== 'undefined') ? player : null;
      if (!p) return '';
      if (p._setPoly && p._setPoly.n) return p._setPoly.n;
      if (p.buffs && p.buffs.poly > 0 && p.poly && p.poly.n) return p.poly.n;
      return '';
    } catch (e) { return ''; }
  }
  function tintMorph() {
    try {
      var el = document.getElementById('player-morph-sprite');
      if (!el) return;
      var w = mainWeapon();
      var lv = w ? wgLv(w) : 1;
      var wp = el.querySelector('.pm-weapon');
      var bd = el.querySelector('.pm-body');
      if (!w) {
        if (wp && wp.__afkWgTint) { wp.style.filter = ''; wp.__afkWgTint = ''; }
        if (bd && bd.__afkWgTint) { bd.style.filter = ''; bd.__afkWgTint = ''; }
        return;
      }
      var color = lv >= 30 ? RAINBOW[Math.floor(Date.now() / 400) % RAINBOW.length] : stageOf(lv).color;
      var glow = 'drop-shadow(0 0 6px ' + color + ') drop-shadow(0 0 2px ' + color + ')';
      var name = morphName();
      var isDk = name.indexOf('死亡騎士') >= 0 || name.indexOf('死騎') >= 0;
      var wpVisible = wp && wp.style.visibility !== 'hidden' && wp.getAttribute('src');
      if (wpVisible) {
        wp.setAttribute('data-afk-tint', '1');
        if (wp.__afkWgTint !== glow) { wp.style.filter = glow; wp.__afkWgTint = glow; }
        if (bd && bd.__afkWgTint) { bd.style.filter = ''; bd.__afkWgTint = ''; }
      } else if (isDk && bd) {
        // 武器畫在本體圖裡（如自製死騎形態）：整體輪廓光暈，武器部位同步發光
        bd.setAttribute('data-afk-tint', '1');
        var soft = 'drop-shadow(0 0 5px ' + color + ')';
        if (bd.__afkWgTint !== soft) { bd.style.filter = soft; bd.__afkWgTint = soft; }
      }
    } catch (e) {}
  }
  setInterval(tintMorph, 500);

  console.log('[AFK-weapongrowth] hooks OK — 武器經驗 Lv1-30、Lv1白起染色、每五級進化顏色（綠藍紫橘金彩虹）。');
})();
