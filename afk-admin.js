/* afk-admin.js — 管理員面板：改金幣/惡搞幣/等級/經驗/配點/發道具（入口：背包分頁列下方） */
(function () {
  'use strict';
  function coins(delta) {
    try {
      var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
      var st = raw ? JSON.parse((typeof _saveUnwrap === 'function' ? (_saveUnwrap(raw).payload || '{}') : raw)) : { diamonds: 0 };
      if (delta) {
        st.diamonds = Math.max(0, (st.diamonds || 0) + delta);
        if (typeof _lzSet === 'function') _lzSet('fb5_pandora_relic_market_v1', typeof _saveWrap === 'function' ? _saveWrap(JSON.stringify(st)) : JSON.stringify(st));
      }
      return st.diamonds || 0;
    } catch (e) { return 0; }
  }
  function askNum(label, cur) {
    var v = prompt(label + '（目前 ' + cur + '）\n輸入新數值，或 +1000 / -1000 增減：', String(cur));
    if (v == null || v.trim() === '') return null;
    v = v.trim();
    if (v[0] === '+' || v[0] === '-') return cur + (parseInt(v, 10) || 0);
    var n = parseInt(v, 10);
    return isNaN(n) ? null : n;
  }
  function done(msg) {
    try { if (typeof calcStats === 'function') calcStats(); } catch (e) {}
    try { if (typeof updateUI === 'function') updateUI(); } catch (e) {}
    try { if (typeof saveGame === 'function') saveGame(); } catch (e) {}
    if (typeof logSys === 'function') logSys('<span class="text-fuchsia-300 font-bold">🛠 ' + msg + '</span>');
  }
  function fullSkills(p) { p = p || player; p.skills = p.skills || []; Object.keys(DB.skills || {}).forEach(function (id) { if (p.skills.indexOf(id) < 0) p.skills.push(id); }); return p.skills.length; }
  function fullAttrs(p) { p = p || player; p.alloc = p.alloc || {}; ['str','dex','con','int','wis','cha'].forEach(function (k) { p.alloc[k] = 100; }); }
  function fullEnhance(p) { p = p || player; var c = 0; function up(it) { if (!it) return; var d = DB.items[it.id]; if (d && (d.type === 'wpn' || d.type === 'arm' || d.type === 'acc' || d.slot)) { it.en = d.type === 'acc' ? 10 : 20; c++; } } (p.inv || []).forEach(up); Object.values(p.eq || {}).forEach(up); return c; }
  function fullPets() {
    var added = 0;
    try {
      if (typeof PET_BOOK !== 'undefined' && typeof petStoreAdd === 'function' && typeof petRoster === 'function') {
        var have = {}; petRoster().forEach(function (p) { have[p.form] = 1; });
        Object.keys(PET_BOOK).forEach(function (f) { if (!have[f] && petStoreAdd(f, '管理員發放', true)) added++; });
        petRoster().forEach(function (p) { p.lv = 100; p.exp = 0; p.hp = p.mhp; p.mp = p.mmp; delete p._downed; });
        if (typeof petMarkDirty === 'function') petMarkDirty();
        if (typeof petRosterSave === 'function') petRosterSave();
      }
    } catch (e) {}
    return added;
  }
  function fullPolyDex(p) { p = p || player; p.afkPolyDex = p.afkPolyDex || {}; var c = 0; if (typeof POLY_TIERS !== 'undefined') POLY_TIERS.forEach(function (t) { t.forms.forEach(function (f) { p.afkPolyDex[f.n] = { count: Math.max(1, (p.afkPolyDex[f.n] || {}).count || 0), rare: Math.max(1, (p.afkPolyDex[f.n] || {}).rare || 0) }; c++; }); }); return c; }
  function fullQuests(p) {
    p = p || player;
    p.trialQ = p.trialQ || {};
    if (typeof TRIAL_Q !== 'undefined') Object.keys(TRIAL_Q).forEach(function (k) { p.trialQ[k] = 2; });
    p.trialStage = 99; p.masteryQuest = 'done';
    if (p.afkBounty && p.afkBounty.tasks) p.afkBounty.tasks.forEach(function (t) { t.got = t.need; });
  }
  function fullTitles(p) {
    p = p || player;
    p.afkAch = { kills: 999999, boss: 9999, elite: 9999 };
    p.afkAchClaimed = p.afkAchClaimed || {};
    ['lv30','lv50','lv70','lv90','lv100','rb1','rb3','rb5','rb10','k1k','k10k','k50k','k200k','b10','b100','b500','e1','e20','e100','t10','t25','t50','q10','q50','enh10','enh15','enh20','g1m','g10m','g100m'].forEach(function (id) { p.afkAchClaimed[id] = true; });
  }
  /* 全角色模式：調整套用到全部 16 個存檔角色 */
  var allMode = false;
  function applyAll(mutator) {
    var count = 0;
    var max = (typeof SAVE_SLOT_MAX !== 'undefined') ? SAVE_SLOT_MAX : 16;
    for (var slot = 1; slot <= max; slot++) {
      if (slot === currentSlot) { mutator(player); count++; continue; }
      try {
        var key = 'lineage_idle_save_' + slot;
        var raw = (typeof _lzGetStrict === 'function') ? _lzGetStrict(key) : null;
        if (!raw) continue;
        var u = _saveUnwrap(raw);
        if (u.signed && !u.ok) continue;
        var obj = JSON.parse(u.payload);
        if (!obj || !obj.p || !obj.p.cls) continue;
        mutator(obj.p);
        _lzSetStoredRaw(key, _saveWrap(JSON.stringify(obj)));
        count++;
      } catch (e) {}
    }
    return count;
  }
  function apply(mutator) {
    if (allMode) return applyAll(mutator);
    mutator(player);
    return 1;
  }
  function suffix(count) { return allMode ? '（已套用 ' + count + ' 隻角色）' : ''; }
  function openAdmin() {
    if (typeof player === 'undefined' || !player || !player.cls) { alert('請先進入遊戲角色。'); return; }
    var choice = prompt(
      '🛠 管理員面板' + (allMode ? '【全角色模式：調整套用到全部 16 隻角色】' : '') + '\n' +
      '1 金幣（目前 ' + (player.gold || 0).toLocaleString() + '）\n' +
      '2 惡搞幣（目前 ' + coins(0) + '）\n' +
      '3 等級（目前 ' + player.lv + '）\n' +
      '4 經驗（目前 ' + Math.floor(player.exp || 0).toLocaleString() + '）\n' +
      '5 配點（目前 ' + (player.statPoints || player.points || 0) + '）\n' +
      '6 發道具（輸入道具名稱）\n' +
      '7 回滿 HP/MP\n' +
      '8 轉生次數（目前 ' + (player.rebirth || 0) + '）\n' +
      '9 試煉塔最高層（目前 ' + (player.afkTowerBest || 0) + '）\n' +
      '10 公會等級（目前 ' + ((player.afkGuild && player.afkGuild.lv) || 0) + '）\n' +
      '11 血盟改名（目前 ' + (player.clanName || (player.afkGuild && player.afkGuild.name) || '無') + '）\n' +
      '12 刪除血盟/公會\n' +
      '13 全身裝備強化到上限\n' +
      '14 發卷軸禮包（各卷軸×10）\n' +
      '15 清空背包（保留裝備中）\n' +
      '16 技能全滿（學會全部技能）\n' +
      '17 六屬性全滿（各100）\n' +
      '18 一鍵全滿（Lv100+技能+屬性+回滿）\n' +
      '19 金幣+惡搞幣各加1億\n' +
      '20 裝備強化全滿（背包+身上）\n' +
      '21 寵物全滿（全型態+Lv100）\n' +
      '22 變身圖鑑全開（含稀有）\n' +
      '23 地圖全開（本來全開，確認）\n' +
      '24 任務全部完成\n' +
      '25 成就稱號全開（神話）\n' +
      '26 全部全滿（以上全做）\n' +
      '27 技能樹點數（額外 ' + (player.afkSkillBonus || 0) + ' 點，目前可用 ' + ((typeof window.__afkSkillTreeInfo === 'function') ? window.__afkSkillTreeInfo().avail : '?') + '）\n' +
      '28 全角色模式：' + (allMode ? '開（調整套用到全部 16 隻角色）' : '關（只改目前角色）') + '\n' +
      '29 單屬性設定（逐項輸入，上限100）\n' +
      '30 掉率倍率（目前 ×' + ((player.afkDropMul) || 1) + '，點選切換 ×1/×2/×5/×10）\n' +
      '31 經驗倍率（目前 ×' + ((player.afkExpMul) || 1) + '，點選切換 ×1/×2/×5/×10）\n' +
      '32 怪物圖鑑全開\n' +
      '輸入數字選擇：');
    if (!choice) return;
    var n;
    switch (choice.trim()) {
      case '1': n = askNum('金幣', player.gold || 0); if (n != null) { var c1 = apply(function (p) { p.gold = Math.max(0, n); }); done('金幣改為 ' + Math.max(0, n).toLocaleString() + suffix(c1)); } break;
      case '2': n = askNum('惡搞幣', coins(0)); if (n != null) { coins(n - coins(0)); done('惡搞幣改為 ' + coins(0)); } break;
      case '3': n = askNum('等級', player.lv); if (n != null) { var c3 = apply(function (p) { p.lv = Math.max(1, Math.min(100, n)); }); done('等級改為 ' + Math.max(1, Math.min(100, n)) + suffix(c3)); } break;
      case '4': n = askNum('經驗', Math.floor(player.exp || 0)); if (n != null) { var c4 = apply(function (p) { p.exp = Math.max(0, n); }); done('經驗改為 ' + Math.max(0, n).toLocaleString() + suffix(c4)); } break;
      case '5': n = askNum('配點', player.bonus || player.statPoints || player.points || 0); if (n != null) { var c5 = apply(function (p) { p.statPoints = Math.max(0, n); p.points = p.statPoints; p.bonus = Math.max(0, n); }); done('配點改為 ' + Math.max(0, n) + suffix(c5)); } break;
      case '6': {
        var name = prompt('輸入道具名稱（完整名稱）：');
        if (!name) break;
        var id = Object.keys(DB.items).find(function (k) { return DB.items[k].n === name.trim(); });
        if (!id) { alert('找不到道具「' + name + '」'); break; }
        var cnt = parseInt(prompt('數量：', '1'), 10) || 1;
        if (typeof gainItem === 'function') gainItem(id, cnt, true);
        done('發放 ' + name + ' ×' + cnt);
        break;
      }
      case '7': { var c7 = apply(function (p) { if (p === player) { p.hp = p.mhp; p.mp = p.mmp; } else { p.hp = 999999999; p.mp = 999999999; } }); done('HP/MP 已回滿' + suffix(c7)); } break;
      case '8': n = askNum('轉生次數', player.rebirth || 0); if (n != null) { var c8 = apply(function (p) { p.rebirth = Math.max(0, Math.min(10, n)); }); done('轉生改為 ' + Math.max(0, Math.min(10, n)) + ' 轉' + suffix(c8)); } break;
      case '9': n = askNum('試煉塔最高層', player.afkTowerBest || 0); if (n != null) { var c9 = apply(function (p) { p.afkTowerBest = Math.max(0, n); }); done('試煉塔最高層改為 ' + Math.max(0, n) + suffix(c9)); } break;
      case '10': n = askNum('公會等級', (player.afkGuild && player.afkGuild.lv) || 0); if (n != null) { var c10 = apply(function (p) { p.afkGuild = p.afkGuild || { name: '惡搞公會', lv: 1, exp: 0 }; p.afkGuild.lv = Math.max(1, n); }); done('公會等級改為 ' + Math.max(1, n) + suffix(c10)); } break;
      case '11': {
        var cn = prompt('血盟新名稱：', player.clanName || '');
        if (cn && cn.trim()) { player.clanName = cn.trim().slice(0, 16); if (player.afkGuild) player.afkGuild.name = player.clanName; done('血盟改名為「' + player.clanName + '」'); }
        break;
      }
      case '12':
        if (confirm('確定刪除血盟/公會？')) { player.clanName = ''; player.clanId = null; player.afkGuild = null; done('血盟/公會已刪除'); }
        break;
      case '13': { var c13 = apply(function (p) { fullEnhance(p); }); done('全身裝備已強化到上限' + suffix(c13)); } break;
      case '14':
        ['scroll_relic_weapon','scroll_relic_armor','scroll_relic_acc','scroll_anc_weapon','scroll_poly'].forEach(function (id) { if (DB.items[id] && typeof gainItem === 'function') gainItem(id, 10, true); });
        done('卷軸禮包已發放（各×10）'); break;
      case '15':
        if (confirm('確定清空背包？（裝備中的保留）')) { player.inv = (player.inv || []).filter(function (it) { return it.equipped || it.eq; }); done('背包已清空'); }
        break;
      case '16': { var before16 = (player.skills || []).length; var c16 = apply(function (p) { fullSkills(p); }); done('技能全滿（新增 ' + ((player.skills || []).length - before16) + ' 招，共 ' + (player.skills || []).length + ' 招）' + suffix(c16)); } break;
      case '17': { var c17 = apply(function (p) { fullAttrs(p); }); done('六屬性已全滿（各100）' + suffix(c17)); } break;
      case '18': {
        var c18 = apply(function (p) { p.lv = 100; fullSkills(p); fullAttrs(p); if (p !== player) { p.hp = 999999999; p.mp = 999999999; } });
        done('一鍵全滿完成' + suffix(c18));
        player.hp = player.mhp; player.mp = player.mmp;
        break;
      }
      case '19': { var c19 = apply(function (p) { p.gold = (p.gold || 0) + 100000000; }); coins(100000000); done('金幣與惡搞幣各 +1億' + suffix(c19)); } break;
      case '20': { var c20 = apply(function (p) { fullEnhance(p); }); done('裝備強化全滿' + suffix(c20)); } break;
      case '21': done('寵物全滿（新增 ' + fullPets() + ' 隻，保管上限32隻，全部Lv100）'); break;
      case '22': done('變身圖鑑全開（' + fullPolyDex() + ' 種，含稀有）'); break;
      case '23': done('地圖本來就全開，無等級鎖'); break;
      case '24': { var c24 = apply(function (p) { fullQuests(p); }); done('任務全部完成（試煉/精通/懸賞）' + suffix(c24)); } break;
      case '25': { var c25 = apply(function (p) { fullTitles(p); }); done('成就稱號全開【神話】' + suffix(c25)); } break;
      case '26': {
        var c26 = apply(function (p) { p.lv = 100; fullSkills(p); fullAttrs(p); fullEnhance(p); fullPolyDex(p); fullQuests(p); fullTitles(p); p.gold = (p.gold || 0) + 100000000; if (p !== player) { p.hp = 999999999; p.mp = 999999999; } });
        fullPets(); coins(100000000);
        done('全部全滿完成' + suffix(c26));
        player.hp = player.mhp; player.mp = player.mmp;
        break;
      }
      case '27': n = askNum('技能樹額外點數', player.afkSkillBonus || 0); if (n != null) { var c27 = apply(function (p) { p.afkSkillBonus = Math.max(0, n); }); done('技能樹額外點數改為 ' + Math.max(0, n) + '（目前可用 ' + ((typeof window.__afkSkillTreeInfo === 'function') ? window.__afkSkillTreeInfo().avail : '?') + '）' + suffix(c27)); } break;
      case '28': allMode = !allMode; done('全角色模式：' + (allMode ? '開（之後調整套用到全部 16 隻角色）' : '關（只改目前角色）')); break;
      case '29': {
        var statNames = { '1': ['str', '力量'], '2': ['dex', '敏捷'], '3': ['con', '體質'], '4': ['int', '智力'], '5': ['wis', '精神'], '6': ['cha', '魅力'] };
        var sc = prompt('選擇屬性：\n1 力量\n2 敏捷\n3 體質\n4 智力\n5 精神\n6 魅力');
        if (!sc || !statNames[sc.trim()]) { alert('請輸入 1~6'); break; }
        var sk = statNames[sc.trim()][0], sname = statNames[sc.trim()][1];
        var curNat = (typeof naturalStat === 'function') ? naturalStat(sk) : ((player.base && player.base[sk]) || 0) + ((player.alloc && player.alloc[sk]) || 0);
        n = askNum(sname + '（自然值，上限100）', curNat);
        if (n != null) {
          var target = Math.max(0, Math.min(100, n));
          var c29 = apply(function (p) {
            p.alloc = p.alloc || {};
            var base = (p.base && p.base[sk]) || 0;
            var pan = (p.panacea && p.panacea[sk]) || 0;
            p.alloc[sk] = Math.max(0, target - base - pan);
          });
          done(sname + '自然值改為 ' + target + suffix(c29));
        }
        break;
      }
      case '30': {
        var seqD = [1, 2, 5, 10];
        var nextD = seqD[(seqD.indexOf(player.afkDropMul || 1) + 1) % seqD.length];
        var c30 = apply(function (p) { p.afkDropMul = nextD; });
        done('掉率倍率改為 ×' + nextD + suffix(c30));
        break;
      }
      case '31': {
        var seqE = [1, 2, 5, 10];
        var nextE = seqE[(seqE.indexOf(player.afkExpMul || 1) + 1) % seqE.length];
        var c31 = apply(function (p) { p.afkExpMul = nextE; });
        done('經驗倍率改為 ×' + nextE + suffix(c31));
        break;
      }
      case '32': {
        var c32 = apply(function (p) {
          p.afkMobDex = p.afkMobDex || {};
          Object.keys(DB.mobs || {}).forEach(function (id) { var m = DB.mobs[id]; if (m && m.n && m.race !== '建築' && !p.afkMobDex[m.n]) p.afkMobDex[m.n] = 1; });
        });
        done('怪物圖鑑已全開（傷害加成 +10）' + suffix(c32));
        break;
      }
      default: alert('請輸入 1~32');
    }
  }
  /* 全域倍率（管理員設定，存 player.afkDropMul / afkExpMul） */
  function wrapMuls() {
    if (typeof partyDropRate === 'function' && !window.__afkAdminDropWrapped) {
      window.__afkAdminDropWrapped = true;
      var origDrop = partyDropRate;
      var wDrop = function (rate) { var m = (player && player.afkDropMul) || 1; return origDrop.call(this, (Number(rate) || 0) * m); };
      wDrop._afkAdminMul = true;
      window.partyDropRate = wDrop;
    }
    if (typeof getExpReq === 'function' && !window.__afkAdminExpWrapped) {
      window.__afkAdminExpWrapped = true;
      var origExp = getExpReq;
      var wExp = function () { var r = origExp.apply(this, arguments); var m = (player && player.afkExpMul) || 1; return Math.max(1, Math.floor(r / m)); };
      wExp._afkAdminMul = true;
      window.getExpReq = wExp;
    }
  }
  function init() {
    wrapMuls();
    var mulTimer = setInterval(function () { wrapMuls(); if (window.__afkAdminDropWrapped && window.__afkAdminExpWrapped) clearInterval(mulTimer); }, 1000);
    setTimeout(function () { clearInterval(mulTimer); }, 15000);
    window.__afkAdminOpen = openAdmin;
    /* 管理員入口：分頁列「新功能」旁 */
    function addAdminTab() {
      var bar = document.querySelector('.tab-bar');
      if (!bar) return;
      var exist = document.getElementById('afk-admin-entry');
      if (exist) {
        var hb = document.getElementById('afk-hub-entry');
        if (hb && hb.parentNode === bar && exist.previousElementSibling !== hb) bar.insertBefore(exist, hb.nextSibling);
        return;
      }
      var btn = document.createElement('button');
      btn.id = 'afk-admin-entry';
      btn.type = 'button';
      btn.className = 'btn text-base py-2 font-bold px-0';
      btn.textContent = '管理';
      btn.addEventListener('click', function () { openAdmin(); });
      var hubBtn = document.getElementById('afk-hub-entry');
      if (hubBtn && hubBtn.parentNode === bar) bar.insertBefore(btn, hubBtn.nextSibling);
      else bar.appendChild(btn);
    }
    addAdminTab();
    setInterval(addAdminTab, 1500); // 入口統一收進「新功能」總覽頁（其他區）
    window.__afkAdminApplyAll = applyAll; window.__afkAdminSetAllMode = function (v) { allMode = !!v; };
    console.log('[AFK-admin] hooks OK — 管理員面板已啟用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
