/* ============================================================================
* afk-arena.js — 競技場連戰：連續討伐 10 隻頭目（依玩家等級帶抽模板、逐輪強化），計時挑戰。
* 難度分級（依進入時玩家等級自動分級，獎勵隨級別提升，文字以本檔為準）：
*   青銅 Lv.1~49 ：頭目等級帶 Lv-12~+8、強度×1、逐輪+12%、通關 500 惡搞幣＋稱號「競技場王者」
*   白銀 Lv.50~69：頭目等級帶 Lv-8~+10、強度×1.5、逐輪+15%、通關 1,000 惡搞幣＋稱號「競技場王者」
*   黃金 Lv.70~89：頭目等級帶 Lv-5~+12、強度×2.2、逐輪+18%、通關 2,000 惡搞幣＋稱號「競技場王者」
*   王者 Lv.90+  ：頭目等級帶 Lv-2~+15、強度×3.2、逐輪+22%、通關 4,000 惡搞幣＋稱號「競技場霸主」
* 強度倍率套用頭目 HP 與傷害；另命中/AC 依級別 +3/-3 遞增。各級最佳通關時間分開記錄。
* 每級每日挑戰 1 次（全角色共用，存共用 localStorage 桶 afk_shared_daily_v1，換角色不重置）：
*   成功進場即記當日挑戰，未通關（死亡/離開）也算用掉、當日該級不可再進，避免故意不通關
*   反覆刷頭目掉落/經驗/遺物；進行中存檔可續戰同一場（不重複扣次）。每日重置，通關領獎同為共用。
*   傲慢之塔101~200新頭目不進競技場池（避免倍率疊加）。
* 入口：地圖區域列「🏟 競技場」。離開地圖即結束；陣亡強制回村、不可原地復活
*   （返生術/復活卷軸在競技場一律改走回村復活、不消耗），非進行中狀態競技場不出怪，
*   避免陣亡清掉進行中狀態後人留原圖、原地復活續刷 DB.maps 全頭目池。正常通關/離場不受影響。
* ========================================================================== */
(function () {
'use strict';
function enabled() { return true;} // 永久生效，不設開關

var ARENA_MAP = 'afk_arena';
var ROUNDS = 10;
var TIERS = [
{ name: '青銅', minLv: 1, bandLo: -12, bandHi: 8, mult: 1, roundStep: 0.12, reward: 500, title: '競技場王者' },
{ name: '白銀', minLv: 50, bandLo: -8, bandHi: 10, mult: 1.5, roundStep: 0.15, reward: 1000, title: '競技場王者' },
{ name: '黃金', minLv: 70, bandLo: -5, bandHi: 12, mult: 2.2, roundStep: 0.18, reward: 2000, title: '競技場王者' },
{ name: '王者', minLv: 90, bandLo: -2, bandHi: 15, mult: 3.2, roundStep: 0.22, reward: 4000, title: '競技場霸主' }
];
function tierForLevel(lv) {
var idx = 0;
TIERS.forEach(function (t, i) { if ((lv || 1) >= t.minLv) idx = i; });
return idx;
}
function runTier() {
var idx = player && player.afkArena && typeof player.afkArena.tier === 'number' ? player.afkArena.tier : tierForLevel(player && player.lv);
return TIERS[Math.max(0, Math.min(TIERS.length - 1, idx))];
}
function tierText(idx) {
idx = Math.max(0, Math.min(TIERS.length - 1, (typeof idx === 'number' && isFinite(idx)) ? idx : tierForLevel(player && player.lv)));
var t = TIERS[idx];
var next = TIERS[idx + 1];
return t.name + '級（強度×' + t.mult + '、逐輪+' + Math.round(t.roundStep * 100) + '%、通關惡搞幣 +' + t.reward.toLocaleString() + '＋稱號「' + t.title + '」；每級每日挑戰1次、全角色共用，進場即記次、未通關離場也算用掉，每日重置' + (next ? '；Lv.' + next.minLv + ' 升' + next.name + '級' : '；最高級別') + '）';
}
var bossPool = null;

function coins() {
try {
if (typeof pandoraGetSharedDiamonds === 'function') return pandoraGetSharedDiamonds() || 0;
var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
if (!raw) return 0;
var un = (typeof _saveUnwrap === 'function') ? _saveUnwrap(raw) : raw;
var txt = (un && typeof un === 'object') ? un.payload : un;
return (JSON.parse(txt) || {}).diamonds || 0;
} catch (e) { return 0; }
}
function addCoins(n) {
try {
if (typeof pandoraAdjustSharedDiamonds === 'function') {
var r = pandoraAdjustSharedDiamonds(n);
return !!(r && r.ok);
}
var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
var un = raw ? ((typeof _saveUnwrap === 'function') ? _saveUnwrap(raw) : raw) : null;
var txt = (un && typeof un === 'object') ? un.payload : un;
var st = txt ? JSON.parse(txt) : { diamonds: 0 };
st.diamonds = (st.diamonds || 0) + n;
if (st.diamonds < 0) return false;
if (typeof _lzSet !== 'function') return false;
return !!_lzSet('fb5_pandora_relic_market_v1', typeof _saveWrap === 'function' ? _saveWrap(JSON.stringify(st)) : JSON.stringify(st));
} catch (e) { return false; }
}

function dayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();}
// 跨角色共用每日桶（與世界王 afk-extras2、攻城 js/30 共用同一 key/格式）：競技場挑戰/領獎、
// 世界王、攻城冷卻都存這裡，8 角色輪替不能重置。舊角色欄位只作遷移來源與寫入失敗時的後備。
var SHARED_KEY = 'afk_shared_daily_v1';
function sharedRead() {
try {
var raw = (typeof _lzGet === 'function') ? _lzGet(SHARED_KEY) : localStorage.getItem(SHARED_KEY);
if (!raw) return {};
var o = JSON.parse(raw);
return (o && typeof o === 'object') ? o : {};
} catch (e) { return null; } // 桶損壞回 null：呼叫端 fail-closed，不退回角色欄位重開刷幣
}

// 雙分頁競態合併:寫入前重讀最新桶,三方合併(base=本次操作開始時讀到的桶,
// mine=我要寫的,cur=此刻最新)。我沒改的欄位用 cur(不洗掉另一分頁剛記的次/冷卻),
// 另一邊沒改的用 mine(含退回刪除);兩邊都改同一欄位取較嚴格值(次數/冷卻取大、
// 日期取較晚、我的退回遇上別人的新記次保留別人的)。單分頁行為與舊版相同。
function sharedClone(o) { try { return JSON.parse(JSON.stringify(o || {})); } catch (e) { return {}; } }
function sharedDayVal(v) { var m = String(v || '').match(/^(\d+)-(\d+)-(\d+)$/); return m ? (+m[1]) * 372 + (+m[2]) * 31 + (+m[3]) : null; }
function sharedEq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
function sharedMerge3(base, mine, cur) {
var out = {}, keys = {};
[base, mine, cur].forEach(function (o) { if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { keys[k] = 1; }); });
Object.keys(keys).forEach(function (k) {
var b = base ? base[k] : undefined, m = mine ? mine[k] : undefined, c = cur ? cur[k] : undefined;
if (sharedEq(m, b)) { if (c !== undefined) out[k] = c; return; }
if (sharedEq(c, b)) { if (m !== undefined) out[k] = m; return; }
if (m === undefined) { out[k] = c; return; }
if (c === undefined) { out[k] = m; return; }
if (m && c && typeof m === 'object' && typeof c === 'object' && !Array.isArray(m) && !Array.isArray(c)) { out[k] = sharedMerge3((b && typeof b === 'object') ? b : {}, m, c); return; }
if (typeof m === 'number' && typeof c === 'number') { out[k] = Math.max(m, c); return; }
var md = sharedDayVal(m), cd = sharedDayVal(c);
if (md !== null && cd !== null) { out[k] = md >= cd ? m : c; return; }
out[k] = c;
});
return out;
}
function sharedWrite(o, base) {
var cur = sharedRead();
if (cur === null) return false; // 桶損壞不覆寫,避免洗掉其他功能的紀錄
try {
var txt = JSON.stringify(sharedMerge3(base || {}, o, cur));
if (typeof _lzSet === 'function') return !!_lzSet(SHARED_KEY, txt);
localStorage.setItem(SHARED_KEY, txt); return true;
} catch (e) { return false; }
}
function sharedDayOf(field, tierIdx) {
var o = sharedRead();
if (o === null) return dayKey(); // 損壞視同今日已用（擋刷），修復桶後自動恢復
var bag = o[field];
return (bag && typeof bag === 'object') ? bag[tierIdx] : null;
}
function legacyDayOf(field, tierIdx) {
var bag = player && player[field];
return (bag && typeof bag === 'object') ? bag[tierIdx] : null;
}
function claimedToday(tierIdx) { return sharedDayOf('arenaRewardDay', tierIdx) === dayKey() || legacyDayOf('afkArenaRewardDay', tierIdx) === dayKey();}
function attemptedToday(tierIdx) { return sharedDayOf('arenaAttemptDay', tierIdx) === dayKey() || claimedToday(tierIdx);}
function markSharedDay(field, tierIdx, legacyField) {
var o = sharedRead();
if (o === null) return false;
var base = sharedClone(o);
if (!o[field] || typeof o[field] !== 'object') o[field] = {};
var prev = o[field][tierIdx];
o[field][tierIdx] = dayKey();
var back = sharedWrite(o, base) ? sharedRead() : null; // 寫後回讀驗記次真的落在桶上(雙分頁競態下被洗掉就擋下進場)
if (!back || !back[field] || back[field][tierIdx] !== dayKey()) { // 寫入失敗：角色欄位後備（至少本角色擋住），並回報失敗讓進場端擋下
if (player) { if (!player[legacyField] || typeof player[legacyField] !== 'object') player[legacyField] = {}; player[legacyField][tierIdx] = dayKey(); }
return false;
}
if (player) { if (!player[legacyField] || typeof player[legacyField] !== 'object') player[legacyField] = {}; player[legacyField][tierIdx] = dayKey(); }
return prev; // 成功回傳記次前的值（undefined/舊日期），進場失敗時據此退回；false=寫入失敗
}
function unmarkSharedDay(field, tierIdx, prev) {
if (prev === dayKey()) return; // 原本就是今日已記次（續戰），不退
var o = sharedRead(); if (o === null) return;
var base = sharedClone(o);
if (!o[field] || typeof o[field] !== 'object') o[field] = {};
if (prev === undefined || prev === null) delete o[field][tierIdx]; else o[field][tierIdx] = prev;
sharedWrite(o, base); // 合併寫入:退回只退自己的記次,不洗掉另一分頁同時記的其他欄位/記次
try { if (field === 'arenaAttemptDay' && player && player.afkArenaAttemptDay) delete player.afkArenaAttemptDay[tierIdx]; } catch (e) {}
}
function markClaimed(tierIdx) { markSharedDay('arenaRewardDay', tierIdx, 'afkArenaRewardDay'); }
// 通關獎勵入帳失敗時存待補發，下次進場（或通關結算）前重試；不顯示假成功。
// 冪等:先清 pending 並存檔成功才入帳——舊順序(先入帳後清+存檔)在入帳後、存檔前
// 當機/重整會讓 pending 復活重複補發。入帳失敗則還原 pending 並再存檔。
// 耐久備份:pending 另存獨立鍵 afk_pending_arena_v1（不經 saveGame）。建立當下 saveGame
// 若失敗（配額/blocked），player 內的 pending 重整即消失、但共用桶今日次數已記＝獎勵
// 永久遺失；備份還在就能在下次載入/進場補發。備份帶 slot，只補給建立它的那隻角色。
function pendingBackup() {
try { return (typeof window !== 'undefined' && window.__afkPendingStore) ? window.__afkPendingStore('afk_pending_arena_v1') : null; } catch (e) { return null; }
}
function backupPending(p) {
var st = pendingBackup();
if (!st || !p) return false;
if (!p.id) p.id = 'arena-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
try { if (typeof currentSlot !== 'undefined') p.slot = currentSlot; } catch (e) {}
return st.set(p);
}
function retryPendingReward() {
if (!player || !player.cls) return false;
var p = player.afkArenaPendingReward;
if (!p || !(p.amount > 0)) {
var st0 = pendingBackup(), bp = st0 ? st0.get() : null;
if (!bp || !(bp.amount > 0)) return true;
try { if (bp.slot != null && typeof currentSlot !== 'undefined' && +bp.slot !== +currentSlot) return true; } catch (e) {}
p = bp; player.afkArenaPendingReward = p; // 存檔失敗遺失的 pending 從耐久備份還原
}
player.afkArenaPendingReward = null;
if (typeof saveGame === 'function' && saveGame() !== true) { player.afkArenaPendingReward = p; return false; } // 備份未清，下次還能補
var st = pendingBackup(); if (st) st.clear();
if (!addCoins(p.amount)) {
player.afkArenaPendingReward = p;
backupPending(p);
if (typeof saveGame === 'function') saveGame();
return false;
}
logSys('<span class="text-yellow-300 font-bold">🏟 競技場通關獎勵補發成功：惡搞幣 +' + p.amount.toLocaleString() + '。</span>');
return true;
}
function buildPool() {
if (bossPool) return bossPool;
bossPool = [];
try {
Object.keys(DB.mobs).forEach(function (id) {
var m = DB.mobs[id];
if (!m ||!m.boss ||!m.n || (m.hp || 0) <= 0 || (m.exp || 0) <= 0) return;
if (m.trollPlayer || m.siegeEnemy || m.pledgeEnemy || m.transformTo) return;
if (/^【傲慢\d+~\d+】/.test(m.n)) return; // 傲慢之塔101~200新頭目經驗/金幣已放大，不進競技場池避免再疊競技場倍率
if (['建築', '寶箱', '玩家', '血盟'].indexOf(m.race) >= 0) return;
bossPool.push(m);
});
} catch (e) {}
return bossPool;
}
function pickBoss(round) {
var pool = buildPool();
if (!pool.length) return null;
var lv = (player && player.lv) || 1;
var tier = runTier();
var band = pool.filter(function (m) { return m.lv >= lv + tier.bandLo && m.lv <= lv + tier.bandHi;});
if (!band.length) band = pool.slice().sort(function (a, b) { return Math.abs(a.lv - lv) - Math.abs(b.lv - lv);}).slice(0, 12);
return band[Math.floor(Math.random() * band.length)];
}
function makeArenaMob(round) {
var base = pickBoss(round);
if (!base) return null;
var mob = Object.assign({}, base);
mob._afkOrigName = base.n;
mob.n = '' + base.n;
mob._afkArena = round;
var tier = runTier();
var tierIdx = TIERS.indexOf(tier);
mob._afkArenaTier = tierIdx;
var mult = tier.mult * (1 + (round - 1) * tier.roundStep);
mob.hp = Math.max(1, Math.floor(base.hp * mult));
mob.curHp = mob.hp;
if (Array.isArray(base.dmg)) mob.dmg = [Math.max(1, Math.floor(base.dmg[0] * mult)), Math.max(1, Math.floor(base.dmg[1] * mult))];
if (base.db) mob.db = Math.floor(base.db * mult);
mob.hit = (base.hit || 0) + tierIdx * 3;
mob.ac = (base.ac || 0) - tierIdx * 3;
mob.beh = '主動';
mob._dead = false;
if (typeof uid === 'function') mob.uid = uid();
if (typeof newMobStatus === 'function') mob.st = newMobStatus();
mob._bornMs = Date.now();
mob._born = mob._born || 1;
mob._magCd = {};
return mob;
}
function atArenaMap() {
return!!(enabled() && typeof mapState!== 'undefined' && mapState && mapState.current === ARENA_MAP);
}
function inArena() {
return!!(atArenaMap() && player && player.afkArena);
}
// 陣亡/殘留競技場圖時強制回村：死亡走核心 revive()（依職業回家鄉村莊、清狀態、存檔），
// 不走原地復活；revive 不可用或切圖失敗才退回席琳村。呼叫前先 endRun 結算挑戰。
function forceReturnTown() {
// 離線/背景補跑(ff)期間不即時 revive：保持死亡狀態讓結算撞死即停、落點送回村莊；
// 此時競技場已結算、非進行中不出怪，不會續刷。ff 結束後定時收口/回村鈕照常處理。
if (typeof state !== 'undefined' && state && state.ff) return;
try {
var b1 = document.getElementById('btn-revive'); if (b1) b1.classList.add('hidden');
var b2 = document.getElementById('btn-revive-inplace'); if (b2) b2.classList.add('hidden');
} catch (e) {}
try {
if (player && player.dead && typeof revive === 'function') revive();
} catch (e) {}
if (atArenaMap()) {
try {
if (player) player.dead = false;
if (typeof setMapSelectors === 'function') setMapSelectors('town_sherine');
if (typeof changeMap === 'function') changeMap(true);
} catch (e) {}
}
}
// 競技場內死亡的統一收口：先結算挑戰（陣亡、次數已用掉），再強制回村，不留原地復活續刷的窗口。
function arenaDeathReturn() {
if (!player || !atArenaMap()) return;
if (player.afkArena) endRun('陣亡', false);
forceReturnTown();
}
function elapsed() { return player.afkArena? Math.floor((Date.now() - player.afkArena.startTs) / 1000): 0;}
function fmtTime(s) { return Math.floor(s / 60) + ' 分 ' + (s % 60) + ' 秒';}

