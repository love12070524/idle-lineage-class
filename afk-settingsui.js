/* afk-settingsui.js — 設定介面 C+A：儀表板總覽＋分類清單（永久不設開關）
 * 攔截首頁「⚙ 其他功能」改開新面板；項目來自 AFK_SETTINGS 註冊表，原 onClick 邏輯不動。
 * 外框與其他面板統一：寬 380px 上限、手機 calc(100vw-16px)、高 min(72dvh,680px)。 */
(function () {
  'use strict';
  var TAG = '[AFK-settingsui]';
  function esc(s) { return String(s).replace(/[&<>\"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  var CATS = [
    { name: '顯示', keys: ['APP模式', '全螢幕', '安裝成 APP', '怪物名稱', '名牌'] },
    { name: '效能', keys: ['省電', '效能', '快取診斷', '診斷'] },
    { name: '資料', keys: ['完整資料', '轉移碼', '存檔', '離線掛機紀錄', '身分證', '匯入', '匯出'] },
    { name: '關於', keys: ['外掛', '版本', '小百科'] }
  ];
  var DESC = [
    ['APP模式', '免安裝全螢幕，像 APP 一樣玩，再點一次退出'],
    ['安裝成 APP', '裝到手機桌面，離線也能開'],
    ['省電', '關光暈濾鏡、降更新頻率，掛機不發熱'],
    ['手機效能優化', '手機自動關耗電特效、節流更新（外掛清單可開關）'],
    ['快取診斷', '檢查快取與載入狀態'],
    ['完整資料', '整包匯出/匯入、六碼轉移碼換裝置'],
    ['檢查存檔大小', '看每個存檔佔多少空間'],
    ['離線掛機紀錄', '查看離線收益紀錄'],
    ['身分證', '進階：換發身分證（會改存檔）'],
    ['怪物名稱', '設定怪物名稱顯示方式'],
    ['外掛清單', '所有外掛開關（多數功能永久生效）']
  ];
  function descOf(label) {
    for (var i = 0; i < DESC.length; i++) if (label.indexOf(DESC[i][0]) >= 0) return DESC[i][1];
    return '';
  }
  function catOf(label) {
    for (var i = 0; i < CATS.length; i++)
      for (var j = 0; j < CATS[i].keys.length; j++)
        if (label.indexOf(CATS[i].keys[j]) >= 0) return CATS[i].name;
    return '其他';
  }
  function statusOf(label) {
    if (label.indexOf('APP模式') >= 0)
      return (document.fullscreenElement || document.webkitFullscreenElement) ? '全螢幕中' : '未開啟';
    if (label.indexOf('省電') >= 0) {
      var n = 0, total = 0;
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (k && k.indexOf('afk_ps_') === 0) { total++; if (lsGet(k) === '1') n++; }
        }
      } catch (e) {}
      return n > 0 ? ('已開 ' + n + ' 項') : '未開啟';
    }
    if (label.indexOf('手機效能優化') >= 0) {
      try { return (!window.AFK_TOGGLES || AFK_TOGGLES.isEnabled('mobileperf')) ? '開啟中' : '已關閉'; }
      catch (e) { return '開啟中'; }
    }
    return '';
  }
  function saveSize() {
    var total = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        total += (k ? k.length : 0) + ((lsGet(k) || '').length);
      }
    } catch (e) {}
    var kb = total / 1024;
    var txt = kb >= 1024 ? (kb / 1024).toFixed(2) + ' MB' : kb.toFixed(0) + ' KB';
    return txt + '（' + (total / (5 * 1024 * 1024) * 100).toFixed(1) + '%）';
  }
  function perfMode() {
    var ps = statusOf('省電模式');
    var mp = statusOf('手機效能優化');
    return '效能優化' + (mp === '開啟中' ? '開' : '關') + '・省電' + (ps === '未開啟' ? '未開' : ps);
  }

  var bypass = false;
  function openOriginalItem(textPart) {
    var gear = document.getElementById('afk-stg-gear');
    if (!gear) return;
    bypass = true; gear.click(); bypass = false;
    var btns = document.querySelectorAll('#afk-stg-menu button');
    for (var i = 0; i < btns.length; i++)
      if (btns[i].textContent.indexOf(textPart) >= 0) { btns[i].click(); return; }
    gear.click();
  }

  function collectItems() {
    var items = [];
    var ext = (window.AFK_SETTINGS && AFK_SETTINGS._items) || [];
    ext.forEach(function (it) {
      if (it.visible && !it.visible()) return;
      items.push({ label: it.label, onClick: it.onClick });
    });
    items.push({ label: '🔍 檢查存檔大小', onClick: function () { openOriginalItem('檢查存檔大小'); } });
    items.push({ label: '📱 手機效能優化', onClick: function () { if (window.AFK_TOGGLES && AFK_TOGGLES.openPanel) AFK_TOGGLES.openPanel(); } });
    items.push({ label: '🔌 外掛清單', onClick: function () { if (window.AFK_TOGGLES && AFK_TOGGLES.openPanel) AFK_TOGGLES.openPanel(); } });
    return items;
  }

  function injectCSS() {
    if (document.getElementById('afk-setui-style')) return;
    var s = document.createElement('style');
    s.id = 'afk-setui-style';
    s.textContent = [
      '#afk-setui-modal{display:none;position:fixed;inset:0;z-index:1002;background:rgba(2,6,23,.82);align-items:center;justify-content:center;padding:12px 8px;font-family:system-ui,"Segoe UI",sans-serif;}',
      '#afk-setui-modal.open{display:flex;}',
      '#afk-setui-box{width:min(380px,calc(100vw - 16px));height:min(72dvh,680px);display:flex;flex-direction:column;background:#0f172a;border:2px solid #334155;border-radius:.35rem;box-shadow:0 20px 60px rgba(0,0,0,.6);overflow:hidden;}',
      '#afk-setui-head{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-bottom:1px solid #1e293b;flex:0 0 auto;}',
      '#afk-setui-title{font-size:16px;font-weight:bold;color:#fff;}',
      '#afk-setui-close{width:34px;height:34px;border:1px solid #334155;background:#1e293b;color:#e2e8f0;border-radius:8px;font-size:15px;cursor:pointer;}',
      '#afk-setui-body{flex:1 1 auto;overflow-y:auto;padding:12px 14px;}',
      '.afk-setui-dash{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:14px;}',
      '.afk-setui-cell{background:#111c30;border:1px solid #1e293b;border-radius:9px;padding:9px 8px;text-align:center;}',
      '.afk-setui-cell .k{font-size:11px;color:#94a3b8;}',
      '.afk-setui-cell .v{font-size:13.5px;font-weight:bold;color:#fcd34d;margin-top:3px;word-break:break-all;}',
      '.afk-setui-cat{font-size:13px;font-weight:bold;color:#7dd3fc;margin:14px 0 7px;}',
      '.afk-setui-row{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:#111c30;border:1px solid #1e293b;border-radius:9px;padding:11px 12px;margin-bottom:7px;cursor:pointer;font-family:inherit;}',
      '.afk-setui-row:active{background:#1e293b;}',
      '.afk-setui-row .main{flex:1 1 auto;min-width:0;}',
      '.afk-setui-row .lb{font-size:14.5px;color:#e2e8f0;font-weight:bold;}',
      '.afk-setui-row .ds{font-size:12px;color:#94a3b8;margin-top:2px;line-height:1.45;}',
      '.afk-setui-badge{flex:0 0 auto;font-size:11.5px;font-weight:bold;color:#6ee7b7;background:#064e3b;border-radius:6px;padding:3px 8px;white-space:nowrap;}',
      '.afk-setui-badge.off{color:#94a3b8;background:#1e293b;}',
      '.afk-setui-arrow{flex:0 0 auto;color:#64748b;font-size:15px;}'
    ].join('');
    document.head.appendChild(s);
  }

  function buildModal() {
    if (document.getElementById('afk-setui-modal')) return;
    var modal = document.createElement('div');
    modal.id = 'afk-setui-modal';
    modal.innerHTML = '<div id="afk-setui-box">' +
      '<div id="afk-setui-head"><div id="afk-setui-title">⚙ 設定</div>' +
      '<button id="afk-setui-close" type="button">✕</button></div>' +
      '<div id="afk-setui-body"></div></div>';
    document.body.appendChild(modal);
    modal.addEventListener('click', function (e) { if (e.target === modal) closePanel(); });
    modal.querySelector('#afk-setui-close').addEventListener('click', closePanel);
  }
  function closePanel() {
    var m = document.getElementById('afk-setui-modal');
    if (m) m.classList.remove('open');
  }

  function render() {
    var body = document.getElementById('afk-setui-body');
    if (!body) return;
    renderInto(body, false);
  }

  // 併入外掛面板用：把設定清單渲染進指定容器（merged=true 時略過「開外掛面板」類重複項目）
  function renderInto(body, merged) {
    if (!body) return;
    var html = '<div class="afk-setui-dash">' +
      '<div class="afk-setui-cell"><div class="k">版本</div><div class="v" id="afk-setui-ver">V5.0</div></div>' +
      '<div class="afk-setui-cell"><div class="k">存檔大小</div><div class="v">' + esc(saveSize()) + '</div></div>' +
      '<div class="afk-setui-cell"><div class="k">效能模式</div><div class="v">' + esc(perfMode()) + '</div></div>' +
      '</div>';
    var items = collectItems();
    if (merged) items = items.filter(function (it) { return it.label.indexOf('手機效能優化') < 0 && it.label.indexOf('外掛清單') < 0; });
    var order = ['顯示', '效能', '資料', '關於', '其他'];
    order.forEach(function (cat) {
      var rows = items.filter(function (it) { return catOf(it.label) === cat; });
      if (!rows.length) return;
      html += '<div class="afk-setui-cat">' + cat + '</div>';
      rows.forEach(function (it) {
        var idx = items.indexOf(it);
        var st = statusOf(it.label);
        var off = (st === '未開啟' || st === '已關閉');
        html += '<button type="button" class="afk-setui-row" data-idx="' + idx + '">' +
          '<span class="main"><span class="lb">' + esc(it.label) + '</span>' +
          (descOf(it.label) ? '<div class="ds">' + esc(descOf(it.label)) + '</div>' : '') + '</span>' +
          (st ? '<span class="afk-setui-badge' + (off ? ' off' : '') + '">' + esc(st) + '</span>' : '') +
          '<span class="afk-setui-arrow">›</span></button>';
      });
    });
    body.innerHTML = html;
    body.querySelectorAll('.afk-setui-row').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var it = items[+btn.getAttribute('data-idx')];
        closePanel();
        if (merged) { var ov = document.getElementById('afk-toggles-overlay'); if (ov && ov.parentNode) ov.parentNode.removeChild(ov); }
        if (it && it.onClick) it.onClick();
      });
    });
    try {
      if (location.protocol.indexOf('http') === 0) fetch('version.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (v) {
        var el = document.getElementById('afk-setui-ver');
        if (el && v) el.textContent = 'V5.0' + (v.build ? '・' + v.build : '');
      }).catch(function () {});
    } catch (e) {}
  }

  function openPanel() {
    injectCSS(); buildModal(); render();
    document.getElementById('afk-setui-modal').classList.add('open');
  }

  function hook() {
    var gear = document.getElementById('afk-stg-gear');
    if (!gear) return false;
    if (gear._afkSetui) return true;
    gear._afkSetui = true;
    gear.addEventListener('click', function (e) {
      if (bypass) return;
      e.stopPropagation(); e.preventDefault();
      openPanel();
    }, true);
    console.log(TAG + ' hooks OK — 設定介面 C+A 已啟用。');
    return true;
  }

  // 供外掛面板併入設定清單（其他功能不再另設入口）
  window.__afkSettingsRenderInto = function (el) { injectCSS(); renderInto(el, true); };

  function init() {
    if (hook()) return;
    var tries = 0;
    var t = setInterval(function () {
      if (hook() || ++tries > 50) {
        clearInterval(t);
        if (tries > 50) console.log(TAG + ' hooks OK — 找不到其他功能鈕，停用。');
      }
    }, 200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
