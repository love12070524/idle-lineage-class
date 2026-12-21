/* ============================================================================
 * afk-toast.js — 手機:點按鈕觸發的系統日誌訊息,同時用 toast 浮出提示
 *
 * 為什麼:手機版系統日誌是「可開關的浮動面板」,平常收起來。像倉庫「一鍵存入」這種
 *   按鈕的回饋(寫進 logSys)收進日誌就看不到了,使用者點下去毫無感覺。本外掛把
 *   「使用者點擊當下、同步寫進 logSys 的訊息」抓出來,用 toast 浮現一份。
 *
 * 怎麼避免洗頻(核心):只抓「click 事件同步派發期間」呼叫的 logSys。
 *   戰鬥/掛機是 tick(setInterval)在跑,掉落/金幣/升級那些洗版訊息不在任何 click 的
 *   同步窗內,自然不會被抓到 → 只有「真的點了按鈕」才會冒 toast。
 *   另一道防線:一次點擊若同步吐出大量 logSys(如載入存檔時把整段離線掛機掉落一次性
 *   寫進日誌),屬「批次洗版」非按鈕回饋 → 超過 FLOOD_CAP 就整批略過(不會冒幾百則)。
 *
 * 範圍:只在 body.m-mobile(手機版面,由 afk-mobile.js 依 matchMedia 切換)顯示;
 *   桌機系統日誌常駐可見,不需要 toast。
 *
 * 優雅降級:沒有 logSys 就 console.warn 後安靜停用,不影響遊戲。
 *
 * 掛接:在 index.html </body> 前加一行 <script src="afk-toast.js"></script>
 *   (純包 logSys + 自注 DOM,無「必須命中的原作者 DOM 掛點」,故不列入 smoke-hooks。)
 * ========================================================================== */