function endRun(reason, won) {
if (!player ||!player.afkArena) return;
var t = elapsed();
var tier = runTier();
var tierIdx = TIERS.indexOf(tier);
player.afkArena = null;
if (won) {
retryPendingReward();
var rewardOk = false, rewardAlready = claimedToday(tierIdx);
if (!rewardAlready) {
rewardOk = addCoins(tier.reward);
markClaimed(tierIdx); // 不論入帳成敗都記今日已通關（擋當日重刷）；失敗改存待補發、不遺失
if (!rewardOk) { // 舊 pending 還沒補掉時累加,不可覆蓋遺失
var _oldP = player.afkArenaPendingReward;
if (_oldP && _oldP.amount > 0) _oldP.amount += tier.reward;
else player.afkArenaPendingReward = { tier: tierIdx, amount: tier.reward, day: dayKey() };
backupPending(player.afkArenaPendingReward); // 同步寫耐久備份:下方 saveGame 就算失敗,pending 也不遺失（次數已記在共用桶）
}
}
player.afkArenaTitle = true;
if (tierIdx > (player.afkArenaTitleTier || 0)) player.afkArenaTitleTier = tierIdx;
if (!player.afkArenaBest || t < player.afkArenaBest) player.afkArenaBest = t;
if (!player.afkArenaBestByTier) player.afkArenaBestByTier = {};
if (!player.afkArenaBestByTier[tierIdx] || t < player.afkArenaBestByTier[tierIdx]) player.afkArenaBestByTier[tierIdx] = t;
if (rewardAlready) logSys('<span class="text-yellow-300 font-bold">🏟 競技場' + tier.name + '級 10 連戰全通關！用時 ' + fmtTime(t) + '，今日該級通關獎勵已領取（每日重置），獲得稱號「' + tier.title + '」！</span>');
else if (rewardOk) logSys('<span class="text-yellow-300 font-bold">🏟 競技場' + tier.name + '級 10 連戰全通關！用時 ' + fmtTime(t) + '，惡搞幣 +' + tier.reward.toLocaleString() + '，獲得稱號「' + tier.title + '」！今日該級已通關，明日重置後可再挑戰。</span>');
else logSys('<span class="text-red-400 font-bold">🏟 競技場' + tier.name + '級 10 連戰全通關！用時 ' + fmtTime(t) + '，但惡搞幣 +' + tier.reward.toLocaleString() + ' 入帳失敗，已記錄待補發（下次進場自動重試），獲得稱號「' + tier.title + '」。</span>');
} else {
logSys('<span class="text-amber-300 font-bold">🏟 競技場' + tier.name + '級挑戰結束（' + reason + '），用時 ' + fmtTime(t) + '。今日該級挑戰次數已用掉（全角色共用），每日重置後可再挑戰。' + (reason === '陣亡' ? '競技場陣亡強制回村、不可原地復活續刷。' : '') + '</span>');
}
if (typeof saveGame === 'function') saveGame();
ensureTitle();
}
function respawnAll() {
if (typeof mapState!== 'undefined' && mapState.mobs && typeof spawnMob === 'function') {
for (var i = 0; i < mapState.mobs.length; i++) spawnMob(i);
}
}

