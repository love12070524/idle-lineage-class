/* ============================================================================
 * afk-saveverify.js — 存檔驗證代碼(匯出附碼、匯入驗碼;完整性基礎設施,無開關)
 *
 * 解決什麼:玩家要「存檔加驗證代碼」(選項2)。既有機制先講清楚,免得重複造輪:
 *   - 單格匯出/匯入(js/13 exportSave/importSave)本來就有 SIG1 簽章
 *     (js/00 _signSave,鹽公開在程式碼裡):內容被改 → 簽章對不上 → 匯入擋下;
 *     無簽章的舊明文檔 → confirm 警告後可匯入。但 SIG1 是藏在檔頭的一串字,
 *     玩家看不到「驗證代碼」這個東西,也分不清哪份檔有驗證、哪份沒有。
 *   - 完整備份/轉移碼(afk-fullsave)則完全沒有完整性驗證:只有 format/schema/
 *     keyCount 三個自家欄位,內容被改、傳輸損壞都照樣還原。
 * 本外掛補上「看得見的驗證代碼」,三條匯出路徑全涵蓋,不改核心、不改 fullsave:
 *   ① 單格匯出:在 SIG1/SIG2 內容尾端附一行 `AFK-VERIFY1:<代碼>`。
 *   ② 完整備份檔與轉移碼(同一包 JSON):在包內加 `afkVerify:{v:1,code}` 欄位
 *      (fullsave 的 validate 只認 format/schema/keys/keyCount,多一欄自動忽略,
 *       舊版遊戲也讀得懂新備份檔)。
 *   ③ 匯入/還原/轉移碼下載:在資料進核心之前先驗——代碼對不上直接擋下不給進;
 *      舊存檔沒有代碼 → confirm 明講「無驗證代碼」警告,玩家確認才放行
 *      (舊明文單格檔核心本來就會跳無簽章警告,不重複跳兩次)。
 *
 * 代碼怎麼算:對「附碼前的完整內容」(單格=整串 SIG 內容;整包=去掉 afkVerify
 * 後的 canonical JSON,鍵排序遞迴正規化,鍵序不同也算出同一碼)做多輪
 * FNV-1a 四路混合 + 本檔鹽 + 長度,輸出 64-bit 十六進位,格式
 * `AFKV1-XXXX-XXXX-XXXX-XXXX`。匯出後會顯示代碼(附在檔案裡,不用另外輸入,
 * 匯入時自動核對)。
 *
 * 🚨 誠實邊界(文案也這樣寫,不宣稱防作弊):前端沒有真密鑰,鹽就寫在這支
 *    公開程式裡。驗證代碼的用途是「偵測竄改與損壞」——檔案被改過、傳壞了、
 *    貼錯了,匯入時立刻知道;它擋不住看過程式碼、自己重算代碼的人。
 *    SIG1 同理。真正的防作弊需要伺服器,本遊戲沒有。
 *
 * 攔截點(全部 monkey-patch 邊界,不碰 js/13 與 afk-fullsave 本體):
 *   - downloadSaveFile(核心單格下載路徑)+ showSaveFilePicker 的 write
 *     (核心與 fullsave 共用的選位置路徑):字串內容認得是存檔才附碼。
 *   - Blob 建構子:只處理「單一字串 + application/json + 認得的存檔格式」,
 *     涵蓋 fullsave 的下載退路與轉移碼上傳(FormData 裡的 Blob)。
 *     其他 Blob(Worker 原始碼、診斷文字、PVP 分享卡)原封不動。
 *   - FileReader.readAsText:核心匯入與 fullsave 還原共用。先自己讀一份驗證,
 *     壞檔不呼叫原讀取(核心/fullsave 一個字都收不到);好檔/舊檔確認後才放行
 *     原流程。認不得的檔案(不是存檔)原封不動交回原流程報它自己的錯誤。
 *   - fetch:只攔轉移碼下載(litter.catbox.moe/<六碼>.json)那一條,驗不過就
 *     回一份無效包讓 fullsave 的 validate 擋下,並先跳明講原因的警告。
 *   - _saveUnwrap:剝掉單格匯出檔的驗證尾碼再交核心解簽章;尾碼對不上時
 *     強制 ok:false,核心匯入自然擋下(第二道防線)。本機存檔永遠沒有尾碼,
 *     日常讀檔只多一次尾端字串檢查。
 *
 * 為什麼無開關(比照 afk-banner 基礎設施):關掉之後新匯出的單格檔帶著尾碼,
 * 核心 JSON.parse 會直接失敗匯不回來——驗證層必須跟存檔格式同級、永遠在。
 *
 * 載入順序:排在 afk-fullsave 之後(要包它用到的 Blob/FileReader/fetch 邊界,
 * 且 _saveUnwrap 要包在 afk-offline 的快取包裝外層)。
 * ========================================================================== */
