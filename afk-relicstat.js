/* afk-relicstat.js — 全部遺物屬性加強 1 倍（×2，永久生效，無開關）
 * 做法：載入時直接把 DB.items 中 relic:true 物品的數值欄位 ×2。
 *   戰鬥結算（recomputeStats 等）與物品顯示（buildItemDescHTML 由欄位生成）
 *   讀同一份 DB，數值與顯示文字自動同步；說明自由文字 d 內的數字一併轉換。
 * 規則（避免把遺物改弱）：
 *   - 正數屬性 ×2；負數屬性（懲罰）不動，不加重。
 *   - 機率類（block/rapidfire/comboRate/procRateBase/pierceChance/
 *     instakillFull/dblStrikeRate/missGrazeRate 及巢狀 rate/pct）×2 上限 100。
 *   - 倍率類（*Mult、mult、dragonMult）：增益部分 ×2（1.5→2.0、3→5）；
 *     減傷型（<1）減半。
 *   - 除數/冷卻類（lvDmgDiv/lvHitDiv/drPerEr/onDmgHealCd/cdSec/interval/
 *     slaughterHits）減半（等效加強 1 倍）。
 *   - 不動：售價 p、gachaWeight、aggroWeight、maxLv、tick。
 *   - 巢狀物件（procPoison/partnerHit/skillDmgMult 等）遞迴同規則；
 *     procInstakill.p 為 0~1 機率，×2 上限 1。
 * 不含：席琳遺骸套裝效果（seteff，硬編於 recomputeStats）、遺骸升級加成。
 * 冪等：物品標記 __afkRelicStat，重載不重複放大。
 */
(function () {
'use strict';
var EXCLUDE = { p: 1, gachaWeight: 1, aggroWeight: 1, maxLv: 1, tick: 1 };
var HALVE = { lvDmgDiv: 1, lvHitDiv: 1, drPerEr: 1, onDmgHealCd: 1, cdSec: 1, interval: 1, slaughterHits: 1 };
var CAP100 = { block: 1, rapidfire: 1, comboRate: 1, procRateBase: 1, pierceChance: 1, instakillFull: 1, dblStrikeRate: 1, missGrazeRate: 1, rate: 1, pct: 1 };

function boostNum(key, v, nested) {
  if (typeof v !== 'number' || !isFinite(v) || v === 0) return v;
  if (nested && key === 'p' && v > 0 && v <= 1) return Math.min(1, v * 2);
  if (EXCLUDE[key]) return v;
  if (v < 0) return v; // 負面屬性不加重
  if (HALVE[key]) return v / 2;
  if (/Mult$/.test(key) || key === 'mult' || key === 'dragonMult') {
    return v > 1 ? 1 + (v - 1) * 2 : (v < 1 ? v / 2 : v);
  }
  if (CAP100[key]) return Math.min(100, v * 2);
  return v * 2;
}

function boostObj(obj, nested) {
  if (!obj || typeof obj !== 'object') return;
  Object.keys(obj).forEach(function (k) {
    var v = obj[k];
    if (typeof v === 'number') obj[k] = boostNum(k, v, nested);
    else if (Array.isArray(v)) {
      v.forEach(function (el, i) {
        if (typeof el === 'number') v[i] = el > 0 ? el * 2 : el;
        else if (el && typeof el === 'object') boostObj(el, true);
      });
    } else if (v && typeof v === 'object') boostObj(v, true);
  });
}

/* 說明文字數字同步：×N 倍率增益部分×2、N% ×2上限100、其餘正數×2；
 * 秒數（持續/間隔）與門檻語意無法由文字判斷，一律不動，避免顯示與實際不符。 */
function boostDesc(text) {
  if (!text) return text;
  return String(text).replace(
    /×\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*%|([+＋])\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)(\s*(?:點|HP|MP))/g,
    function (m, mult, pct, sign, plusNum, plainNum, unit) {
      if (mult != null) {
        var mv = parseFloat(mult);
        var nv = mv > 1 ? 1 + (mv - 1) * 2 : (mv < 1 ? mv / 2 : mv);
        return '×' + (Math.round(nv * 100) / 100);
      }
      if (pct != null) return Math.min(100, parseFloat(pct) * 2) + '%';
      if (sign != null) return sign + (parseFloat(plusNum) * 2);
      return (parseFloat(plainNum) * 2) + unit;
    });
}

function apply() {
  if (typeof DB === 'undefined' || !DB.items) return 0;
  var n = 0;
  Object.keys(DB.items).forEach(function (id) {
    var d = DB.items[id];
    if (!d || !d.relic || d.__afkRelicStat) return;
    d.__afkRelicStat = 1;
    var desc = d.d;
    boostObj(d, false);
    if (desc) d.d = boostDesc(desc);
    n++;
  });
  return n;
}

var count = apply();
// 後載入外掛若再新增遺物，延遲補掃一次（冪等，不重複放大）
if (typeof setTimeout === 'function') setTimeout(apply, 0);
if (typeof console !== 'undefined') console.log('[AFK-relicstat] 遺物屬性×2：' + count + ' 件');
})();
