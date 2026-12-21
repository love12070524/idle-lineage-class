/* afk-extras2.js - 小百科補充/背包篩選/每日世界王討伐/惡搞幣商店/轉生被動/寵物傭兵強化/紀錄（永久） */
(function () {
'use strict';
var TAG = '[AFK-extras2]';
// 🛡️ 存檔/共用桶數值一律轉型夾限再拼 innerHTML：字串原樣輸出即 XSS
//    （String.prototype.toLocaleString 會原樣回傳字串，擋不住）。
function num(v, max) { var n = Number(v); if (!isFinite(n) || n < 0) n = 0; return Math.min(Math.floor(n), max || 1e15); }
function coins() {
try {
if (typeof pandoraGetSharedDiamonds === 'function') return num(pandoraGetSharedDiamonds());
var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
var st = raw ? JSON.parse((typeof _saveUnwrap === 'function' ? (_saveUnwrap(raw).payload || '{}') : raw)) : { diamonds: 0 };
return num(st && st.diamonds);
} catch (e) { return 0; }
}
function addCoins(n) {
try {
if (typeof pandoraAdjustSharedDiamonds === 'function') {
var r = pandoraAdjustSharedDiamonds(n);
return !!(r && r.ok);
}
var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
var st = raw ? JSON.parse((typeof _saveUnwrap === 'function' ? (_saveUnwrap(raw).payload || '{}') : raw)) : { diamonds: 0 };
st.diamonds = (st.diamonds || 0) + n;
if (st.diamonds < 0) return false;
if (typeof _lzSet !== 'function') return false;
return !!_lzSet('fb5_pandora_relic_market_v1', typeof _saveWrap === 'function' ? _saveWrap(JSON.stringify(st)) : JSON.stringify(st));
} catch (e) { return false; }
}
// 世界王獎勵入帳失敗的待補發（含遺物卷軸一併補），定時/開面板/再挑戰時重試。
// 冪等:卷軸先入背包、清 pending、存檔成功(卷軸+清除同一次存檔原子落盤)才入帳惡搞幣——
// 舊順序在入帳後、存檔前當機/重整會讓 pending 復活,幣與卷軸一起重複補發。
// 入帳失敗還原 pending(scroll 已給的不重給,scrolls 計數)並再存檔。
// 耐久備份:pending 另存獨立鍵 afk_pending_worldboss_v1（不經 saveGame）。建立當下
// saveGame 若失敗（配額/blocked），player 內的 pending 重整即消失、但共用桶今日次數
// 已記＝獎勵永久遺失；備份還在就能補發。備份帶 slot，只補給建立它的那隻角色。
function pendingBackup() {
try { return (typeof window !== 'undefined' && window.__afkPendingStore) ? window.__afkPendingStore('afk_pending_worldboss_v1') : null; } catch (e) { return null; }
}
function backupPending(p) {
var st = pendingBackup();
if (!st || !p) return false;
if (!p.id) p.id = 'wboss-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
try { if (typeof currentSlot !== 'undefined') p.slot = currentSlot; } catch (e) {}
return st.set(p);
}
function retryWorldBossReward() {
try {
if (typeof player === 'undefined' || !player || !player.cls) return false;
var p = player.afkWorldBossPending;
if (!p || !(p.reward > 0)) {
var st0 = pendingBackup(), bp = st0 ? st0.get() : null;
if (!bp || !(bp.reward > 0)) return true;
try { if (bp.slot != null && typeof currentSlot !== 'undefined' && +bp.slot !== +currentSlot) return true; } catch (e) {}
p = bp; player.afkWorldBossPending = p; // 存檔失敗遺失的 pending 從耐久備份還原
}
var scrolls = (typeof p.scrolls === 'number') ? p.scrolls : (p.scrollDone ? 0 : 1);
var ids = ['scroll_relic_weapon', 'scroll_relic_armor', 'scroll_relic_acc'];
if (typeof gainItem === 'function') for (var i = 0; i < scrolls; i++) gainItem(ids[Math.floor(Math.random() * 3)], 1);
p.scrolls = 0; delete p.scrollDone;
player.afkWorldBossPending = null;
if (typeof saveGame === 'function' && saveGame() !== true) { player.afkWorldBossPending = p; return false; } // 備份未清（scrolls 原值還在），下次還能補
var st = pendingBackup(); if (st) st.clear();
if (!addCoins(p.reward)) {
player.afkWorldBossPending = p;
backupPending(p);
if (typeof saveGame === 'function') saveGame();
return false;
}
if (typeof logSys === 'function') logSys('<span class="text-amber-300 font-bold">討伐世界王獎勵補發成功！惡搞幣 +' + p.reward.toLocaleString() + '（目前 ' + coins().toLocaleString() + '）' + (scrolls ? '＋遺物卷軸 ×' + scrolls : '') + '</span>');
return true;
} catch (e) { return false; }
}
function weekKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
// 跨角色共用每日桶（與競技場 afk-arena、攻城 js/30 共用同一 key/格式）：世界王每日次數存這裡，
// 8 角色輪領不能重置（惡搞幣本來就是共用桶，次數也必須共用）。舊 player.afkWeeklyBoss 只作遷移/後備。
var SHARED_KEY = 'afk_shared_daily_v1';
function sharedRead() {
try {
var raw = (typeof _lzGet === 'function') ? _lzGet(SHARED_KEY) : localStorage.getItem(SHARED_KEY);
if (!raw) return {};
var o = JSON.parse(raw);
return (o && typeof o === 'object') ? o : {};
} catch (e) { return null; } // 桶損壞回 null：fail-closed 視同今日已挑戰，不退回角色欄位重開輪領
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
function worldBossDoneToday() {
var o = sharedRead();
if (o === null) return true;
return o.worldBossDay === weekKey() || !!(typeof player !== 'undefined' && player && player.afkWeeklyBoss === weekKey());
}
function markWorldBossToday() { // 成功回傳記次前的值（供生成失敗退回）；false=寫入失敗
var o = sharedRead();
if (o === null) return false;
var base = sharedClone(o);
var prev = o.worldBossDay;
o.worldBossDay = weekKey();
var back = sharedWrite(o, base) ? sharedRead() : null; // 寫後回讀驗記次真的落在桶上(雙分頁競態下被洗掉就擋下挑戰)
if (!back || back.worldBossDay !== weekKey()) { if (typeof player !== 'undefined' && player) player.afkWeeklyBoss = weekKey(); return false; }
if (typeof player !== 'undefined' && player) player.afkWeeklyBoss = weekKey();
return prev;
}
function unmarkWorldBoss(prev) {
if (prev === weekKey()) return;
var o = sharedRead(); if (o === null) return;
var base = sharedClone(o);
if (prev === undefined || prev === null) delete o.worldBossDay; else o.worldBossDay = prev;
sharedWrite(o, base); // 合併寫入:退回只退自己的記次,不洗掉另一分頁同時記的其他欄位/記次
try { if (typeof player !== 'undefined' && player && player.afkWeeklyBoss === weekKey()) delete player.afkWeeklyBoss; } catch (e) {}
}
var SHOP = [
{ id: 'scroll_relic_weapon', price: 50000 },
{ id: 'scroll_relic_armor', price: 30000 },
{ id: 'scroll_relic_acc', price: 30000 },
{ id: 'gem_ruby_1', price: 20000 },
{ id: 'gem_sapphire_1', price: 20000 },
{ id: 'gem_emerald_1', price: 20000 },
{ id: 'gem_topaz_1', price: 20000 },
{ id: 'panacea_str', price: 100000 },
{ id: 'panacea_dex', price: 100000 },
{ id: 'panacea_con', price: 100000 },
{ id: 'panacea_int', price: 100000 },
{ id: 'panacea_wis', price: 100000 },
{ id: 'panacea_cha', price: 100000 }
];
function shopHTML() {
var h = '<div style="padding:1em;line-height:1.8"><h3>惡搞幣商店</h3><p>目前惡搞幣：<b>' + coins().toLocaleString() + '</b></p>';
SHOP.forEach(function (s, i) {
var d = DB.items[s.id];
h += '<button type="button" class="btn" style="display:block;width:100%;margin:.3em 0;text-align:left" onclick="window.__afkCoinShop(' + i + ')">' + (d ? d.n : s.id) + ' - ' + s.price.toLocaleString() + ' 惡搞幣</button>';
});
return h + '</div>';
}
function coinShopBuy(i) {
var s = SHOP[i]; if (!s) return;
if (coins() < s.price) { if (typeof logSys === 'function') logSys('<span class="text-red-400">惡搞幣不足。</span>'); return; }
if (!addCoins(-s.price)) return;
if (typeof gainItem === 'function') gainItem(s.id, 1);
if (typeof logSys === 'function') logSys('<span class="text-cyan-300">購買 ' + (DB.items[s.id] ? DB.items[s.id].n : s.id) + '，剩餘惡搞幣 ' + coins().toLocaleString() + '</span>');
var el = document.getElementById('interaction-content'); if (el) el.innerHTML = shopHTML();
if (typeof saveGame === 'function') saveGame();
}
// 手動購買是惡搞幣桶 RMW：blocked 分頁擋下；正常走 Web Locks 包住扣幣+入包，
// 不支援 locks 時 fallback 現行（pandora stamp 鎖仍在）。
window.__afkCoinShop = function (i) {
if (window.__afkBlockedHere && window.__afkBlockedHere()) {
if (typeof logSys === 'function') logSys('<span class="text-amber-300 font-bold">另一分頁正在結算這隻角色，本分頁暫停操作；請關閉本分頁，等結算完成後重新載入再玩。</span>');
return;
}
if (window.__afkWithWebLock) return window.__afkWithWebLock('fb5_pandora_relic_market_v1', function () { coinShopBuy(i); });
return coinShopBuy(i);
};
function recordsHTML() {
var p = (typeof player !== 'undefined' && player) ? player : {};
return '<div style="padding:1em;line-height:2"><h3>本機紀錄</h3>' +
'<p>試煉塔最高層：' + num(p.afkTowerBest) + '</p>' +
'<p>菁英討伐：' + num(p.afkEliteKills) + '</p>' +
'<p>惡搞幣：' + coins().toLocaleString() + '</p>' +
'<p>轉生次數：' + num(p.rebirth, 10) + ' / 10</p>' +
'<p>寵物強化 Lv.' + num(p.afkPetEnh, 20) + '／傭兵強化 Lv.' + num(p.afkAllyEnh, 20) + '</p></div>';
}
function petHTML() {
var p = player || {};
var petLv = num(p.afkPetEnh, 20), allyLv = num(p.afkAllyEnh, 20);
var pc = 50000 * (petLv + 1), ac = 50000 * (allyLv + 1);
return '<div style="padding:1em;line-height:1.9"><h3>寵物／傭兵強化</h3>' +
'<p>寵物強化 Lv.' + petLv + '（每級傷害/命中 +1，上限 20）</p>' +
'<button type="button" class="btn" onclick="window.__afkPetEnh(1)">強化寵物（' + pc.toLocaleString() + ' 金幣）</button>' +
'<p>傭兵強化 Lv.' + allyLv + '（每級傷害/命中 +1，上限 20）</p>' +
'<button type="button" class="btn" onclick="window.__afkPetEnh(2)">強化傭兵（' + ac.toLocaleString() + ' 金幣）</button></div>';
}
window.__afkPetEnh = function (kind) {
if (!player) return;
var key = kind === 1 ? 'afkPetEnh' : 'afkAllyEnh';
var lv = num(player[key], 20);
if (lv >= 20) { if (typeof logSys === 'function') logSys('<span class="text-red-400">已達強化上限 20。</span>'); return; }
var cost = 50000 * (lv + 1);
if ((player.gold || 0) < cost) { if (typeof logSys === 'function') logSys('<span class="text-red-400">金幣不足。</span>'); return; }
player.gold -= cost; player[key] = lv + 1;
if (typeof logSys === 'function') logSys('<span class="text-amber-300">' + (kind === 1 ? '寵物' : '傭兵') + '強化成功 Lv.' + player[key] + '</span>');
var el = document.getElementById('interaction-content'); if (el) el.innerHTML = petHTML();
if (typeof calcStats === 'function') calcStats();
if (typeof saveGame === 'function') saveGame();
if (typeof updateUI === 'function') updateUI();
};
function bossHTML() {
retryWorldBossReward();
var done = worldBossDoneToday();
return '<div style="padding:1em;line-height:1.9"><h3>每日世界王討伐</h3>' +
'<p>每日可挑戰一次強化頭目（全角色共用每日 1 次，換角色不重置；世界王成功生成才計算今日次數，生成失敗不扣次數），勝利獎勵惡搞幣 150,000～300,000（依當日世界王種類）＋遺物卷軸隨機一張，每日更新種類與獎勵、每日重置挑戰次數。</p>' +
(done ? '<p class="text-slate-400">今日已挑戰（全角色共用），明天再來。</p>' :
'<button type="button" class="btn" onclick="window.__afkWeeklyBoss()">挑戰世界王</button>') + '</div>';
}
function weeklyBossChallenge() {
var markPrev = weekKey();
try {
if (!player || worldBossDoneToday()) { if (player && typeof logSys === 'function') logSys('<span class="text-amber-300 font-bold">每日世界王今日已挑戰（全角色共用），明天再來。</span>'); return; }
retryWorldBossReward();
markPrev = markWorldBossToday(); // 先記共用次數再生成：生成成功才保留，失敗退回（見 fail）
if (markPrev === false) { if (typeof logSys === 'function') logSys('<span class="text-red-400 font-bold">世界王共用挑戰紀錄寫入失敗，為防輪領暫不開放挑戰，請稍後再試。</span>'); return; }
var fail = function () { unmarkWorldBoss(markPrev); if (typeof logSys === 'function') logSys('<span class="text-red-400">世界王生成失敗，今日次數未扣除，可再試一次。</span>'); };
// 先正確切到新兵修練場（changeMap 只吃 force 布林、目標讀選單，舊寫法 changeMap('training')
// 等於 force='training'、根本沒換圖，600ms 後還會覆寫當前地圖的怪）；生怪成功才扣今日次數。
if (typeof setMapSelectors === 'function') setMapSelectors('training');
if (typeof changeMap === 'function') changeMap(true);
if (typeof mapState === 'undefined' || mapState.current !== 'training' || !mapState.mobs || typeof spawnMob !== 'function') { fail(); return;}
for (var i = 0; i < mapState.mobs.length; i++) spawnMob(i);
var mob = mapState.mobs[0];
if (!mob || mob._dead || !(mob.curHp > 0)) { fail(); return;}
var variants = ['惡搞魔龍','煉獄炎魔','深淵海妖','亡靈君王','雷霆巨獸','暗影刺客','冰霜女王']; var vi = new Date().getDate() % variants.length; mob.n = '世界王・' + variants[vi]; mob._afkBossReward = 150000 + vi * 25000; mob._afkWeeklyBoss = true; mob.boss = true;
mob.hp = mob.mhp = mob.curHp = Math.floor((mob.mhp || mob.hp || mob.curHp || 1000) * 20);
if (Array.isArray(mob.dmg)) mob.dmg = [Math.max(1, Math.floor(mob.dmg[0] * 2)), Math.max(1, Math.floor(mob.dmg[1] * 2))];
else if (mob.dmg) mob.dmg = Math.floor(mob.dmg * 2);
if (typeof renderMobs === 'function') renderMobs();
// 生怪成功：共用次數已於生成前記下並保留（失敗已由 fail 退回）；player 欄位為鏡像後備
if (typeof logSys === 'function') logSys('<span class="text-red-400 font-bold">每日世界王討伐出現了！</span>');
if (typeof saveGame === 'function') saveGame();
} catch (e) { unmarkWorldBoss(markPrev); if (typeof logSys === 'function') logSys('<span class="text-red-400">世界王生成失敗，今日次數未扣除，可再試一次。</span>');}
}
// 手動挑戰是共用桶 RMW（記今日次數）：blocked 分頁擋下；正常走 Web Locks 包住
// 記次+生成，雙分頁同時按只會一邊記到次、另一邊進鎖後重讀到今日已挑戰而被擋。
// 不支援 locks 時 fallback 現行（三方合併+回讀驗證仍在）。
window.__afkWeeklyBoss = function () {
if (window.__afkBlockedHere && window.__afkBlockedHere()) {
if (typeof logSys === 'function') logSys('<span class="text-amber-300 font-bold">另一分頁正在結算這隻角色，本分頁暫停操作；請關閉本分頁，等結算完成後重新載入再玩。</span>');
return;
}
if (window.__afkWithWebLock) return window.__afkWithWebLock(SHARED_KEY, weeklyBossChallenge);
return weeklyBossChallenge();
};
function init() {
// 0 缺圖修補：無專屬圖示的技能借用相近既有圖示（2026-12-20 圖檔稽核）
try {
var SKILL_IMG = { sk_fireball_burst: '燃燒的火球', sk_darkwave: '黑闇之影', sk_relic_stun: '衝擊之暈', sk_relic_freeze: '冰錐', sk_relic_paralyze: '毒咒', sk_relic_silence: '沉睡之霧', sk_relic_slow: '緩速術', sk_relic_stone: '幻覺：鑽石高崙', sk_relic_broken: '破壞盔甲', sk_holy_lightning: '極道落雷', sk_demon_kiss: '吸血鬼之吻', sk_revenge_spike: '泰坦：岩石', sk_earth_collapse: '地裂術' };
Object.keys(SKILL_IMG).forEach(function (id) {
if (typeof DB !== 'undefined' && DB.skills && DB.skills[id] && !DB.skills[id].img) DB.skills[id].img = 'assets/icons/skills/' + SKILL_IMG[id] + '.png';
});
} catch (e) {}
// 1 小百科補充：注入說明到小百科面板（開啟時附加）
setInterval(function () {
try {
var panels = document.querySelectorAll('[id*="wiki"],[class*="wiki"]');
panels.forEach(function (el) {
if (el.dataset.afkExtra || el.offsetParent === null || el.tagName === 'BUTTON' || el.offsetHeight < 300) return;
el.dataset.afkExtra = '1';
var div = document.createElement('div');
div.style.cssText = 'padding:1em;line-height:1.8;border-top:1px solid #334155';
div.innerHTML = '<h3>煉獄／新套裝／惡搞幣</h3>' +
'<p>煉獄：65 級非經典模式可開，五種難度，討伐目標 1500，神殿可兌換獎勵；低血自動撤退可在外掛清單開。</p>' +
'<p>新套裝與雙匕首：上游 v4.0 新增，套裝件數達標有額外加成，詳見裝備說明。</p>' +
'<p>惡搞幣：打怪掉落（一般怪 0.1%、頭目 1%），黑市遺物用惡搞幣購買，販售遺物每件回收 3 惡搞幣；席琳神殿惡搞幣商店可買遺物卷軸、強化石、萬能藥。</p>';
el.appendChild(div);
});
} catch (e) {}
}, 2000);
// 4 背包篩選（全部/遺物/卷軸/強化石）已依小帆指定刪除（3.4.23）
// 7 轉生被動 + 8 寵物傭兵加成（calcStats 後處理）
if (typeof window.calcStats === 'function' && !window.calcStats.__afkExtras2) {
var origCalc = window.calcStats;
window.calcStats = function () {
var r = origCalc.apply(this, arguments);
try {
if (player && player.d) {
var rb = Math.min(10, player.rebirth || 0);
if (rb >= 1) player.d.extraDmg = (player.d.extraDmg || 0) + rb * 2;
if (rb >= 3) player.d.extraHit = (player.d.extraHit || 0) + rb;
if (rb >= 5) player.d.mdmg = (player.d.mdmg || 0) + rb;
if (rb >= 10) { player.d.extraDmg += 10; player.d.extraHit += 10; }
var pet = player.afkPetEnh || 0, ally = player.afkAllyEnh || 0;
if (player._allyName && ally) { player.d.extraDmg = (player.d.extraDmg || 0) + ally; player.d.extraHit = (player.d.extraHit || 0) + ally; }
}
} catch (e) {}
return r;
};
window.calcStats.__afkExtras2 = true;
}
// 5 世界王獎勵（killMob 後處理）
if (typeof window.killMob === 'function' && !window.killMob.__afkExtras2) {
var origKill = window.killMob;
window.killMob = function (idx) {
var mob = null;
try { mob = (typeof mapState !== 'undefined' && mapState.mobs) ? mapState.mobs[idx] : null; } catch (e) {}
var isBoss = mob && mob._afkWeeklyBoss;
var wasDead = !mob || !!mob._dead;
var r = origKill.apply(this, arguments);
// 真死亡才發獎（已死重複呼叫／變身復活未死都不發），發獎前先清旗標防重複領取
if (isBoss && !wasDead && mob._dead && !mob._infernoReviveAt) { // 不死首次死亡（待復活）不發獎，真死亡才發
var reward = mob._afkBossReward ? mob._afkBossReward : 200000;
if (addCoins(reward)) {
mob._afkWeeklyBoss = false; // 入帳成功才清旗標
var ids = ['scroll_relic_weapon', 'scroll_relic_armor', 'scroll_relic_acc'];
if (typeof gainItem === 'function') gainItem(ids[Math.floor(Math.random() * 3)], 1);
if (typeof logSys === 'function') logSys('<span class="text-amber-300 font-bold">討伐世界王！惡搞幣 +' + reward.toLocaleString() + '（目前 ' + coins().toLocaleString() + '）＋遺物卷軸一張</span>');
} else {
// 入帳失敗：不假裝成功，獎勵存待補發（旗標轉移到 pending 防重複領），定時自動重試補發
mob._afkWeeklyBoss = false;
if (typeof player !== 'undefined' && player) { // 舊 pending 未補掉時累加幣與卷軸,不可覆蓋遺失
var _oldP = player.afkWorldBossPending;
if (_oldP && _oldP.reward > 0) {
_oldP.reward += reward;
_oldP.scrolls = ((typeof _oldP.scrolls === 'number') ? _oldP.scrolls : (_oldP.scrollDone ? 0 : 1)) + 1;
delete _oldP.scrollDone;
} else player.afkWorldBossPending = { reward: reward, scrolls: 1, day: weekKey() };
backupPending(player.afkWorldBossPending); // 同步寫耐久備份:下方 saveGame 就算失敗,pending 也不遺失（次數已記在共用桶）
}
if (typeof logSys === 'function') logSys('<span class="text-red-400 font-bold">討伐世界王！但惡搞幣 +' + reward.toLocaleString() + ' 入帳失敗，已記錄待補發，將自動重試。</span>');
}
if (typeof saveGame === 'function') saveGame();
}
return r;
};
window.killMob.__afkExtras2 = true;
}
// NPC 註冊（席琳神殿）
try {
var town = DB.towns && DB.towns.town_sherine;
if (town) {
[['npc_coinshop', '金幣婆婆', '惡搞幣商店', '用惡搞幣購買遺物卷軸、強化石與萬能藥。'],
['npc_petenh', '馴獸師阿滿', '寵物傭兵強化', '花金幣強化寵物與傭兵。'],
['npc_records', '紀錄員', '本機紀錄', '查看試煉塔、菁英討伐、惡搞幣與轉生紀錄。']].forEach(function (n) {
if (!town.npcs.some(function (x) { return x.id === n[0]; })) {
town.npcs.push({ id: n[0], n: n[1], title: n[2], type: n[0], d: n[3] });
}
});
}
} catch (e) {}
if (typeof window.interactNPC === 'function' && !window.interactNPC.__afkExtras2) {
var origInteract = window.interactNPC;
window.interactNPC = function (npcId, townId) {
var r = origInteract.apply(this, arguments);
var el = document.getElementById('interaction-content');
if (el) {
if (npcId === 'npc_coinshop') el.innerHTML = shopHTML();
else if (npcId === 'npc_worldboss') el.innerHTML = bossHTML();
else if (npcId === 'npc_petenh') el.innerHTML = petHTML();
else if (npcId === 'npc_records') el.innerHTML = recordsHTML();
}
return r;
};
window.interactNPC.__afkExtras2 = true;
}
// 每日世界王討伐入口統一收進「新功能」總覽頁（每日區）
window.__afkWorldBossOpen = function () {
var ov = document.createElement('div');
ov.id = 'afk-worldboss-ov';
ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:10060;display:flex;align-items:center;justify-content:center';
ov.innerHTML = '<div style="background:#0f172a;border:1px solid #7f1d1d;border-radius:12px;max-width:420px;width:92%">' + bossHTML() +
'<button type="button" class="btn" style="display:block;width:92%;margin:0 auto 1em" onclick="document.getElementById(\'afk-worldboss-ov\').remove()">關閉</button></div>';
document.body.appendChild(ov);
};
retryWorldBossReward();
setInterval(retryWorldBossReward, 10000);
console.log(TAG + ' hooks OK');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
