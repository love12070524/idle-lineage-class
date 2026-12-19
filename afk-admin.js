/* afk-admin.js — 管理員面板：改金幣/惡搞幣/等級/經驗/配點/發道具（入口：背包分頁列下方） */
(function () {
  'use strict';
  function coins(delta) {
    try {
      var raw = (typeof _lzGet === 'function') ? _lzGet('fb5_pandora_relic_market_v1') : null;
      var st = raw ? JSON.parse(typeof _saveUnwrap === 'function' ? _saveUnwrap(raw) : raw) : { diamonds: 0 };
      if (delta) {
        st.diamonds = Math.max(0, (st.diamonds || 0) + delta);
        if (typeof _lzSet === 'function') _lzSet('fb5_pandora_relic_market_v1', typeof _saveWrap === 'function' ? _saveWrap(JSON.stringify(st)) : JSON.stringify(st));
      }
      return st.diamonds || 0;
    } catch (e) { return 0; }
  }
  function askNum(label, cur) {
    var v = prompt(label + '（目前 ' + cur + '）\n輸入新數值，或 +1000 / -1000 增減：', String(cur));
    if (v == null || v.trim() === '') return null;
    v = v.trim();
    if (v[0] === '+' || v[0] === '-') return cur + (parseInt(v, 10) || 0);
    var n = parseInt(v, 10);
    return isNaN(n) ? null : n;
  }
  function done(msg) {
    try { if (typeof calcStats === 'function') calcStats(); } catch (e) {}
    try { if (typeof updateUI === 'function') updateUI(); } catch (e) {}
    try { if (typeof saveGame === 'function') saveGame(); } catch (e) {}
    if (typeof logSys === 'function') logSys('<span class="text-fuchsia-300 font-bold">🛠 ' + msg + '</span>');
  }
  function openAdmin() {
    if (typeof player === 'undefined' || !player || !player.cls) { alert('請先進入遊戲角色。'); return; }
    var choice = prompt(
      '🛠 管理員面板\n' +
      '1 金幣（目前 ' + (player.gold || 0).toLocaleString() + '）\n' +
      '2 惡搞幣（目前 ' + coins(0) + '）\n' +
      '3 等級（目前 ' + player.lv + '）\n' +
      '4 經驗（目前 ' + Math.floor(player.exp || 0).toLocaleString() + '）\n' +
      '5 配點（目前 ' + (player.statPoints || player.points || 0) + '）\n' +
      '6 發道具（輸入道具名稱）\n' +
      '7 回滿 HP/MP\n' +
      '8 轉生次數（目前 ' + (player.rebirth || 0) + '）\n' +
      '9 試煉塔最高層（目前 ' + (player.afkTowerBest || 0) + '）\n' +
      '10 公會等級（目前 ' + ((player.afkGuild && player.afkGuild.lv) || 0) + '）\n' +
      '11 血盟改名（目前 ' + (player.clanName || (player.afkGuild && player.afkGuild.name) || '無') + '）\n' +
      '12 刪除血盟/公會\n' +
      '13 全身裝備強化到上限\n' +
      '14 發卷軸禮包（各卷軸×10）\n' +
      '15 清空背包（保留裝備中）\n' +
      '輸入數字選擇：');
    if (!choice) return;
    var n;
    switch (choice.trim()) {
      case '1': n = askNum('金幣', player.gold || 0); if (n != null) { player.gold = Math.max(0, n); done('金幣改為 ' + player.gold.toLocaleString()); } break;
      case '2': n = askNum('惡搞幣', coins(0)); if (n != null) { coins(n - coins(0)); done('惡搞幣改為 ' + coins(0)); } break;
      case '3': n = askNum('等級', player.lv); if (n != null) { player.lv = Math.max(1, Math.min(100, n)); done('等級改為 ' + player.lv); } break;
      case '4': n = askNum('經驗', Math.floor(player.exp || 0)); if (n != null) { player.exp = Math.max(0, n); done('經驗改為 ' + player.exp.toLocaleString()); } break;
      case '5': n = askNum('配點', player.statPoints || player.points || 0); if (n != null) { player.statPoints = Math.max(0, n); player.points = player.statPoints; done('配點改為 ' + player.statPoints); } break;
      case '6': {
        var name = prompt('輸入道具名稱（完整名稱）：');
        if (!name) break;
        var id = Object.keys(DB.items).find(function (k) { return DB.items[k].n === name.trim(); });
        if (!id) { alert('找不到道具「' + name + '」'); break; }
        var cnt = parseInt(prompt('數量：', '1'), 10) || 1;
        if (typeof gainItem === 'function') gainItem(id, cnt, true);
        done('發放 ' + name + ' ×' + cnt);
        break;
      }
      case '7': player.hp = player.mhp; player.mp = player.mmp; done('HP/MP 已回滿'); break;
      case '8': n = askNum('轉生次數', player.rebirth || 0); if (n != null) { player.rebirth = Math.max(0, Math.min(10, n)); done('轉生改為 ' + player.rebirth + ' 轉'); } break;
      case '9': n = askNum('試煉塔最高層', player.afkTowerBest || 0); if (n != null) { player.afkTowerBest = Math.max(0, n); done('試煉塔最高層改為 ' + player.afkTowerBest); } break;
      case '10': n = askNum('公會等級', (player.afkGuild && player.afkGuild.lv) || 0); if (n != null) { player.afkGuild = player.afkGuild || { name: '惡搞公會', lv: 1, exp: 0 }; player.afkGuild.lv = Math.max(1, n); done('公會等級改為 ' + player.afkGuild.lv); } break;
      case '11': {
        var cn = prompt('血盟新名稱：', player.clanName || '');
        if (cn && cn.trim()) { player.clanName = cn.trim().slice(0, 16); if (player.afkGuild) player.afkGuild.name = player.clanName; done('血盟改名為「' + player.clanName + '」'); }
        break;
      }
      case '12':
        if (confirm('確定刪除血盟/公會？')) { player.clanName = ''; player.clanId = null; player.afkGuild = null; done('血盟/公會已刪除'); }
        break;
      case '13':
        (player.inv || []).forEach(function (it) { var d = DB.items[it.id]; if (d && (d.type === 'wpn' || d.type === 'arm' || d.type === 'acc')) it.en = d.relic ? 20 : (d.type === 'acc' ? 10 : 20); });
        done('全身裝備已強化到上限'); break;
      case '14':
        ['scroll_relic_weapon','scroll_relic_armor','scroll_relic_acc','scroll_anc_weapon','scroll_poly'].forEach(function (id) { if (DB.items[id] && typeof gainItem === 'function') gainItem(id, 10, true); });
        done('卷軸禮包已發放（各×10）'); break;
      case '15':
        if (confirm('確定清空背包？（裝備中的保留）')) { player.inv = (player.inv || []).filter(function (it) { return it.equipped || it.eq; }); done('背包已清空'); }
        break;
      default: alert('請輸入 1~15');
    }
  }
  function init() {
    setInterval(function () {
      var panel = document.getElementById('tab-content-panel');
      if (!panel || !panel.parentNode) return;
      // 與自訂封號共用同一排容器(afk-title.js 亦同):稱號左、管理右,各佔一半
      var row = document.getElementById('afk-title-admin-row');
      if (!row) {
        row = document.createElement('div');
        row.id = 'afk-title-admin-row';
        row.style.cssText = 'display:flex;gap:6px;margin:6px 0';
      }
      if (row.parentNode !== panel.parentNode) panel.parentNode.insertBefore(row, panel);
      var btn = document.getElementById('afk-admin-entry');
      if (!btn) {
        btn = document.createElement('button');
        btn.id = 'afk-admin-entry';
        btn.type = 'button';
        btn.textContent = '🛠 管理員面板';
        btn.addEventListener('click', openAdmin);
      }
      btn.style.cssText = 'flex:1 1 0;min-width:0;margin:0;padding:.6em;border-radius:10px;border:1px solid #a21caf;background:linear-gradient(180deg,#2e1065,#1e1b4b);color:#f0abfc;font-size:14px;font-weight:bold;cursor:pointer;white-space:nowrap';
      if (btn.parentNode !== row) row.appendChild(btn);
    }, 900);
    console.log('[AFK-admin] hooks OK — 管理員面板已啟用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
