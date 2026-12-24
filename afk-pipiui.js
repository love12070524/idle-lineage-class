/* afk-pipiui.js — 皮皮風直式畫面（永久不設開關）
   照預覽佈局：左上頭像血魔條、右上菱形小地圖+貨幣、左側自動狩獵、
   2D俯視地城滿屏怪、底部五大導覽。不要技能列（右側圓形技能鈕+F快捷欄皆不做，
   並隱藏既有 afk-skillbar 手機技能列）。
   背景：依地圖變背景——沿用核心 applyAreaBackground 套在 #battle-view 的
   assets/area 場景圖，疊等角石磚地紋+斷柱+暗角層；依地圖名主題變色
   （地城/塔=灰黑石磚斷柱、森林=綠、沙漠=沙黃、雪原=冰藍、火山=熔紅、海=深藍）。
   角色/怪物比例縮小、裝飾怪散布滿屏（真怪 3~5 隻照常可點選目標）。 */
(function () {
  'use strict';

  var DECOR = [
    ['哥布林', 6, 20, 92], ['妖魔', 78, 17, 88], ['狼人', 58, 26, 96],
    ['克特', 3, 46, 90], ['地靈', 84, 42, 84], ['哥布林', 22, 62, 86],
    ['妖魔', 70, 60, 92], ['狼人', 40, 74, 88], ['克特', 86, 72, 90],
    ['地靈', 12, 80, 82], ['哥布林', 60, 84, 84]
  ];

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

  function diamonds() {
    try {
      var raw = localStorage.getItem('fb5_pandora_relic_market_v1');
      if (!raw) return 0;
      var st = JSON.parse(typeof _saveUnwrap === 'function' ? _saveUnwrap(raw) : raw);
      return st.diamonds || 0;
    } catch (e) { return 0; }
  }

  var CSS = [
    '@media (max-width:900px){',
    'body.pipi-on{overflow:hidden!important;background:#05070a!important}',
    'body.pipi-on #game-screen{position:fixed!important;inset:0!important;width:100%!important;height:100dvh!important;margin:0!important;padding:0!important;display:block!important;overflow:hidden!important;background:#0a0d12}',
    'body.pipi-on #col-left,body.pipi-on #mobile-vitals,body.pipi-on #log-row,body.pipi-on #m-nav,body.pipi-on #m-log-sheet,body.pipi-on #m-status{display:none!important}',
    'body.pipi-on #col-center{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;display:block!important}',
    'body.pipi-on #map-view-panel{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;border:none!important;border-radius:0!important;background:#0a0d12!important;overflow:hidden!important}',
    'body.pipi-on #map-view-panel>.panel-header{display:none!important}',
    /* 戰鬥區滿版直式，背景圖依地圖（核心套圖）cover 裁切 */
    'body.pipi-on #battle-view{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;aspect-ratio:auto!important;padding:0!important;background-size:cover!important;background-position:center 30%!important;background-color:#11141a!important;overflow:hidden!important}',
    'body.pipi-on #battle-view.hidden{display:none!important}',
    /* 地城背景層：等角石磚+斷柱+暗角，疊在地圖場景圖上、怪物之下 */
    '#pipi-bg{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden}',
    '#pipi-bg .pipi-tiles{position:absolute;inset:-20%;background:repeating-linear-gradient(30deg,rgba(0,0,0,.34) 0 2px,transparent 2px 74px),repeating-linear-gradient(-30deg,rgba(0,0,0,.34) 0 2px,transparent 2px 74px),repeating-linear-gradient(30deg,rgba(255,255,255,.045) 0 1px,transparent 1px 74px);transform:perspective(420px) rotateX(38deg) scale(1.35);transform-origin:50% 78%}',
    '#pipi-bg .pipi-shade{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 42%,transparent 34%,rgba(0,0,0,.52) 100%),linear-gradient(rgba(5,7,12,.34),transparent 26%,transparent 68%,rgba(0,0,0,.55))}',
    '#pipi-bg .pipi-pillar{position:absolute;top:9%;width:56px;height:34%;background:linear-gradient(90deg,#05070a,#2b3038 28%,#454c57 50%,#22262e 74%,#05070a);border-radius:4px;box-shadow:inset 0 -18px 24px rgba(0,0,0,.75),0 18px 28px rgba(0,0,0,.55);opacity:.92}',
    '#pipi-bg .pipi-pillar:before{content:"";position:absolute;left:-9px;right:-9px;top:-14px;height:18px;background:linear-gradient(#3a404a,#14181f);border-radius:3px;box-shadow:0 4px 10px rgba(0,0,0,.6)}',
    '#pipi-bg .pipi-pillar:after{content:"";position:absolute;left:-11px;right:-11px;bottom:-12px;height:20px;background:linear-gradient(#2c313a,#0c0f14);border-radius:3px}',
    '#pipi-bg .pipi-pillar-l{left:2%}#pipi-bg .pipi-pillar-r{right:2%;top:13%;height:27%}',
    '#pipi-bg[data-theme="field"] .pipi-shade{background:radial-gradient(ellipse at 50% 42%,transparent 36%,rgba(4,20,8,.5) 100%),linear-gradient(rgba(10,40,18,.30),transparent 30%,transparent 70%,rgba(0,0,0,.5))}',
    '#pipi-bg[data-theme="field"] .pipi-pillar{display:none}',
    '#pipi-bg[data-theme="desert"] .pipi-shade{background:radial-gradient(ellipse at 50% 42%,transparent 36%,rgba(60,36,4,.48) 100%),linear-gradient(rgba(120,78,20,.26),transparent 32%,transparent 70%,rgba(30,16,0,.52))}',
    '#pipi-bg[data-theme="snow"] .pipi-shade{background:radial-gradient(ellipse at 50% 42%,transparent 38%,rgba(10,30,60,.48) 100%),linear-gradient(rgba(140,190,255,.20),transparent 32%,transparent 70%,rgba(0,10,30,.5))}',
    '#pipi-bg[data-theme="lava"] .pipi-shade{background:radial-gradient(ellipse at 50% 46%,rgba(255,80,0,.14),transparent 46%,rgba(20,0,0,.62) 100%),linear-gradient(rgba(80,10,0,.34),transparent 30%,transparent 68%,rgba(0,0,0,.6))}',
    '#pipi-bg[data-theme="sea"] .pipi-shade{background:radial-gradient(ellipse at 50% 42%,transparent 36%,rgba(0,20,50,.52) 100%),linear-gradient(rgba(0,60,110,.30),transparent 32%,transparent 70%,rgba(0,0,20,.55))}',
    /* 裝飾怪：滿屏感，不可點、不擋真怪 */
    '#pipi-decor{position:absolute;inset:0;z-index:1;pointer-events:none}',
    '#pipi-decor img{position:absolute;object-fit:contain;image-rendering:pixelated;filter:drop-shadow(0 10px 8px rgba(0,0,0,.65)) brightness(.92)}',
    '#pipi-decor .pipi-decor-name{position:absolute;transform:translate(-50%,-100%);color:#f5e9c9;font-size:11px;font-weight:700;text-shadow:0 1px 3px #000,0 0 6px #000;white-space:nowrap}',
    /* 真怪縮小散布滿屏 */
    'body.pipi-on #mob-list{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;display:block!important;z-index:3}',
    'body.pipi-on #mob-list .mob-target{position:absolute!important;width:118px!important;height:auto!important;min-height:0!important;padding:0!important;border:none!important;background:transparent!important;box-shadow:none!important;overflow:visible!important;transform:none!important}',
    'body.pipi-on #mob-list .mob-target:nth-child(1){left:34%;top:30%}',
    'body.pipi-on #mob-list .mob-target:nth-child(2){left:62%;top:22%}',
    'body.pipi-on #mob-list .mob-target:nth-child(3){left:8%;top:42%}',
    'body.pipi-on #mob-list .mob-target:nth-child(4){left:70%;top:48%}',
    'body.pipi-on #mob-list .mob-target:nth-child(5){left:24%;top:58%}',
    'body.pipi-on #mob-list .mob-name{opacity:1!important;color:#fff!important;font-size:12px!important;font-weight:700;text-shadow:0 1px 3px #000,0 0 6px #000;margin:0!important}',
    'body.pipi-on #mob-list .mob-img-wrap{margin:0!important}',
    'body.pipi-on #mob-list .mob-img-inner{height:auto!important}',
    'body.pipi-on #mob-list .mob-img-wrap img{width:172px!important;height:172px!important;max-height:172px!important;object-fit:contain!important;object-position:center bottom!important;image-rendering:pixelated;filter:drop-shadow(0 12px 9px rgba(0,0,0,.7))}',
    'body.pipi-on #mob-list .mob-target.boss-zoom .mob-img-wrap img,body.pipi-on #mob-list .mob-target.boss-slot .mob-img-wrap img{width:240px!important;height:240px!important;max-height:240px!important}',
    'body.pipi-on #mob-list .mob-hp-bar{width:64px!important;margin:2px auto 0!important}body.pipi-on #mob-list .mob-hp-bar>div{width:64px!important}',
    'body.pipi-on #mob-list .mob-badge-row{min-height:0!important}',
    /* 角色/隊員縮小（改 img 寬，不用 transform 以免武器 screen 混合失效） */
    'body.pipi-on #player-morph-sprite{z-index:4!important;bottom:24%!important}',
    'body.pipi-on #player-morph-sprite img{width:230px!important;height:auto!important;filter:drop-shadow(0 14px 10px rgba(0,0,0,.7))}',
    'body.pipi-on .party-sprite img{width:180px!important;height:auto!important}',
    'body.pipi-on #status-icon-bar{position:absolute;top:118px;left:8px;z-index:6}',
    /* 城鎮 */
    'body.pipi-on #town-view{position:absolute!important;inset:0!important;padding:132px 10px 84px!important;overflow-y:auto!important;background:linear-gradient(rgba(8,10,16,.55),rgba(8,10,16,.78))!important}',
    'body.pipi-on #town-view.hidden{display:none!important}',
    /* HUD */
    '#pipi-hud{display:none}',
    'body.pipi-on #pipi-hud{display:block;position:fixed;inset:0;z-index:40;pointer-events:none;font-family:inherit}',
    '#pipi-player{position:absolute;top:10px;left:10px;width:min(62vw,300px);display:flex;gap:9px;padding:9px 11px;background:linear-gradient(160deg,rgba(16,18,24,.92),rgba(8,9,13,.88));border:1.5px solid #c9a227;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.65),inset 0 0 0 1px rgba(255,220,120,.16)}',
    '#pipi-avatar{width:54px;height:54px;flex:0 0 54px;border:1.5px solid #c9a227;border-radius:10px;background:radial-gradient(circle at 50% 34%,#3a3f4a,#10131a 72%);display:flex;align-items:flex-end;justify-content:center;overflow:hidden}',
    '#pipi-avatar img{width:120px;height:54px;transform:scale(1.6);object-fit:contain;object-position:center bottom;image-rendering:pixelated}',
    '#pipi-pinfo{flex:1;min-width:0}',
    '#pipi-pname{color:#ffe9a8;font-weight:800;font-size:15px;text-shadow:0 1px 3px #000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#pipi-pname .pipi-lv{color:#ffd24d;font-size:13px;margin-right:5px}',
    '.pipi-bar{position:relative;height:13px;margin-top:4px;background:#14161c;border:1px solid rgba(255,255,255,.22);border-radius:999px;overflow:hidden}',
    '.pipi-bar>i{position:absolute;inset:0;width:100%;border-radius:999px;transition:width .25s}',
    '#pipi-hp>i{background:linear-gradient(90deg,#b91c1c,#ef4444,#fca5a5)}',
    '#pipi-mp>i{background:linear-gradient(90deg,#1d4ed8,#3b82f6,#93c5fd)}',
    '.pipi-bar>span{position:absolute;inset:0;color:#fff;font-size:10px;font-weight:800;line-height:13px;text-align:center;text-shadow:0 1px 2px #000}',
    '#pipi-exp{height:6px}.pipi-bar#pipi-exp>i{background:linear-gradient(90deg,#b45309,#f59e0b,#fde68a)}',
    '#pipi-mapbox{position:absolute;top:10px;right:12px;text-align:center}',
    '#pipi-minimap{width:78px;height:78px;margin:0 auto;transform:rotate(45deg);background:linear-gradient(145deg,rgba(28,32,40,.94),rgba(10,12,17,.94));border:1.5px solid #c9a227;border-radius:12px;box-shadow:0 8px 22px rgba(0,0,0,.65);position:relative;overflow:hidden}',
    '#pipi-minimap:before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(255,255,255,.07) 0 1px,transparent 1px 15px),repeating-linear-gradient(90deg,rgba(255,255,255,.07) 0 1px,transparent 1px 15px)}',
    '#pipi-minimap i{position:absolute;width:7px;height:7px;border-radius:50%;background:#ef4444;box-shadow:0 0 6px #ef4444}',
    '#pipi-minimap i.me{background:#fff;box-shadow:0 0 7px #fff;left:46%;top:46%}',
    '#pipi-mapname{margin-top:16px;color:#fff;font-weight:800;font-size:13px;text-shadow:0 1px 4px #000,0 0 8px #000;white-space:nowrap}',
    '#pipi-currency{position:absolute;top:138px;right:10px;display:flex;flex-direction:column;gap:6px;align-items:flex-end}',
    '.pipi-coin{padding:4px 12px;background:rgba(10,11,16,.88);border:1.5px solid #c9a227;border-radius:999px;color:#fff;font-weight:800;font-size:13px;text-shadow:0 1px 2px #000}',
    '.pipi-coin b{color:#ffd24d}.pipi-coin .pipi-gem{color:#7dd3fc}',
    '#pipi-hunt{position:absolute;top:196px;left:10px;width:158px;padding:10px 12px;background:linear-gradient(160deg,rgba(18,17,12,.92),rgba(8,9,13,.88));border:1.5px solid #c9a227;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.6);color:#f5e9c9}',
    '#pipi-hunt h4{margin:0 0 4px;color:#ffd24d;font-size:14px}',
    '#pipi-hunt p{margin:0;font-size:12px;line-height:1.5}',
    '#pipi-hunt .pipi-huntbar{height:7px;margin:7px 0;background:#1c1e24;border-radius:999px;overflow:hidden}',
    '#pipi-hunt .pipi-huntbar>i{display:block;height:100%;width:0;background:linear-gradient(90deg,#b45309,#fbbf24)}',
    '#pipi-hunt .pipi-fighting{padding:5px 0;text-align:center;background:linear-gradient(#8a6a14,#5c460c);border:1px solid #e7c65a;border-radius:9px;color:#fff3c4;font-weight:800;font-size:13px}',
    '#pipi-chat{position:absolute;left:10px;right:10px;bottom:82px;max-width:430px;padding:8px 11px;background:rgba(5,7,11,.62);border:1px solid rgba(201,162,39,.45);border-radius:12px;color:#e7e5df;font-size:12px;line-height:1.55;text-shadow:0 1px 2px #000;pointer-events:none}',
    '#pipi-chat:empty{display:none}',
    /* 底部導覽（無技能列） */
    '#pipi-nav{position:absolute;left:0;right:0;bottom:0;height:72px;display:flex;background:linear-gradient(rgba(24,20,10,.94),rgba(8,7,5,.98));border-top:1.5px solid #c9a227;pointer-events:auto;padding-bottom:env(safe-area-inset-bottom)}',
    '#pipi-nav button{flex:1;background:none;border:none;color:#d8c690;font-size:13px;font-weight:800;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;cursor:pointer}',
    '#pipi-nav button .pipi-nico{font-size:21px;line-height:1;filter:drop-shadow(0 2px 3px #000)}',
    '#pipi-nav button.on{color:#ffd24d;text-shadow:0 0 10px rgba(255,190,40,.75)}',
    /* 底部彈出面板：沿用原右欄分頁 */
    'body.pipi-on #col-right{display:none!important}',
    'body.pipi-on.pipi-sheet #col-right{display:flex!important;position:fixed!important;left:0;right:0;bottom:72px;top:16dvh;width:100%!important;z-index:45;background:rgba(10,12,18,.97);border-top:2px solid #c9a227;border-radius:18px 18px 0 0;padding:10px;overflow:hidden}',
    'body.pipi-on.pipi-sheet #tab-content-panel{flex:1;min-height:0;overflow:hidden}',
    '#pipi-sheet-close{display:none}',
    'body.pipi-on.pipi-sheet #pipi-sheet-close{display:block;position:fixed;right:12px;top:calc(16dvh + 10px);z-index:46;width:38px;height:38px;border-radius:50%;border:1.5px solid #c9a227;background:rgba(12,13,18,.95);color:#ffd24d;font-size:17px;font-weight:800}',
    '#pipi-more-controls{display:none;flex-wrap:wrap;gap:8px;padding:8px 2px}',
    'body.pipi-on.pipi-sheet #pipi-more-controls{display:flex}',
    '#pipi-more-controls select,#pipi-more-controls button{min-height:40px;border-radius:9px}',
    /* 不要技能列：隱藏既有手機技能列 */
    'body.pipi-on #m-skillbar{display:none!important}',
    '}'
  ].join('\n');

  function build() {
    if (document.getElementById('pipi-hud')) return;
    var st = document.createElement('style');
    st.id = 'afk-pipiui-style';
    st.textContent = CSS;
    document.head.appendChild(st);

    var bv = document.getElementById('battle-view');
    if (bv) {
      var bg = document.createElement('div');
      bg.id = 'pipi-bg';
      bg.setAttribute('data-theme', 'dungeon');
      bg.innerHTML = '<div class="pipi-tiles"></div><div class="pipi-pillar pipi-pillar-l"></div><div class="pipi-pillar pipi-pillar-r"></div><div class="pipi-shade"></div>';
      bv.insertBefore(bg, bv.firstChild);

      var decor = document.createElement('div');
      decor.id = 'pipi-decor';
      DECOR.forEach(function (d) {
        var img = document.createElement('img');
        img.src = 'assets/morphanim/' + d[0] + '/idle_0.png';
        img.alt = '';
        img.style.left = d[1] + '%';
        img.style.top = d[2] + '%';
        img.style.width = (d[3]*1.9) + 'px';
        img.style.height = (d[3]*1.9) + 'px';
        img.onerror = function () { if (!img.dataset.fb) { img.dataset.fb = '1'; img.src = 'assets/anim/' + d[0] + '/idle_0.png'; } else img.style.display = 'none'; };
        var nm = document.createElement('span');
        nm.className = 'pipi-decor-name';
        nm.textContent = d[0];
        nm.style.left = 'calc(' + d[1] + '% + ' + Math.round(d[3] * 0.95) + 'px)';
        nm.style.top = d[2] + '%';
        decor.appendChild(img);
        decor.appendChild(nm);
      });
      bv.insertBefore(decor, bv.children[1] || null);
    }

    var hud = document.createElement('div');
    hud.id = 'pipi-hud';
    hud.innerHTML =
      '<div id="pipi-player"><div id="pipi-avatar"><img alt=""></div><div id="pipi-pinfo">' +
      '<div id="pipi-pname"><span class="pipi-lv">Lv.1</span><span class="pipi-nm"></span></div>' +
      '<div class="pipi-bar" id="pipi-hp"><i></i><span></span></div>' +
      '<div class="pipi-bar" id="pipi-mp"><i></i><span></span></div>' +
      '<div class="pipi-bar" id="pipi-exp"><i></i></div></div></div>' +
      '<div id="pipi-mapbox"><div id="pipi-minimap"><i style="left:24%;top:30%"></i><i style="left:66%;top:22%"></i><i style="left:58%;top:68%"></i><i class="me"></i></div><div id="pipi-mapname"></div></div>' +
      '<div id="pipi-currency"><div class="pipi-coin"><b>●</b> <span id="pipi-gold">0</span></div>' +
      '<div class="pipi-coin"><span class="pipi-gem">◆</span> <span id="pipi-dia">0</span></div></div>' +
      '<div id="pipi-hunt"><h4>⚔ 自動狩獵</h4><p id="pipi-hunt-txt">狩獵中</p>' +
      '<div class="pipi-huntbar"><i id="pipi-hunt-fill"></i></div><div class="pipi-fighting">自動戰鬥中</div></div>' +
      '<div id="pipi-chat"></div>' +
      '<nav id="pipi-nav">' +
      '<button data-tab="stats"><span class="pipi-nico">🛡</span>角色</button>' +
      '<button data-tab="items"><span class="pipi-nico">🎒</span>背包</button>' +
      '<button data-tab="skill"><span class="pipi-nico">✦</span>技能</button>' +
      '<button data-tab="clan"><span class="pipi-nico">🏰</span>血盟</button>' +
      '<button data-tab="automation"><span class="pipi-nico">☰</span>更多</button></nav>';
    document.body.appendChild(hud);

    var close = document.createElement('button');
    close.id = 'pipi-sheet-close';
    close.textContent = '✕';
    close.onclick = function () { document.body.classList.remove('pipi-sheet'); markNav(null); };
    document.body.appendChild(close);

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
    }

    hud.querySelectorAll('#pipi-nav button').forEach(function (b) {
      b.onclick = function () {
        var tab = b.getAttribute('data-tab');
        var was = document.body.classList.contains('pipi-sheet') && b.classList.contains('on');
        if (was) { document.body.classList.remove('pipi-sheet'); markNav(null); return; }
        document.body.classList.add('pipi-sheet');
        markNav(b);
        try {
          var btns = document.querySelectorAll('#col-right .tab-bar button');
          var target = null;
          btns.forEach(function (x) { if ((x.getAttribute('onclick') || '').indexOf("'" + tab + "'") >= 0) target = x; });
          if (target && typeof switchTab === 'function') switchTab(tab, target);
        } catch (e) {}
      };
    });
  }

  function markNav(active) {
    document.querySelectorAll('#pipi-nav button').forEach(function (b) {
      b.classList.toggle('on', b === active);
    });
  }

  var lastMap = '';
  function tick() {
    try {
      var gs = document.getElementById('game-screen');
      var on = !!(gs && !gs.classList.contains('hidden'));
      document.body.classList.toggle('pipi-on', on);
      if (!on) { document.body.classList.remove('pipi-sheet'); return; }
      build();

      var p = (typeof player !== 'undefined') ? player : null;
      if (p) {
        var nm = document.querySelector('#pipi-pname .pipi-nm');
        var lv = document.querySelector('#pipi-pname .pipi-lv');
        var nameEl = document.getElementById('st-class');
        if (nm) nm.textContent = (nameEl && nameEl.textContent.trim()) || p.name || '';
        if (lv) lv.textContent = 'Lv.' + (p.lv || 1);
        var hp = Math.max(0, p.hp || 0), mhp = Math.max(1, p.mhp || 1);
        var mp = Math.max(0, p.mp || 0), mmp = Math.max(1, p.mmp || 1);
        var hpBar = document.querySelector('#pipi-hp i'), hpTxt = document.querySelector('#pipi-hp span');
        var mpBar = document.querySelector('#pipi-mp i'), mpTxt = document.querySelector('#pipi-mp span');
        if (hpBar) hpBar.style.width = Math.min(100, hp / mhp * 100) + '%';
        if (hpTxt) hpTxt.textContent = 'HP ' + Math.floor(hp).toLocaleString() + ' / ' + Math.floor(mhp).toLocaleString();
        if (mpBar) mpBar.style.width = Math.min(100, mp / mmp * 100) + '%';
        if (mpTxt) mpTxt.textContent = 'MP ' + Math.floor(mp).toLocaleString() + ' / ' + Math.floor(mmp).toLocaleString();
        var expEl = document.getElementById('bar-exp');
        var expBar = document.querySelector('#pipi-exp i');
        if (expBar && expEl) expBar.style.width = expEl.style.width || '0%';
        var gold = document.getElementById('pipi-gold');
        if (gold) gold.textContent = fmt(p.gold);
        var dia = document.getElementById('pipi-dia');
        if (dia) dia.textContent = fmt(diamonds());
        var av = document.querySelector('#pipi-avatar img');
        var sprite = document.querySelector('#player-morph-sprite .pm-body');
        if (av && sprite && sprite.src && av.src !== sprite.src) av.src = sprite.src;
      }

      var mn = mapName();
      var mapEl = document.getElementById('pipi-mapname');
      if (mapEl) mapEl.textContent = mn;
      if (mn !== lastMap) {
        lastMap = mn;
        var bg = document.getElementById('pipi-bg');
        if (bg) bg.setAttribute('data-theme', themeOf(mn));
        var hunt = document.getElementById('pipi-hunt-txt');
        if (hunt) hunt.textContent = '擊殺' + (mn || '此地') + '怪物';
      }
      var alive = 0, total = 0;
      try {
        if (typeof mapState !== 'undefined' && mapState.mobs) {
          total = mapState.mobs.length;
          alive = mapState.mobs.filter(function (m) { return m && m.curHp > 0; }).length;
        }
      } catch (e) {}
      var fill = document.getElementById('pipi-hunt-fill');
      if (fill) fill.style.width = (total ? Math.round((total - alive) / total * 100) : 0) + '%';

      var chat = document.getElementById('pipi-chat');
      var log = document.getElementById('combat-log');
      if (chat && log) {
        var lines = Array.prototype.slice.call(log.children, -3);
        var html = lines.map(function (x) { return x.innerHTML; }).join('<br>');
        if (chat.innerHTML !== html) chat.innerHTML = html;
      }
    } catch (e) {}
  }

  function init() {
    build();
    tick();
    setInterval(tick, 600);
    console.log('[AFK-pipiui] hooks OK — 皮皮風直式畫面已啟用（無技能列）。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
