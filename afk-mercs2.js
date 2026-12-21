/* ============================================================================
 * afk-mercs2.js — 新傭兵招募（永久生效）
 *
 * 兩名合成傭兵（非存檔角色）：深海巫女・汐（法師 Lv.70，水魔法）／
 * 熔岩騎士・焰（騎士 Lv.75，近戰），招募費各 50,000 金幣。
 * 物件比照核心 buildAlly 正規化＋換身 recomputeStats 後加入 player.allies。
 * 入口：新功能總覽頁開啟 __afkMercs2Open。
 * ========================================================================== */
(function () {
'use strict';
function enabled() { return true; }

var DEFS = [
{ key: 'shio', name: '深海巫女・汐', cls: 'mage', clsName: '法師', lv: 70, avatar: '女法師',
  base: { str: 10, dex: 15, con: 40, int: 60, wis: 45, cha: 20 },
  wpn: 'relic_merc_shio', skills: ['sk_ice_lance'], atkSkill: 'sk_ice_lance', fee: 50000 },
{ key: 'yan', name: '熔岩騎士・焰', cls: 'knight', clsName: '騎士', lv: 75, avatar: '男騎士',
  base: { str: 60, dex: 40, con: 55, int: 10, wis: 15, cha: 20 },
  wpn: 'relic_merc_yan', skills: [], atkSkill: '', fee: 50000 }
];

/* 傭兵專屬遺物武器（招募即裝備 +10；舊傭兵自動換上） */
var MERC_WPN_ICON = { shio: 'data:image/png;base64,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', yan: 'data:image/png;base64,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' };
function registerMercWeapons() {
try {
if (typeof DB === 'undefined' || !DB.items) return;
if (!DB.items.relic_merc_shio) DB.items.relic_merc_shio = { n: '極寒法杖', type: 'wpn', relic: true, noEnhance: true, dmgS: 9, dmgL: 9, hit: 9, mdmg: 15, mpR: 5, ele: 'water', procStatusSkill: { skId: 'sk_relic_freeze', rate: 6 }, req: 'mage,elf', p: 10000, gachaWeight: 0, noJunk: true, safe: 6, img: MERC_WPN_ICON.shio, d: '【遺物】深海巫女・汐的專屬法杖，魔法傷害 +15、MP 回復 +5，攻擊時 6% 冰凍敵人。' };
if (!DB.items.relic_merc_yan) DB.items.relic_merc_yan = { n: '熔火騎士劍', type: 'wpn', relic: true, noEnhance: true, dmgS: 16, dmgL: 14, hit: 8, dmgBonus: 8, ele: 'fire', procStatusSkill: { skId: 'sk_relic_stun', rate: 5 }, req: 'knight,warrior', p: 10000, gachaWeight: 0, noJunk: true, safe: 6, img: MERC_WPN_ICON.yan, d: '【遺物】熔岩騎士・焰的專屬騎士劍，攻擊時 5% 暈眩敵人。' };
if (typeof RELIC_CAT_ITEMS !== 'undefined' && typeof equipCatKey === 'function') {
['relic_merc_shio', 'relic_merc_yan'].forEach(function (id) {
var d = DB.items[id]; var cat = equipCatKey(id, d);
if (cat) { if (!RELIC_CAT_ITEMS[cat]) RELIC_CAT_ITEMS[cat] = []; if (RELIC_CAT_ITEMS[cat].indexOf(id) < 0) RELIC_CAT_ITEMS[cat].push(id); RELIC_ITEM_CAT[id] = cat; }
});
}
} catch (e) {}
}
function upgradeMercWeapons() {
try {
if (!player || !Array.isArray(player.allies)) return;
player.allies.forEach(function (a) {
if (!a || !a.eq || !a.eq.wpn) return;
if (a._slot === 'afk_merc_shio' && a.eq.wpn.id === 'wpn_icequeen_wand') a.eq.wpn.id = 'relic_merc_shio';
if (a._slot === 'afk_merc_yan' && a.eq.wpn.id === 'wpn_dk_flameblade') a.eq.wpn.id = 'relic_merc_yan';
});
} catch (e) {}
}

function sys(msg) { try { if (typeof logSys === 'function') logSys(msg); } catch (e) {} }
function makeUid() {
try { if (typeof uid === 'function') return uid(); } catch (e) {}
return Math.random().toString(36).substr(2, 9);
}
function allyCap() {
try { if (typeof allyActiveCap === 'function') return allyActiveCap(); } catch (e) {}
return 7;
}
function fmt(n) {
try { return Math.floor(Number(n) || 0).toLocaleString(); } catch (e) { return String(n || 0); }
}
function findDef(key) {
var found = null;
DEFS.forEach(function (d) { if (d.key === key) found = d; });
return found;
}
function isHired(key) {
try {
return !!(player && Array.isArray(player.allies) && player.allies.some(function (a) { return a && a._slot === 'afk_merc_' + key; }));
} catch (e) { return false; }
}

// ---------- 合成傭兵（比照 buildAlly 正規化＋換身重算） ----------
function buildMerc(def) {
if (typeof recomputeStats !== 'function') return null;
var ally = {
cls: def.cls, name: def.name, avatar: def.avatar, lv: def.lv, exp: 0, gold: 0,
hp: 0, mhp: 0, mp: 0, mmp: 0, alignmentValue: 0, pvpOn: false, pvpRevengeList: [], socialNpcContacts: [],
base: { str: def.base.str, dex: def.base.dex, con: def.base.con, int: def.base.int, wis: def.base.wis, cha: def.base.cha },
bonus: 0,
alloc: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 },
panacea: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 },
panaceaUsed: 0, junkPrefs: {}, bloodPledge: null, magicShieldCd: 0, lastMapByCat: {}, tracking: null,
sherineWorld: false, masteryQuest: null, mastery: null, masteryChangeCnt: 0,
siege: { active: false, city: 'kent', gateKilled: false, towerKilled: false, endTime: 0, kills: 0, result: null, cooldownUntil: 0, accCdUntil: 0 },
inv: [],
eq: {
wpn: { id: def.wpn, uid: makeUid(), en: 10, bless: false, anc: false, attr: false, seteff: false, lock: false, junk: false },
arrow: null, helm: null, armor: null, shin: null, shield: null, cloak: null, tshirt: null, gloves: null, boots: null,
ring1: null, ring2: null, ring3: null, ring4: null, amulet: null, ear1: null, ear2: null, belt: null, pet: null, doll: null,
rem_claw: null, rem_eye: null, rem_blood: null, rem_flesh: null, rem_bone: null, rem_fang: null, rem_scale: null
},
skills: def.skills.slice(),
buffs: { haste: 0, brave: 0, blue: 0, cautious: 0, elfcookie: 0, poly: 0, shield: 0, sk_magic_shield: 0 },
poly: null, allies: [], partners: [], summon: null, charmed: null, manualCd: {}, elfEle: null, hots: {},
cds: { pot: 0, atkSk: 0, healSk: 0, purifySk: 0, convertSk: 0 },
dead: false,
statuses: { stun: 0, freeze: 0, stone: 0, poison: 0, poisonDmg: 0, poisonTick: 0, burn: 0, burnDmg: 0, burnTick: 0, scald: 0, scaldDmg: 0, scaldTick: 0, bleed: 0, bleedDmg: 0, bleedTick: 0, sleep: 0, silence: 0, paralyze: 0, magicseal: 0, armorBreak: 0, slowAtk: 0, cleave: 0, bind: 0 },
d: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 8,
meleeDmg: 0, meleeHit: 0, meleeCrit: 0, rangedDmg: 0, rangedHit: 0, rangedCrit: 0,
extraDmg: 0, extraHit: 0, magicDmg: 0, magicHit: 0, magicCrit: 0, extraMp: 0, mpReduce: 0,
meleeCritDmg: 50, rangedCritDmg: 50, magicCritDmg: 50, ac: 10, mr: 0, er: 0, dr: 0,
resFire: 0, resWater: 0, resEarth: 0, resWind: 0, hpRegenMax: 0, hpR: 0, mpR: 0, aspd: 1.0 },
config: { setPot: 'potion_heal', setHpPot: '50', setAutoBuyPot: false, selAtkSkill: def.atkSkill, setMpAtk: '0',
selHealSkill: '', setMpHeal: '70', selConvertSkill: '', setHpConvert: '', setHpSkill: '',
setHaste: false, setBrave: false, setBlue: false, setCautious: false, setElfcookie: false,
setPoly: false, setMagicbarrier: false, setTeleport: false, setAutoBuyArrow: false, autoBuffSkills: {} },
enSeed: 'afkmerc_' + def.key, expMigV: 3, classicMode: false
};
// 正規化（照 buildAlly）
ally._mercPermanentPotions = true;
ally.buffs = ally.buffs || {}; ally.statuses = ally.statuses || {}; ally.eq = ally.eq || {}; ally.skills = ally.skills || [];
delete ally.blessings;
ally.alloc = ally.alloc || { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
ally.panacea = ally.panacea || { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
ally.poly = null; ally.buffs.poly = 0;
ally._mercPolyAuto = false;
ally._mercPolyNoGoldWarned = false;
ally.summon = null; ally.charmed = null; ally.partners = []; ally.allies = [];
ally.alignmentValue = (typeof pvpClampAlignment === 'function') ? pvpClampAlignment(ally.alignmentValue) : Math.max(-32767, Math.min(32767, Math.round(Number(ally.alignmentValue) || 0)));
delete ally.summonsV2; delete ally._summonV2On; delete ally._summonV2Sk; delete ally._summonV2RecastCd; delete ally.relicDex;
// 換身重算（失敗回 null，player 一律還原）
var save = null;
try { save = player; } catch (e) { return null; }
var ok = true;
try {
if (save) { ally.cardDex = save.cardDex; ally.equipDex = save.equipDex; ally.miscDex = save.miscDex; }
player = ally;
try { _recomputingAlly = true; } catch (e) {}
try { recomputeStats(); } catch (e) { ok = false; }
try { _recomputingAlly = false; } catch (e) {}
} catch (e) { ok = false; }
finally {
delete ally.cardDex; delete ally.equipDex; delete ally.miscDex; delete ally.relicDex;
try { player = save; } catch (e) {}
try { if (typeof calcStats === 'function') calcStats(); } catch (e) {}
}
if (!ok) return null;
try { if (typeof _applyMercCubeRes === 'function') _applyMercCubeRes(ally); } catch (e) {}
try {
var rm = (typeof royalAllyMult === 'function') ? royalAllyMult() : 1;
if (rm !== 1) { ally.mhp = Math.max(1, Math.floor((ally.mhp || 1) * rm)); ally.mmp = Math.floor((ally.mmp || 0) * rm); }
} catch (e) {}
if (!(ally.mhp >= 1)) ally.mhp = 1;
if (!(ally.mmp >= 0)) ally.mmp = 0;
ally._slot = 'afk_merc_' + def.key;
ally._allyName = def.name;
ally._afkMerc = true;
ally._atkCd = 0;
ally.curHp = ally.mhp;
ally.hp = ally.mhp;
ally.mp = ally.mmp;
ally._mercRelicModelV = 1;
ally._mercChaModelV = 2;
ally._downed = false;
ally._reviveCd = 0;
ally.statuses = {};
ally.exp = 0;
ally._expGained = 0;
ally._alignmentDelta = 0;
ally._atkSkill = def.atkSkill;
ally._atkSkillCd = 0;
ally._healSkill = '';
ally._convertSkill = '';
ally._healHpPct = 70;
ally._hiredAt = Date.now();
try {
var w = (ally.eq && ally.eq.wpn && typeof DB !== 'undefined' && DB.items) ? DB.items[ally.eq.wpn.id] : null;
ally._rapidfire = (w && w.isBow && w.rapidfire) ? w.rapidfire : 0;
} catch (e) { ally._rapidfire = 0; }
try { if (typeof applyMercPrefs === 'function') applyMercPrefs(ally); } catch (e) {}
return ally;
}

// ---------- 面板 ----------
var overlay = null;
function buildOverlay() {
if (overlay) return overlay;
overlay = document.createElement('div');
overlay.id = 'afk-mercs2-overlay';
overlay.style.cssText = 'display:none;position:fixed;inset:0;z-index:10050;background:rgba(2,6,23,.72);align-items:center;justify-content:center;padding:18px';
overlay.innerHTML =
'<div style="background:#14161f;border:2px solid #8b6a2f;border-radius:12px;max-width:460px;width:100%;max-height:86vh;overflow-y:auto;padding:16px;color:#e2e8f0">' +
'<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">傭兵招募</h3>' +
'<button type="button" class="btn" onclick="window.__afkMercs2Close()">關閉</button></div>' +
'<div id="afk-mercs2-body" style="line-height:1.8;margin-top:.5em"></div></div>';
overlay.addEventListener('click', function (e) { if (e.target === overlay) window.__afkMercs2Close(); });
document.body.appendChild(overlay);
return overlay;
}
function panelHTML() {
if (!player || !player.cls) return '<p>請先進入遊戲再招募傭兵。</p>';
var allies = Array.isArray(player.allies) ? player.allies : [];
var rows = DEFS.map(function (def) {
var right = isHired(def.key)
? '<span class="text-emerald-300">已招募</span>'
: '<button type="button" class="btn" onclick="window.__afkMercs2Hire(\'' + def.key + '\')">招募</button>';
return '<div style="display:flex;justify-content:space-between;align-items:center;padding:.5em 0;border-bottom:1px solid #1e293b">' +
'<span><b>' + def.name + '</b><br><span class="text-slate-400" style="font-size:12px">' + def.clsName + ' Lv.' + def.lv + '・招募費 50,000 金幣</span></span>' +
'<span>' + right + '</span></div>';
}).join('');
return '<p>金幣 <b>' + fmt(player.gold) + '</b>・傭兵 ' + allies.length + '/' + allyCap() + '</p>' + rows;
}
function refresh() { var el = document.getElementById('afk-mercs2-body'); if (el) el.innerHTML = panelHTML(); }
window.__afkMercs2Open = function () { buildOverlay(); overlay.style.display = 'flex'; refresh(); };
window.__afkMercs2Close = function () { if (overlay) overlay.style.display = 'none'; };

window.__afkMercs2Hire = function (key) {
try {
if (!enabled() || !player || !player.cls) return;
var def = findDef(key);
if (!def) return;
if (!Array.isArray(player.allies)) player.allies = [];
if (isHired(key)) { sys('<span class="text-amber-300">' + def.name + ' 已在隊伍中。</span>'); return; }
if (player.allies.length >= allyCap()) { sys('<span class="text-amber-300">傭兵已滿，無法再招募。</span>'); return; }
if ((Math.floor(Number(player.gold) || 0)) < def.fee) { sys('<span class="text-amber-300">金幣不足，招募需要 50,000 金幣。</span>'); return; }
var ally = buildMerc(def);
if (!ally) { sys('<span class="text-red-400">招募失敗，請稍後再試。</span>'); return; }
player.gold -= def.fee;
player.allies.push(ally);
writeMercDoc(ally);
sys('<span class="text-emerald-300 font-bold">' + def.name + ' 加入作戰！</span>');
refresh();
} catch (e) {}
};

// 合成傭兵來源存檔：核心裝備管理（_allyManagerSource）需讀 lineage_idle_save_<slot>，
// 合成傭兵無此檔 → 換裝全失效。招募/存檔/載入時同步寫入（enSeed 與 ally 一致）。
function writeMercDoc(ally) {
try {
if (!ally || !ally._afkMerc || !ally._slot) return;
if (typeof _lzSet !== 'function' || typeof _saveWrap !== 'function') return;
var clone = JSON.parse(JSON.stringify(ally));
delete clone.allies; delete clone.partners; delete clone.summon; delete clone.charmed;
var doc = { v: 1, p: clone };
_lzSet('lineage_idle_save_' + ally._slot, _saveWrap(JSON.stringify(doc)));
} catch (e) {}
}
function syncMercDocs() {
try { if (player && Array.isArray(player.allies)) player.allies.forEach(writeMercDoc); } catch (e) {}
}
// 裝備管理寫回來源存檔後，把 eq/inv/skills/config 同步回隊伍中的合成傭兵並重算
function refreshMercFromDoc(slotN) {
try {
if (!player || !Array.isArray(player.allies)) return;
var ally = player.allies.find(function (a) { return a && String(a._slot) === slotN; });
if (!ally) return;
var stored = (typeof _saveUnwrap === 'function' && typeof _lzGet === 'function') ? _saveUnwrap(_lzGet('lineage_idle_save_' + slotN)) : null;
if (!stored || !stored.payload) return;
var doc = JSON.parse(stored.payload), src = doc && doc.p;
if (!src) return;
var hpRatio = ally.mhp > 0 ? Math.max(0, Math.min(1, (ally.curHp != null ? ally.curHp : ally.hp || 0) / ally.mhp)) : 1;
ally.eq = src.eq || ally.eq;
ally.inv = Array.isArray(src.inv) ? src.inv : ally.inv;
if (Array.isArray(src.skills)) ally.skills = src.skills;
if (src.config) ally.config = src.config;
var save = player, ok = true;
try { player = ally; try { _recomputingAlly = true; } catch (e) {} recomputeStats(); } catch (e) { ok = false; }
try { _recomputingAlly = false; } catch (e) {}
try { player = save; } catch (e) {}
if (ok) { ally.curHp = Math.max(ally._downed ? 0 : 1, Math.floor((ally.mhp || 1) * hpRatio)); ally.hp = ally.curHp; }
if (typeof calcStats === 'function') calcStats();
} catch (e) {}
}
if (typeof window.saveGame === 'function' && !window.saveGame.__afkMercs2Doc) {
var origSave = window.saveGame;
window.saveGame = function () { var r = origSave.apply(this, arguments); syncMercDocs(); return r; };
window.saveGame.__afkMercs2Doc = true;
}
if (typeof window.loadGame === 'function' && !window.loadGame.__afkMercs2Doc) {
var origLoad = window.loadGame;
window.loadGame = function () { var r = origLoad.apply(this, arguments); syncMercDocs(); return r; };
window.loadGame.__afkMercs2Doc = true;
}
function init() {
// 合成傭兵沒有來源存檔：擋下核心「進安全區依來源存檔重建」與「同角色獨佔」兩條解散路徑
if (typeof window.refreshAllyOnce === 'function' && !window.refreshAllyOnce.__afkMercs2) {
var origRefresh = window.refreshAllyOnce;
window.refreshAllyOnce = function (slotN) {
if (String(slotN).indexOf('afk_merc_') === 0) { refreshMercFromDoc(String(slotN)); return { kind: 'skip', msg: '' }; }
return origRefresh.apply(this, arguments);
};
window.refreshAllyOnce.__afkMercs2 = true;
}
if (typeof window.mercClaimLosesTo === 'function' && !window.mercClaimLosesTo.__afkMercs2) {
var origClaim = window.mercClaimLosesTo;
window.mercClaimLosesTo = function (ally, rival) {
if (ally && String(ally._slot || '').indexOf('afk_merc_') === 0) return false;
return origClaim.apply(this, arguments);
};
window.mercClaimLosesTo.__afkMercs2 = true;
}
registerMercWeapons();
setTimeout(function () { registerMercWeapons(); upgradeMercWeapons(); }, 1500);
// 載入正規化放行合成傭兵 slot：核心 _normMercSlot 只准數字 1-16，
// 合成傭兵（afk_merc_shio/yan）在 loadGame 時被判 null 整隻剔除、重開就消失
if (typeof window._normMercSlot === 'function' && !window._normMercSlot.__afkMercs2) {
var origNormSlot = window._normMercSlot;
window._normMercSlot = function (v) {
if (typeof v === 'string' && /^afk_merc_(shio|yan)$/.test(v)) return v;
return origNormSlot.apply(this, arguments);
};
window._normMercSlot.__afkMercs2 = true;
}

console.log('[AFK-mercs2] hooks OK — 新傭兵（深海巫女・汐／熔岩騎士・焰）已就緒。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
