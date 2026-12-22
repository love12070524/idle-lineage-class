/* ============================================================================
 * afk-desktopinstall.js — 電腦安裝 APP（入口在「🔌 外掛」清單內）
 *
 * 行為（永久生效、不設開關；不註冊 AFK_SETTINGS、不出現在「⚙ 其他功能」）：
 *   ● 桌機瀏覽器開啟「🔌 外掛」清單時，清單頂部多一列「💻 電腦安裝 APP」按鈕。
 *   ● Chrome / Edge 抓得到 beforeinstallprompt → 點了直接叫出系統安裝視窗。
 *   ● 抓不到安裝事件（Firefox / Safari / 已安裝過 / 瀏覽器尚未允許）→ 跳操作說明：
 *       Chrome/Edge：網址列右端安裝圖示，或瀏覽器選單「安裝應用程式」。
 *       Safari(Mac)：檔案 → 加入 Dock。Firefox：不支援安裝，建議改用 Chrome/Edge。
 *   ● 已用安裝版開啟（standalone）→ 按鈕顯示「已安裝」並停用。
 *   ● 手機不顯示此列（手機安裝走既有 afk-pwa.js「📥 安裝成 APP」）。
 *
 * 實作：外掛層注入，不改核心、不改 afk-toggles.js / afk-pwa.js。
 *   afk-pwa.js 也會攔 beforeinstallprompt，兩邊各存一份同一個事件；
 *   prompt() 只能呼叫一次，若已被另一入口用掉會拋錯/拒絕，這裡 catch 後改跳說明。
 * 掛接：index.html 與 scripts/afk-plugin-block.html 在 afk-pwa.js 之後加本檔；
 *       scripts/smoke-hooks.mjs need 加 '[AFK-desktopinstall]'。
 * ========================================================================== */
