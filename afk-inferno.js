/* ============================================================================
* afk-inferno.js — 煉獄助手（上游 v4.0「席琳的煉獄」的外掛層補強）
*
* 上游 v4.0 新增煉獄模式（js/33–js/36）：65 級開啟、五個難度、討伐 1,500 殺後
* 打追獵者拿戰利品（碎片／結晶／寶箱／餘燼），在席琳神殿兌換席琳結晶。
* 核心 HUD 只顯示「難度・進度・區域」，玩家看不到還要打多久、收益如何，
* 血量見底也沒人提醒。本外掛補三件事（另加煉獄經驗倍率，見下）：
*
* 1. HUD 追加效率資訊：依本次工作階段實際擊殺速率，估「約 X 分鐘完成討伐」
* 與「席琳結晶約 Y/時」（用該難度戰利品的兌換價值換算）。
* 2. 低血自動撤退（預設關）：煉獄中 HP 低於 25% 自動回村，討伐進度照核心
* 規則保留（換圖／回村不重置）。30 秒冷卻，避免受控無法回村時洗版。
* 3. 神殿兌換提醒：回到席琳神殿且戰利品已可兌換時提醒一次，免得碎片
* 一直躺在錢包裡忘了換。
*
* 掛接：包 infernoWorldKill（計擊殺速率）與 infernoUpdateHUD（追加顯示）。
* 核心沒有煉獄（舊版）就 warn 後停用，不影響其他外掛。
* 統計只存在記憶體，不進存檔；讀檔／換角色自然歸零。
* ========================================================================== */
(function () {
'use strict';

function enabled() { return!window.AFK_TOGGLES || AFK_TOGGLES.enabled('inferno');}
function retreatEnabled() { return enabled() && window.AFK_TOGGLES && AFK_TOGGLES.enabled('inferno-retreat');}

if (window.AFK_TOGGLES) {
AFK_TOGGLES.register({
id: 'inferno', name: '煉獄助手', def: true, group: '遊戲玩法',
desc: '煉獄 HUD 顯示預估完成時間與結晶收益；回神殿時提醒兌換戰利品'
});
AFK_TOGGLES.register({
id: 'inferno-retreat', name: '煉獄低血自動撤退', def: false, group: '自動化',
desc: '煉獄中 HP 低於 25% 時自動回村（討伐進度保留）'
});
}

// INFERNO_TIERS / INFERNO_TARGET 是核心頂層 const → 不掛 window，只能裸名讀。
function tiers() { return (typeof INFERNO_TIERS!== 'undefined')? INFERNO_TIERS: null;}
function target() { return (typeof INFERNO_TARGET!== 'undefined')? INFERNO_TARGET: 1500;}
function active() {
return typeof infernoActive === 'function' && typeof player!== 'undefined' && player && infernoActive();
}

// ── 擊殺速率統計（滑動視窗 10 分鐘）────────────────────────────────────
var killTimes = [];
var WINDOW_MS = 10 * 60 * 1000;

function prune(now) {
while (killTimes.length && now - killTimes[0] > WINDOW_MS) killTimes.shift();
}
// 回傳每分鐘擊殺數；樣本太少（<20 殺或 <30 秒）回 null，免得估計亂跳。
function killsPerMin(now) {
prune(now);
if (killTimes.length < 20) return null;
var spanMs = now - killTimes[0];
if (spanMs < 30000) return null;
return killTimes.length / (spanMs / 60000);
}

function fmtEta(min) {
if (!isFinite(min) || min < 0) return null;
if (min < 1) return '不到 1 分鐘';
if (min < 60) return '約 ' + Math.round(min) + ' 分鐘';
return '約 ' + (min / 60).toFixed(1) + ' 小時';
}

function hudSuffix(now) {
var rate = killsPerMin(now);
if (!rate || typeof player === 'undefined' ||!player) return '';
var kills = player.infernoKills || 0;
var remain = Math.max(0, target() - kills);
var parts = [];
if (remain > 0) {
var eta = fmtEta(remain / rate);
if (eta) parts.push(eta + '完成討伐');
} else {
parts.push('等待追獵者');
}
// 收益：普通討伐獎勵改惡搞幣 ×100,000（見檔尾攔截）；其他難度每完成一輪
// 得 1 件戰利品，兌換價值 = crystals/need 顆結晶。
var t = tiers();
if (t && typeof infernoDifficulty === 'function') {
var tier = t[infernoDifficulty()];
if (tier && tier.id === 'shard') {
var coinPerHour = Math.round((rate * 60 / target()) * 100000);
parts.push('惡搞幣約 ' + coinPerHour.toLocaleString('en-US') + '/時');
} else if (tier && tier.need > 0) {
var perHour = (rate * 60 / target()) * (tier.crystals / tier.need);
parts.push('結晶約 ' + perHour.toFixed(1) + '/時');
}
}
return parts.length? '　｜' + parts.join('・'): '';
}

function init() {
if (typeof infernoWorldKill!== 'function' || typeof infernoUpdateHUD!== 'function') {
console.warn('[AFK-inferno] 核心沒有煉獄（infernoWorldKill/infernoUpdateHUD 缺席），停用');
return;
}

// 煉獄經驗 ×18：核心煉獄沿用瘋狂席琳，applySherineBuff 出怪時已把 mob.exp ×10；
// 煉獄自然怪再 ×1.8（10×1.8=18）。只動煉獄自然怪，非煉獄／瘋狂席琳不受影響；
// _afkInfernoExp 旗標防同一隻怪重複套用（變身等路徑會再呼叫 applySherineBuff）。
// 經驗入帳在 killMob 直接讀 mob.exp，玩家／傭兵／寵物皆同享此倍率。
if (typeof window.applySherineBuff === 'function' && !window.applySherineBuff._afkInfernoExp) {
var origSherineBuff = window.applySherineBuff;
var wrappedSherineBuff = function (idx) {
var ret = origSherineBuff.apply(this, arguments);
try {
var mob = (typeof mapState!== 'undefined' && mapState && mapState.mobs)? mapState.mobs[idx]: null;
if (mob && mob._infernoNatural && !mob._afkInfernoExp && active()) {
mob._afkInfernoExp = true;
mob.exp = Math.floor((mob.exp || 0) * 1.8);
}
} catch (e) { /* 經驗倍率失敗不影響出怪 */}
return ret;
};
wrappedSherineBuff._afkInfernoExp = true;
window.applySherineBuff = wrappedSherineBuff;
}

var origKill = window.infernoWorldKill;
window.infernoWorldKill = function () {
var before = (typeof player!== 'undefined' && player)? (player.infernoKills || 0): 0;
var ret = origKill.apply(this, arguments);
if (enabled() && typeof player!== 'undefined' && player && (player.infernoKills || 0) > before) {
killTimes.push(Date.now());
prune(Date.now());
}
return ret;
};

var origHud = window.infernoUpdateHUD;
var lastSuffix = '';
window.infernoUpdateHUD = function () {
var ret = origHud.apply(this, arguments);
try {
var bar = document.getElementById('inferno-hud');
if (!bar || bar.hidden) { lastSuffix = ''; return ret;}
// 核心只在標籤變了才重寫 textContent；先把上一輪自己加的尾巴拿掉再加新的，避免疊字。
if (lastSuffix && bar.textContent.slice(-lastSuffix.length) === lastSuffix) {
bar.textContent = bar.textContent.slice(0, -lastSuffix.length);
}
lastSuffix = enabled() && active()? hudSuffix(Date.now()): '';
if (lastSuffix) bar.textContent += lastSuffix;
} catch (e) { /* HUD 追加失敗不影響遊戲 */}
return ret;
};

// ── 低血撤退 + 神殿兌換提醒（1 秒輪詢，成本可忽略）──────────────────
var lastRetreatAt = 0;
var remindedAtShrine = false;
setInterval(function () {
try {
if (!enabled() || typeof player === 'undefined' ||!player || player.dead) return;

if (retreatEnabled() && active() && player.mhp > 0 && player.hp / player.mhp < 0.25) {
var now = Date.now();
if (now - lastRetreatAt > 30000 && typeof returnToTown === 'function') {
lastRetreatAt = now;
if (typeof logSys === 'function') {
logSys('<span class="text-amber-300">HP 低於 25%，自動撤退回村（討伐進度保留）。</span>');
}
returnToTown();
}
return;
}

var atShrine = typeof infernoAtShrine === 'function' && infernoAtShrine();
if (!atShrine) { remindedAtShrine = false; return;}
if (!remindedAtShrine && typeof infernoExchangeTotal === 'function') {
var total = infernoExchangeTotal();
if (total > 0) {
remindedAtShrine = true;
if (typeof logSys === 'function') {
logSys('<span class="c-sherine">戰利品已可兌換席琳結晶 ×' + total + '，記得在神殿兌換。</span>');
}
}
}
} catch (e) { /* 輪詢失敗不影響遊戲 */}
}, 1000);

console.log('[AFK-inferno] hooks OK — 煉獄經驗×18／HUD 效率估計／低血撤退／兌換提醒已啟用。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
/* 掉金率:一般40% 頭目60% 煉獄15%(核心70%/100%,以 noGold 預擋換算) */
(function(){function init(){if(typeof killMob!=='function'||window.__afkGoldRate)return;window.__afkGoldRate=true;
var _k=window.killMob;
window.killMob=function(idx){var mob=(idx&&typeof idx==='object')?idx:((typeof mapState!=='undefined'&&mapState.mobs)?mapState.mobs[idx]:null); /* killMob 傳 idx 不是 mob（舊寫法把 idx 當 mob，掉金率 15/40/60% 從未生效） */ var prev=mob?mob.noGold:undefined,blocked=false;
try{if(mob&&!mob.noGold){var inferno=(typeof infernoActive==='function'&&infernoActive())||mob._infernoNatural;
var target=inferno?0.15:(mob.boss?0.60:0.40);var core=mob.boss?1:0.7;
if(Math.random()>=target/core){mob.noGold=true;blocked=true;}}}catch(e){}
try{return _k.apply(this,arguments);}finally{if(blocked&&mob)mob.noGold=prev;}};}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
setTimeout(init,1000);})();
/* 討伐獎勵:普通(原煉獄碎片×1)改惡搞幣×100,000 直接發放;顯示同步。
   其他難度戰利品不變;既有煉獄碎片庫存仍可兌換,不沒收。 */
(function(){
var COINS = 100000;
function isShardTier(){
try{
if (typeof INFERNO_TIERS === 'undefined' || typeof infernoDifficulty !== 'function') return false;
var tier = INFERNO_TIERS[infernoDifficulty()];
return !!(tier && tier.id === 'shard');
}catch(e){ return false; }
}
function fixRewardText(html){
if (typeof html !== 'string') return html;
return html
.split('<b>煉獄碎片 ×1</b>').join('<b>惡搞幣 ×100,000</b>')
.split('煉獄碎片 ×3 → 席琳結晶 ×1').join('惡搞幣 ×100,000（討伐完成直接發放）')
.split('戰利品可換成席琳結晶，向伊奧兌換遺骸。')
  .join('普通討伐獎勵為惡搞幣 ×100,000，直接發放；其他難度戰利品可換成席琳結晶，向伊奧兌換遺骸。');
}
function init(){
if (window.__afkInfernoCoinReward) return;
if (typeof window.infernoBonusChest !== 'function') return;
window.__afkInfernoCoinReward = true;

var origBonus = window.infernoBonusChest;
window.infernoBonusChest = function(){
try{
if (isShardTier() && typeof infernoActive === 'function' && infernoActive() &&
    typeof window.pandoraAdjustSharedDiamonds === 'function') {
var res = window.pandoraAdjustSharedDiamonds(COINS) || {};
if (res.ok) {
if (typeof logSys === 'function') {
var total = (typeof res.diamonds === 'number') ? res.diamonds.toLocaleString('en-US') : '?';
logSys('<span class="c-sherine">【普通】討伐完成，惡搞幣 ×100,000 已發放（目前 ' + total + ' 顆）。</span>');
}
if (typeof saveGame === 'function') saveGame();
if (typeof updateUI === 'function') updateUI();
return;
}
/* 惡搞幣入帳失敗(共用桶忙碌等):退回核心發碎片,獎勵不蒸發 */
if (typeof logSys === 'function') logSys('<span class="text-amber-300">惡搞幣入帳失敗，本次改發煉獄碎片 ×1。</span>');
}
}catch(e){ /* 攔截失敗走核心原路徑 */ }
return origBonus.apply(this, arguments);
};

if (typeof window.infernoOverviewHTML === 'function') {
var origOverview = window.infernoOverviewHTML;
window.infernoOverviewHTML = function(){ return fixRewardText(origOverview.apply(this, arguments)); };
}
if (typeof window.infernoShrineHTML === 'function') {
var origShrine = window.infernoShrineHTML;
window.infernoShrineHTML = function(){ return fixRewardText(origShrine.apply(this, arguments)); };
}
if (typeof window.infernoUpdateHUD === 'function') {
var origHud2 = window.infernoUpdateHUD;
window.infernoUpdateHUD = function(){
var ret = origHud2.apply(this, arguments);
try{
var bar = document.getElementById('inferno-hud');
if (bar && bar.title) bar.title = bar.title.split('討伐獎勵　煉獄碎片').join('討伐獎勵　惡搞幣 ×100,000');
}catch(e){}
return ret;
};
}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
setTimeout(init, 1000);
})();
