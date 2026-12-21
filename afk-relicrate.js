/* afk-relicrate.js — 全區遺物掉落機率 ×5（永久生效，無開關）
 * 主路徑：核心 killMob（js/05）怪物專屬掉落 chance =
 *   partyDropRate(ratePct × _dropBase(席琳/恩賜) × _clMult × _relicX2(兔腳) / 100)
 *   → 直接把各掉落表中 relic:true 物品的 ratePct ×5，其餘倍率照疊（上限仍 100%）。
 * 副路徑一：playerNpcRelicDrop（js/04，玩家 NPC 0.001% 隨機遺物）→ 獨立判定補到 5 次。
 * 副路徑二：afk-relics2 固定機率池（菁英 1%／一般頭目 2%／煉獄・試煉塔頭目 5%）
 *   → killMob 後補一次獨立判定，補足至合計 ×5（1-(1-p)(1-q)=5p）。
 * 不含：聖地遺物 mat_holy_relic（製作材料，非 relic 旗標）、遺物強化卷軸、黑市購買；
 *   深海系列一般池（afk-relics2 頭目 2%／菁英 1%）與深海遺跡地圖池（afk-deepsea 3%/20%）不補判定（2026-12-21 定案，防疊加氾濫）。
 * 注意：掉落表顯示（圖鑑/查詢）讀同一份 MOB_DROPS，會顯示 ×5 後的基礎機率。
 */
(function () {
'use strict';
var MULT = 5;
var POOLS = {
inferno: ['relic2_inferno_blade', 'relic2_ember_staff', 'relic2_inferno_armor', 'relic2_inferno_helm'],
tower: ['relic2_tower_sword', 'relic2_endless_bow', 'relic2_tower_cloak', 'relic2_tower_boots'],
elite: ['relic2_berserk_axe', 'relic2_vampire_daggers', 'relic2_hunter_gloves', 'relic2_hunter_shield'],
boss: ['relic2_summon_whip', 'relic2_shape_claw', 'relic2_dragon_lance', 'relic2_illusion_orb', 'relic2_royal_scepter', 'relic2_warrior_greatsword', 'relic2_element_cloak', 'relic2_guardian_tshirt']
};
function isRelicItem(id) {
if (typeof DB === 'undefined' || !DB.items) return false;
var d = DB.items[id];
return typeof isRelic === 'function' ? isRelic(d) : !!(d && d.relic);
}
function boostTable(table) {
if (!table || table.__afkRelicRate) return 0;
var n = 0;
// 傲慢塔 101~200 與本體共用同一個掉落 entry 物件，逐鍵遍歷會把同一 entry 乘多次（3.4.64 修：Set 去重，只乘一次）
var seen = new Set();
Object.keys(table).forEach(function (mobName) {
var list = table[mobName];
if (!Array.isArray(list)) return;
list.forEach(function (entry) {
if (Array.isArray(entry) && typeof entry[1] === 'number' && isRelicItem(entry[0]) && !seen.has(entry)) {
seen.add(entry);
entry[1] *= MULT;
n++;
}
});
});
table.__afkRelicRate = true;
return n;
}
function topUpP(p) { return (MULT * p - p) / (1 - p); } // 補判定機率 q，使 1-(1-p)(1-q)=5p
function dropFromPool(pool) {
var id = pool[Math.floor(Math.random() * pool.length)];
if (typeof gainItem === 'function') gainItem(id, 1);
if (typeof logSys === 'function' && DB.items[id]) logSys('<span class="text-yellow-300">✨ 遺物掉落：' + DB.items[id].n + '！</span>');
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
var total = 0;
if (typeof MOB_DROPS !== 'undefined') total += boostTable(MOB_DROPS);
if (typeof DARK_WEAPON_DROPS !== 'undefined') total += boostTable(DARK_WEAPON_DROPS);
if (typeof DARK_CRYSTAL_DROPS !== 'undefined') total += boostTable(DARK_CRYSTAL_DROPS);
if (typeof DRAGON_DROPS !== 'undefined') total += boostTable(DRAGON_DROPS);
if (typeof WARRIOR_DROPS !== 'undefined') total += boostTable(WARRIOR_DROPS);
if (typeof MEM_DROPS !== 'undefined') total += boostTable(MEM_DROPS);
if (typeof window.playerNpcRelicDrop === 'function' && !window.playerNpcRelicDrop.__afkRelicRate) {
var origNpc = window.playerNpcRelicDrop;
window.playerNpcRelicDrop = function (mob) {
// 核心不發獎死亡（軍王之室小怪白目玩家）只保留核心原本 1 次判定，外掛補的 ×5 不發
var times = coreNoReward(mob) ? 1 : MULT;
for (var i = 0; i < times; i++) origNpc.call(this, mob);
};
window.playerNpcRelicDrop.__afkRelicRate = true;
}
if (typeof window.killMob === 'function' && !window.killMob.__afkRelicRate) {
var origKill = window.killMob;
window.killMob = function (idx) {
var mob = (typeof mapState !== 'undefined' && mapState.mobs && mapState.mobs[idx]) || null; // ⚠ 全域 mobs 不存在:舊寫法 mob 恆 null,×5 補判定從未觸發(2026-12-21 實測修正)
var wasDead = mob && mob._dead;
var noReward = coreNoReward(mob);
var r = origKill.apply(this, arguments);
try {
if (mob && !wasDead && mob._dead && !noReward && !mob._infernoReviveAt && !mob._infernoNoReward && mob.race !== '建築') {
if (mob._afkElite) { if (Math.random() < topUpP(0.01)) dropFromPool(POOLS.elite); }
else if (mob.boss) {
if (typeof infernoActive === 'function' && infernoActive()) { if (Math.random() < topUpP(0.05)) dropFromPool(POOLS.inferno); }
else if (typeof player !== 'undefined' && player && player.afkTower) { if (Math.random() < topUpP(0.05)) dropFromPool(POOLS.tower); }
else if (Math.random() < topUpP(0.02)) dropFromPool(POOLS.boss);
}
}
} catch (e) {}
return r;
};
window.killMob.__afkRelicRate = true;
}
console.log('[AFK-relicrate] 遺物掉率 ×' + MULT + '，掉落表遺物條目 ' + total + ' 筆已放大。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