(function () {
  'use strict';

  var deferredPrompt = null; // 攔下來的 beforeinstallprompt
  var installed = false;     // appinstalled 事件或 standalone 開啟

  function ua() { return navigator.userAgent || ''; }
  function isMobile() {
    return /Android|iPhone|iPad|iPod|Mobile/i.test(ua());
  }
  function isStandalone() {
    return (window.matchMedia && (window.matchMedia('(display-mode: standalone)').matches ||
            window.matchMedia('(display-mode: fullscreen)').matches)) ||
           window.navigator.standalone === true;
  }
  function browserKind() {
    var u = ua();
    if (/Edg\//.test(u)) return 'edge';
    if (/Firefox\//.test(u)) return 'firefox';
    if (/Chrome\/|Chromium\/|CriOS\//.test(u)) return 'chrome';
    if (/Safari\//.test(u)) return 'safari';
    return 'other';
  }

  // ----- 安裝動作 ----------------------------------------------------------
  function guideText() {
    var kind = browserKind();
    if (kind === 'edge') {
      return '電腦安裝方式（Edge）：\n' +
        '1. 看網址列右端有沒有「安裝」圖示（螢幕加向下箭頭），點它 → 安裝。\n' +
        '2. 沒有圖示時：點右上角「⋯」選單 →「應用程式」→「將此網站安裝為應用程式」。\n' +
        '安裝後桌面會出現遊戲圖示，點開就像 APP 一樣遊玩。';
    }
    if (kind === 'chrome') {
      return '電腦安裝方式（Chrome）：\n' +
        '1. 看網址列右端有沒有「安裝」圖示（螢幕加向下箭頭），點它 → 安裝。\n' +
        '2. 沒有圖示時：點右上角「⋮」選單，找「安裝應用程式」或「將此網站安裝為應用程式」。\n' +
        '安裝後桌面會出現遊戲圖示，點開就像 APP 一樣遊玩。';
    }
    if (kind === 'safari') {
      return '電腦安裝方式（Safari）：\n' +
        '點上方選單「檔案」→「加入 Dock」，之後從 Dock 圖示開啟即可像 APP 一樣遊玩。\n' +
        '（舊版 macOS 沒有這個選項時，改用 Chrome / Edge 開啟本頁再安裝。）';
    }
    if (kind === 'firefox') {
      return 'Firefox 不支援把網站安裝成 APP。\n' +
        '請改用 Chrome 或 Edge 開啟本頁，再到「🔌 外掛」清單點「💻 電腦安裝 APP」。';
    }
    return '電腦安裝方式：\n' +
      '用 Chrome 或 Edge 開啟本頁，點網址列右端的「安裝」圖示，\n' +
      '或開瀏覽器選單找「安裝應用程式」，安裝後從桌面圖示開啟。';
  }

  function showGuide() {
    alert(guideText()); // afk-ui 會把 alert 美化成深色卡片（同 afk-pwa 作法）
  }

  function doInstall() {
    if (installed || isStandalone()) {
      alert('已經安裝好了，從桌面圖示開啟即可。');
      refreshRow();
      return;
    }
    if (deferredPrompt) {
      var dp = deferredPrompt;
      deferredPrompt = null;
      try {
        var p = dp.prompt();
        if (p && p.catch) p.catch(function () { showGuide(); });
      } catch (e) {
        // prompt() 已被 afk-pwa 的安裝入口用過等情況 → 改跳說明
        showGuide();
        refreshRow();
        return;
      }
      if (dp.userChoice && dp.userChoice.then) {
        dp.userChoice.then(function (choice) {
          if (choice && choice.outcome === 'accepted') installed = true;
          refreshRow();
        }).catch(function () { refreshRow(); });
      }
      refreshRow();
      return;
    }
    showGuide();
  }

  // ----- 注入「🔌 外掛」清單頂部 -------------------------------------------
  function rowState() {
    if (installed || isStandalone()) return { btn: '已安裝', disabled: true, desc: '已用安裝版開啟，桌面圖示點開就能玩' };
    if (deferredPrompt) return { btn: '安裝', disabled: false, desc: '點「安裝」叫出系統安裝視窗，裝好桌面會有遊戲圖示' };
    return { btn: '安裝說明', disabled: false, desc: '把遊戲裝到電腦桌面，像 APP 一樣開啟（Chrome / Edge 支援）' };
  }

  function refreshRow() {
    var row = document.getElementById('afk-desktop-install-row');
    if (!row) return;
    var st = rowState();
    var btn = row.querySelector('#afk-desktop-install-btn');
    var desc = row.querySelector('#afk-desktop-install-desc');
    if (btn) { btn.textContent = st.btn; btn.disabled = st.disabled; btn.style.opacity = st.disabled ? '.55' : '1'; }
    if (desc) desc.textContent = st.desc;
  }

  function injectRow(overlay) {
    if (isMobile()) return; // 電腦專用；手機走 afk-pwa 既有入口
    if (overlay.querySelector('#afk-desktop-install-row')) { refreshRow(); return; }
    var list = overlay.querySelector('#afk-tg-list');
    if (!list) return;
    var st = rowState();
    var row = document.createElement('div');
    row.id = 'afk-desktop-install-row';
    row.setAttribute('style',
      'display:flex;align-items:center;gap:12px;padding:9px 10px;' +
      'border:1px solid #155e75;border-radius:10px;margin:12px 0 6px;background:#082f3a;');
    row.innerHTML =
      '<span style="flex:1;min-width:0;">' +
        '<span style="font-weight:600;">💻 電腦安裝 APP</span>' +
        '<span id="afk-desktop-install-desc" style="display:block;font-size:11px;color:#94a3b8;margin-top:2px;">' + st.desc + '</span>' +
      '</span>' +
      '<button type="button" id="afk-desktop-install-btn" ' + (st.disabled ? 'disabled ' : '') +
        'style="flex:none;background:#15803d;border:1px solid #16a34a;color:#fff;font-weight:700;' +
        'border-radius:8px;padding:8px 16px;cursor:pointer;font-family:inherit;' +
        (st.disabled ? 'opacity:.55;' : '') + '">' + st.btn + '</button>';
    // 清單最上方（搜尋篩選只動 label[data-tgrow]，本列不受影響、一直看得到）
    if (list.firstChild) list.insertBefore(row, list.firstChild);
    else list.appendChild(row);
    row.querySelector('#afk-desktop-install-btn').addEventListener('click', doInstall);
    refreshRow(); // 同步按鈕文字/停用狀態（standalone 已安裝等）
  }

  function scan() {
    var ov = document.getElementById('afk-toggles-overlay');
    if (ov) injectRow(ov);
  }

  function init() {
    installed = isStandalone();
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
      refreshRow();
    });
    window.addEventListener('appinstalled', function () {
      installed = true;
      deferredPrompt = null;
      refreshRow();
    });
    scan(); // 載入時面板已開著的情況
    if (window.MutationObserver && document.body) {
      // 外掛面板是 append 到 body 的 overlay，只盯 body 直接子節點即可，不掃整棵樹
      new MutationObserver(scan).observe(document.body, { childList: true });
    }
    window.AFK_DESKTOP_INSTALL = { install: doInstall, guide: guideText };
    console.log('[AFK-desktopinstall] hooks OK — 電腦安裝 APP 入口已掛「🔌 外掛」清單（永久、不設開關）。');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