function enterArena() {
if (!enabled() ||!player ||!player.cls || player.dead) return;
retryPendingReward();
var resuming = !!player.afkArena;
var attemptPrev = dayKey(); // 預設今日已記次（續戰不重扣）；新記次時改存記次前的值，進場失敗據此退回
if (!player.afkArena) {
var tierIdx = tierForLevel(player.lv);
if (attemptedToday(tierIdx)) { logSys('<span class="text-amber-300 font-bold">🏟 競技場' + TIERS[tierIdx].name + '級今日挑戰次數已用掉（全角色共用、進場即記次，未通關也算），當日該級不可再進，每日重置後再來。</span>'); return;}
attemptPrev = markSharedDay('arenaAttemptDay', tierIdx, 'afkArenaAttemptDay'); // 進場即記次：故意不通關離場也不能重刷
if (attemptPrev === false) { logSys('<span class="text-red-400 font-bold">🏟 競技場共用挑戰紀錄寫入失敗，為防重刷暫不開放進場，請稍後再試。</span>'); return;}
player.afkArena = { round: 1, kills: 0, startTs: Date.now(), tier: tierIdx };
} else {
// 舊存檔 afkArena 可能無 tier/round/kills/startTs：先補齊再進場，避免地圖已切卻誤報「進入失敗」
if (typeof player.afkArena.tier !== 'number' || !isFinite(player.afkArena.tier)) player.afkArena.tier = tierForLevel(player.lv);
player.afkArena.tier = Math.max(0, Math.min(TIERS.length - 1, player.afkArena.tier));
if (!(player.afkArena.round >= 1)) player.afkArena.round = 1;
if (!(player.afkArena.kills >= 0)) player.afkArena.kills = 0;
if (!player.afkArena.startTs) player.afkArena.startTs = Date.now();
if (typeof mapState !== 'undefined' && mapState.current === ARENA_MAP) player.afkArena._entered = true;
if (!attemptedToday(player.afkArena.tier)) { // 舊存檔/跨日續戰：補記今日挑戰，離場後不可再進重刷
attemptPrev = markSharedDay('arenaAttemptDay', player.afkArena.tier, 'afkArenaAttemptDay');
if (attemptPrev === false) { logSys('<span class="text-red-400 font-bold">🏟 競技場共用挑戰紀錄寫入失敗，為防重刷暫不開放進場，請稍後再試。</span>'); return;}
}
}
try {
if (typeof setMapSelectors === 'function') setMapSelectors(ARENA_MAP);
if (typeof changeMap === 'function') changeMap(true);
if (typeof mapState === 'undefined' || mapState.current !== ARENA_MAP) {
if (!resuming) player.afkArena = null; // 地圖沒切過去就不留進行中殘局（續戰存檔保留）
unmarkSharedDay('arenaAttemptDay', resuming ? player.afkArena.tier : tierIdx, attemptPrev); // 根本沒進場成功不扣次數
logSys('<span class="text-red-400">進入競技場失敗，今日挑戰次數未扣除。</span>');
return;
}
player.afkArena._entered = true;
respawnAll();
logSys('<span class="text-amber-300 font-bold">🏟 競技場開戰！' + tierText(player.afkArena.tier) + '，今日挑戰次數已記（全角色共用、未通關離場也算用掉），陣亡強制回村、不可原地復活，連續討伐 ' + ROUNDS + ' 隻頭目，第 ' + (player.afkArena.round || 1) + ' 隻登場。</span>');
if (typeof saveGame === 'function') saveGame();
} catch (e) {
try { unmarkSharedDay('arenaAttemptDay', player.afkArena ? player.afkArena.tier : tierForLevel(player.lv), attemptPrev); if (!resuming) player.afkArena = null; } catch (e2) {}
logSys('<span class="text-red-400">進入競技場失敗，今日挑戰次數未扣除。</span>');
}
}
// 手動進場是共用桶 RMW（記今日次數）：blocked 分頁（另一分頁結算中）一律擋下，
// 不用舊狀態改共用桶；正常分頁走 Web Locks 包住整個記次+進場，雙分頁同時按進場
// 只會一邊先記次、另一邊進鎖後重讀到今日已用而被擋。不支援 locks 時 fallback 現行。
window.__afkArenaEnter = function () {
if (typeof window !== 'undefined' && window.__afkBlockedHere && window.__afkBlockedHere()) {
logSys('<span class="text-amber-300 font-bold">🏟 另一分頁正在結算這隻角色，本分頁暫停操作（避免共用紀錄互相覆寫）；請關閉本分頁，等結算完成後重新載入再玩。</span>');
return;
}
if (typeof window !== 'undefined' && window.__afkWithWebLock) return window.__afkWithWebLock(SHARED_KEY, enterArena);
return enterArena();
};
window.__afkArenaState = function () { return player? player.afkArena: null;};
window.__afkArenaTiers = TIERS;

