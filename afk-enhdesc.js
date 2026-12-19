/* ============================================================================
 * afk-enhdesc.js — 裝備說明顯示「強化後目前總值」
 *
 * 核心 buildItemDescHTML 的主數值（武器傷害/命中、防具 AC、飾品 AC/MR/負重）
 * 只顯示 DB 基礎值，強化加成只有名稱 +N 看得出來。本外掛包 buildItemDescHTML，
 * en>0 時在說明尾端補一行目前總值（基礎＋強化），公式與核心結算同源：
 *   武器：enhanceWpnBonus(en)（傷害每階+1 至+20；命中+1~+10 每階+1、
 *         +11 起依 WPN_EN_HIT_OVER10 續加，afk-enhcap 已延伸至+20）
 *         近/遠傷害與命中同時各加；武器自身 dmgBonus/hit 只算其攻擊類型。
 *   防具：enhanceArmAc(en)（每階 AC-1；臂甲不吃 AC、改 HP，核心已動態顯示）
 *   飾品：戒指 AC-1/階、項鍊 MR+3/階、耳環 MR+2/階、腰帶負重+20/階，
 *         核心結算只算到 +5（js/02），超過 +5 不再增加，說明一併註明。
 *   魔法傷害成長：mdmgEnFrom4（+4 起每階+1，最高+6）、
 *                 mdmgEnFrom7Max3（+7 起每階+1，最高+3）。
 * 已由核心動態顯示的欄位（命中回MP、mrPerEn、drEnFrom7Max3、寵物/臂甲等）
 * 不重複列。寵物裝備/魔法娃娃不列（核心已動態顯示或無強化加成）。
 * 永久生效、無開關。掛接：index.html afk-enhcap 之後。
 * ========================================================================== */
(function () {
  'use strict';
  if (typeof buildItemDescHTML !== 'function' || typeof DB === 'undefined') {
    console.warn('[AFK-enhdesc] 找不到 buildItemDescHTML，停用（遊戲照常運作）。');
    return;
  }
  if (buildItemDescHTML.__afkEnhDesc) return;

  function signed(v) { return v > 0 ? '+' + v : String(v); }
  function capOf(en, d) {
    try { if (typeof capEn === 'function') return capEn(en, d); } catch (e) {}
    return Math.max(0, Number(en) || 0);
  }
  function wpnBonus(en) {
    try {
      if (typeof enhanceWpnBonus === 'function') {
        var b = enhanceWpnBonus(en);
        if (b && isFinite(b.dmg) && isFinite(b.hit)) return b;
      }
    } catch (e) {}
    // 後備：與核心 _enhanceWpnBonusRaw + afk-enhcap 延伸表一致
    var over = { 11: 1, 12: 2, 13: 4, 14: 6, 15: 8, 16: 10, 17: 12, 18: 14, 19: 16, 20: 18 };
    var e = Math.max(0, Number(en) || 0);
    return { dmg: Math.min(e, 20), hit: Math.min(e, 10) + (e > 10 ? (over[Math.min(e, 20)] || 0) : 0) };
  }
  function armAcBonus(en) {
    try { if (typeof enhanceArmAc === 'function') return enhanceArmAc(en); } catch (e) {}
    return Math.max(0, Number(en) || 0);
  }
  function mdmgGrow(d, en) {
    var cap = capOf(en, d), g = 0;
    if (d.mdmgEnFrom4) g += Math.min(6, Math.max(0, cap - 3));
    if (d.mdmgEnFrom7Max3) g += Math.min(3, Math.max(0, cap - 6));
    return g;
  }

  function totalLine(item) {
    var d = item && DB.items[item.id];
    if (!d) return '';
    var en = Number(item.en) || 0;
    if (en <= 0) return '';
    if (d.slot === 'petarm' || d.slot === 'petwpn' || d.slot === 'doll') return '';
    var parts = [], note = '';
    if (d.type === 'wpn') {
      var b = wpnBonus(en), ranged = d.ranged === true;
      var mDmg = (ranged ? 0 : (d.dmgBonus || 0)) + b.dmg;
      var rDmg = (ranged ? (d.dmgBonus || 0) : 0) + b.dmg;
      var mHit = (ranged ? 0 : (d.hit || 0)) + b.hit;
      var rHit = (ranged ? (d.hit || 0) : 0) + b.hit;
      parts.push('近距離傷害 ' + signed(mDmg), '遠距離傷害 ' + signed(rDmg),
                 '近距離命中 ' + signed(mHit), '遠距離命中 ' + signed(rHit));
      var mg = mdmgGrow(d, en);
      if (d.mdmg || mg) parts.push('魔法傷害 ' + signed((d.mdmg || 0) + mg));
    } else if (d.type === 'arm') {
      if (!d.armguard) {
        var acTotal = -((d.ac || 0) + armAcBonus(en));
        parts.push('防禦(AC) ' + signed(acTotal));
      }
      var mg2 = mdmgGrow(d, en);
      if (mg2) parts.push('魔法傷害 ' + signed((d.mdmg || 0) + mg2));
    } else if (d.type === 'acc') {
      var ae = Math.min(en, 5); // 核心結算只算到 +5
      if (d.slot === 'ring') parts.push('防禦(AC) ' + signed(-((d.ac || 0) + ae)));
      else if (d.slot === 'amulet') parts.push('魔防(MR) ' + signed((d.mr || 0) + (d.mrPerEn || 0) * capOf(en, d) + ae * 3));
      else if (d.slot === 'ear') parts.push('魔防(MR) ' + signed((d.mr || 0) + (d.mrPerEn || 0) * capOf(en, d) + ae * 2));
      else if (d.slot === 'belt') parts.push('負重上限 ' + signed((d.weightCap || 0) + ae * 20));
      else return '';
      if (en > 5) note = '（飾品強化加成只算到 +5）';
    } else return '';
    if (!parts.length) return '';
    return '<br><span class="text-amber-300 font-bold">強化 +' + capOf(en, d) +
      ' 目前總值：' + parts.join(' / ') + note + '</span>';
  }

  var _orig = buildItemDescHTML;
  var wrapped = function (item) {
    var html = _orig.apply(this, arguments);
    try {
      if (typeof html === 'string') { var line = totalLine(item); return html ? html + line : line.replace(/^<br>/, ''); }
    } catch (e) {}
    return html;
  };
  wrapped.__afkEnhDesc = true;
  buildItemDescHTML = wrapped;
  console.log('[AFK-enhdesc] hooks OK — 裝備說明顯示強化後目前總值。');
})();