(function () {
  'use strict';
  if (window.AFK_TOGGLES && !AFK_TOGGLES.enabled('mobile')) return;   // 🎚️ 併入「手機版面」開關(toast 屬手機介面一部分)

  var TOAST_MS = 3500;          // 每則 toast 停留時間(毫秒)
  var MAX_TOASTS = 1;           // 畫面同時最多幾張,超過移除最舊(使用者要求只留一張)
  var MAX_LINES_PER_CLICK = 4;  // 單次點擊抓到多則(如某些一鍵操作)時最多顯示幾則
  var FLOOD_CAP = 6;            // 單次點擊產生超過這麼多則 logSys → 視為結算/批次洗版,整批不冒 toast

  function init() {
    if (typeof window.logSys !== 'function') {
      console.warn('[AFK-toast] 找不到 logSys,toast 停用。');
      return;
    }

    injectCSS();

    // toast 要浮在最上面(含蓋過官方版指引橫幅)。橫幅的 z-index 已是 int 上限、沒有更大的數字可壓過,
    // 故 toast 用同一個上限值 → 平手時由 DOM 順序決勝 → 這裡確保容器永遠排在 body 最後。
    // (橫幅被移除時 gameLoop 會重掛、屆時它會跑到後面;每次 toast 都重新確認位置就不會被它蓋回去。)
    var container = null;
    function ensureContainer() {
      if (!container) {
        container = document.createElement('div');
        container.id = 'm-toast-wrap';
      }
      if (container !== document.body.lastElementChild) document.body.appendChild(container);
      return container;
    }

    // click 派發是同步的:capture 階段先把旗標立起來(早於各 onclick),
    // onclick 同步呼叫的 logSys 會被收進 buf;本輪 task 跑完後用 setTimeout(0) flush。
    // 一次點擊若同步吐出大量 logSys(如載入存檔時的離線結算把整段掛機掉落一次性寫日誌),
    // 是「批次洗版」而非按鈕回饋 → 超過 FLOOD_CAP 就標記整批略過,不冒 toast。
    var inClick = false;
    var buf = [];
    var flooded = false;
    document.addEventListener('click', function () {
      inClick = true;
      buf = [];
      flooded = false;
      setTimeout(function () {
        var msgs = buf;
        var wasFlood = flooded;
        buf = [];
        inClick = false;
        flooded = false;
        if (wasFlood || !msgs.length) return;                        // 批次洗版整批略過
        if (!document.body.classList.contains('m-mobile')) return;   // 只手機顯示
        showToast(msgs);
      }, 0);
    }, true);

    // 包住 logSys:原行為照跑(訊息照樣進日誌);若在點擊同步窗內,順手收進 buf。
    // 補跑/結算期間(state.ff)的訊息不收(那是背景批次,不是使用者點按鈕的即時回饋)。
    var orig = window.logSys;
    window.logSys = function (msg) {
      var r = orig.apply(this, arguments);
      if (inClick && typeof msg === 'string' && !(typeof state !== 'undefined' && state && state.ff)) { // state 是 let 全域、不是 window.state（舊寫法永遠 falsy，補跑訊息被當點擊回饋收進 toast）
        if (buf.length >= FLOOD_CAP) flooded = true;   // 超量 → 標記整批洗版,停止累積
        else buf.push(msg);
      }
      return r;
    };


    // 🛡️ logSys 訊息會夾帶玩家可控字串（角色名/寵物名/封號等）：原文 innerHTML
    //    等於自我 XSS（toast 與日誌同源）。只放行遊戲配色用的 span/b/strong/i/em/br/small
    //    與安全的 class/style(color/font-weight)，其餘標籤丟棄、文字跳脫。
    function sanitizeToastHTML(msg) {
      var ALLOWED = { span: 1, b: 1, strong: 1, i: 1, em: 1, br: 1, small: 1 };
      var escText = function (t) {
        return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      };
      var escAttr = function (t) { return escText(t).replace(/"/g, '&quot;'); };
      return String(msg == null ? '' : msg).replace(/<[^>]*>|[^<]+|</g, function (tok) {
        if (tok.charAt(0) !== '<' || tok === '<') return escText(tok);
        var m = /^<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)([\s\S]*?)\/?>$/.exec(tok);
        if (!m) return escText(tok);
        var tag = m[2].toLowerCase();
        if (!ALLOWED[tag]) return '';   // img/script/a/on* 等一律丟棄標籤（內文仍以跳脫文字呈現）
        if (m[1]) return tag === 'br' ? '' : '</' + tag + '>';
        if (tag === 'br') return '<br>';
        var attrs = m[3] || '', out = '';
        var cm = /\bclass\s*=\s*"([^"]*)"|\bclass\s*=\s*'([^']*)'/.exec(attrs);
        var cls = cm ? (cm[1] != null ? cm[1] : cm[2]) : '';
        if (cls && /^[A-Za-z0-9 _\-:\/\[\].%]+$/.test(cls)) out += ' class="' + escAttr(cls) + '"';
        var sm = /\bstyle\s*=\s*"([^"]*)"|\bstyle\s*=\s*'([^']*)'/.exec(attrs);
        var sty = sm ? (sm[1] != null ? sm[1] : sm[2]) : '';
        if (sty) {
          var keep = [];
          sty.split(';').forEach(function (decl) {
            var kv = decl.split(':');
            if (kv.length !== 2) return;
            var prop = kv[0].trim().toLowerCase(), val = kv[1].trim();
            if (prop === 'color' && /^(#[0-9a-fA-F]{3,8}|[a-zA-Z]+)$/.test(val)) keep.push('color:' + val);
            else if (prop === 'font-weight' && /^(bold|normal|[1-9]00)$/.test(val)) keep.push('font-weight:' + val);
          });
          if (keep.length) out += ' style="' + escAttr(keep.join(';')) + '"';
        }
        return '<' + tag + out + '>';
      });
    }

    function showToast(msgs) {
      var wrap = ensureContainer();
      var card = document.createElement('div');
      card.className = 'm-toast';
      var shown = msgs.slice(-MAX_LINES_PER_CLICK);
      // logSys 訊息帶顏色 span，但也夾帶玩家可控字串 → 先消毒再 innerHTML，保留配色不留注入。
      card.innerHTML = shown.map(function (m) {
        return '<div class="m-toast-line">' + sanitizeToastHTML(m) + '</div>';
      }).join('');
      if (msgs.length > shown.length) {
        card.insertAdjacentHTML('afterbegin',
          '<div class="m-toast-more">…(共 ' + msgs.length + ' 則,顯示最後 ' + shown.length + ' 則)</div>');
      }
      wrap.appendChild(card);
      while (wrap.children.length > MAX_TOASTS) wrap.removeChild(wrap.firstChild);

      requestAnimationFrame(function () { card.classList.add('m-toast-in'); });

      var killed = false;
      function kill() {
        if (killed) return;
        killed = true;
        card.classList.remove('m-toast-in');
        card.addEventListener('transitionend', function () {
          if (card.parentNode) card.parentNode.removeChild(card);
        });
        setTimeout(function () { if (card.parentNode) card.parentNode.removeChild(card); }, 400);
      }
      card.addEventListener('click', kill);   // 點 toast 一下提早關
      setTimeout(kill, TOAST_MS);
    }

    function injectCSS() {
      var css = [
        /* 浮在畫面最頂端,刻意不讓開官方版指引橫幅——直接蓋在它上面(使用者要求),把遊戲畫面完整留給遊戲。
           z-index 用 int 上限與橫幅打平,再靠 DOM 順序壓過它(見 ensureContainer)。toast 是點擊回饋、3.5 秒自動消失。 */
        '#m-toast-wrap{position:fixed;left:50%;transform:translateX(-50%);top:14px;z-index:2147483647;display:flex;flex-direction:column;gap:8px;width:min(92vw,420px);pointer-events:none;}',
        '#m-toast-wrap .m-toast{pointer-events:auto;background:rgba(15,23,42,.96);border:1px solid #334155;border-left:3px solid #38bdf8;border-radius:10px;padding:10px 14px;box-shadow:0 6px 20px rgba(0,0,0,.5);color:#e2e8f0;font-size:14px;line-height:1.5;word-break:break-word;opacity:0;transform:translateY(-10px);transition:opacity .22s ease,transform .22s ease;}',
        '#m-toast-wrap .m-toast.m-toast-in{opacity:1;transform:translateY(0);}',
        '#m-toast-wrap .m-toast-line + .m-toast-line{margin-top:4px;}',
        '#m-toast-wrap .m-toast-more{color:#94a3b8;font-size:12px;margin-bottom:4px;}'
      ].join('\n');
      var st = document.createElement('style');
      st.id = 'm-toast-style';
      st.textContent = css;
      document.head.appendChild(st);
    }

    console.log('[AFK-toast] hooks OK');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
