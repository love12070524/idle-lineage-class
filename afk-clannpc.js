/* afk-clannpc.js — 血盟 NPC（依詩蒂／特羅斯）常駐顯示
 * 核心 clanNpcVisible 只在「非王族＋已創盟＋陣營對應村莊」才顯示，
 * 王族本人／未創盟時村莊完全看不到血盟 NPC。外掛層放寬：
 * 只要該村莊有此 NPC 就顯示可點；未創盟點開直接給創盟介面。 */
(function () {
  'use strict';
  var NAMES = { npc_esti: '依詩蒂', npc_tros: '特羅斯' };
  var lastId = null;

  function hasClan() {
    try { return typeof clanGetModeInfo === 'function' && !!clanGetModeInfo(player); }
    catch (e) { return false; }
  }

  function install() {
    if (typeof clanNpcVisible !== 'function') return false;
    if (window.__afkClanNpc) return true;
    window.__afkClanNpc = true;

    var origVisible = window.clanNpcVisible;
    window.clanNpcVisible = function (npcId, townId) {
      lastId = npcId;
      try {
        var td = (typeof DB !== 'undefined' && DB.towns) ? DB.towns[townId] : null;
        if (td && (td.npcs || []).some(function (n) { return n.id === npcId; })) return true;
      } catch (e) {}
      return origVisible.apply(this, arguments);
    };

    if (typeof clanNpcDisplayName === 'function') {
      var origName = window.clanNpcDisplayName;
      window.clanNpcDisplayName = function () {
        if (hasClan()) return origName.apply(this, arguments);
        return NAMES[lastId] || '血盟';
      };
    }

    /* 城堡村莊同時有依詩蒂＋特羅斯時，名牌依村莊清單順序校正 */
    if (typeof renderTownNPCMap === 'function') {
      var origRender = window.renderTownNPCMap;
      window.renderTownNPCMap = function (townId) {
        var r = origRender.apply(this, arguments);
        try {
          if (!hasClan()) {
            var td = DB.towns[townId];
            var pledge = (td.npcs || []).filter(function (n) { return NAMES[n.id]; });
            var labels = document.querySelectorAll('#town-npc-map .town-npc .tn-label');
            var i = 0;
            labels.forEach(function (l) {
              var t = l.querySelector('.tn-title');
              var nm = l.querySelector('.tn-name');
              if (t && nm && t.textContent === '血盟' && pledge[i]) nm.textContent = NAMES[pledge[i++].id];
            });
          }
        } catch (e) {}
        return r;
      };
    }

    /* 未創盟點開：直接創盟介面（王族）／說明（非王族）；已創盟走原攻城介面 */
    if (typeof renderPledgeNPC === 'function') {
      var origPledge = window.renderPledgeNPC;
      window.renderPledgeNPC = function (div, faction) {
        var info = null;
        try { info = clanGetModeInfo(player); } catch (e) {}
        if (info && info.faction === faction) return origPledge.apply(this, arguments);
        if (info) {
          div.innerHTML = '<div class="p-4 text-amber-200 font-bold">你的血盟陣營是' +
            (info.faction === 'esti' ? '依詩蒂（海音）' : '特羅斯（歐瑞村莊）') +
            '，攻城請找那邊的血盟 NPC。</div>';
          return;
        }
        if (player && player.cls === 'royal') {
          div.innerHTML =
            '<div class="flex flex-col gap-3 p-3">' +
            '<div class="text-amber-200 font-bold">創立血盟</div>' +
            '<div class="text-sm text-slate-400">王族可在此創立血盟（30,000 金幣），創立後其他角色自動加入。</div>' +
            '<label class="text-sm text-slate-300" for="clan-name-input">血盟名稱</label>' +
            '<input id="clan-name-input" maxlength="20" class="w-full bg-slate-900 border border-slate-600 text-white px-3 py-2 rounded" placeholder="輸入 1 至 20 個字">' +
            '<button class="btn py-2 font-bold bg-amber-800 border-amber-500 text-amber-100" onclick="clanCreateFromInput()">創立血盟（30,000 金幣）</button>' +
            '</div>';
        } else {
          div.innerHTML = '<div class="p-4 text-amber-200 font-bold">尚未創立血盟。請用王族角色來找我創立（30,000 金幣），創立後其他角色自動加入。</div>';
        }
      };
    }
    return true;
  }

  if (!install()) {
    var n = 0;
    var t = setInterval(function () { if (install() || ++n > 50) clearInterval(t); }, 200);
  }
})();
