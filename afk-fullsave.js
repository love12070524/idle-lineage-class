/* ============================================================================
 * afk-fullsave.js — 完整資料備份與還原(本機檔案·零後端)
 *
 * 解決什麼:核心 exportSave/importSave 一次只搬「一格角色」,而倉庫/寵物/收集冊/血盟
 *   是附在該格匯出檔裡的快照,匯入還要逐項 confirm。16 格角色要來回 16 次
 *   (afk-reissueid 的警語就是叫玩家每隻各匯一次)。這裡一次搬完整台的遊戲資料。
 *   方案與取捨見 docs/save-transfer.md「方案①」。
 *
 * 🚨 只搬本遊戲鍵前綴(lineage_idle_/lineage_vfx_/fb5_/afk_/afk<大寫>/dograce_):
 *   同 origin 可能住著其他工具的資料,整包搬+clear() 會把別人的鍵一起打包上傳轉移碼、
 *   還原時整批清掉。遊戲鍵全走上述前綴(核心與外掛皆然);新功能若新增前綴外的新鍵,
 *   必須同步擴充 GAME_KEY_RE,否則該鍵不會被搬——這是刻意的取捨,寧可漏搬自家新鍵,
 *   也不可動到同 origin 其他資料。還原只移除/覆寫遊戲前綴鍵,其他鍵原封不動。
 *
 * 還原的安全設計(每一條都是「弄壞玩家存檔」的防線):
 *   ① 備份只用**文字建議**(確認框裡提醒「先按上面的匯出」),刻意不做「強制自動下載一份」——
 *      瀏覽器擋下載、玩家按取消、手機存到哪都偵測不到,download() 回 true 只代表「觸發了動作」,
 *      拿它當前置條件是假保證,只換來多兩個對話框。
 *      還原前先做記憶體快照:寫入/驗證失敗自動回滾到還原前資料(代價是短暫多一份記憶體,
 *      但先移除殘鍵再寫入、配額峰值不疊加;比起還原失敗留半套資料,值得)。
 *      還原期間暫停 saveGame/pagehide 存檔(守衛包裝),防舊角色在 reload 前把還原結果蓋回去。
 *   ② 寫入前只驗「這是不是我們自己產生的檔、有沒有缺角」——format / schema / keyCount /
 *      每個值都是字串,**全是本檔自己寫進去的欄位**,驗不過一個字都不寫。
 *      🚨 絕不檢查 keys 裡裝什麼(有沒有角色存檔、key 叫什麼):認得內容就是對上游存檔格式
 *      做假設,作者改個名字就會把所有合法備份檔擋在門外,而且是在玩家換裝置時才爆。
 *   ③ 只移除不在備份包內的遊戲前綴殘鍵再原樣寫回(不用 clear(),不碰其他 origin 資料);
 *      確認框揭露將寫入/刪除的鍵類別與數量(角色格數/共用每日桶內容摘要/離線錨點/
 *      外掛開關/刪除量),刪除角色格或刪除量異常時加強警告——只列角色清單看不出
 *      「備份只放 1 格、還原刪掉其他 15 格」或夾帶偽造共用桶/錨點。暫時性鎖定/
 *      工作階段鍵(claim 鎖/交易鎖等)不打包、不還原、不刪除,保留現況。
 *      移除/寫入/驗證任一失敗立刻停手並明講要用備份檔救回來,絕不報假成功。
 *      在途的背景壓縮不會來搗亂:worker 回來時會比對 _lsGet(key) 是不是它記得的原值
 *      (js/00-data.js:136),鍵被移除或已被新值覆蓋都對不上 → 自己 return 不寫。
 *   ④ 寫入一律走 _lzSetStoredRaw(原值原樣直寫+bump rev 讓在途壓縮失效)。
 *      不可用 _lzSet:它先寫明文再背景壓縮,明文可能當場撐爆 5MB 配額。
 *   ⑤ 入口在首頁設定選單(afk-storage,掛在 #main-menu)→ 天然只有主選單開得到,
 *      不會發生「遊戲中還原完,記憶體裡的舊 player 又被 saveGame 寫回去」。
 *
 * 🔑 轉移碼(2026-08-01 加·子開關 fullsavecode):同一包資料改用「六碼」搬,免存檔案。
 *   A 按「產生轉移碼」→ 整包上傳到 Litterbox → 拿它回傳的六碼;B 輸入六碼 → 抓回來 → 走上面同一條還原流程。
 *   打包/驗證/寫入完全共用,轉移碼只是換一個「把那包交出去」的管道。
 *
 *   為什麼是 Litterbox(catbox.moe 的暫存版):比較過 Pixeldrain / Catbox / Uguu / Filebin /
 *   file.io / JSONBin,**只有它兩半都在瀏覽器裡通、而且 `file://` 也通**(實機驗過)。
 *     - Pixeldrain / JSONBin:要 API 金鑰 → 金鑰得放進公開 repo,等於把帳號送人
 *     - Catbox(永久版) / Uguu:上傳或下載沒有 CORS 標頭 → 瀏覽器讀不到回應,拿不到網址
 *     - Filebin:上傳可以、**下載不行**——它看 User-Agent,瀏覽器一律拿到導頁 HTML 而不是檔案
 *   詳細比較與實測數字見 docs/save-transfer.md。
 *
 *   🚨 這條路會把玩家整包資料送到第三方主機,所以:
 *     ① 面板文字要講明「六碼等同完整存檔本身、知道六碼的人就能下載還原全部進度、
 *        暫存在網路上、24 小時後自動刪除」——這是玩家決定按不按的依據。
 *        加密評估:用六碼本身或寫死在公開程式裡的金鑰加密都擋不住拿到碼/看過程式的人,
 *        真加密需要玩家另設密碼或加長代碼(改變操作方式),未經玩家決定不擅自加。
 *     ② 獨立子開關,關掉只剩檔案那半(它是本機、零依賴的保底,永遠不能被雲端取代)。
 *     ③ 對方掛掉/沒網路時訊息要把玩家導回檔案那半,不要只說「失敗」。
 *
 *   ⚠️ 碼是伺服器給的小寫英數六碼(如 `4wz0fn`)、**大小寫敏感**(`4WZ0FN` → 404)。
 *     跨裝置是「看著 A 的螢幕在 B 上打字」,`0`/`o`、`1`/`l` 一定有人看錯 → 輸入端自動轉小寫、
 *     去空白,找不到時明講可能是看錯了。**絕不可自動把 o 換成 0 再試一次**:那可能抓到
 *     別人的存檔並覆蓋玩家進度。沒機密性歸沒機密性,還原到別人的存檔是災難。
 *
 * 優雅降級:缺 _lzSetStoredRaw / AFK_SETTINGS 就 console.warn 後安靜停用。
 * ========================================================================== */