function ensureTitle() {
try {
if (!player ||!player.afkArenaTitle) return;
var nameRow = document.getElementById('afk-oh-name');
if (!nameRow) return;
var el = document.getElementById('afk-arena-title');
if (!el) {
el = document.createElement('span');
el.id = 'afk-arena-title';
el.style.cssText = 'line-height:1.15;color:#f59e0b;font-size:8px;font-weight:900;letter-spacing:0;white-space:nowrap';
nameRow.insertBefore(el, nameRow.firstChild);
}
el.textContent = TIERS[Math.max(0, Math.min(TIERS.length - 1, player.afkArenaTitleTier || 0))].title;
} catch (e) {}
}

function addEntrance() {
try {
if (typeof SPECIAL_AREA_BG!== 'undefined') SPECIAL_AREA_BG[ARENA_MAP] = 'assets/area/1920x1080/決鬥競技場.jpg';   // 🏟 競技場背景借決鬥競技場圖
if (typeof DB!== 'undefined' && DB.maps &&!DB.maps[ARENA_MAP]) {
DB.maps[ARENA_MAP] = buildPool().map(function (m) { return Object.keys(DB.mobs).find(function (id) { return DB.mobs[id] === m;});}).filter(Boolean);
}
if (typeof MAP_CATEGORIES!== 'undefined' && Array.isArray(MAP_CATEGORIES.special) &&
!MAP_CATEGORIES.special.some(function (m) { return m.v === ARENA_MAP;})) {
MAP_CATEGORIES.special.push({ v: ARENA_MAP, t: '🏟 競技場', c: '#f59e0b'});
}
if (typeof MAP_REGIONS!== 'undefined' &&!MAP_REGIONS.some(function (r) { return r.key === 'afk_arena_region';})) {
MAP_REGIONS.push({ key: 'afk_arena_region', label: '競技場', maps: [{ v: ARENA_MAP, t: '🏟 競技場'}]});
}
} catch (e) {}
}

