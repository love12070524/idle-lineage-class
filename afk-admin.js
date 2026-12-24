/* afk-admin.js — 管理員面板 C+A：儀表板總覽＋分類卡片（現值/快速按鈕/發道具搜尋，入口：分頁列「管理」） */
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
  function done(msg) {
    try { if (typeof calcStats === 'function') calcStats(); } catch (e) {}
    try { if (typeof updateUI === 'function') updateUI(); } catch (e) {}
    try { if (typeof saveGame === 'function') saveGame(); } catch (e) {}
    if (typeof logSys === 'function') logSys('<span class="text-fuchsia-300 font-bold">🛠 ' + msg + '</span>');
  }
  /* 技能職業過濾：比照核心 skillReqLv（js/01）但以目標角色 p 的職業/精通判定，
     全角色模式套用到其他存檔角色時才不會用目前角色的職業誤判。
     forClean=true 時精通特例一律視為合法（換過精通的舊技能不誤刪）。 */
  function skillReqLvFor(p, sk, id, forClean) {
    if (!p || !sk) return undefined;
    if (p.cls === 'dark') {
      if (sk.reqD !== undefined) return sk.reqD;
      if (sk.reqM !== undefined && (sk.tier === 1 || sk.tier === 2)) return sk.tier === 1 ? 12 : 24;
      return undefined;
    }
    if (p.cls === 'illusion') return sk.reqI;
    if (p.cls === 'dragon') return sk.reqDk;
    if (p.cls === 'warrior') {
      if (sk.reqW !== undefined) return sk.reqW;
      if (sk.reqM !== undefined && sk.tier === 1) return 15;
      return undefined;
    }
    if (p.cls === 'royal') {
      if (sk.reqRoy !== undefined) return sk.reqRoy;
      if (sk.reqM !== undefined && sk.tier === 1) return 10;
      if (sk.reqM !== undefined && sk.tier === 2) return 20;
      if ((forClean || p.mastery === 'k_royal_magic') && sk.reqM !== undefined && sk.tier >= 3 && sk.tier <= 5) return sk.reqM;
      return undefined;
    }
    var lv = p.cls === 'mage' ? sk.reqM : (p.cls === 'knight' ? sk.reqK : sk.reqE);
    if (lv === undefined && p.cls === 'elf' && (forClean || p.mastery === 'e_magic')) {
      var mm = (typeof MAGIC_MASTERY_SKILLS !== 'undefined') ? MAGIC_MASTERY_SKILLS : ['sk_blizzard', 'sk_tornado', 'sk_quake', 'sk_fire_storm'];
      if (mm.indexOf(id) >= 0) lv = sk.reqM;
    }
    return lv;
  }
  /* 本職業可學技能清單（技能全滿用）：排除 procOnly 遺物觸發技與 sk_helm_* 頭盔授予技；
     妖精屬性技比照核心學習規則，只給目前屬性（未選屬性不給 reqEleAny）。 */
  function classSkillIds(p) {
    return Object.keys(DB.skills || {}).filter(function (id) {
      var sk = DB.skills[id];
      if (!sk || sk.procOnly || id.indexOf('sk_helm_') === 0) return false;
      if (skillReqLvFor(p, sk, id, false) === undefined) return false;
      if (sk.reqEle && p.elfEle !== sk.reqEle) return false;
      if (sk.reqEleAny && !p.elfEle) return false;
      return true;
    });
  }
  /* 清除誤學的非本職業技能（舊版技能全滿把全表 200 招塞進去，法師等會故障）。
     裝備授予技（grantedSkills）與換屬性/換精通前的合法舊技能保留；回傳清除數量。 */
  function cleanSkills(p) {
    if (!p || !p.cls || !Array.isArray(p.skills)) return 0;
    var granted = {};
    (p.grantedSkills || []).forEach(function (id) { granted[id] = 1; });
    var before = p.skills.length;
    p.skills = p.skills.filter(function (id) {
      if (granted[id]) return true;
      var sk = (DB.skills || {})[id];
      if (!sk || sk.procOnly || id.indexOf('sk_helm_') === 0) return false;
      return skillReqLvFor(p, sk, id, true) !== undefined;
    });
    var removed = before - p.skills.length;
    if (removed > 0 && p.buffs) {
      Object.keys(p.buffs).forEach(function (id) {
        var sk = (DB.skills || {})[id];
        if (sk && !granted[id] && skillReqLvFor(p, sk, id, true) === undefined) delete p.buffs[id];
      });
    }
    return removed;
  }
  function fullSkills(p) {
    p = p || player;
    p.skills = p.skills || [];
    cleanSkills(p);
    classSkillIds(p).forEach(function (id) { if (p.skills.indexOf(id) < 0) p.skills.push(id); });
    return p.skills.length;
  }
  /* 誤學技能一次性完整清除：全部 16 個存檔位都清（傭兵來源存檔不寫回會每次讀檔重現），
     清完在存檔標記 afkSkillCleaned，之後不再重跑、不再顯示訊息。 */
  function cleanAllSavesOnce() {
    var total = 0;
    try {
      if (typeof _lzGet === 'function' && typeof _saveUnwrap === 'function' && typeof _saveWrap === 'function' && typeof _lzSet === 'function') {
        for (var slot = 1; slot <= 16; slot++) {
          try {
            var raw = _lzGet('lineage_idle_save_' + slot);
            if (!raw) continue;
            var un = _saveUnwrap(raw);
            if (!un || !un.payload) continue;
            var payload = JSON.parse(un.payload);
            var p = payload && payload.p;
            if (!p || p.afkSkillCleaned) continue;
            total += cleanSkills(p);
            p.afkSkillCleaned = 1;
            _lzSet('lineage_idle_save_' + slot, _saveWrap(JSON.stringify(payload)));
          } catch (e) {}
        }
      }
    } catch (e) {}
    return total;
  }
  function cleanCurrentSkills() {
    try {
      if (typeof player === 'undefined' || !player || !player.cls) return;
      var removed = cleanAllSavesOnce();
      removed += cleanSkills(player);
      (player.allies || []).forEach(function (a) { removed += cleanSkills(a); });
      player.afkSkillCleaned = 1;
      if (removed > 0) {
        try { if (typeof calcStats === 'function') calcStats(); } catch (e) {}
        try { if (typeof renderSkillSelects === 'function') renderSkillSelects(); } catch (e) {}
        try { if (typeof updateUI === 'function') updateUI(); } catch (e) {}
        try { if (typeof saveGame === 'function') saveGame(); } catch (e) {}
        if (typeof logSys === 'function') logSys('<span class="text-fuchsia-300 font-bold">🛠 已完整清除 ' + removed + ' 招非本職業技能（全部存檔已修正，之後不會再出現）</span>');
      }
    } catch (e) {}
  }
  function fullAttrs(p) { p = p || player; p.alloc = p.alloc || {}; ['str','dex','con','int','wis','cha'].forEach(function (k) { p.alloc[k] = 100; }); }
  /* 全能力滿（小帆 2026-12-25 選 B+C）：六屬性 100＋等級 100＋本職業技能全滿 */
  function fullAbility(p) { p = p || player; fullAttrs(p); p.lv = 100; fullSkills(p); }
  function fullEnhance(p) { p = p || player; var c = 0; function up(it) { if (!it) return; var d = DB.items[it.id]; if (d && (d.type === 'wpn' || d.type === 'arm' || d.type === 'acc' || d.slot)) { it.en = Math.max(15, Number(it.en) || 0); it.attr = 'fr3'; it.anc = 'eternal'; it.bless = true; c++; } } /* 身上+背包全部強化到上限 +15（已超過維持）＋三詞：火靈/永恆/祝福 */ Object.values(p.eq || {}).forEach(up); (p.inv || []).forEach(up); return c; }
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
/* C+A 管理介面：儀表板總覽 + 分類卡片（現值/快速按鈕/免打字） */
function fmt(v) { return (Number(v) || 0).toLocaleString();}
function esc(s) { return String(s == null? '': s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c];});}
var toastTimer = null;
function toast(msg) {
var t = document.getElementById('afk-admin-toast');
if (!t) return;
t.textContent = '✅ ' + msg;
t.style.opacity = '1';
clearTimeout(toastTimer);
toastTimer = setTimeout(function () { t.style.opacity = '0';}, 2200);
}
function act(msg, fn) {
var r = fn();
done(msg + (typeof r === 'number'? suffix(r): ''));
toast(msg);
renderAdmin();
}
function numRow(id, label, cur, quick, setter) {
var btns = quick.map(function (q) {
return '<button type="button" class="aa-q" data-act="' + id + '" data-delta="' + q[1] + '">' + q[0] + '</button>';
}).join('');
return '<div class="aa-row"><div class="aa-lab">' + label + '<span class="aa-cur" id="aa-cur-' + id + '">' + esc(cur) + '</span></div>' +
'<div class="aa-btns">' + btns +
'<input class="aa-in" id="aa-in-' + id + '" type="number" inputmode="numeric" placeholder="自訂">' +
'<button type="button" class="aa-set" data-set="' + id + '">設定</button></div></div>';
}
var SETTERS = {};
function openAdmin() {
if (typeof player === 'undefined' ||!player ||!player.cls) { alert('請先進入遊戲角色。'); return;}
cleanCurrentSkills();
closeAdmin();
var ov = document.createElement('div');
ov.id = 'afk-admin-ov';
ov.innerHTML =
'<style>' +
'#afk-admin-ov{position:fixed;inset:0;z-index:99990;background:rgba(8,6,20,.72);display:flex;align-items:flex-end;justify-content:center}' +
'#afk-admin-box{width:100%;max-width:560px;max-height:92vh;overflow-y:auto;background:linear-gradient(180deg,#1e1b4b,#111827);color:#e5e7eb;border:1px solid #a21caf;border-radius:18px 18px 0 0;padding:14px 14px 28px;font-size:14px}' +
'@media(min-width:640px){#afk-admin-ov{align-items:center}#afk-admin-box{border-radius:18px}}' +
'.aa-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}' +
'.aa-title{font-size:18px;font-weight:bold;color:#f0abfc}' +
'.aa-x{background:#374151;color:#fff;border:0;border-radius:10px;width:38px;height:38px;font-size:17px;cursor:pointer}' +
'.aa-dash{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin-bottom:12px}' +
'.aa-stat{background:rgba(255,255,255,.07);border:1px solid rgba(240,171,252,.35);border-radius:12px;padding:8px 4px;text-align:center}' +
'.aa-stat b{display:block;font-size:15px;color:#fff;word-break:break-all}.aa-stat span{font-size:11px;color:#c4b5fd}' +
'.aa-cat{font-size:15px;font-weight:bold;color:#fbbf24;margin:14px 0 7px}' +
'.aa-row{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:12px;padding:9px 10px;margin-bottom:7px}' +
'.aa-lab{display:flex;justify-content:space-between;font-weight:bold;margin-bottom:7px}.aa-cur{color:#7dd3fc}' +
'.aa-btns{display:flex;flex-wrap:wrap;gap:6px}' +
'.aa-q,.aa-set,.aa-one{min-height:40px;padding:0 12px;border-radius:10px;border:1px solid #7c3aed;background:#2e1065;color:#e9d5ff;font-size:13px;font-weight:bold;cursor:pointer}' +
'.aa-one{width:100%;text-align:left;background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.16);color:#e5e7eb;margin-bottom:7px}' +
'.aa-set{background:#a21caf;color:#fff;border-color:#e879f9}' +
'.aa-in{width:82px;min-height:40px;border-radius:10px;border:1px solid #4b5563;background:#030712;color:#fff;padding:0 8px;font-size:14px}' +
'.aa-sel{flex:1;min-width:150px;min-height:40px;border-radius:10px;border:1px solid #4b5563;background:#030712;color:#fff;padding:0 8px;font-size:14px}' +
'#afk-admin-toast{position:sticky;bottom:8px;background:#065f46;color:#ecfdf5;border-radius:12px;padding:10px 12px;font-weight:bold;opacity:0;transition:opacity.25s;pointer-events:none}' +
'</style>' +
'<div id="afk-admin-box"><div class="aa-head"><div class="aa-title">🛠 管理員面板</div>' +
'<button type="button" class="aa-x" id="aa-close">✕</button></div><div id="aa-body"></div>' +
'<div id="afk-admin-toast"></div></div>';
document.body.appendChild(ov);
ov.addEventListener('click', function (e) { if (e.target === ov) closeAdmin();});
document.getElementById('aa-close').addEventListener('click', closeAdmin);
renderAdmin();
}
function closeAdmin() {
var ov = document.getElementById('afk-admin-ov');
if (ov) ov.remove();
}
function renderAdmin() {
var body = document.getElementById('aa-body');
if (!body || typeof player === 'undefined' ||!player) return;
var hpPct = player.mhp? Math.round(player.hp / player.mhp * 100): 0;
var dash =
'<div class="aa-dash">' +
'<div class="aa-stat"><b>Lv' + player.lv + '</b><span>等級</span></div>' +
'<div class="aa-stat"><b>' + hpPct + '%</b><span>HP ' + fmt(player.hp) + '/' + fmt(player.mhp) + '</span></div>' +
'<div class="aa-stat"><b>' + fmt(player.gold) + '</b><span>金幣</span></div>' +
'<div class="aa-stat"><b>' + fmt(coins(0)) + '</b><span>惡搞幣</span></div>' +
'<div class="aa-stat"><b>' + (player.rebirth || 0) + ' 轉</b><span>轉生</span></div>' +
'<div class="aa-stat"><b>' + fmt(player.exp) + '</b><span>經驗</span></div>' +
'<div class="aa-stat"><b>' + (player.afkTowerBest || 0) + ' 層</b><span>試煉塔最高</span></div>' +
'<div class="aa-stat"><b>' + (allMode? '全角色': '目前角色') + '</b><span>套用範圍</span></div></div>';
SETTERS = {
gold: function (v) { return apply(function (p) { p.gold = Math.max(0, v);});},
coins: function (v) { coins(Math.max(0, v) - coins(0)); return 1;},
lv: function (v) { return apply(function (p) { p.lv = Math.max(1, Math.min(100, v));});},
exp: function (v) { return apply(function (p) { p.exp = Math.max(0, v);});},
points: function (v) { return apply(function (p) { p.statPoints = Math.max(0, v); p.points = p.statPoints; p.bonus = Math.max(0, v);});},
rebirth: function (v) { return apply(function (p) { p.rebirth = Math.max(0, Math.min(10, v));});},
tower: function (v) { return apply(function (p) { p.afkTowerBest = Math.max(0, v);});},
skillbonus: function (v) { return apply(function (p) { p.afkSkillBonus = Math.max(0, v);});}
};
var cur = {
gold: player.gold || 0, coins: coins(0), lv: player.lv, exp: Math.floor(player.exp || 0),
points: player.bonus || player.statPoints || player.points || 0,
rebirth: player.rebirth || 0, tower: player.afkTowerBest || 0, skillbonus: player.afkSkillBonus || 0
};
var itemOpts = Object.keys(DB.items || {}).map(function (id) { return '<option value="' + esc(id) + '">' + esc(DB.items[id].n) + '</option>';}).join('');
var statOpts = [['str', '力量'], ['dex', '敏捷'], ['con', '體質'], ['int', '智力'], ['wis', '精神'], ['cha', '魅力']].map(function (s) {
var v = (typeof naturalStat === 'function')? naturalStat(s[0]): ((player.base && player.base[s[0]]) || 0) + ((player.alloc && player.alloc[s[0]]) || 0);
return '<option value="' + s[0] + '">' + s[1] + '（自然值 ' + v + '）</option>';
}).join('');
body.innerHTML = dash +
'<div class="aa-cat">💰 資源</div>' +
numRow('gold', '金幣', fmt(cur.gold), [['+1千', 1000], ['+1萬', 10000], ['+10萬', 100000], ['+100萬', 1000000], ['+1億', 100000000]], SETTERS.gold) +
numRow('coins', '惡搞幣', fmt(cur.coins), [['+1千', 1000], ['+1萬', 10000], ['+10萬', 100000], ['+100萬', 1000000], ['+1億', 100000000]], SETTERS.coins) +
'<div class="aa-cat">🧑 角色</div>' +
numRow('lv', '等級', 'Lv' + cur.lv, [['+1', 1], ['+5', 5], ['+10', 10], ['升到100', -100]], SETTERS.lv) +
numRow('points', '配點', cur.points, [['+10', 10], ['+50', 50], ['+100', 100]], SETTERS.points) +
numRow('rebirth', '轉生次數', cur.rebirth + ' 轉', [['+1轉', 1], ['到10轉', -10]], SETTERS.rebirth) +
numRow('skillbonus', '技能樹額外點數', cur.skillbonus, [['+10', 10], ['+50', 50]], SETTERS.skillbonus) +
'<button type="button" class="aa-one" data-one="skills">📖 技能全滿（目前 ' + (player.skills || []).length + ' 招）</button>' +
'<button type="button" class="aa-one" data-one="fullstat">💪 全能力滿（六屬性100＋等級100＋技能全滿）</button>' +
'<button type="button" class="aa-one" data-one="fullstatall">👑 全能力滿（全角色 16 隻）</button>' +
'<div class="aa-cat">🎒 裝備・道具</div>' +
'<div class="aa-row"><div class="aa-lab">發道具<span class="aa-cur">分類挑選</span></div>' +
'<div id="aa-give-cats" style="display:flex;gap:4px;flex-wrap:wrap;margin:6px 0"></div>' +
'<input class="aa-sel" id="aa-give-search" placeholder="搜尋名稱（可只打一部分）" style="width:100%;box-sizing:border-box;margin-bottom:6px">' +
'<div id="aa-give-list" style="max-height:102px;overflow-y:auto"></div>' +
'<div style="display:flex;gap:6px;margin-top:8px;align-items:center;flex-wrap:wrap"><span style="color:#94a3b8;font-size:12px">數量</span>' +
'<span id="aa-give-qty"></span>' +
'<input class="aa-in" id="aa-item-cnt" type="number" inputmode="numeric" value="1" style="width:64px"></div></div>' +
'<button type="button" class="aa-one" data-one="enhance">⚔️ 全身裝備強化到上限（身上+背包，附火靈/永恆/祝福）</button>' +
'<button type="button" class="aa-one" data-one="clearbag">🗑️ 清空背包（保留裝備中）</button>' +
'<div class="aa-cat">⚙️ 系統</div>' +
'<button type="button" class="aa-one" data-one="allmode">👥 全角色模式：' + (allMode? '開（套用到全部 16 隻）': '關（只改目前角色）') + '，點按切換</button>' +
'<button type="button" class="aa-one" data-one="dropmul">🎲 掉率倍率 ×' + (player.afkDropMul || 1) + '，點按切換 ×1/×2/×5/×10</button>' +
'<button type="button" class="aa-one" data-one="expmul">✨ 經驗倍率 ×' + (player.afkExpMul || 1) + '，點按切換 ×1/×2/×5/×10</button>' +
'<button type="button" class="aa-one" data-one="mobdex">👹 怪物圖鑑全開</button>' +
'<button type="button" class="aa-one" data-one="quests">📜 任務全部完成</button>' +
'<button type="button" class="aa-one" data-one="titles">🏆 成就稱號全開（神話）</button>' +
'<button type="button" class="aa-one" data-one="titles2" style="display:none"></button>';
body.querySelectorAll('[data-act]').forEach(function (b) {
b.addEventListener('click', function () {
var id = b.getAttribute('data-act'), d = parseInt(b.getAttribute('data-delta'), 10) || 0;
var target = d < 0 ? -d : cur[id] + d;
act(b.textContent + ' 完成', function () { return SETTERS[id](target);});
});
});
body.querySelectorAll('[data-set]').forEach(function (b) {
b.addEventListener('click', function () {
var id = b.getAttribute('data-set');
var inp = document.getElementById('aa-in-' + id);
var v = inp? inp.value.trim(): '';
if (v === '') { toast('先輸入數值'); return;}
var target = (v[0] === '+' || v[0] === '-')? cur[id] + (parseInt(v, 10) || 0): parseInt(v, 10);
if (isNaN(target)) { toast('數值不對'); return;}
act('已設定為 ' + fmt(target), function () { return SETTERS[id](target);});
});
});
body.querySelectorAll('[data-one]').forEach(function (b) {
b.addEventListener('click', function () { oneAction(b.getAttribute('data-one'));});
});
initGivePicker();
}
var giveCat = 'relic';
var GIVE_CATS = [['all', '全部'], ['relic', '遺物'], ['wpn', '武器'], ['arm', '防具'], ['acc', '飾品'], ['scroll', '卷軸'], ['pot', '藥水'], ['skillbk', '技能書'], ['etc', '材料'], ['recent', '最近']];
function giveRecent() { try { return JSON.parse(localStorage.getItem('afk_admin_give_recent') || '[]'); } catch (e) { return []; } }
function giveCatOf(id, d) {
if (d.relic) return 'relic';
if (d.type === 'wpn') return 'wpn';
if (d.type === 'arm') return 'arm';
if (d.type === 'acc') return 'acc';
if (d.type === 'scroll' || id.indexOf('scroll_') === 0) return 'scroll';
if (d.type === 'pot') return 'pot';
if (d.type === 'skillbk') return 'skillbk';
return 'etc';
}
function giveQty() { return Math.max(1, parseInt((document.getElementById('aa-item-cnt') || {}).value, 10) || 1); }
function renderGiveList() {
var list = document.getElementById('aa-give-list'); if (!list) return;
var q = ((document.getElementById('aa-give-search') || {}).value || '').trim();
var rec = giveRecent();
var ids = Object.keys(DB.items || {}).filter(function (id) {
var d = DB.items[id]; if (!d || !d.n) return false;
if (giveCat === 'recent') { if (rec.indexOf(id) < 0) return false; }
else if (giveCat !== 'all' && giveCatOf(id, d) !== giveCat) return false;
if (q && d.n.indexOf(q) < 0) return false;
return true;
});
if (giveCat === 'recent') ids.sort(function (a, b) { return rec.indexOf(a) - rec.indexOf(b); });
var total = ids.length;
var show = ids.slice(0, 40);
list.innerHTML = show.map(function (id) {
var d = DB.items[id];
var img = (typeof getIconUrl === 'function') ? getIconUrl(d) : '';
return '<button type="button" data-give="' + id + '" style="display:flex;align-items:center;gap:8px;width:100%;text-align:left;background:#1e293b;border:1px solid #475569;border-radius:8px;padding:6px 8px;margin-bottom:5px;color:#e2e8f0;box-sizing:border-box">'
+ '<img src="' + img + '" style="width:34px;height:34px;object-fit:contain" onerror="this.style.visibility=\'hidden\'">'
+ '<span style="font-size:13px">' + d.n + (d.relic ? ' <span style="color:#7dd3fc;font-size:11px">遺物</span>' : '') + '</span>'
+ '<span style="margin-left:auto;color:#7dd3fc;font-size:12px">發放</span></button>';
}).join('') + (total > show.length ? '<div style="color:#94a3b8;font-size:12px;padding:4px">共 ' + total + ' 件，只顯示前 ' + show.length + ' 件，請用搜尋縮小範圍</div>' : '')
+ (total === 0 ? '<div style="color:#94a3b8;font-size:12px;padding:4px">沒有符合的道具</div>' : '');
list.querySelectorAll('[data-give]').forEach(function (b) {
b.addEventListener('click', function () {
var id = b.getAttribute('data-give');
var cnt = giveQty();
act('發放 ' + DB.items[id].n + ' ×' + cnt, function () { if (typeof gainItem === 'function') gainItem(id, cnt, true); return 1; });
var r = giveRecent().filter(function (x) { return x !== id; });
r.unshift(id); r = r.slice(0, 12);
try { localStorage.setItem('afk_admin_give_recent', JSON.stringify(r)); } catch (e) {}
if (giveCat === 'recent') renderGiveList();
});
});
}
function initGivePicker() {
var cats = document.getElementById('aa-give-cats'); if (!cats) return;
cats.innerHTML = GIVE_CATS.map(function (c) {
var on = giveCat === c[0];
return '<button type="button" data-gcat="' + c[0] + '" style="padding:4px 9px;border-radius:999px;border:1px solid ' + (on ? '#38bdf8' : '#475569') + ';background:' + (on ? 'rgba(56,189,248,.25)' : '#1e293b') + ';color:#e2e8f0;font-size:12px">' + c[1] + '</button>';
}).join('');
cats.querySelectorAll('[data-gcat]').forEach(function (b) {
b.addEventListener('click', function () { giveCat = b.getAttribute('data-gcat'); initGivePicker(); });
});
var qty = document.getElementById('aa-give-qty');
if (qty) {
qty.innerHTML = [1, 5, 10, 50, 100].map(function (n) { return '<button type="button" data-gqty="' + n + '" style="padding:4px 10px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;margin-right:4px">' + n + '</button>'; }).join('');
qty.querySelectorAll('[data-gqty]').forEach(function (b) {
b.addEventListener('click', function () { var inp = document.getElementById('aa-item-cnt'); if (inp) inp.value = b.getAttribute('data-gqty'); });
});
}
var search = document.getElementById('aa-give-search');
if (search && !search.__afkBound) { search.__afkBound = true; search.addEventListener('input', renderGiveList); }
renderGiveList();
}
function oneAction(k) {
if (k === 'skills') { act('技能全滿（本職業共 ' + classSkillIds(player).length + ' 招）', function () { return apply(function (p) { fullSkills(p);});});}
else if (k === 'fullstat') act('全能力滿（目前角色）', function () { fullAbility(player); });
else if (k === 'fullstatall') act('全能力滿（全角色）', function () { return applyAll(function (p) { fullAbility(p); }); });
else if (k === 'enhance') act('裝備強化全滿', function () { return apply(function (p) { fullEnhance(p);});});
else if (k === 'clearbag') { if (confirm('確定清空背包？（裝備中的保留）')) act('背包已清空', function () { player.inv = (player.inv || []).filter(function (it) { return it.equipped || it.eq;}); return 1;});}
else if (k === 'item') { /* 發道具改分類清單挑選（initGivePicker），此分支保留相容 */ }
else if (k === 'allmode') { allMode =!allMode; act('全角色模式：' + (allMode? '開': '關'), function () { return 1;});}
else if (k === 'dropmul') { var seq = [1, 2, 5, 10]; var nx = seq[(seq.indexOf(player.afkDropMul || 1) + 1) % seq.length]; act('掉率倍率改為 ×' + nx, function () { return apply(function (p) { p.afkDropMul = nx;});});}
else if (k === 'expmul') { var seq2 = [1, 2, 5, 10]; var nx2 = seq2[(seq2.indexOf(player.afkExpMul || 1) + 1) % seq2.length]; act('經驗倍率改為 ×' + nx2, function () { return apply(function (p) { p.afkExpMul = nx2;});});}
else if (k === 'mobdex') act('怪物圖鑑已全開', function () { return apply(function (p) { p.afkMobDex = p.afkMobDex || {}; Object.keys(DB.mobs || {}).forEach(function (id) { var m = DB.mobs[id]; if (m && m.n && m.race!== '建築' &&!p.afkMobDex[m.n]) p.afkMobDex[m.n] = 1;});});});
else if (k === 'quests') act('任務全部完成', function () { return apply(function (p) { fullQuests(p);});});
else if (k === 'titles') act('成就稱號全開', function () { return apply(function (p) { fullTitles(p);});});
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
    cleanCurrentSkills();
    setInterval(function () { addAdminTab(); cleanCurrentSkills(); }, 1500); // 入口統一收進「新功能」總覽頁（其他區）
    window.__afkAdminApplyAll = applyAll; window.__afkAdminSetAllMode = function (v) { allMode = !!v; };
    console.log('[AFK-admin] hooks OK — 管理員面板已啟用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