(function () {
  'use strict';

  if (window.AFK_TOGGLES) AFK_TOGGLES.register({
    id: 'fullsave', parent: 'storage', name: '完整資料備份與還原', group: '系統與其他', def: true,
    desc: '把整台裝置的遊戲資料存成一個檔案，換手機時一次搬完，也可以傳給作者查問題'
  });
  function on() { try { return !window.AFK_TOGGLES || AFK_TOGGLES.enabled('fullsave'); } catch (e) { return true; } }

  if (window.AFK_TOGGLES) AFK_TOGGLES.register({
    id: 'fullsavecode', parent: 'fullsave', name: '用轉移碼搬家', group: '系統與其他', def: true,
    desc: '用六碼把資料搬到另一台裝置；知道六碼的人等同拿到你的完整存檔，資料暫存在網路上，24 小時後自動刪除'
  });
  function codeOn() { try { return !window.AFK_TOGGLES || AFK_TOGGLES.enabled('fullsavecode'); } catch (e) { return true; } }

  if (typeof window._lzSetStoredRaw !== 'function') {
    try { console.warn('[AFK-fullsave] 缺核心 _lzSetStoredRaw,完整資料備份與還原停用。'); } catch (e) {}
    return;
  }

  var FORMAT = 'idle-lineage-full';
  var SCHEMA = 1;

  // 🔑 本遊戲鍵前綴:核心 lineage_idle_/lineage_vfx_/fb5_,外掛 afk_/afk<大寫駝峰>/dograce_。
  //    同 origin 其他工具的鍵不打包、不上傳、不清除。
  var GAME_KEY_RE = /^(lineage_idle_|lineage_vfx_|fb5_|afk_|afk[A-Z]|dograce(_|$))/;
  function isGameKey(k) { return typeof k === 'string' && GAME_KEY_RE.test(k); }

  // 🔒 暫時性鍵白名單排除:結算 claim 鎖/工作階段/交易鎖是「此刻誰在用」的即時狀態,
  //    不是進度。還原舊備份把它們原樣寫回會用過期鎖擋住結算/登入;還原時把它們當殘鍵
  //    刪掉又可能放行另一分頁重複結算。這類鍵一律不打包、不還原、不刪除,保留現況。
  var TRANSIENT_KEY_RE = /(^afk_offline_claim_\d+$|^fb5_active_role_sessions_v1$|^afk_fullsave_epoch_v1$|_lock$)/;
  function isTransientKey(k) { return typeof k === 'string' && TRANSIENT_KEY_RE.test(k); }

  // ── 還原揭露:確認框要講清「將寫入/刪除哪些類別、各多少」 ──────────────
  // 只為揭露而分類,不作驗證門檻:認不得的鍵歸「其他遊戲資料」照原樣還原並揭露數量
  // (維持檔頭②不對上游鍵名做假設的原則;新功能新鍵不會被擋,只會被如實揭露)。
  var KEY_CATS = [
    ['slot', '角色存檔格'],
    ['slotBak', '角色存檔備份/舊存檔'],
    ['shared', '共用資料（倉庫/圖鑑/寵物/血盟/惡搞幣等）'],
    ['sharedDaily', '共用每日紀錄（競技場/世界王/攻城冷卻）'],
    ['offline', '離線錨點/紀錄'],
    ['toggle', '外掛開關'],
    ['settings', '設定/顯示'],
    ['other', '其他遊戲資料']
  ];
  function classifyKey(k) {
    if (/^lineage_idle_save_\d+$/.test(k)) return 'slot';
    if (/^lineage_idle_save(_\d+_bak)?$/.test(k)) return 'slotBak';
    if (k === 'afk_shared_daily_v1') return 'sharedDaily';
    if (/^(afk_ts_|afk_map_|afk_pride_|afk_obl_|afk_hist_\d|lineage_idle_offline)/.test(k)) return 'offline';
    if (/^afk_toggle_/.test(k)) return 'toggle';
    if (/^(lineage_idle_(warehouse|carddex|equipdex|miscdex|relicdex|antharas_points|autosell_global)|fb5_(pet_roster|clan_state|mercenary_employment|pandora_relic_market|deleted_role_guards|merc_exp_ledger)|afk_clan_common)/.test(k)) return 'shared';
    if (/^(lineage_vfx_|fb5_(bgm|sfx)$|afk_(ps_|hist_prefs|mobname_mode|display_reset|nobanner|wh_invfold|training_hud)|afk[A-Z]|dograce(_|$))/.test(k)) return 'settings';
    return 'other';
  }
  function summarizeKeys(names) {
    var byCat = {}, slots = [];
    names.forEach(function (k) {
      var c = classifyKey(k);
      byCat[c] = (byCat[c] || 0) + 1;
      var m = k.match(/^lineage_idle_save_(\d+)$/);
      if (m && slots.indexOf(Number(m[1])) < 0) slots.push(Number(m[1]));
    });
    slots.sort(function (a, b) { return a - b; });
    return { total: names.length, byCat: byCat, slots: slots };
  }
  function catLine(sum) {
    var parts = [];
    KEY_CATS.forEach(function (c) {
      var n = sum.byCat[c[0]] || 0;
      if (!n) return;
      if (c[0] === 'slot') parts.push(c[1] + ' ' + sum.slots.length + ' 格（存檔 ' + sum.slots.join('、') + '）');
      else parts.push(c[1] + ' ' + n + ' 個');
    });
    return parts.length ? parts.join('、') : '（無）';
  }
  // 共用每日桶內容摘要(只為揭露:偽造/清空的桶要在確認框看得出來)。
  function sharedDailySummary(raw) {
    try {
      var txt = raw;
      if (txt.slice(0, 4) === 'LZ1:' && window.LZString) txt = LZString.decompressFromUTF16(txt.slice(4));
      var o = JSON.parse(txt);
      if (!o || typeof o !== 'object') throw new Error('bad');
      var bits = [];
      var days = function (bag) {
        if (!bag || typeof bag !== 'object') return '';
        return Object.keys(bag).sort().map(function (t) { return '第' + t + '級=' + bag[t]; }).join('、');
      };
      if (days(o.arenaAttemptDay)) bits.push('競技場挑戰日 ' + days(o.arenaAttemptDay));
      if (days(o.arenaRewardDay)) bits.push('競技場領獎日 ' + days(o.arenaRewardDay));
      if (o.worldBossDay) bits.push('世界王挑戰日 ' + o.worldBossDay);
      if (Number(o.siegeCooldownUntil) > 0) bits.push('攻城冷卻至 ' + new Date(Number(o.siegeCooldownUntil)).toLocaleString('zh-TW'));
      return bits.length ? bits.join('；') : '（桶是空的，還原後每日次數/冷卻紀錄等同歸零）';
    } catch (e) { return '（內容無法辨識，將照原樣寫入）'; }
  }
  // 產生揭露文字:packKeys=備份包鍵值物件,currentNames=這台裝置現有遊戲鍵名清單。
  function restoreDisclosure(pack, currentNames) {
    var packNames = Object.keys(pack.keys);
    var inPack = {};
    packNames.forEach(function (k) { inPack[k] = true; });
    var deleteNames = (currentNames || []).filter(function (k) { return !inPack[k]; });
    var ps = summarizeKeys(packNames), ds = summarizeKeys(deleteNames), cs = summarizeKeys(currentNames || []);
    var deletedSlots = cs.slots.filter(function (s) { return ps.slots.indexOf(s) < 0; });
    var lines = [];
    lines.push('將寫入 ' + ps.total + ' 個資料鍵：' + catLine(ps));
    lines.push('將刪除這台裝置現有、但備份裡沒有的 ' + ds.total + ' 個鍵：' + catLine(ds));
    if (deletedSlots.length) {
      var strong = (ps.slots.length <= 1 && cs.slots.length >= 4) || deletedSlots.length >= 3;
      lines.push((strong ? '‼️ 特別注意：' : '⚠️ 注意：') + '備份只有 ' + ps.slots.length + ' 格角色，這台裝置有 '
        + cs.slots.length + ' 格，還原會刪掉另外 ' + deletedSlots.length + ' 格角色（存檔 '
        + deletedSlots.join('、') + '），刪掉的角色無法復原。');
    }
    if (ds.total >= 10 && ds.total > ps.total) {
      lines.push('⚠️ 注意：要刪除的鍵（' + ds.total + ' 個）比要寫入的（' + ps.total + ' 個）還多，這份備份可能不是完整備份，請確認選對檔案。');
    }
    if (inPack['afk_shared_daily_v1']) {
      lines.push('⚠️ 備份包含共用每日紀錄，還原後競技場/世界王每日次數與攻城冷卻以備份內容為準：'
        + sharedDailySummary(String(pack.keys['afk_shared_daily_v1'] || '')));
    } else if ((currentNames || []).indexOf('afk_shared_daily_v1') >= 0) {
      lines.push('⚠️ 備份沒有共用每日紀錄，還原會刪掉這台裝置的競技場/世界王每日次數與攻城冷卻紀錄（等同歸零）。');
    }
    var anchors = packNames.filter(function (k) { return /^afk_ts_\d+$/.test(k); });
    if (anchors.length) {
      var times = anchors.map(function (k) { return Number(pack.keys[k]) || 0; }).filter(function (t) { return t > 0; });
      var whenTxt = times.length ? '（最早 ' + new Date(Math.min.apply(null, times)).toLocaleString('zh-TW') + '）' : '';
      lines.push('⚠️ 備份包含離線時間錨點 ' + anchors.length + ' 個' + whenTxt + '，還原後離線收益會從備份的錨點時間起算。');
      if (times.length && Math.max.apply(null, times) > Date.now() + 3600000) {
        lines.push('‼️ 特別注意：備份的離線錨點時間在未來，這份備份的錨點可能被改過。');
      }
    } else if ((currentNames || []).some(function (k) { return /^afk_ts_\d+$/.test(k); })) {
      lines.push('⚠️ 備份沒有離線時間錨點，還原會刪掉這台裝置的離線錨點（尚未結算的離線時間會消失）。');
    }
    if (ps.byCat.toggle) lines.push('⚠️ 備份包含外掛開關 ' + ps.byCat.toggle + ' 個，還原後外掛開關會變成備份時的設定。');
    if (ps.byCat.other) lines.push('備份包含其他遊戲資料 ' + ps.byCat.other + ' 個（無法分類，將照原樣寫入）。');
    if (pack._transientDropped) lines.push('備份裡的暫時性鎖定/工作階段鍵 ' + pack._transientDropped + ' 個不還原、也不刪除這台裝置現有的。');
    return { lines: lines, write: ps, remove: ds, deletedSlots: deletedSlots };
  }

  // 🖥️ 桌面版資料在 FS(window.fableStore),核心只保證 get/set/remove/has/sign,
  //    **沒有列舉介面**。舊寫法猜 keys/list/all/entries/getAll/dump 任一介面,猜不到就
  //    只剩 localStorage 的舊鍵 → 快照/打包靜默漏掉桌面存檔,還原回滾還報成功。
  //    現在:偵測到 FS 就明確失敗(打包/快照拋錯、還原在寫入前中止),不猜、不漏、不假成功。
  //    桌面版要支援完整備份,須先由核心提供正式的列舉介面。
  function assertEnumerable() {
    var fs = null;
    try { if (typeof window !== 'undefined' && window.fableStore) fs = window.fableStore; } catch (e) {}
    if (!fs) { try { if (typeof _FS !== 'undefined' && _FS) fs = _FS; } catch (e) {} }
    if (fs) throw new Error('桌面版存檔無法列舉全部資料，完整備份/還原在此版本停用，未寫入任何資料。');
  }
  function lsKeys() {
    assertEnumerable();
    var out = [];
    // 列舉失敗(隱私模式/配額異常)必須拋錯:吞掉錯誤回空清單＝打包出一份空備份還報成功。
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && isGameKey(k) && !isTransientKey(k) && out.indexOf(k) < 0) out.push(k);
    }
    return out;
  }
  function readStored(k) {
    // 嚴格讀取:讀不到/型別錯一律拋錯,由呼叫端明確失敗;不可回 null 讓漏鍵被當不存在。
    var v = (typeof window._lsGetStrict === 'function') ? window._lsGetStrict(k) : localStorage.getItem(k);
    if (typeof v !== 'string') throw new Error('備份資料讀取不完整（鍵 ' + k + ' 無法讀取），已中止，未寫入任何資料。');
    return v;
  }
  // 打包/快照共用:列舉到的每個遊戲鍵都必須讀得到,漏一鍵整包失敗,不產出殘缺備份。
  function collectKeys() {
    var keys = {}, names = lsKeys();
    names.forEach(function (k) { keys[k] = readStored(k); });
    return { keys: keys, keyCount: names.length };
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function stamp() {
    var d = new Date(), p = function (n) { return ('0' + n).slice(-2); };
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }

  // 🛡️ 還原守衛:還原開始到 reload 之間,擋下 saveGame/寵物存檔/pagehide 最終存檔與一般
  //    _lsSet/_lzSet 寫入,防記憶體裡的舊角色(或心跳登錄)把剛還原的資料蓋回去。
  //    本檔自己的還原/回滾寫入走 _applying 放行。回滾成功才解除;成功還原則保持到 reload。
  var _restoring = false, _applying = false;
  // 🌐 跨分頁覆寫守衛:還原只擋得住本分頁的舊角色,開著的另一分頁記憶體裡還是舊進度,
  //    每 5 秒自動存檔就把還原結果蓋回去(確認框叫玩家關分頁只是提醒,擋不住忘記關的人)。
  //    作法:還原開始先寫 epoch 標記鍵;每個分頁載入時記下當時 epoch,存檔前發現 epoch
  //    變了(或收到 storage 事件)就認定「別的分頁還原過」,本分頁立刻停存檔+停計時器,
  //    提示重新整理。epoch 鍵是暫時性鍵,不打包/不還原/不刪除(見 TRANSIENT_KEY_RE)。
  var EPOCH_KEY = 'afk_fullsave_epoch_v1';
  function epochNow() { try { return localStorage.getItem(EPOCH_KEY); } catch (e) { return null; } }
  var _epochAtLoad = epochNow(), _epochNoted = false, _epochCheckAt = 0;
  function epochChanged() {
    if (_applying) return false;
    var cur = epochNow();
    return cur !== _epochAtLoad && cur !== null;
  }
  function blockForEpoch() {
    if (_restoring && _epochNoted) return;
    _restoring = true; window.__afkFullsaveRestoring = true;
    try { if (typeof window.stopGameTimers === 'function') window.stopGameTimers(); } catch (e) {}
    if (!_epochNoted) {
      _epochNoted = true;
      try { note('⚠️ 另一個分頁已還原完整備份，本分頁已停止存檔，避免舊進度覆寫還原結果。請重新整理本分頁後再玩。', true); } catch (e) {}
      try { if (typeof window.logSys === 'function') window.logSys('<span class="text-red-400 font-bold">⚠️ 另一個分頁已還原完整備份，本分頁已停止存檔，避免舊進度覆寫還原結果。請重新整理本分頁後再玩。</span>'); } catch (e) {}
    }
  }
  function installSaveGuard() {
    if (window.__afkFullsaveGuard) return;
    window.__afkFullsaveGuard = true;
    try {
      window.addEventListener('storage', function (e) {
        if (e && e.key === EPOCH_KEY && e.newValue !== _epochAtLoad && e.newValue !== null) blockForEpoch();
      });
    } catch (e) {}
    // _lsRemove/_lzRemoveStored/_lzSetStoredRaw 也要包：只擋寫入不擋移除時，
    // 還原期間的刪角/清桶/墓碑移除仍可把剛還原的資料刪掉。
    ['saveGame', 'petRosterSave', '_flushSaveNow', '_lsSet', '_lzSet',
     '_lsRemove', '_lzRemoveStored', '_lzSetStoredRaw'].forEach(function (name) {
      var orig = window[name];
      if (typeof orig !== 'function' || orig.__afkFullsaveWrapped) return;
      var isSave = (name === 'saveGame' || name === 'petRosterSave' || name === '_flushSaveNow');
      var wrapped = function () {
        if (_restoring && !_applying) return false;
        // epoch 檢查:存檔類每次查(storage 事件漏接也擋得住);一般寫入節流 1 秒查一次。
        if (!_applying && (isSave || Date.now() - _epochCheckAt >= 1000)) {
          _epochCheckAt = Date.now();
          if (epochChanged()) { blockForEpoch(); return false; }
        }
        return orig.apply(this, arguments);
      };
      wrapped.__afkFullsaveWrapped = true;
      try { window[name] = wrapped; } catch (e) {}
    });
    // 直寫 localStorage 的路徑（如 afk-offline 的離線時間戳 stamp）不經 _lsSet，
    // 還原期間照樣能覆寫還原錨點（afk_ts_*）→ 下次登入離線結算對著舊錨點重算/蒸發。
    // 包 Storage.prototype 的 setItem/removeItem/clear，還原中一律擋下（本檔寫入走 _applying 放行）。
    try {
      if (typeof Storage !== 'undefined' && Storage.prototype && !Storage.prototype.__afkFullsaveWrapped) {
        ['setItem', 'removeItem', 'clear'].forEach(function (m) {
          var origM = Storage.prototype[m];
          if (typeof origM !== 'function') return;
          Storage.prototype[m] = function () {
            if (_restoring && !_applying) return undefined;
            return origM.apply(this, arguments);
          };
        });
        Storage.prototype.__afkFullsaveWrapped = true;
      }
    } catch (e) {}
  }
  installSaveGuard();

  // 檔案裡只有三個「我們自己寫的」欄位:format(認得是不是我們的檔)、exportedAt(給玩家確認)、
  // keyCount(檔案有沒有被截斷)。keys 內容一律原封不動,不解析、不認識、不判斷。
  function buildPack() {
    var c = collectKeys();   // 漏鍵/桌面 FS 在此拋錯 → 匯出/轉移碼明確失敗,不產出殘缺包
    if (!c.keyCount) throw new Error('找不到任何遊戲存檔資料，未產生備份。');
    return { format: FORMAT, schema: SCHEMA, exportedAt: new Date().toISOString(), keyCount: c.keyCount, keys: c.keys };
  }

  // 🔁 與核心 exportSave(js/13:558)同一套,不要自己另立一種:showSaveFilePicker 可用就用
  //    (Chrome/Edge,含 Android → 跳出「選存到哪」),AbortError=玩家自己取消、不算失敗,
  //    其他錯或不支援(iOS Safari / Firefox)才退回 <a download>。
  //    ⚠️ 少了這段兩個匯出的手感就不一致——玩家實測:核心那顆會跳選擇位置,我們這顆直接下載。
  //    讓玩家自己挑位置順便繞開「Android 存到下載資料夾變 0 byte」的情形。
  function download(text, fname) {
    if (typeof window.showSaveFilePicker === 'function') {
      return window.showSaveFilePicker({
        suggestedName: fname,
        types: [{ description: '備份檔', accept: { 'application/json': ['.json'] } }]
      }).then(function (handle) {
        return handle.createWritable().then(function (w) {
          return w.write(text).then(function () { return w.close(); }).then(function () { return 'saved'; });
        });
      }).catch(function (e) {
        if (e && e.name === 'AbortError') return 'cancel';   // 玩家自己按取消,不是失敗
        return downloadFallback(text, fname);                // 其他錯(權限/沙箱)→ 照舊下載
      });
    }
    return Promise.resolve(downloadFallback(text, fname));
  }
  function downloadFallback(text, fname) {
    try {
      var blob = new Blob([text], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = fname;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return 'saved';
    } catch (e) { return 'fail'; }
  }

  function doExport() {
    var fname = 'idle-lineage-backup-' + stamp() + '.json';
    var text;
    try { text = JSON.stringify(buildPack()); }
    catch (e) { note('❌ 打包失敗：' + (e && e.message || e), true); return Promise.resolve(null); }
    return download(text, fname).then(function (r) {
      if (r === 'cancel') return null;
      if (r !== 'saved') { note('❌ 存檔失敗（瀏覽器可能擋住了下載）。', true); return null; }
      return { fname: fname };
    });
  }

  // ── 轉移碼(同一包資料,換一個交出去的管道) ────────────────────
  var LB_UPLOAD = 'https://litterbox.catbox.moe/resources/internals/api.php';
  var LB_FILE   = 'https://litter.catbox.moe/';
  var LB_EXPIRY = '24h';        // 1h/12h/24h/72h。選 24h:玩家常常上傳完跑去做別的事,1 小時真的會過期
  var CODE_RE   = /^[a-z0-9]{6}$/;

  // 回傳的是 https://litter.catbox.moe/4wz0fn.json → 取出中間那六碼
  function codeFromUrl(url) {
    var m = String(url || '').trim().match(/([a-z0-9]{6})\.json\s*$/i);
    return m ? m[1].toLowerCase() : '';
  }
  // 玩家可能打成大寫、前後帶空白;整串網址貼進來也一併吃掉(不寫在提示裡,但別讓他走進死路)
  function normalizeCode(s) {
    var t = String(s || '').trim().toLowerCase();
    if (t.indexOf('/') >= 0) t = t.slice(t.lastIndexOf('/') + 1);
    return t.replace(/\.json$/, '').trim();
  }

  function uploadPack() {
    var text;
    try { text = JSON.stringify(buildPack()); }
    catch (e) { return Promise.reject(new Error('打包失敗：' + (e && e.message || e))); }
    var fd = new FormData();
    fd.append('reqtype', 'fileupload');
    fd.append('time', LB_EXPIRY);
    fd.append('fileToUpload', new Blob([text], { type: 'application/json' }), 'save.json');
    return fetch(LB_UPLOAD, { method: 'POST', body: fd }).then(function (r) {
      if (!r.ok) throw new Error('上傳失敗（' + r.status + '）');
      return r.text();
    }).then(function (url) {
      var code = codeFromUrl(url);
      if (!code) throw new Error('上傳結果看不懂');
      return code;
    });
  }

  function downloadByCode(code) {
    return fetch(LB_FILE + code + '.json', { cache: 'no-store' }).then(function (r) {
      if (r.status === 404) throw new Error('NOTFOUND');
      if (!r.ok) throw new Error('讀取失敗（' + r.status + '）');
      var len = Number(r.headers && r.headers.get && r.headers.get('content-length'));
      if (Number.isFinite(len) && len > 67108864) throw new Error('備份檔過大（超過 64MB），請重新匯出一份。');
      return r.text();
    });
  }

  // ── 還原 ───────────────────────────────────────────────────
  // 只驗「是不是我們自己產生的檔、完不完整」——format / schema / keyCount 全是本檔自己寫進去的欄位。
  // 🚨 絕不檢查 keys 裡面裝什麼(有沒有角色存檔、key 叫什麼名字):那是對上游存檔格式的假設,
  //    作者哪天改名,所有合法備份檔都會被拒收,而且是在玩家換裝置時才炸。
  function validate(text) {
    if (typeof text !== 'string' || text.length > 67108864) return { ok: false, err: '備份檔過大或無法讀取，請重新匯出一份。' };
    var d;
    try { d = JSON.parse(text); } catch (e) { d = null; }
    // 空檔也走這條(Android 下載到「下載」資料夾有變成 0 byte 的情形)→ 訊息要涵蓋,不然玩家只會以為自己選錯檔
    if (!d || typeof d !== 'object' || d.format !== FORMAT) return { ok: false, err: '這不是備份檔，或檔案是空的。請選你用「📤 匯出備份」存出來的檔案。' };
    if (!(d.schema <= SCHEMA)) return { ok: false, err: '這個備份檔是比較新的版本存的，請先更新遊戲再還原。' };
    var keys = d.keys;
    if (!keys || typeof keys !== 'object' || Array.isArray(keys)) return { ok: false, err: '備份檔不完整，請重新匯出一份。' };
    var names = Object.keys(keys);
    if (names.length > 20000) return { ok: false, err: '備份檔鍵數異常，請重新匯出一份。' };
    if (!names.length || (d.keyCount != null && d.keyCount !== names.length)) return { ok: false, err: '備份檔不完整，請重新匯出一份。' };
    for (var i = 0; i < names.length; i++) if (typeof keys[names[i]] !== 'string') return { ok: false, err: '備份檔不完整，請重新匯出一份。' };
    // 舊版整包備份可能混入同 origin 其他工具的鍵:還原時只寫遊戲前綴鍵,其餘一律不碰。
    // 暫時性鎖定/工作階段鍵同樣不還原(見 isTransientKey),數量留給確認框揭露。
    var gameKeys = {}, transientDropped = 0;
    names.forEach(function (k) {
      if (!isGameKey(k)) return;
      if (isTransientKey(k)) { transientDropped++; return; }
      gameKeys[k] = keys[k];
    });
    if (!Object.keys(gameKeys).length) return { ok: false, err: '備份檔裡沒有遊戲存檔資料，請重新匯出一份。' };
    d._transientDropped = transientDropped;
    d.keys = gameKeys;
    d.keyCount = Object.keys(gameKeys).length;
    return { ok: true, pack: d };
  }

  function snapshotAll() {
    return collectKeys();   // 快照漏鍵必須拋錯中止還原,不可拿殘缺快照回滾還報成功
  }
  function readRaw(k) {
    // 驗證用:不存在回 null;讀取錯誤往外拋,由 writeAll 判失敗(不可吞成 null 誤判已移除)。
    var v = (typeof window._lsGetStrict === 'function') ? window._lsGetStrict(k) : localStorage.getItem(k);
    return (v == null) ? null : v;
  }
  // 只動遊戲前綴鍵:先移除不在本包內的殘鍵(alsoRemove=另一包鍵清單,與現存列舉取聯集),
  // 再原樣寫回並逐鍵驗證,最後確認沒有殘留遊戲鍵。任一步失敗回 ok:false,絕不假成功。
  // 不用 localStorage.clear():同 origin 其他工具的資料必須原封不動。
  function writeAll(keys, alsoRemove) {
    var names = Object.keys(keys).filter(function (k) { return isGameKey(k) && !isTransientKey(k); }), i, k;
    if (names.length !== Object.keys(keys).length) return { ok: false, err: '備份包含非遊戲資料鍵' };
    _applying = true;
    try {
      var removeSet = {};
      try {
        lsKeys().forEach(function (rk) { if (!Object.prototype.hasOwnProperty.call(keys, rk)) removeSet[rk] = true; });
      } catch (e) { return { ok: false, err: '列舉現有資料失敗：' + (e && e.message || e) }; }
      if (alsoRemove) Object.keys(alsoRemove).forEach(function (rk) {
        if (isGameKey(rk) && !isTransientKey(rk) && !Object.prototype.hasOwnProperty.call(keys, rk)) removeSet[rk] = true;
      });
      var removeNames = Object.keys(removeSet);
      for (i = 0; i < removeNames.length; i++) {
        k = removeNames[i];
        try {
          if (typeof window._lzRemoveStored === 'function') _lzRemoveStored(k);
          else localStorage.removeItem(k);
        } catch (e) { return { ok: false, err: '移除舊資料失敗（鍵 ' + k + '）' }; }
        var left;
        try { left = readRaw(k); } catch (e) { return { ok: false, err: '移除後驗證失敗（鍵 ' + k + '）' }; }
        if (left !== null) return { ok: false, err: '舊資料移除不乾淨（鍵 ' + k + '）' };
      }
      for (i = 0; i < names.length; i++) {
        k = names[i];
        var okw = false;
        try { okw = _lzSetStoredRaw(k, keys[k]) !== false; } catch (e) { okw = false; }
        if (!okw) return { ok: false, err: '儲存空間不足' };
      }
      for (i = 0; i < names.length; i++) {
        var got;
        try { got = readRaw(names[i]); } catch (e) { return { ok: false, err: '寫入後驗證讀取失敗' }; }
        if (got !== keys[names[i]]) return { ok: false, err: '寫入後驗證不一致' };
      }
      try {
        var residual = lsKeys().filter(function (rk) { return !Object.prototype.hasOwnProperty.call(keys, rk); });
        if (residual.length) return { ok: false, err: '還原後仍有殘留舊資料（' + residual.length + ' 鍵）' };
      } catch (e) { return { ok: false, err: '還原後驗證失敗：' + (e && e.message || e) }; }
      return { ok: true, done: names.length };
    } finally { _applying = false; }
  }
  // 實際寫入;失敗自動回滾到還原前快照,回報是否回滾成功。
  function applyPack(pack, snapshot) {
    var r = writeAll(pack.keys, snapshot && snapshot.keys);
    if (r.ok) return r;
    var rb = snapshot ? writeAll(snapshot.keys, pack.keys) : { ok: false };
    return { ok: false, err: r.err, rolledBack: !!rb.ok };
  }
  // 確認框角色清單:只為顯示而解讀存檔位摘要,不作驗證門檻(解不出就標無法辨識,照常可還原)。
  function packCharacterList(pack) {
    var CLS = { knight: '騎士', mage: '法師', elf: '妖精', dark: '黑暗妖精', illusion: '幻術士', dragon: '龍騎士', warrior: '戰士', royal: '王族' };
    var rows = [];
    Object.keys(pack.keys).forEach(function (k) {
      var m = k.match(/^lineage_idle_save_(\d+)$/);
      if (!m) return;
      var label = '存檔 ' + m[1] + '：無法辨識的角色資料';
      try {
        var raw = pack.keys[k];
        if (raw.slice(0, 4) === 'LZ1:' && window.LZString) raw = LZString.decompressFromUTF16(raw.slice(4));
        if (typeof window._saveUnwrap === 'function') { var u = _saveUnwrap(raw); raw = u && u.payload; }
        var p = JSON.parse(raw).p;
        if (p && p.cls) {
          var nm = String(p.name || '未命名').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 24);
          label = '存檔 ' + m[1] + '：' + (CLS[p.cls] || p.cls) + ' Lv.' + (Math.floor(Number(p.lv)) || 1) + ' ' + nm + (p.classicMode ? '（經典）' : '');
        }
      } catch (e) {}
      rows.push({ slot: Number(m[1]), label: label });
    });
    rows.sort(function (a, b) { return a.slot - b.slot; });
    return rows.map(function (r) { return r.label; });
  }

  function startRestore() {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = function () {
      var f = input.files && input.files[0];
      if (!f) return;
      if (f.size > 67108864) { note('❌ 備份檔過大（超過 64MB），請重新匯出一份。', true); return; }
      var reader = new FileReader();
      reader.onerror = function () { note('❌ 讀取檔案失敗。', true); };
      reader.onload = function () {
        var v = validate(String(reader.result || ''));
        if (!v.ok) { note('❌ ' + v.err, true); return; }
        confirmAndApply(v);
      };
      reader.readAsText(f);
    };
    input.click();
  }

  function confirmAndApply(v) {
    var pack = v.pack, when = pack.exportedAt || '?';
    try { when = new Date(pack.exportedAt).toLocaleString('zh-TW'); } catch (e) {}
    // 「先關掉其他分頁」不是客套話:還原同一個角色的舊備份時,核心的 _roleSaveAllowed(js/13:426)
    // 因為角色指紋一樣而放行,開著的分頁每 5 秒就把還原的內容蓋回去,而且畫面照樣顯示還原成功。
    // ⚠️ AFK_UI.confirm 會把 message 先 esc() 再把 \n 換成 <br>(afk-ui.js) → 塞 HTML 標籤會被當文字印出來,
    //    要條列只能用純文字編號。
    var chars = packCharacterList(pack);
    // 揭露將寫入/刪除的鍵類別與數量(角色格數/共用桶/離線錨點/外掛開關/刪除量):
    // 只列角色清單看不出「備份只放 1 格、還原刪掉其他 15 格」或夾帶偽造共用桶/錨點。
    // 列舉現有鍵失敗(桌面版/隱私模式)就中止,不在看不清刪除範圍時讓玩家確認。
    var disclosure;
    try { disclosure = restoreDisclosure(pack, lsKeys()); }
    catch (e) { note('❌ 無法列舉這台裝置現有的資料，未還原任何資料。（' + (e && e.message || e) + '）', true); return; }
    ask('備份檔：' + when + '\n\n備份檔中的角色：\n' + (chars.length ? chars.join('\n') : '（沒有角色存檔）')
      + '\n\n還原範圍：\n' + disclosure.lines.join('\n')
      + '\n\n1. 請先關閉其他遊戲分頁（還原開始後，其他分頁會被自動停止存檔並要求重新整理，不會把舊進度蓋回來）。\n2. 這台裝置原本的紀錄將被覆蓋，上面列出的刪除鍵會被刪掉。\n3. 還原失敗會自動回滾到目前的資料。\n4. 不確定就先取消，用上面的「匯出備份」把目前資料存一份再還原。',
      function () { runApply(pack); });
  }

  // 另一分頁正在離線結算（claim 未過期）時不還原:結算尾存檔會跟還原互蓋,
  // epoch 守衛擋的是「還原後」的存檔,結算進行中先擋下還原本身更乾淨。
  function activeClaimSlot() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        var m = k && k.match(/^afk_offline_claim_(\d+)$/);
        if (!m) continue;
        var o = JSON.parse(localStorage.getItem(k) || 'null');
        if (o && (+o.expiresAt || 0) > Date.now()) return m[1];
      }
    } catch (e) {}
    return null;
  }
  function runApply(pack) {
    if (_restoring) return;
    var claimSlot = activeClaimSlot();
    if (claimSlot !== null) {
      note('❌ 另一個分頁正在結算存檔 ' + claimSlot + ' 的離線收益，未還原任何資料。請等結算完成、關閉其他遊戲分頁後再還原。', true);
      return;
    }
    // 兩個分頁同時還原也互斥:Web Locks 搶不到就擋下;不支援 locks 時 fallback 現行
    // (epoch 守衛仍會讓先還原的那邊把另一邊停存檔)。
    if (window.__afkWithWebLock) {
      window.__afkWithWebLock('afk_fullsave_restore', function () { applyRestore(pack); },
        { ifAvailable: true, busyValue: 'busy' }).then(function (v) {
        if (v === 'busy') note('❌ 另一個分頁正在還原完整備份，未還原任何資料。請等它完成後重新整理。', true);
      });
      return;
    }
    applyRestore(pack);
  }
  function applyRestore(pack) {
    if (_restoring) return;
    _restoring = true;   // 先停存檔再快照,快照與寫入之間不會被自動存檔/pagehide 插隊
    window.__afkFullsaveRestoring = true;
    // 先寫 epoch 讓其他分頁停存檔,再動任何資料;epoch 寫不進去就中止,不裸奔還原。
    var epoch = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    var epochOk = false;
    _applying = true;
    try { localStorage.setItem(EPOCH_KEY, epoch); epochOk = (epochNow() === epoch); } catch (e) {}
    _applying = false;
    if (!epochOk) {
      _restoring = false; window.__afkFullsaveRestoring = false;
      note('❌ 無法建立跨分頁還原標記（儲存空間可能不足），未還原任何資料。請先關閉其他遊戲分頁、清出空間後再試。', true);
      return;
    }
    _epochAtLoad = epoch;   // 本分頁認得自己寫的 epoch,不自我封鎖(回滾後解除存檔也靠這個)
    note('還原中…請不要關掉頁面。（還原期間已暫停自動存檔，其他分頁也會被要求重新整理）');
    var snapshot;
    try { snapshot = snapshotAll(); }
    catch (e) {
      _restoring = false; window.__afkFullsaveRestoring = false;
      note('❌ 無法建立還原前快照，未寫入任何資料。（' + (e && e.message || e) + '）', true);
      return;
    }
    var r = applyPack(pack, snapshot);
    if (!r.ok) {
      if (r.rolledBack) {
        _restoring = false; window.__afkFullsaveRestoring = false;
        note('❌ 還原沒有完成（' + r.err + '），已自動回滾到還原前的資料，可以繼續遊玩。', true);
      } else {
        // 回滾也失敗:保持停存檔,避免舊角色再覆寫殘缺資料
        note('❌ 還原沒有完成（' + r.err + '），且自動回滾也失敗。這台裝置的資料現在是不完整的，已暫停存檔避免覆寫；請重新整理後重新匯入備份檔。', true);
      }
      return;
    }
    note('✅ 已還原，重新載入中…');
    setTimeout(function () { try { location.reload(); } catch (e) {} }, 900);   // _restoring 保持到 reload,pagehide 不會把舊角色寫回
  }

  function ask(message, onOk) {
    if (window.AFK_UI && AFK_UI.confirm) {
      AFK_UI.confirm({ title: '⚠️ 還原完整資料備份', message: message, align: 'left', okText: '我了解，繼續', cancelText: '取消', danger: true, onOk: onOk });
    } else if (window.confirm(message)) { onOk(); }
  }

  // ── 面板 ───────────────────────────────────────────────────
  var _layer = null;
  function note(html, bad) {
    var el = document.getElementById('m-fsv-note');
    if (!el) return;
    el.className = bad ? 'fsv-note fsv-bad' : 'fsv-note';
    el.innerHTML = esc(html).replace(/\n/g, '<br>');
  }
  // 文案只留玩家用得到的:容量、項目數、內部名詞對他們沒有任何幫助,寫了只會讓人不看。
  function renderBody() {
    // 玩家最常見的「存檔不見了」是清快取／換手機／瀏覽器自己回收資料——這句是叫他現在就去按匯出，不是純提醒
    return '<div class="fsv-warn">進度只存在這台裝置的瀏覽器裡，清除瀏覽器資料或換手機就會不見，記得定期匯出備份留一份。</div>'
      + '<div class="fsv-desc">把全部角色的進度存成一個檔案，換手機時一次搬完，也可以傳給作者查問題。</div>'
      + '<div class="fsv-btns">'
      + '<button id="m-fsv-exp" class="fsv-b fsv-go">📤 匯出備份</button>'
      + '<button id="m-fsv-imp" class="fsv-b fsv-danger">📥 還原備份</button>'
      + '</div>'
      + (codeOn() ? ('<div class="fsv-sep">或用轉移碼，不存檔案</div>'
        + '<div class="fsv-desc">在這台按「產生轉移碼」，到另一台輸入那六碼就搬過去了。⚠️ 六碼等同完整存檔本身：知道六碼的人就能下載並還原你的全部進度，不要公開貼出或傳給不信任的人。資料暫存在網路上，24 小時後自動刪除。</div>'
        + '<div class="fsv-btns">'
        + '<button id="m-fsv-gen" class="fsv-b fsv-go">🔑 產生轉移碼</button>'
        + '<div id="m-fsv-codebox" class="fsv-codebox"><span id="m-fsv-code" class="fsv-code"></span>'
        + '<button id="m-fsv-copy" class="fsv-b fsv-mini">📋 複製</button></div>'
        + '<div class="fsv-row"><input id="m-fsv-in" class="fsv-input" maxlength="64" autocomplete="off" '
        + 'autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="輸入六碼">'
        + '<button id="m-fsv-use" class="fsv-b fsv-danger fsv-mini">搬過來</button></div>'
        + '</div>') : '')
      + '<div id="m-fsv-note" class="fsv-note"></div>';
  }

  // 產生轉移碼:上傳整包 → 顯示六碼 + 複製鈕
  // fetch 直接拋 TypeError＝連線根本沒建立(不是伺服器回錯)。最常見的是 DNS 過濾/廣告封鎖把
  //   catbox 整個域名擋掉 —— 那時瀏覽器只給一句 "Failed to fetch",玩家不會聯想到是自己開的 DNS
  //   (2026-08-05 玩家實測 AdGuard DNS 會擋,關掉就通)。
  function netErrMsg(e) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return '沒有網路連線。';
    if (e instanceof TypeError) return '連不上轉移服務，你的 DNS 或廣告封鎖可能把它擋掉了。';
    return null;
  }

  function doGenerate() {
    var btn = document.getElementById('m-fsv-gen');
    if (btn) { btn.disabled = true; btn.textContent = '上傳中…'; }
    note('上傳中…請不要關掉頁面。');
    uploadPack().then(function (code) {
      var box = document.getElementById('m-fsv-codebox'), el = document.getElementById('m-fsv-code');
      if (el) el.textContent = code;
      if (box) box.classList.add('show');
      note('✅ 到另一台裝置輸入這六碼就搬過去了（24 小時內有效）。⚠️ 六碼等同完整存檔本身，不要公開貼出或傳給不信任的人。');
    }).catch(function (e) {
      // 丟出來的 Error 自己就寫清楚是哪一步壞了(上傳失敗（500）/打包失敗：…)→ 直接用,不要再包一層
      note('❌ ' + (netErrMsg(e) || ((e && e.message || '產生轉移碼失敗') + '。'))
        + '\n可以改用上面的「匯出備份」存成檔案再自己傳過去。', true);
    }).then(function () {
      if (btn) { btn.disabled = false; btn.textContent = '🔑 產生轉移碼'; }
    });
  }

  // 輸入轉移碼:抓回來 → 走與檔案還原完全相同的驗證與確認流程
  function doUseCode() {
    var input = document.getElementById('m-fsv-in');
    var code = normalizeCode(input && input.value);
    if (!CODE_RE.test(code)) { note('❌ 請輸入六碼（英文小寫或數字）。', true); return; }
    var btn = document.getElementById('m-fsv-use');
    if (btn) btn.disabled = true;
    note('讀取中…');
    downloadByCode(code).then(function (text) {
      var v = validate(text);
      if (!v.ok) { note('❌ ' + v.err, true); return; }
      note('');
      confirmAndApply(v);
    }).catch(function (e) {
      // 🚨 只講「可能看錯」,不要自己拿相近字元重試——那可能抓到別人的存檔並覆蓋玩家進度
      if (e && e.message === 'NOTFOUND') note('❌ 找不到這組轉移碼。可能是打錯了（注意 0 和 o、1 和 l），或是已經超過 24 小時。', true);
      else note('❌ ' + (netErrMsg(e) || ((e && e.message || '讀取失敗') + '。'))
        + '\n可以改請對方用「匯出備份」存成檔案傳給你。', true);
    }).then(function () { if (btn) btn.disabled = false; });
  }
  function openModal() {
    if (!on()) return;
    buildModal();
    if (_layer) return;
    var m = document.getElementById('m-fsv-modal'); if (!m) return;
    document.getElementById('m-fsv-body').innerHTML = renderBody();
    var e1 = document.getElementById('m-fsv-exp');
    if (e1) e1.addEventListener('click', function () {
      doExport().then(function (b) { if (b) note('✅ 已匯出：' + b.fname); });
    });
    var e2 = document.getElementById('m-fsv-imp');
    if (e2) e2.addEventListener('click', startRestore);
    var e3 = document.getElementById('m-fsv-gen');
    if (e3) e3.addEventListener('click', doGenerate);
    var e4 = document.getElementById('m-fsv-copy');
    if (e4) e4.addEventListener('click', function () {
      var t = (document.getElementById('m-fsv-code') || {}).textContent || '';
      if (!t) return;
      var done = function () { note('✅ 已複製轉移碼 ' + t + '。'); };
      // navigator.clipboard 在 file:// 與部分手機瀏覽器不存在/被擋 → 退回選取整段讓玩家自己複製
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(done).catch(function () { selectCode(); });
      } else selectCode();
    });
    var e5 = document.getElementById('m-fsv-use');
    if (e5) e5.addEventListener('click', doUseCode);
    var e6 = document.getElementById('m-fsv-in');
    if (e6) e6.addEventListener('keydown', function (ev) { if (ev.isComposing || ev.keyCode === 229) return; if (ev.key === 'Enter') doUseCode(); });
    m.classList.add('open');
    _layer = window.AFK_UI ? AFK_UI.openLayer(hideModal) : null;
  }
  // 複製 API 不能用時的保底:把六碼選起來,玩家長按/Ctrl+C 就能自己複製
  function selectCode() {
    var el = document.getElementById('m-fsv-code');
    if (!el) return;
    try {
      var r = document.createRange(); r.selectNodeContents(el);
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
      note('請長按（或按 Ctrl+C）複製選取的六碼。');
    } catch (e) { note('請手動抄下上面的六碼。'); }
  }
  function hideModal() { var m = document.getElementById('m-fsv-modal'); if (m) m.classList.remove('open'); _layer = null; }
  function closeModal() { if (_layer && window.AFK_UI) AFK_UI.closeLayer(_layer); else hideModal(); }

  function buildModal() {
    injectCSS();
    if (document.getElementById('m-fsv-modal')) return;
    var modal = document.createElement('div');
    modal.id = 'm-fsv-modal';
    modal.innerHTML = '<div id="m-fsv-card">'
      + '<div id="m-fsv-head"><span id="m-fsv-title">💾 完整資料備份與還原</span><button id="m-fsv-close" title="關閉">✕</button></div>'
      + '<div id="m-fsv-body"></div></div>';
    document.body.appendChild(modal);
    document.getElementById('m-fsv-close').addEventListener('click', closeModal);
    modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
  }

  // Tailwind 是預建置的(動態拼沒出現過的 class 會安靜失效)→ 一律用自己的具名 class
  function injectCSS() {
    if (document.getElementById('m-fsv-style')) return;
    var s = document.createElement('style'); s.id = 'm-fsv-style';
    s.textContent = [
      '#m-fsv-modal{display:none;position:fixed;inset:0;top:var(--orig-bar-h,0px);z-index:1000;background:rgba(2,6,23,.82);align-items:flex-start;justify-content:center;padding:24px 12px;font-family:system-ui,"Segoe UI",sans-serif;}',
      '#m-fsv-modal.open{display:flex;}',
      '#m-fsv-card{background:#0f172a;border:1px solid #334155;border-radius:12px;max-width:520px;width:100%;max-height:86vh;display:flex;flex-direction:column;box-shadow:0 12px 40px rgba(0,0,0,.6);}',
      '#m-fsv-head{display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid #334155;}',
      '#m-fsv-title{color:#fcd34d;font-weight:700;}',
      '#m-fsv-close{color:#94a3b8;background:none;border:0;font-size:18px;cursor:pointer;padding:2px 6px;}',
      '#m-fsv-body{padding:14px;overflow:auto;color:#e2e8f0;font-size:13px;line-height:1.7;}',
      '.fsv-sum{margin-bottom:6px;}',
      '.fsv-desc{color:#94a3b8;font-size:12px;margin-bottom:12px;}',
      '.fsv-btns{display:flex;flex-direction:column;gap:8px;}',
      '.fsv-b{border-radius:8px;padding:10px 12px;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;border:1px solid transparent;}',
      '.fsv-go{background:#0e7490;border-color:#0891b2;color:#cffafe;}',
      '.fsv-go:hover{background:#0891b2;}',
      '.fsv-danger{background:#7f1d1d;border-color:#b91c1c;color:#fecaca;}',
      '.fsv-danger:hover{background:#991b1b;}',
      '.fsv-sep{margin:16px 0 8px;padding-top:12px;border-top:1px solid #334155;color:#94a3b8;font-size:12px;}',
      '.fsv-mini{padding:8px 12px;font-size:13px;flex:0 0 auto;}',
      '.fsv-row{display:flex;gap:8px;}',
      // 六碼是「看著另一台螢幕打字」用的 → 等寬字＋拉開字距，讓 0/o、1/l 分得出來
      '.fsv-input{flex:1 1 auto;min-width:0;background:#020617;border:1px solid #475569;border-radius:8px;color:#e2e8f0;padding:10px 12px;font-size:18px;font-family:ui-monospace,"Cascadia Mono",Consolas,monospace;letter-spacing:.18em;text-align:center;}',
      '.fsv-input:focus{outline:none;border-color:#0891b2;}',
      '.fsv-codebox{display:none;align-items:center;gap:10px;justify-content:center;background:#020617;border:1px solid #475569;border-radius:8px;padding:10px;}',
      '.fsv-codebox.show{display:flex;}',
      '.fsv-code{font-family:ui-monospace,"Cascadia Mono",Consolas,monospace;font-size:30px;font-weight:700;letter-spacing:.22em;color:#fcd34d;user-select:all;}',
      '.fsv-note{margin-top:10px;font-size:12.5px;color:#a7f3d0;min-height:1em;}',
      '.fsv-note.fsv-bad{color:#fca5a5;}',
      '.fsv-warn{margin:0 0 12px;padding:8px 10px;border:1px solid #78350f;background:rgba(120,53,15,.28);border-radius:8px;color:#fcd34d;font-size:12px;}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(s);
  }

  window.AFK_FULLSAVE = { validate: validate, classifyKey: classifyKey, restoreDisclosure: restoreDisclosure, isTransientKey: isTransientKey, epochKey: EPOCH_KEY, activeClaimSlot: activeClaimSlot };
  function init() {
    window.AFK_SETTINGS = window.AFK_SETTINGS || { _items: [], add: function (it) { this._items.push(it); } };
    AFK_SETTINGS.add({ label: '💾 完整資料匯入／匯出（轉移碼）', onClick: openModal });
    try { console.log('[AFK-fullsave] hooks OK'); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
