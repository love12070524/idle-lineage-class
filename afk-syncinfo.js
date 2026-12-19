/* ============================================================================
 * afk-syncinfo.js — 首頁顯示「原作者 + 加掛版版本號」
 *
 * 本專案自 2026-07 起獨立維護、不再跟進原作者版本;首頁(#main-menu)保留
 * 原作者署名與正版連結,並顯示加掛版自己的版本號(讀根目錄 version.json 的
 * app 欄位,由 /release 發版時 bump),玩家回報問題時能講出所在版本。
 *   - 純讀取 version.json,讀不到就只藏版本列,不影響遊戲。
 *   - 檔名沿用歷史名稱(原本顯示「原版最後同步時間」),避免改名折騰快取與引用。
 *
 * 掛接:在 index.html 的 </body> 前加一行 <script src="afk-syncinfo.js"></script>
 * ========================================================================== */
(function () {
  'use strict';
  if (window.AFK_TOGGLES && !AFK_TOGGLES.enabled('skin')) return;   // 🎚️ 外掛開關:與 afk-skin 共用「首頁外掛入口/資訊」一顆開關(都是純首頁視覺)

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  // 最後更新時間顯示：優先用 version.json 的 buildAt(完整「YYYY-MM-DD HH:MM」台灣時間)；
  //   舊版 version.json 無 buildAt 時退回 build(「MMDD-HHMM」)格式化成「MM/DD HH:MM」(無年份)。
  function fmtUpdTime(buildAt, build) {
    if (buildAt && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(buildAt)) return buildAt;
    var m = /^(\d{2})(\d{2})-(\d{2})(\d{2})$/.exec(build || '');
    return m ? (m[1] + '/' + m[2] + ' ' + m[3] + ':' + m[4]) : '';
  }

  function injectCSS() {
    if (document.getElementById('afk-syncinfo-style')) return;
    var s = document.createElement('style');
    s.id = 'afk-syncinfo-style';
    s.textContent =
      '#afk-syncinfo,#afk-syncinfo-links{color:#64748b;font-size:12px;text-align:center;letter-spacing:.3px;line-height:1.6;}' +
      '.afk-si-row{margin-top:1px;}' +
      '.afk-si-link{color:#7dd3fc;text-decoration:underline;}' +
      '.afk-si-dot{color:#475569;margin:0 5px;}' +
      // 原作者名:彩虹漸層流動(會動)
      '.afk-si-name{font-weight:bold;background:linear-gradient(90deg,#f472b6,#fb923c,#fde047,#34d399,#22d3ee,#a78bfa,#f472b6);background-size:220% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:afk-si-flow 6s linear infinite;}' +
      '@keyframes afk-si-flow{to{background-position:220% 0;}}';
    document.head.appendChild(s);
  }

  function init() {
    var menu = document.getElementById('main-menu');
    if (!menu) { console.warn('[AFK-syncinfo] 找不到 #main-menu,原作者/最後同步資訊不顯示。'); return; }
    if (document.getElementById('afk-syncinfo')) return;
    injectCSS();
    // 頂部:本次更新內容(原作者署名與最後同步時間已依需求移除)
    var foot = document.createElement('div');
    foot.id = 'afk-syncinfo';
    foot.innerHTML =
      '<div class="afk-si-row" style="color:#fcd34d;font-weight:bold;">✨ 本次更新</div>' +
      '<div class="afk-si-row">同步上游 v4.0：煉獄模式・雙匕首・新套裝</div>' +
      '<div class="afk-si-row">100 級轉生系統（席琳神殿・艾蕾娜）</div>' +
      '<div class="afk-si-row">菁英變異怪・每日懸賞・成就稱號・寶石鑲嵌</div>' +
      '<div class="afk-si-row">無盡試煉塔・今日熱點・週末活動</div>' +
      '<div class="afk-si-row">變身大改版：屬性加成・稀有金色・圖鑑收藏</div>' +
      '<div class="afk-si-row">強化上限 +20・遺物強化卷軸・賦予卷軸</div>' +
      '<div class="afk-si-row">召喚術 68/72 階上限 2 隻</div>';
    menu.appendChild(foot);
    console.log('[AFK-syncinfo] hooks OK — 首頁顯示原作者與加掛版版本號。');

  }

  ready(init);
})();