(function () {
  'use strict';

  var W = (typeof window !== 'undefined') ? window : globalThis;
  var SALT = 'afk-saveverify-v1#public-salt-not-a-secret#惡搞天堂';
  var TRAILER_RE = /\nAFK-VERIFY1:(AFKV1-[0-9A-F]{4}(?:-[0-9A-F]{4}){3})\s*$/;
  var FULL_FORMAT = 'idle-lineage-full';
  var MAX_CHECK = 67108864;   // 與 fullsave validate 同上限;超過不驗,交原流程擋

  /* ── 驗證代碼計算 ─────────────────────────────────────────────────────── */

  // 四路 FNV-1a(不同 offset/擾動)+ 鹽前後夾 + 長度,最後雪崩混合成 64-bit。
  // 純偵測用雜湊,不是密碼學雜湊——理由見檔頭。
  function codeFor(content) {
    var s = SALT + '::' + content.length + '::' + content + '::' + SALT;
    var h1 = 0x811c9dc5, h2 = 0x01000193 ^ 0x9e3779b9, h3 = 0x811c9dc5 ^ 0x85ebca6b, h4 = 0x27d4eb2f;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193);
      h2 = Math.imul(h2 ^ (c + i % 251), 0x01000193) ; h2 = (h2 << 5) | (h2 >>> 27);
      h3 = Math.imul(h3 ^ (c ^ (c << 3)), 0x01000193); h3 = (h3 << 11) | (h3 >>> 21);
      h4 = Math.imul(h4 ^ (c + (i & 0xff)), 0x01000193); h4 ^= h4 >>> 13;
    }
    function avalanche(h) {
      h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
      h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
      return (h ^ (h >>> 16)) >>> 0;
    }
    var a = avalanche(h1 ^ h3), b = avalanche(h2 ^ h4 ^ content.length);
    function hex8(n) { return ('0000000' + n.toString(16)).slice(-8).toUpperCase(); }
    var hex = hex8(a) + hex8(b);
    return 'AFKV1-' + hex.slice(0, 4) + '-' + hex.slice(4, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16);
  }

  // canonical JSON:鍵遞迴排序,讓「同一包內容」不管鍵序/空白都算出同一碼。
  function canonical(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    var keys = Object.keys(v).sort();
    return '{' + keys.map(function (k) { return JSON.stringify(k) + ':' + canonical(v[k]); }).join(',') + '}';
  }

  function normalizeCode(code) {
    return String(code == null ? '' : code).trim().toUpperCase();
  }

  // 記事本等編輯器另存會把換行改成 CRLF:尾碼前的 \r 若算進 body,真檔也會被誤擋。
  // 存檔內容本身是 SIG 單行/JSON(字串內的換行都是跳脫序列),原始 CR 只可能來自
  // 編輯器換行轉換 → 驗碼/附碼/剝尾碼前一律正規化回 LF 再算。
  function normalizeNewlines(s) { return String(s).replace(/\r\n?/g, '\n'); }

  /* ── 內容辨識 / 附碼 / 驗碼 ───────────────────────────────────────────── */
  // check(text) → {kind:'single'|'full'|'plain-save'|'other',
  //                status:'ok'|'bad'|'none', code}
  //   ok=有碼且對上;bad=有碼但對不上(擋);none=沒碼(舊檔,警告放行)
  function parseJson(text) {
    try { var d = JSON.parse(text); return (d && typeof d === 'object') ? d : null; } catch (e) { return null; }
  }
  function isSinglePayload(d) {
    return !!d && ((d.p && d.ms) || d.format === 'idle-lineage-desktop-save');
  }

  function check(text) {
    if (typeof text !== 'string' || !text) return { kind: 'other', status: 'none', code: '' };
    text = normalizeNewlines(text);
    var m = text.match(TRAILER_RE);
    if (m) {
      var body = text.slice(0, m.index);
      var code = normalizeCode(m[1]);
      return { kind: 'single', status: codeFor(body) === code ? 'ok' : 'bad', code: code };
    }
    if (text.slice(0, 5) === 'SIG1:' || text.slice(0, 5) === 'SIG2:') {
      return { kind: 'single', status: 'none', code: '' };   // 舊匯出檔:有 SIG 簽章、無驗證代碼
    }
    var t = text.replace(/^\s+/, '');
    if (t.charAt(0) === '{') {
      var d = parseJson(text);
      if (d && d.format === FULL_FORMAT) {
        var v = d.afkVerify;
        var code2 = normalizeCode(v && typeof v === 'object' ? v.code : v);
        if (!code2) return { kind: 'full', status: 'none', code: '' };
        var copy = {};
        Object.keys(d).forEach(function (k) { if (k !== 'afkVerify') copy[k] = d[k]; });
        return { kind: 'full', status: codeFor(canonical(copy)) === code2 ? 'ok' : 'bad', code: code2 };
      }
      if (isSinglePayload(d)) return { kind: 'plain-save', status: 'none', code: '' };
    }
    return { kind: 'other', status: 'none', code: '' };
  }

  // attach(text) → {text, code, kind} 或 null(認不得的內容不碰)。
  // 已附正確代碼 → 原樣回傳(冪等:downloadSaveFile 附過、Blob 層不會再附一次)。
  function attach(text) {
    if (typeof text !== 'string' || !text) return null;
    text = normalizeNewlines(text);
    var m = text.match(TRAILER_RE);
    if (m) {
      var body = text.slice(0, m.index);
      var code = codeFor(body);
      return { text: body + '\nAFK-VERIFY1:' + code, code: code, kind: 'single' };
    }
    if (text.slice(0, 5) === 'SIG1:' || text.slice(0, 5) === 'SIG2:') {
      var rest = text.slice(5), i = rest.indexOf(':');
      if (i < 0 || !isSinglePayload(parseJson(rest.slice(i + 1)))) return null;
      var code1 = codeFor(text);
      return { text: text + '\nAFK-VERIFY1:' + code1, code: code1, kind: 'single' };
    }
    var t = text.replace(/^\s+/, '');
    if (t.charAt(0) === '{' && text.indexOf(FULL_FORMAT) >= 0 && text.indexOf(FULL_FORMAT) < 200) {
      var d = parseJson(text);
      if (!d || d.format !== FULL_FORMAT || !d.keys || typeof d.keys !== 'object') return null;
      var cur = check(text);
      if (cur.status === 'ok') return { text: text, code: cur.code, kind: 'full' };
      var copy = {};
      Object.keys(d).forEach(function (k) { if (k !== 'afkVerify') copy[k] = d[k]; });
      var code2 = codeFor(canonical(copy));
      copy.afkVerify = { v: 1, code: code2 };
      return { text: JSON.stringify(copy), code: code2, kind: 'full' };
    }
    return null;
  }

  /* ── 匯出後顯示代碼(附在檔案裡,不用另外輸入;同碼短時間只顯示一次) ── */
  var _lastShown = { code: '', at: 0 };
  function showCode(code) {
    if (!code) return;
    var now = Date.now();
    if (_lastShown.code === code && now - _lastShown.at < 3000) return;
    _lastShown = { code: code, at: now };
    var msg = '🔐 存檔驗證代碼：' + code + '（已附在匯出內容裡，不用另外輸入；匯入時會自動核對，內容被改過或損壞會擋下）';
    try { if (typeof W.logSys === 'function') W.logSys('<span class="text-indigo-300 font-bold">' + msg + '</span>'); } catch (e) {}
    try { console.log('[AFK-saveverify] ' + msg); } catch (e) {}
  }

  // 匯出附碼失敗不可靜默:檔案照樣匯出(不擋玩家備份),但要明講這份沒有驗證代碼、
  // 之後匯入會跳無代碼警告。logSys 在主選單可能看不到 → 同時 alert;短時間去重。
  var _lastWarnAt = 0;
  function warnAttachFail() {
    var now = Date.now();
    if (now - _lastWarnAt < 3000) return;
    _lastWarnAt = now;
    var msg = '⚠️ 這份匯出檔附上驗證代碼失敗，檔案仍會匯出，但沒有驗證代碼；之後匯入時會跳「無驗證代碼」警告，確認後仍可匯入。';
    try { if (typeof W.logSys === 'function') W.logSys('<span class="text-amber-300 font-bold">' + msg + '</span>'); } catch (e) {}
    try { console.warn('[AFK-saveverify] ' + msg); } catch (e) {}
    try { W.alert(msg); } catch (e) {}
  }
  // 認得是存檔卻附不上碼才警告;其他 JSON(診斷/PVP 分享等)不吵。
  function looksLikeSave(text) {
    if (typeof text !== 'string' || !text) return false;
    if (text.slice(0, 5) === 'SIG1:' || text.slice(0, 5) === 'SIG2:') return true;
    var i = text.indexOf(FULL_FORMAT);
    return i >= 0 && i < 200;
  }
  // attach 的統一入口:出錯/認得存檔卻附不上 → 提示後回 null(原內容照常匯出)。
  function attachOrWarn(text) {
    try {
      var a = attach(text);
      if (!a && looksLikeSave(text)) warnAttachFail();
      return a;
    } catch (e) {
      if (looksLikeSave(text)) warnAttachFail();
      return null;
    }
  }

  /* ── 匯入把關:回傳 true=放行原流程,false=擋下 ────────────────────────── */
  // fail-closed:驗證過程本身出錯(探測失敗/confirm 拋錯/檔案過大無法驗)一律擋下並
  // 提示,不放行——放行等於驗證層在最需要它的時候自己消失。認不得的非存檔檔案
  // 仍交回原流程報它自己的錯誤(kind:'other' 不擋)。
  function gateFail(msg) {
    try { W.alert(msg); } catch (e) {}
    return false;
  }
  function gate(text) {
    if (typeof text !== 'string') return gateFail('匯入失敗：無法讀取這份檔案的內容做驗證，已擋下未匯入。請重新選一次原本匯出的檔案。');
    if (text.length > MAX_CHECK) return gateFail('匯入失敗：檔案過大（超過 64MB），無法核對驗證代碼，已擋下未匯入。請改用原本匯出的檔案，或重新匯出一份。');
    var r;
    try { r = check(text); } catch (e) {
      return gateFail('匯入失敗：驗證代碼核對時發生錯誤，已擋下未匯入，避免壞資料覆蓋進度。請改用原本匯出的檔案，或重新匯出一份。');
    }
    if (r.status === 'bad') {
      try {
        W.alert('匯入失敗：存檔驗證代碼對不上（' + r.code + '）。\n'
          + '這份存檔的內容在匯出之後被修改過，或檔案已損壞，為了避免壞資料覆蓋進度，已擋下未匯入。\n'
          + '請改用原本匯出的檔案，或重新匯出一份。');
      } catch (e) {}
      return false;
    }
    if (r.status === 'none' && (r.kind === 'single' || r.kind === 'full')) {
      // 舊存檔相容:無驗證代碼 → 明講警告,確認才放行。
      // (plain-save 舊明文檔核心本來就會跳無簽章警告,不在這裡重複跳。)
      try {
        return !!W.confirm('⚠️ 這份存檔沒有驗證代碼（可能是舊版本匯出的，或驗證代碼已被移除）。\n'
          + '沒有代碼就無法確認內容有沒有被改過或損壞。\n仍要匯入嗎？');
      } catch (e) {
        // confirm 本身出錯=玩家根本沒確認過,不可當作同意放行。
        return gateFail('匯入失敗：無法跳出確認視窗，已擋下未匯入。請重新整理後再試一次。');
      }
    }
    return true;
  }

  /* ── 攔截點 1:_saveUnwrap 剝尾碼 + 驗碼(第二道防線) ─────────────────── */
  if (typeof W._saveUnwrap === 'function' && !W._saveUnwrap.__afkSaveverifyWrapped) {
    var origUnwrap = W._saveUnwrap;
    var wrappedUnwrap = function (raw) {
      if (typeof raw === 'string') {
        raw = normalizeNewlines(raw);   // 記事本 CRLF 存檔:尾碼前 \r 不可算進 body 誤擋真檔
        var m = raw.match(TRAILER_RE);
        if (m) {
          var body = raw.slice(0, m.index);
          var u = origUnwrap(body);
          if (codeFor(body) !== normalizeCode(m[1])) {
            return { payload: u ? u.payload : body, signed: true, ok: false };
          }
          return u;
        }
      }
      return origUnwrap(raw);
    };
    wrappedUnwrap.__afkSaveverifyWrapped = true;
    try { W._saveUnwrap = wrappedUnwrap; } catch (e) {}
  }

  /* ── 攔截點 2:downloadSaveFile(核心單格下載路徑) ─────────────────────── */
  if (typeof W.downloadSaveFile === 'function' && !W.downloadSaveFile.__afkSaveverifyWrapped) {
    var origDownload = W.downloadSaveFile;
    var wrappedDownload = function (data, fname) {
      var out = data, code = '';
      var a = attachOrWarn(data); if (a) { out = a.text; code = a.code; }
      var r = origDownload.call(this, out, fname);
      if (code) showCode(code);
      return r;
    };
    wrappedDownload.__afkSaveverifyWrapped = true;
    try { W.downloadSaveFile = wrappedDownload; } catch (e) {}
  }

  /* ── 攔截點 3:showSaveFilePicker 的 write(核心 + fullsave 選位置路徑) ── */
  if (typeof W.showSaveFilePicker === 'function' && !W.showSaveFilePicker.__afkSaveverifyWrapped) {
    var origPicker = W.showSaveFilePicker;
    var wrappedPicker = function () {
      return origPicker.apply(this, arguments).then(function (handle) {
        if (!handle || typeof handle.createWritable !== 'function') return handle;
        var proxy = { name: handle.name, kind: handle.kind };
        proxy.createWritable = function () {
          return handle.createWritable.apply(handle, arguments).then(function (writable) {
            var pendingCode = '';
            var wproxy = {};
            wproxy.write = function (data) {
              var out = data;
              if (typeof data === 'string') {
                var a = attachOrWarn(data); if (a) { out = a.text; pendingCode = a.code; }
              }
              return writable.write(out);
            };
            wproxy.close = function () {
              return writable.close().then(function (r) { if (pendingCode) showCode(pendingCode); return r; });
            };
            ['abort', 'seek', 'truncate'].forEach(function (m) {
              if (typeof writable[m] === 'function') wproxy[m] = function () { return writable[m].apply(writable, arguments); };
            });
            return wproxy;
          });
        };
        return proxy;
      });
    };
    wrappedPicker.__afkSaveverifyWrapped = true;
    try { W.showSaveFilePicker = wrappedPicker; } catch (e) {}
  }

  /* ── 攔截點 4:Blob(只認單一字串 JSON 存檔;fullsave 下載退路 + 轉移碼上傳) */
  if (typeof W.Blob === 'function' && !W.Blob.__afkSaveverifyWrapped) {
    var OrigBlob = W.Blob;
    var WrappedBlob = function (parts, opts) {
      var outParts = parts, code = '';
      try {
        if (parts && parts.length === 1 && typeof parts[0] === 'string'
            && opts && /application\/json/i.test(String(opts.type || ''))) {
          var a = attachOrWarn(parts[0]);
          if (a && a.text !== parts[0]) { outParts = [a.text]; code = a.code; }
          else if (a) code = a.code;
        }
      } catch (e) {}
      var blob = new OrigBlob(outParts, opts);
      if (code) showCode(code);
      return blob;
    };
    WrappedBlob.prototype = OrigBlob.prototype;
    WrappedBlob.__afkSaveverifyWrapped = true;
    try { W.Blob = WrappedBlob; } catch (e) {}
  }

  /* ── 攔截點 5:FileReader.readAsText(核心匯入 + fullsave 還原) ────────── */
  if (typeof W.FileReader === 'function' && W.FileReader.prototype
      && typeof W.FileReader.prototype.readAsText === 'function'
      && !W.FileReader.prototype.readAsText.__afkSaveverifyWrapped) {
    var origReadAsText = W.FileReader.prototype.readAsText;
    var wrappedReadAsText = function (blob, encoding) {
      var reader = this, args = arguments;
      var proceed = function () { return origReadAsText.apply(reader, args); };
      if (!blob || typeof blob.size !== 'number') return proceed();   // 無內容可驗,交原流程自己報錯
      // fail-closed:探測讀取失敗/檔案過大無法驗 → 不放行原流程,提示並觸發呼叫端的
      // onerror(核心/fullsave 都有設),不可靜默放行、也不可讓 UI 掛著沒反應。
      var block = function (msg) {
        try { W.alert(msg); } catch (e) {}
        try { if (typeof reader.onerror === 'function') reader.onerror({ target: reader }); } catch (e) {}
        return undefined;
      };
      if (blob.size > MAX_CHECK) return block('匯入失敗：檔案過大（超過 64MB），無法核對驗證代碼，已擋下未匯入。請改用原本匯出的檔案，或重新匯出一份。');
      var decide = function (text) {
        var ok = false;
        try { ok = gate(text); } catch (e) { ok = false; }
        if (ok) proceed();   // 擋下時 gate 已跳明講原因的警告,不再觸發 onerror 免得疊第二個錯誤訊息
      };
      var probeFail = function () {
        block('匯入失敗：讀取檔案做驗證時發生錯誤，已擋下未匯入，避免壞資料覆蓋進度。請重新選一次原本匯出的檔案。');
      };
      if (typeof blob.text === 'function') {
        try { blob.text().then(decide, probeFail); } catch (e) { probeFail(); }
      } else {
        // 舊瀏覽器無 Blob.text():用另一支 FileReader 先讀一份來驗
        try {
          var probe = new W.FileReader();
          probe.onload = function () { decide(String(probe.result || '')); };
          probe.onerror = probeFail;
          origReadAsText.call(probe, blob, encoding);
        } catch (e) { probeFail(); }
      }
      return undefined;
    };
    wrappedReadAsText.__afkSaveverifyWrapped = true;
    try { W.FileReader.prototype.readAsText = wrappedReadAsText; } catch (e) {}
  }

  /* ── 攔截點 6:fetch 只攔轉移碼下載 ────────────────────────────────────── */
  if (typeof W.fetch === 'function' && !W.fetch.__afkSaveverifyWrapped) {
    var origFetch = W.fetch;
    var wrappedFetch = function (input, init) {
      var url = (typeof input === 'string') ? input : (input && input.url) || '';
      var isTransferGet = /^https:\/\/litter\.catbox\.moe\/[a-z0-9]{6}\.json(\?|$)/i.test(url)
        && !(init && init.method && String(init.method).toUpperCase() !== 'GET');
      if (!isTransferGet) return origFetch.apply(this, arguments);
      return origFetch.apply(this, arguments).then(function (resp) {
        if (!resp || !resp.ok) return resp;   // 下載本身失敗交 fullsave 報它自己的錯誤
        // fail-closed:複製/讀取回應做驗證失敗 → 擋下,不把未驗證的包放行給還原流程。
        var blocked = function () {
          // 回無效包,fullsave validate 會報「不是備份檔」;真正原因已先跳警告講明。
          // 連無效包都造不出來就拋錯讓 fullsave 走讀取失敗,絕不回原 resp 放行。
          return new W.Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
        };
        var probeFail = function () {
          try { W.alert('還原失敗：讀取轉移碼資料做驗證時發生錯誤，已擋下未還原，避免壞資料覆蓋進度。請重新產生一組轉移碼，或改用備份檔案還原。'); } catch (e) {}
          return blocked();
        };
        if (typeof resp.clone !== 'function') return probeFail();
        var clone;
        try { clone = resp.clone(); } catch (e) { return probeFail(); }
        return clone.text().then(function (text) {
          var ok = false;
          try { ok = gate(text); } catch (e) { ok = false; }
          return ok ? resp : blocked();
        }, probeFail);
      });
    };
    wrappedFetch.__afkSaveverifyWrapped = true;
    try { W.fetch = wrappedFetch; } catch (e) {}
  }

  /* ── UI 說明文字同步 ──────────────────────────────────────────────────── */
  var NOTE = '🔐 驗證代碼：匯出的存檔會附上驗證代碼（AFKV1-…），匯入/還原時自動核對，'
    + '內容被改過或檔案損壞會擋下；舊存檔沒有代碼會先警告、確認後仍可匯入。'
    + '代碼是防竄改/損壞偵測，不是防作弊保證（前端無真密鑰）。';

  function injectUiText() {
    try {
      var doc = W.document;
      if (!doc) return;
      var imp = doc.getElementById('load-btn-import');
      var exp = doc.getElementById('load-btn-export');
      if (imp && !imp.title) imp.title = '匯入存檔：會核對驗證代碼，對不上擋下；舊存檔無代碼會先警告';
      if (exp && !exp.title) exp.title = '匯出存檔：檔案會附上驗證代碼（AFKV1-…），匯入時自動核對';
      var body = doc.getElementById('m-fsv-body');
      if (body && !doc.getElementById('afk-sv-note')) {
        var div = doc.createElement('div');
        div.id = 'afk-sv-note';
        div.className = 'fsv-desc';
        div.textContent = NOTE;
        var noteEl = doc.getElementById('m-fsv-note');
        if (noteEl && noteEl.parentNode === body) body.insertBefore(div, noteEl);
        else body.appendChild(div);
      }
    } catch (e) {}
  }
  try {
    if (W.document) {
      injectUiText();
      if (typeof W.MutationObserver === 'function' && W.document.body) {
        var _uiLast = 0;
        new W.MutationObserver(function () {
          var now = Date.now();
          if (now - _uiLast < 500) return;   // 戰鬥畫面 DOM 更新頻繁,節流;備份視窗說明晚半秒出現無妨
          _uiLast = now;
          injectUiText();
        }).observe(W.document.body, { childList: true, subtree: true });
      } else if (W.document.addEventListener) {
        W.document.addEventListener('DOMContentLoaded', injectUiText);
      }
    }
  } catch (e) {}

  W.AFK_SAVEVERIFY = { codeFor: codeFor, attach: attach, check: check, gate: gate, canonical: canonical, normalizeNewlines: normalizeNewlines };
  try { console.log('[AFK-saveverify] hooks OK — 匯出附驗證代碼、匯入核對（對不上擋下、舊檔無碼警告放行）。'); } catch (e) {}
})();
