/* afk-partyshare.js — 所有補助技能隊伍共享＋生命的祝福補全隊
 * 核心已有 shareTeamBuffs(js/06)：施法者(玩家/傭兵)持有清單內 buff、隊友沒有
 *   → 逐一扣施法者 MP 補給缺者(玩家+未倒地傭兵)、目標重算；安全區/硬控不施放。
 * 本外掛只把 TEAM_SHARE_BUFFS 從原本 18 招擴充為「全部補助(buff)技能」，
 * 排除不適合共享者：召喚(summon)、立方(cube)、覺醒(awaken,互斥)、
 *   颶風/火牢(stormInterval,場地效果)、敏盔/力盔(sk_helm_*,頭盔版)。
 * 生命的祝福(sk_elf_lifebless)：確保 groupHeal=true(瞬間治癒全隊)，
 *   玩家 castSkill 與傭兵 allyTryHeal 的 groupHeal 分支皆對 healBeneficiaries()
 *   (玩家+傭兵+寵物/召喚)逐人回復；移除 hot/autoBuff 以免走舊 HoT 路徑。
 * 防遞迴/重複扣魔：只擴充清單與旗標，不自行施放；shareTeamBuffs 本身
 *   對已有 buff 者跳過、MP 不足即停。castSkill 包裝僅在成功後觸發一次共享。
 */
(function () {
  'use strict';
  var done = false;
  function init() {
    if (done) return;
    if (typeof DB === 'undefined' || !DB.skills) return;
    if (typeof TEAM_SHARE_BUFFS === 'undefined' || !TEAM_SHARE_BUFFS.add) return;
    Object.keys(DB.skills).forEach(function (sid) {
      var sk = DB.skills[sid];
      if (!sk || sk.type !== 'buff' || !sk.dur) return;
      if (sk.summon || sk.cube || sk.awaken || sk.stormInterval) return;
      if (sid.indexOf('sk_helm_') === 0) return;
      TEAM_SHARE_BUFFS.add(sid);
    });
    var lb = DB.skills.sk_elf_lifebless;
    if (lb) { lb.groupHeal = true; delete lb.hot; delete lb.autoBuff; }
    // 玩家施放成功後立即共享(不等自動維持 tick)；共享不回呼 castSkill，無遞迴
    if (typeof window.castSkill === 'function' && !window.castSkill.__afkPartyShare) {
      var orig = window.castSkill;
      var wrapped = function (skId) {
        var r = orig.apply(this, arguments);
        if (r) { try { if (typeof shareTeamBuffs === 'function') shareTeamBuffs(player); } catch (e) {} }
        return r;
      };
      wrapped.__afkPartyShare = true;
      window.castSkill = wrapped;
    }
    done = true;
    console.log('[AFK-partyshare] 全部補助技能隊伍共享已啟用，共 ' + TEAM_SHARE_BUFFS.size + ' 招。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  setTimeout(init, 1000);
})();