function init() {
addEntrance();
setInterval(ensureTitle, 1500);
setInterval(function () { try { retryPendingReward(); } catch (e) {} }, 10000); // 待補發（含耐久備份還原）定時重試，不必等下次進場
if (typeof window.spawnMob === 'function' &&!window.spawnMob.__afkArena) {
var origSpawn = window.spawnMob;
window.spawnMob = function (idx) {
// 競技場圖一律不走核心出怪：DB.maps[afk_arena] 是全頭目池，進行中只出本輪頭目、
// 非進行中（陣亡已結算/殘留原圖/舊存檔）完全不出怪，杜絕原地復活續刷全頭目池。
if (atArenaMap()) {
try {
if (mapState.mobs) {
mapState.mobs[idx] = (inArena() && idx === 1) ? makeArenaMob(player.afkArena.round || 1) : null;
if (typeof renderMobs === 'function') renderMobs();
}
} catch (e) {}
return;
}
return origSpawn.apply(this, arguments);
};
window.spawnMob.__afkArena = true;
}
if (typeof window.killMob === 'function' &&!window.killMob.__afkArena) {
var origKill = window.killMob;
window.killMob = function (idx) {
var mob = null, wasDead = true;
try { mob = mapState.mobs[idx]; wasDead =!mob ||!!mob._dead;} catch (e) {}
var isArenaMob =!!(mob && mob._afkArena &&!wasDead);
if (mob && mob._afkOrigName) mob.n = mob._afkOrigName;
var r = origKill.apply(this, arguments);
try {
if (inArena() && isArenaMob && mob._dead && !mob._infernoReviveAt) { // 不死首次死亡（待復活）不計輪次，真死亡才計
player.afkArena.kills++;
if (player.afkArena.kills >= ROUNDS) {
endRun('全通關', true);
try {
if (typeof setMapSelectors === 'function') setMapSelectors('town_sherine');
if (typeof changeMap === 'function') changeMap(true);
} catch (e) {}
} else {
player.afkArena.round = player.afkArena.kills + 1;
logSys('<span class="text-slate-300">🏟 競技場' + runTier().name + '級進度 ' + player.afkArena.kills + '/' + ROUNDS + '（用時 ' + fmtTime(elapsed()) + '），下一隻頭目登場。</span>');
respawnAll();
}
if (typeof saveGame === 'function') saveGame();
}
} catch (e) {}
return r;
};
window.killMob.__afkArena = true;
}
if (typeof window.changeMap === 'function' &&!window.changeMap.__afkArena) {
var origChange = window.changeMap;
window.changeMap = function () {
try {
var sel = document.getElementById('map-select');
if (enabled() && sel && sel.value === ARENA_MAP &&!(player && player.afkArena)) {
window.__afkArenaEnter();
return;
}
} catch (e) {}
var r = origChange.apply(this, arguments);
try {
if (enabled() && player && player.afkArena && player.afkArena._entered && typeof mapState!== 'undefined' && mapState.current!== ARENA_MAP) {
endRun('離開競技場', false);
}
} catch (e) {}
return r;
};
window.changeMap.__afkArena = true;
}
if (typeof window.killPlayer === 'function' &&!window.killPlayer.__afkArena) {
var origKillPlayer = window.killPlayer;
window.killPlayer = function () {
var r = origKillPlayer.apply(this, arguments);
try { if (player && player.dead && atArenaMap()) arenaDeathReturn(); } catch (e) {}
return r;
};
window.killPlayer.__afkArena = true;
}
if (typeof window.reviveInPlace === 'function' &&!window.reviveInPlace.__afkArena) {
var origReviveInPlace = window.reviveInPlace;
window.reviveInPlace = function () {
// 競技場禁原地復活（返生術/復活卷軸都不消耗）：陣亡一律結算挑戰並強制回村復活。
if (player && player.dead && atArenaMap()) {
logSys('<span class="text-amber-300 font-bold">🏟 競技場不可原地復活，強制回村復活（返生術/復活卷軸未消耗）。</span>');
arenaDeathReturn();
return;
}
return origReviveInPlace.apply(this, arguments);
};
window.reviveInPlace.__afkArena = true;
}
if (typeof window.updateReviveInPlaceBtn === 'function' &&!window.updateReviveInPlaceBtn.__afkArena) {
var origUpdateReviveBtn = window.updateReviveInPlaceBtn;
window.updateReviveInPlaceBtn = function () {
if (atArenaMap()) {
try { var b = document.getElementById('btn-revive-inplace'); if (b) b.classList.add('hidden'); } catch (e) {}
return;
}
return origUpdateReviveBtn.apply(this, arguments);
};
window.updateReviveInPlaceBtn.__afkArena = true;
}
setInterval(function () {
try {
// 後備收口：死亡未經 killPlayer、或非進行中卻殘留在競技場圖（舊存檔/切圖失敗），一律強制回村。
if (enabled() && player && player.cls && atArenaMap() && (player.dead || !player.afkArena)) {
if (player.dead) arenaDeathReturn();
else forceReturnTown();
}
} catch (e) {}
}, 1000);
console.log('[AFK-arena] hooks OK — 競技場連戰，入口地圖區域列。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
