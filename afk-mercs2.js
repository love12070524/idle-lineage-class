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
  wpn: 'wpn_icequeen_wand', skills: ['sk_ice_lance'], atkSkill: 'sk_ice_lance', fee: 50000 },
{ key: 'yan', name: '熔岩騎士・焰', cls: 'knight', clsName: '騎士', lv: 75, avatar: '男騎士',
  base: { str: 60, dex: 40, con: 55, int: 10, wis: 15, cha: 20 },
  wpn: 'wpn_dk_flameblade', skills: [], atkSkill: '', fee: 50000 }
];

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
sys('<span class="text-emerald-300 font-bold">' + def.name + ' 加入作戰！</span>');
refresh();
} catch (e) {}
};

function init() {
// 合成傭兵沒有來源存檔：擋下核心「進安全區依來源存檔重建」與「同角色獨佔」兩條解散路徑
if (typeof window.refreshAllyOnce === 'function' && !window.refreshAllyOnce.__afkMercs2) {
var origRefresh = window.refreshAllyOnce;
window.refreshAllyOnce = function (slotN) {
if (String(slotN).indexOf('afk_merc_') === 0) return { kind: 'skip', msg: '' };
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
console.log('[AFK-mercs2] hooks OK — 新傭兵（深海巫女・汐／熔岩騎士・焰）已就緒。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
