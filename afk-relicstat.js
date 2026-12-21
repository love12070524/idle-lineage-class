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
 *   - 不動：售價 p、gachaWeight、aggroWeight、maxLv、tick、safe（安定值不是
 *     屬性，×2 會把安定 6 變 12、與強化卷軸說明「安定值 6」不一致）。
 *   - 巢狀物件（procPoison/partnerHit/skillDmgMult 等）遞迴同規則；
 *     procInstakill.p 為 0~1 機率，×2 上限 1。
 * 不含：席琳遺骸套裝效果（seteff，硬編於 recomputeStats）、遺骸升級加成；
 *   套裝效果（硬編於 recomputeStats、實際未 ×2，如司祭苦行套裝）說明文字
 *   亦不轉換，維持原數值與實際一致。
 * 冪等：物品標記 __afkRelicStat，重載不重複放大。
 */
(function () {
'use strict';
var EXCLUDE = { p: 1, gachaWeight: 1, aggroWeight: 1, maxLv: 1, tick: 1, safe: 1 };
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

/* 說明文字數字同步：×N／N倍 倍率增益部分×2、N% ×2上限100、+N／N點·HP·MP ×2；
 * 補涵蓋格式：雙擊/穿透/格檔 N（機率類 ×2上限100）、AC-N（防禦負值加倍，
 * 但「AC-0～AC-6」範圍門檻不動）、傷害/攻擊力 -N（減傷/削弱敵方，加倍）、
 * ER÷N（drPerEr 減半，除數同步減半）。
 * 不動：秒數（持續/間隔）、門檻（HP大於N、防禦N以下）、消耗（消耗 MP N／消耗 N 點）、
 * 每 N 點<屬性> 的換算門檻（只放大後面的收益，避免淨效果不變）、層數/次數/等級、
 * 負面懲罰（如 MR-100 不加重）。
 * 排除：套裝效果段（「…套裝（N 件）：…。」）實際未 ×2，整段原樣保留；
 *   段外單件效果照常轉換。 */
function boostDesc(text) {
  if (!text) return text;
  var s = String(text), out = '', m;
  var setRe = /套裝(?:（[^）]*）)?：[^。]*(?:。|$)/;
  while ((m = s.match(setRe)) !== null) {
    out += boostDescInner(s.slice(0, m.index)) + m[0];
    s = s.slice(m.index + m[0].length);
  }
  return out + boostDescInner(s);
}

function boostDescInner(text) {
  if (!text) return text;
  return String(text).replace(
    /(每\s*\d+(?:\.\d+)?\s*點(?:體質|敏捷|力量|智力|精神|魅力))|(消耗\s*\d+(?:\.\d+)?\s*點)|×\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*倍|(\d+(?:\.\d+)?)\s*%|(雙擊|穿透|格檔)\s*(\d+(?:\.\d+)?)|(^|[^～\d])AC-(\d+(?:\.\d+)?)(?!～)|(傷害|攻擊力)(\s*永久)?\s*-\s*(\d+(?:\.\d+)?)|ER÷(\d+(?:\.\d+)?)|([+＋])\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)(\s*(?:點|HP|MP))/g,
    function (m, keepPer, keepCost, mult, times, pct, rateWord, rateNum, acPre, acNum, negWord, negPerm, negNum, erDiv, sign, plusNum, plainNum, unit) {
      if (keepPer != null || keepCost != null) return m;
      if (mult != null || times != null) {
        var mv = parseFloat(mult != null ? mult : times);
        var nv = mv > 1 ? 1 + (mv - 1) * 2 : (mv < 1 ? mv / 2 : mv);
        nv = Math.round(nv * 100) / 100;
        return mult != null ? '×' + nv : nv + ' 倍';
      }
      if (pct != null) return Math.min(100, parseFloat(pct) * 2) + '%';
      if (rateWord != null) return rateWord + ' ' + Math.min(100, parseFloat(rateNum) * 2);
      if (acNum != null) return acPre + 'AC-' + (parseFloat(acNum) * 2);
      if (negWord != null) return negWord + (negPerm || '') + ' -' + (parseFloat(negNum) * 2);
      if (erDiv != null) return 'ER÷' + (Math.round(parseFloat(erDiv) / 2 * 100) / 100);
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
// 確定化時序（2026-12-21 C組）：多數遺物由後載入外掛在 DOMContentLoaded 才註冊
// （afk-relics2 深海9件、afk-deepsea 潮汐/深海T恤、熔岩/冰封/風暴/墓穴/沙漠等），
// 舊版只靠 setTimeout(0) 補掃——timer 與 DOMContentLoaded 先後不保證，可能整批沒 ×2。
// 改為 DOMContentLoaded＋window load 各補掃一次：load 必在所有 DOMContentLoaded
// 註冊之後，全部遺物必被掃到；apply 以 __afkRelicStat 冪等，每件只 ×2 一次、不會 ×4。
// 註：潮汐頭盔/深海T恤定義已還原基礎值（afk-deepsea），由本檔統一 ×2，勿再預先寫 ×2 數值。
if (typeof document !== 'undefined' && document.readyState === 'loading') {
  // DOM handler 內排的 timer 必在本次 DOMContentLoaded 派發（含所有外掛註冊）結束後才跑，
  // 比等 window load（等圖片）早、且時序確定。
  document.addEventListener('DOMContentLoaded', function () { apply(); if (typeof setTimeout === 'function') setTimeout(apply, 0); });
}
if (typeof window !== 'undefined' && window.addEventListener) {
  if (typeof document !== 'undefined' && document.readyState === 'complete') apply();
  else window.addEventListener('load', apply);
}
if (typeof setTimeout === 'function') setTimeout(apply, 0); // 早掃：已註冊者先 ×2，晚註冊者靠上面兩道
if (typeof console !== 'undefined') console.log('[AFK-relicstat] 遺物屬性×2：' + count + ' 件（DOM/load 補掃晚註冊遺物）');
})();
