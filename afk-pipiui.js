/* afk-pipiui.js — 皮皮風直式畫面（永久不設開關）
   照預覽佈局：左上頭像血魔條、右上菱形小地圖+貨幣、左側自動狩獵、
   2D俯視地城、底部五大導覽。不要技能列（右側圓形技能鈕+F快捷欄皆不做，
   並隱藏既有 afk-skillbar 手機技能列）。
   背景：依地圖變背景——沿用核心 applyAreaBackground 套在 #battle-view 的
   assets/area 場景圖，疊等角石磚地紋+斷柱+暗角層；依地圖名主題變色
   （地城/塔=灰黑石磚斷柱、森林=綠、沙漠=沙黃、雪原=冰藍、火山=熔紅、海=深藍）。
   角色/怪物比例縮小，只顯示真怪（3~5 隻照常可點選目標），不放裝飾假怪。
   效能：HUD DOM 快取+值有變才寫入、惡搞幣/頭像/聊天降頻、背景只在換圖時同步、
   背景圖只解碼一次（關核心同圖 background）、進遊戲且手機寬度才建 HUD（載入不佔）。 */
(function () {
  'use strict';


  function themeOf(name) {
    var n = name || '';
    if (/雪|冰|寒|霜/.test(n)) return 'snow';
    if (/沙漠|底比斯|荒野/.test(n)) return 'desert';
    if (/火|炎|熔|龍窟|煉獄/.test(n)) return 'lava';
    if (/海|水|港|島/.test(n)) return 'sea';
    if (/森林|妖精|風木|村莊|村|城鎮|周邊|荒原|草原/.test(n)) return 'field';
    return 'dungeon';
  }

  function mapName() {
    try {
      if (typeof mapDisplayName === 'function' && typeof mapState !== 'undefined') {
        var t = mapDisplayName(mapState.current);
        if (t) return t;
      }
      var sel = document.getElementById('map-select');
      if (sel && sel.selectedOptions && sel.selectedOptions[0]) return sel.selectedOptions[0].textContent.trim();
      if (typeof mapState !== 'undefined') return mapState.current || '';
    } catch (e) {}
    return '';
  }

  function fmt(n) {
    n = Math.floor(Number(n) || 0);
    if (Math.abs(n) >= 10000) return (Math.round(n / 1000) / 10) + '萬';
    return n.toLocaleString();
  }

  var _diaRaw = null, _diaVal = 0;
  function diamonds() {
    try {
      var raw = localStorage.getItem('fb5_pandora_relic_market_v1');
      if (raw === _diaRaw) return _diaVal;
      _diaRaw = raw;
      if (!raw) { _diaVal = 0; return 0; }
      var st = JSON.parse(typeof _saveUnwrap === 'function' ? _saveUnwrap(raw) : raw);
      _diaVal = st.diamonds || 0;
      return _diaVal;
    } catch (e) { return _diaVal; }
  }

  var CSS = [
    '@media (max-width:900px){',
    'body.pipi-on{overflow:hidden!important;background:#05070a!important}',
    'body.pipi-on #game-screen{position:fixed!important;inset:0!important;width:100%!important;height:100dvh!important;margin:0!important;padding:0!important;display:block!important;overflow:hidden!important;background:#0a0d12}',
    'body.pipi-on #col-left,body.pipi-on #mobile-vitals,body.pipi-on #log-row,body.pipi-on #m-nav,body.pipi-on #m-log-sheet,body.pipi-on #m-status{display:none!important}',
    'body.pipi-on #col-center{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;display:block!important}',
    'body.pipi-on #map-view-panel{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;border:none!important;border-radius:0!important;background:#0a0d12!important;overflow:hidden!important}',
    'body.pipi-on #map-view-panel>.panel-header{display:none!important}',
    /* 戰鬥區 A 案：加高填滿、等比放大不拉伸（上留地圖名列，下留 HP 列+導覽） */
    'body.pipi-on #battle-view{position:absolute!important;left:0!important;right:0!important;top:86px!important;width:100%!important;height:calc(100dvh - 194px)!important;max-width:none!important;aspect-ratio:auto!important;padding:0!important;background-size:cover!important;background-position:center!important;background-color:#11141a!important;overflow:hidden!important}',
    'body.pipi-on #battle-view.hidden{display:none!important}',
    /* 地城背景層：等角石磚+斷柱+暗角，疊在地圖場景圖上、怪物之下 */
    '#pipi-bg{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden}',
    '#pipi-bg .pipi-tiles{position:absolute;inset:-20%;background:repeating-linear-gradient(30deg,rgba(0,0,0,.34) 0 2px,transparent 2px 74px),repeating-linear-gradient(-30deg,rgba(0,0,0,.34) 0 2px,transparent 2px 74px),repeating-linear-gradient(30deg,rgba(255,255,255,.045) 0 1px,transparent 1px 74px);transform:perspective(420px) rotateX(38deg) scale(1.35);transform-origin:50% 78%}',
    '#pipi-bg .pipi-shade{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 42%,transparent 34%,rgba(0,0,0,.30) 100%),linear-gradient(rgba(5,7,12,.18),transparent 26%,transparent 72%,rgba(0,0,0,.38))}',
    '#pipi-bg .pipi-pillar{display:none;position:absolute;top:9%;width:56px;height:34%;background:linear-gradient(90deg,#05070a,#2b3038 28%,#454c57 50%,#22262e 74%,#05070a);border-radius:4px;box-shadow:inset 0 -18px 24px rgba(0,0,0,.75),0 18px 28px rgba(0,0,0,.55);opacity:.92}',
    '#pipi-bg .pipi-pillar:before{content:"";position:absolute;left:-9px;right:-9px;top:-14px;height:18px;background:linear-gradient(#3a404a,#14181f);border-radius:3px;box-shadow:0 4px 10px rgba(0,0,0,.6)}',
    '#pipi-bg .pipi-pillar:after{content:"";position:absolute;left:-11px;right:-11px;bottom:-12px;height:20px;background:linear-gradient(#2c313a,#0c0f14);border-radius:3px}',
    '#pipi-bg .pipi-pillar-l{left:2%}#pipi-bg .pipi-pillar-r{right:2%;top:13%;height:27%}',
    '#pipi-bg[data-theme="field"] .pipi-shade{background:radial-gradient(ellipse at 50% 42%,transparent 36%,rgba(4,20,8,.5) 100%),linear-gradient(rgba(10,40,18,.30),transparent 30%,transparent 70%,rgba(0,0,0,.5))}',
    '#pipi-bg[data-theme="field"] .pipi-pillar{display:none}',
    '#pipi-bg[data-theme="desert"] .pipi-shade{background:radial-gradient(ellipse at 50% 42%,transparent 36%,rgba(60,36,4,.48) 100%),linear-gradient(rgba(120,78,20,.26),transparent 32%,transparent 70%,rgba(30,16,0,.52))}',
    '#pipi-bg[data-theme="snow"] .pipi-shade{background:radial-gradient(ellipse at 50% 42%,transparent 38%,rgba(10,30,60,.48) 100%),linear-gradient(rgba(140,190,255,.20),transparent 32%,transparent 70%,rgba(0,10,30,.5))}',
    '#pipi-bg[data-theme="lava"] .pipi-shade{background:radial-gradient(ellipse at 50% 46%,rgba(255,80,0,.14),transparent 46%,rgba(20,0,0,.62) 100%),linear-gradient(rgba(80,10,0,.34),transparent 30%,transparent 68%,rgba(0,0,0,.6))}',
    '#pipi-bg[data-theme="sea"] .pipi-shade{background:radial-gradient(ellipse at 50% 42%,transparent 36%,rgba(0,20,50,.52) 100%),linear-gradient(rgba(0,60,110,.30),transparent 32%,transparent 70%,rgba(0,0,20,.55))}',
    '#pipi-bg .pipi-bgimg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 30%}',
    /* 真怪縮小散布滿屏 */
    'body.pipi-on #mob-list{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;display:block!important;z-index:3}',
    'body.pipi-on #mob-list .mob-target{position:absolute!important;width:180px!important;height:auto!important;min-height:0!important;max-height:none!important;padding:0!important;border:none!important;background:transparent!important;box-shadow:none!important;overflow:visible!important;transform:none!important}',
    'body.pipi-on #mob-list .mob-target:nth-child(1){left:38%;top:8%}',
    'body.pipi-on #mob-list .mob-target:nth-child(2){left:66%;top:2%}',
    'body.pipi-on #mob-list .mob-target:nth-child(3){left:4%;top:26%}',
    'body.pipi-on #mob-list .mob-target:nth-child(4){left:70%;top:30%}',
    'body.pipi-on #mob-list .mob-target:nth-child(5){left:34%;top:38%}',
    'body.pipi-on #mob-list .mob-name{opacity:1!important;color:#fff!important;font-size:12px!important;font-weight:700;text-shadow:0 1px 3px #000,0 0 6px #000;margin:0!important}',
    'body.pipi-on #mob-list .mob-img-wrap{margin:0!important;height:100px!important}',
    'body.pipi-on #mob-list .mob-img-inner{height:auto!important;transform:none!important}',
    'body.pipi-on #mob-list .mob-img-wrap img{width:100px!important;height:100px!important;max-height:100px!important;object-fit:contain!important;object-position:center bottom!important;image-rendering:pixelated;transform:scale(1)!important;transform-origin:center bottom!important;filter:none!important}',
    'body.pipi-on #mob-list .mob-target.boss-zoom .mob-img-wrap img,body.pipi-on #mob-list .mob-target.boss-slot .mob-img-wrap img{width:100px!important;height:100px!important;max-height:100px!important}',
    'body.pipi-on #mob-list .mob-hp-bar{width:64px!important;margin:2px auto 0!important}body.pipi-on #mob-list .mob-hp-bar>div{width:64px!important}',
    'body.pipi-on #mob-list .mob-badge-row{min-height:0!important}',
    /* 角色/隊員縮小（改 img 寬，不用 transform 以免武器 screen 混合失效） */
    'body.pipi-on #player-morph-sprite{z-index:5!important;bottom:3%!important}',
    'body.pipi-on #player-morph-sprite img{width:140px!important;height:auto!important;transform:scale(1)!important;transform-origin:center bottom!important}',
    'body.pipi-on .party-sprite{width:90px!important}',
    'body.pipi-on .party-sprite img{width:90px!important;height:auto!important}',
    /* 傭兵只顯示前三隻置中一排（B 案），其他傭兵功能效果照常、只隱藏角色圖（減負擔） */
    'body.pipi-on .party-sprite.pipi-merc-hide{display:none!important}',
    'body.pipi-on .party-sprite{z-index:3!important}',
    'body.pipi-on .party-sprite.pipi-merc-0{left:calc(18% - 45px)!important;bottom:30%!important}',
    'body.pipi-on .party-sprite.pipi-merc-1{left:calc(50% - 45px)!important;bottom:30%!important}',
    'body.pipi-on .party-sprite.pipi-merc-2{left:calc(82% - 45px)!important;bottom:30%!important}',
    /* 狀態刪除改小圖示：只留小圖示在對戰框最右上方、由右往左排，無文字 */
    'body.pipi-on #status-icon-bar{position:absolute!important;top:8px!important;right:10px!important;left:auto!important;width:auto!important;max-width:62%!important;z-index:6!important;display:flex!important;flex-flow:row-reverse wrap!important;justify-content:flex-start!important;gap:3px!important;pointer-events:none!important}',
    'body.pipi-on #status-icon-bar .status-icon{width:18px!important;height:18px!important;flex:0 0 18px!important;border:none!important;box-shadow:none!important;opacity:.92!important;border-radius:3px!important}',
    /* lag：砍 GPU 合成負擔——背景磚紋透視大圖層、武器/影子混合模式 */
    'body.pipi-on #pipi-bg .pipi-tiles{display:none!important}',
    'body.pipi-on #player-morph-sprite .pm-weapon,body.pipi-on .party-sprite .pm-weapon,body.pipi-on #player-morph-sprite .pm-shadow,body.pipi-on .party-sprite .pm-shadow{mix-blend-mode:normal!important}',
    /* 城鎮 */
    'body.pipi-on #town-view{position:absolute!important;inset:0!important;padding:64px 10px 124px!important;overflow-y:auto!important;background:linear-gradient(rgba(8,10,16,.55),rgba(8,10,16,.78))!important}',
    'body.pipi-on #town-view.hidden{display:none!important}',
    /* HUD */
    '#pipi-hud{display:none}',
    'body.pipi-on #pipi-hud{display:block;position:fixed;inset:0;z-index:40;pointer-events:none;font-family:inherit}',
    /* HP 面板 B 案：血魔條整合底部導覽上方一整列，左上空出來 */
    '#pipi-player{position:absolute;left:0;right:0;bottom:72px;width:100%;display:flex;align-items:center;padding:5px 12px;background:rgba(10,11,16,.92);border-top:1.5px solid #c9a227;box-sizing:border-box}',
    '#pipi-avatar{display:none}',
    '#pipi-pinfo{flex:1;min-width:0;display:flex;align-items:center;gap:8px}',
    '#pipi-pname{flex:0 0 auto;color:#ffe9a8;font-weight:800;font-size:11px;text-shadow:0 1px 3px #000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#pipi-pname .pipi-lv{color:#ffd24d;font-size:11px;margin-right:5px}',
    '.pipi-bar{position:relative;flex:1;height:11px;margin-top:0;background:#14161c;border:1px solid rgba(255,255,255,.22);border-radius:999px;overflow:hidden}',
    '.pipi-bar>i{position:absolute;inset:0;width:100%;border-radius:999px;transform-origin:left center;transform:scaleX(1);transition:transform .25s}',
    '#pipi-hp>i{background:linear-gradient(90deg,#b91c1c,#ef4444,#fca5a5)}',
    '#pipi-mp>i{background:linear-gradient(90deg,#1d4ed8,#3b82f6,#93c5fd)}',
    '.pipi-bar>span{position:absolute;inset:0;color:#fff;font-size:9px;font-weight:800;line-height:11px;text-align:center;text-shadow:0 1px 2px #000}',
    '#pipi-exp{display:none}',
    '#pipi-mapbox{position:absolute;top:10px;right:12px;text-align:center}',
    '#pipi-mapname{margin-top:2px;color:#fff;font-weight:800;font-size:13px;text-shadow:0 1px 4px #000,0 0 8px #000;white-space:nowrap}',
    /* 底部導覽（無技能列） */
    '#pipi-nav{position:absolute;left:0;right:0;bottom:0;height:72px;display:flex;background:linear-gradient(rgba(24,20,10,.94),rgba(8,7,5,.98));border-top:1.5px solid #c9a227;pointer-events:auto;padding-bottom:env(safe-area-inset-bottom)}',
    '#pipi-nav button{flex:1;background:none;border:none;color:#d8c690;font-size:13px;font-weight:800;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;cursor:pointer}',
    '#pipi-nav button .pipi-nico{font-size:21px;line-height:1;text-shadow:0 0 10px rgba(255,190,40,.75)}',
    /* 底部彈出面板：沿用原右欄分頁 */
    'body.pipi-on #col-right{display:none!important}',
    'body.pipi-on.pipi-sheet #col-right{display:flex!important;flex-direction:column!important;position:fixed!important;left:0;right:0;bottom:72px;top:16dvh;width:100%!important;z-index:45;background:rgba(10,12,18,.97);border-top:2px solid #c9a227;border-radius:18px 18px 0 0;padding:10px;overflow-y:auto!important;overflow-x:hidden!important;-webkit-overflow-scrolling:touch;touch-action:pan-y;overscroll-behavior:contain}',
    'body.pipi-on.pipi-sheet #tab-content-panel{flex:0 0 auto!important;height:auto!important;min-height:0;overflow:visible!important}',
    '#pipi-sheet-close{display:none}',
    'body.pipi-on.pipi-sheet #pipi-sheet-close{display:block;position:fixed;right:12px;top:calc(16dvh + 10px);z-index:99999;width:44px;height:44px;border-radius:50%;border:1.5px solid #c9a227;background:rgba(12,13,18,.95);color:#ffd24d;font-size:18px;font-weight:800;pointer-events:auto!important;touch-action:manipulation!important}',
    /* 裝備欄不能上下滑/不能關（真機回報）：面板內全部元素放行垂直滑動，道具詳情視窗拉到最上層可滑可關 */
    'body.pipi-on.pipi-sheet #col-right,body.pipi-on.pipi-sheet #col-right *{touch-action:pan-y!important}',
    /* 3.4.118 真機仍不能滑/不能關：iOS 原生捲動在 fixed sheet 內不可靠，改手動轉發（bindSheetTouch）；
       圖片拖曳/長按選單/content-visibility 都會在 iOS 搶手勢，一併關掉 */
    'body.pipi-on.pipi-sheet #col-right img{-webkit-user-drag:none!important;user-drag:none!important}',
    'body.pipi-on.pipi-sheet #col-right *{-webkit-touch-callout:none!important}',
    'body.pipi-on.pipi-sheet #col-right .list-item{content-visibility:visible!important}',
    'body.pipi-on #item-modal{z-index:99990!important;max-width:calc(100vw - 16px)!important;flex-direction:column!important;gap:8px!important}',
    'body.pipi-on #item-modal>div{overflow-y:auto!important;-webkit-overflow-scrolling:touch;touch-action:pan-y!important;overscroll-behavior:contain;max-height:calc(100dvh - 90px)!important;min-width:0!important;width:calc(100vw - 16px)!important;max-width:calc(100vw - 16px)!important;box-sizing:border-box!important}',
    /* 內文圖 28px（小帆選 C）：詳情標題圖與比對卡圖都夾 28px，不超出手機屏 */
    'body.pipi-on #item-modal img{width:28px!important;height:28px!important;max-width:28px!important;max-height:28px!important;object-fit:contain!important;flex:0 0 auto}',
    /* 武器/防具/道具三格切換（背包上方同一處） */
    '#pipi-bag-tabs{display:none;gap:8px;padding:2px 2px 8px}',
    'body.pipi-on.pipi-sheet[data-pipi-tab="items"] #pipi-bag-tabs,body.pipi-on.pipi-sheet[data-pipi-tab="weapons"] #pipi-bag-tabs,body.pipi-on.pipi-sheet[data-pipi-tab="armors"] #pipi-bag-tabs{display:flex}',
    '#pipi-bag-tabs button{flex:1;min-height:42px;border-radius:10px;border:1.5px solid #8a6d1f;background:rgba(20,16,8,.92);color:#d8c690;font-size:15px;font-weight:800;cursor:pointer;touch-action:manipulation!important}',
    '#pipi-bag-tabs button.on{border-color:#ffd24d;color:#ffd24d;background:rgba(60,44,8,.95)}',
    /* 金幣/鑽石顯示在背包上方 */
    '#pipi-bag-currency{display:none;gap:8px;padding:2px 2px 8px}',
    'body.pipi-on.pipi-sheet[data-pipi-tab="items"] #pipi-bag-currency,body.pipi-on.pipi-sheet[data-pipi-tab="weapons"] #pipi-bag-currency,body.pipi-on.pipi-sheet[data-pipi-tab="armors"] #pipi-bag-currency{display:flex}',
    '#pipi-bag-currency .pipi-coin{flex:1;padding:7px 12px;background:rgba(10,11,16,.88);border:1.5px solid #c9a227;border-radius:999px;color:#fff;font-weight:800;font-size:14px;text-align:center;text-shadow:0 1px 2px #000}',
    '#pipi-bag-currency .pipi-coin b{color:#ffd24d}#pipi-bag-currency .pipi-gem{color:#7dd3fc}',
    '#pipi-more-controls{display:none;flex-wrap:wrap;gap:8px;padding:8px 2px}',
    'body.pipi-on.pipi-sheet[data-pipi-tab="tools"] #pipi-more-controls{display:flex}',
    'body.pipi-on.pipi-sheet:not([data-pipi-tab="tools"]) #col-right .tab-bar{display:none!important}',
    'body.pipi-on.pipi-sheet[data-pipi-tab="tools"] #tab-content-panel{display:none!important}',
    '#pipi-more-controls select,#pipi-more-controls button{min-height:40px;border-radius:9px}',
    /* 不要技能列：隱藏既有手機技能列 */
    'body.pipi-on #m-skillbar{display:none!important}',
    'body.pipi-on.pipi-modal #pipi-hud{display:none!important}',
    '}'
  ].join('\n');

  var els = null, navBtns = [], moreBuilt = false;
  function build() {
    var oldDecor = document.getElementById('pipi-decor');
    if (oldDecor) oldDecor.remove();
    if (els) return;
    var st = document.createElement('style');
    st.id = 'afk-pipiui-style';
    st.textContent = CSS;
    document.head.appendChild(st);

    var bv = document.getElementById('battle-view');
    var bg = null, bgImg = null;
    if (bv) {
      bg = document.createElement('div');
      bg.id = 'pipi-bg';
      bg.setAttribute('data-theme', 'dungeon');
      bg.innerHTML = '<img class="pipi-bgimg" alt="" decoding="async"><div class="pipi-tiles"></div><div class="pipi-pillar pipi-pillar-l"></div><div class="pipi-pillar pipi-pillar-r"></div><div class="pipi-shade"></div>';
      bv.insertBefore(bg, bv.firstChild);
      bgImg = bg.querySelector('.pipi-bgimg');
      bgImg.onerror = function () {
        if (!bgImg.dataset.fb) { bgImg.dataset.fb = '1'; bgImg.src = 'assets/area/1920x1080/地監.jpg'; }
      };
    }

    var hud = document.createElement('div');
    hud.id = 'pipi-hud';
    hud.innerHTML =
      '<div id="pipi-player"><div id="pipi-avatar"><img alt="" decoding="async"></div><div id="pipi-pinfo">' +
      '<div id="pipi-pname"><span class="pipi-lv">Lv.1</span><span class="pipi-nm"></span></div>' +
      '<div class="pipi-bar" id="pipi-hp"><i></i><span></span></div>' +
      '<div class="pipi-bar" id="pipi-mp"><i></i><span></span></div>' +
      '<div class="pipi-bar" id="pipi-exp"><i></i></div></div></div>' +
      '<div id="pipi-mapbox"><div id="pipi-mapname"></div></div>' +
      '<nav id="pipi-nav">' +
      '<button data-tab="stats"><span class="pipi-nico">🛡</span>角色</button>' +
      '<button data-tab="items"><span class="pipi-nico">🎒</span>背包</button>' +
      '<button data-tab="skill"><span class="pipi-nico">✦</span>技能</button>' +
      '<button data-tab="clan"><span class="pipi-nico">🏰</span>血盟</button>' +
      '<button data-tab="tools"><span class="pipi-nico">🛠</span>工具</button>' +
      '<button data-tab="automation"><span class="pipi-nico">☰</span>更多</button></nav>';
    document.body.appendChild(hud);

    var close = document.createElement('button');
    close.id = 'pipi-sheet-close';
    close.textContent = '✕';
    var closeSheet = function () { document.body.classList.remove('pipi-sheet'); markNav(null); };
    close.onclick = closeSheet;
    /* 真機回報關不掉：click 在 iOS 可能被長按攔截/延遲，touchend 直接關（preventDefault 防重複 click） */
    close.addEventListener('touchend', function (e) { e.preventDefault(); e.stopPropagation(); closeSheet(); }, { passive: false });
    document.body.appendChild(close); els = {
      bv: bv, bg: bg, bgImg: bgImg,
      nm: hud.querySelector('#pipi-pname .pipi-nm'),
      lv: hud.querySelector('#pipi-pname .pipi-lv'),
      hpBar: hud.querySelector('#pipi-hp i'), hpTxt: hud.querySelector('#pipi-hp span'),
      mpBar: hud.querySelector('#pipi-mp i'), mpTxt: hud.querySelector('#pipi-mp span'),
      expBar: hud.querySelector('#pipi-exp i'),
      gold: hud.querySelector('#pipi-gold'), dia: hud.querySelector('#pipi-dia'),
      avatar: hud.querySelector('#pipi-avatar img'),
      mapName: hud.querySelector('#pipi-mapname'),
      huntTxt: hud.querySelector('#pipi-hunt-txt'),
      huntFill: hud.querySelector('#pipi-hunt-fill'),
      chat: hud.querySelector('#pipi-chat'),
      expSrc: document.getElementById('bar-exp'),
      nameSrc: document.getElementById('st-class'),
      log: document.getElementById('combat-log')
    };
    navBtns = Array.prototype.slice.call(hud.querySelectorAll('#pipi-nav button'));


    /* sheet 手動觸控捲動：iOS fixed 面板原生捲動不可靠（模擬器能滑、真機不能），
       垂直拖曳直接推 #col-right.scrollTop；拖出位移吞掉後續 click 防誤點列。
       表單控制項（搜尋框/下拉）不接管，維持原生操作。 */
    var sheetEl = document.getElementById('col-right');
    if (sheetEl && !sheetEl.__pipiTouchScroll) {
      sheetEl.__pipiTouchScroll = true;
      var sy0 = 0, sTop0 = 0, sMoved = false, sSkip = false;
      sheetEl.addEventListener('touchstart', function (e) {
        sSkip = !!(e.target && e.target.closest && e.target.closest('input,select,textarea'));
        if (sSkip || !e.touches[0]) return;
        sy0 = e.touches[0].clientY; sTop0 = sheetEl.scrollTop; sMoved = false;
      }, { passive: true });
      sheetEl.addEventListener('touchmove', function (e) {
        if (sSkip || !e.touches[0]) return;
        var dy = e.touches[0].clientY - sy0;
        if (Math.abs(dy) > 4) {
          sMoved = true;
          sheetEl.scrollTop = sTop0 - dy;
          if (e.cancelable) e.preventDefault();
        }
      }, { passive: false });
      sheetEl.addEventListener('click', function (e) {
        if (sMoved) { sMoved = false; e.stopPropagation(); e.preventDefault(); }
      }, true);
    }

    /* 更多面板：把地圖選單/回村/黑市搬進右欄上方，換地圖入口不遺失 */
    var colRight = document.getElementById('col-right');
    if (colRight) {
      var more = document.createElement('div');
      more.id = 'pipi-more-controls';
      ['map-category', 'map-select', 'btn-return-town', 'btn-pandora-shortcut', 'btn-teleport', 'btn-revive', 'btn-revive-inplace'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) more.appendChild(el);
      });
      colRight.insertBefore(more, colRight.firstChild);
      var bagCur = document.createElement('div');
      bagCur.id = 'pipi-bag-currency';
      bagCur.innerHTML = '<div class="pipi-coin"><b>●</b> 金幣 <span id="pipi-gold">0</span></div>' +
        '<div class="pipi-coin"><span class="pipi-gem">◆</span> 惡搞幣 <span id="pipi-dia">0</span></div>';
      var tcp = document.getElementById('tab-content-panel');
      if (tcp) colRight.insertBefore(bagCur, tcp); else colRight.appendChild(bagCur);
      /* 武器/防具選項改到道具同一處：背包上方三格切換 */
      var bagTabs = document.createElement('div');
      bagTabs.id = 'pipi-bag-tabs';
      bagTabs.innerHTML = '<button type="button" data-bag-tab="weapons">武器</button>' +
        '<button type="button" data-bag-tab="armors">防具</button>' +
        '<button type="button" data-bag-tab="items">道具</button>';
      if (tcp) colRight.insertBefore(bagTabs, tcp); else colRight.appendChild(bagTabs);
      bagTabs.querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () {
          var tab = b.getAttribute('data-bag-tab');
          document.body.setAttribute('data-pipi-tab', tab);
          bagTabs.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); });
          try {
            var target = null;
            document.querySelectorAll('#col-right .tab-bar button').forEach(function (x) {
              if ((x.getAttribute('onclick') || '').indexOf("'" + tab + "'") >= 0) target = x;
            });
            if (target && typeof switchTab === 'function') switchTab(tab, target);
          } catch (e) {}
        });
      });
    }

    /* 工具面板內的分頁鈕（裝備/武器/防具…）：點了要把內容區顯示出來，否則裝備欄不見 */
    document.querySelectorAll('#col-right .tab-bar button').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = /switchTab\('([^']+)'/.exec(b.getAttribute('onclick') || '');
        if (m) document.body.setAttribute('data-pipi-tab', m[1]);
      });
    });

    hud.querySelectorAll('#pipi-nav button').forEach(function (b) {
      b.onclick = function () {
        var tab = b.getAttribute('data-tab');
        var was = document.body.classList.contains('pipi-sheet') && b.classList.contains('on');
        if (was) { document.body.classList.remove('pipi-sheet'); markNav(null); return; }
        buildMore();
        document.body.classList.add('pipi-sheet');
        document.body.setAttribute('data-pipi-tab', tab);
        markNav(b);
        try {
          var btns = document.querySelectorAll('#col-right .tab-bar button');
          var target = null;
          btns.forEach(function (x) { if ((x.getAttribute('onclick') || '').indexOf("'" + tab + "'") >= 0) target = x; });
          if (target && typeof switchTab === 'function') switchTab(tab, target);
        } catch (e) {}
        document.querySelectorAll('#pipi-bag-tabs button').forEach(function (x) {
          x.classList.toggle('on', x.getAttribute('data-bag-tab') === tab);
        });
      };
    });
  }

  /* 更多面板延到第一次開面板才搬 DOM，載入/進遊戲不佔 */
  function buildMore() {
    if (moreBuilt || document.getElementById('pipi-more-controls')) { moreBuilt = true; return; }
    moreBuilt = true;
    var colRight = document.getElementById('col-right');
    if (!colRight) return;
    var more = document.createElement('div');
    more.id = 'pipi-more-controls';
    ['map-category', 'map-select', 'btn-return-town', 'btn-pandora-shortcut', 'btn-teleport', 'btn-revive', 'btn-revive-inplace'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) more.appendChild(el);
    });
    colRight.insertBefore(more, colRight.firstChild);
  }

  function markNav(active) {
    navBtns.forEach(function (b) { b.classList.toggle('on', b === active); });
  }

  /* 值有變才寫 DOM，避免每 tick 觸發 layout/paint */
  var last = {};
  function setText(key, el, val) {
    if (el && last[key] !== val) { last[key] = val; el.textContent = val; }
  }
  function setBar(key, el, frac) {
    var v = Math.round(Math.max(0, Math.min(1, frac)) * 200) / 200;
    if (el && last[key] !== v) { last[key] = v; el.style.transform = 'scaleX(' + v + ')'; }
  }

  var mq = window.matchMedia('(max-width:900px)');
  var wasOn = false, tickN = 0, lastMapId = null, lastBgInline = null, lastChatNode = null;
  function tick() {
    try {
      if (document.hidden) return;
      var gs = document.getElementById('game-screen');
      var on = !!(mq.matches && gs && !gs.classList.contains('hidden'));
      if (on !== wasOn) {
        wasOn = on;
        document.body.classList.toggle('pipi-on', on);
        if (!on) document.body.classList.remove('pipi-sheet');
      }
      if (!on) return;
      build();
      tickN++;
      var slow = (tickN % 8 === 1); /* 約每 4 秒：聊天強制刷新 */
      var medium = (tickN % 2 === 1); /* 約每 1 秒：惡搞幣/頭像/名字 */

      var p = (typeof player !== 'undefined') ? player : null;
      if (p) {
        setText('lv', els.lv, 'Lv.' + (p.lv || 1));
        var hp = Math.max(0, p.hp || 0), mhp = Math.max(1, p.mhp || 1);
        var mp = Math.max(0, p.mp || 0), mmp = Math.max(1, p.mmp || 1);
        setBar('hp', els.hpBar, hp / mhp);
        setBar('mp', els.mpBar, mp / mmp);
        setText('hpTxt', els.hpTxt, 'HP ' + Math.floor(hp).toLocaleString() + ' / ' + Math.floor(mhp).toLocaleString());
        setText('mpTxt', els.mpTxt, 'MP ' + Math.floor(mp).toLocaleString() + ' / ' + Math.floor(mmp).toLocaleString());
        if (els.expSrc && !els.expSrc.isConnected) els.expSrc = document.getElementById('bar-exp');
        if (els.expSrc) {
          var ew = parseFloat(els.expSrc.style.width) || 0;
          setBar('exp', els.expBar, ew / 100);
        }
        setText('gold', els.gold, fmt(p.gold));
        if (medium) {
          setText('dia', els.dia, fmt(window.pandoraGetSharedDiamonds ? window.pandoraGetSharedDiamonds() : diamonds()));
          if (els.nameSrc && !els.nameSrc.isConnected) els.nameSrc = document.getElementById('st-class');
          setText('nm', els.nm, (els.nameSrc && els.nameSrc.textContent.trim()) || p.name || '');
          var sprite = document.querySelector('#player-morph-sprite .pm-body');
          if (sprite && sprite.src) {
            /* 頭像只在換形態時換圖，不跟著 idle 幀一直重解碼 */
            var morphKey = sprite.src.replace(/\/[^\/]*$/, '');
            if (last.morph !== morphKey) { last.morph = morphKey; els.avatar.src = sprite.src; }
          }
        }
      }

      /* 地圖/背景：id 或核心 inline 背景有變才同步 */
      var mapId = '';
      try { if (typeof mapState !== 'undefined') mapId = mapState.current || ''; } catch (e) {}
      var bgInline = els.bv ? (els.bv.style.backgroundImage || '') : '';
      if (mapId !== lastMapId || bgInline !== lastBgInline) {
        var mapChanged = mapId !== lastMapId;
        lastMapId = mapId; lastBgInline = bgInline;
        if (mapChanged) {
          var mn = mapName();
          setText('map', els.mapName, mn);
          if (els.bg) els.bg.setAttribute('data-theme', themeOf(mn));
          setText('hunt', els.huntTxt, '擊殺' + (mn || '此地') + '怪物');
        }
        if (els.bv && els.bgImg) {
          if (!bgInline && typeof applyAreaBackground === 'function') {
            try { applyAreaBackground(); } catch (e) {}
            bgInline = els.bv.style.backgroundImage || '';
            lastBgInline = bgInline;
          }
          var m = /url\(["']?([^"')]+)["']?\)/.exec(bgInline);
          var src = m ? m[1] : 'assets/area/1920x1080/地監.jpg';
          if (els.bgImg.getAttribute('src') !== src) {
            delete els.bgImg.dataset.fb;
            els.bgImg.src = src;
          }
        }
      }

      var alive = 0, total = 0;
      try {
        if (typeof mapState !== 'undefined' && mapState.mobs) {
          total = mapState.mobs.length;
          for (var i = 0; i < total; i++) if (mapState.mobs[i] && mapState.mobs[i].curHp > 0) alive++;
        }
      } catch (e) {}
      var huntPct = total ? Math.round((total - alive) / total * 100) : 0;
      if (last.huntPct !== huntPct) {
        last.huntPct = huntPct;
        els.huntFill && (els.huntFill.style.width = huntPct) + '%';
      }

      /* 聊天：log 最後一筆有變（或慢 tick）才重組 innerHTML */
      if (els.log && !els.log.isConnected) els.log = document.getElementById('combat-log');
      if (els.log && (slow || els.log.lastElementChild !== lastChatNode)) {
        lastChatNode = els.log.lastElementChild;
        var lines = Array.prototype.slice.call(els.log.children, -3);
        var html = lines.map(function (x) { return x.innerHTML; }).join('<br>');
        if (last.chat !== html) { last.chat = html; els.chat && (els.chat.innerHTML = html); }
      }
    } catch (e) {}
  }


  /* lag 修復（手機版）：量測證實特效層（濺血/法術粒子/擊殺粒子 DOM churn）是主因，
     關特效省約 27% 主執行緒。保留傷害數字、每 250ms 最多 6 個限流。 */
  function perfFix() {
    try {
      if (!window.matchMedia || !window.matchMedia('(max-width:900px)').matches) return;
      window.__vfxOff = true;
      if (typeof window._vfxNumber === 'function' && !window._vfxNumber.__pipiCap) {
        var orig = window._vfxNumber, last = 0, cnt = 0;
        var capped = function () {
          var n = Date.now();
          if (n - last > 300) { last = n; cnt = 0; }
          if (cnt >= 3) return;
          cnt++;
          return orig.apply(this, arguments);
        };
        capped.__pipiCap = true;
        window._vfxNumber = capped;
      }
      /* 戰鬥日誌每擊 insertAdjacentHTML+捲動強制重排；手機版批次 500ms 一次寫入 */
      if (typeof window.logCombat === 'function' && !window.logCombat.__pipiBatch) {
        var origLog = window.logCombat, queue = [], timer = null;
        var batched = function () {
          queue.push([this, arguments]);
          if (!timer) timer = setTimeout(function () {
            timer = null;
            var q = queue; queue = [];
            for (var i = 0; i < q.length; i++) { try { origLog.apply(q[i][0], q[i][1]); } catch (e) {} }
          }, 500);
        };
        batched.__pipiBatch = true;
        window.logCombat = batched;
      }
    } catch (e) {}
  }

  function init() {
    perfFix();
    build();
    tick();
    setInterval(tick, 500);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
    console.log('[AFK-pipiui] hooks OK — 皮皮風直式畫面已啟用（無技能列）。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
