/**
 * afk-perfrender.js — 效能整理（updateUI / renderMobs 爆發合併節流）
 *
 * 背景：戰鬥中 updateUI 每秒被呼叫上百次（見 afk-statlist/afk-statpts 檔頭），
 * 一次擊殺/掉落/升級常在同一瞬間連叫多次全量重繪。本檔把「爆發」合併：
 *   - leading edge：距上次執行 >= 100ms 的呼叫立即同步執行（單次呼叫零延遲，
 *     點按鈕後馬上讀 DOM 的程式不受影響）；
 *   - 100ms 內的後續呼叫不重複執行，只記下最後一次的 this/參數，
 *     於窗尾補跑一次（trailing），畫面最多晚 100ms、狀態不遺漏。
 * 回傳值：立即執行回原函式回傳；被合併的呼叫回上次執行結果（兩支原函式
 * 實務上皆為 void，若未來核心改成有回傳值需重新評估本檔）。
 *
 * 誠實說明效益：afk-powersave 檔頭記錄過實測——穩態節流 updateUI/renderMobs
 * 省電約等於沒省（畫面合成幀數不變）。本檔只做 100ms 爆發合併，目的是削掉
 * 同一瞬間的重複全量 DOM 重繪尖峰，不宣稱省電；覺得畫面更新變鈍，
 * 拿掉本檔標籤即可（與 afk-perfpack 互相獨立）。
 *
 * 不做視覺關閉：不注入 CSS、不關濾鏡/光暈/動畫（那是已停用的 afk-mobileperf
 * 範圍，不重做）。永久生效、不做開關。
 *
 * 載入位置：所有外掛的最後（包住整條 updateUI/renderMobs wrapper 鏈的外層）。
 * 診斷：AFK_PERF.render 看 calls/executed/coalesced；AFK_PERF.flushRender() 強制補跑。
 */
(function () {
    'use strict';
    if (window.__afkPerfRender) return;
    window.__afkPerfRender = true;

    var WINDOW_MS = 100;
    var TARGETS = ['updateUI', 'renderMobs'];

    window.AFK_PERF = window.AFK_PERF || {};
    window.AFK_PERF.render = window.AFK_PERF.render || {};
    var flushers = [];

    function wrap(name) {
        var orig = window[name];
        if (typeof orig !== 'function' || orig.__afkPerfRender) return false;
        var st = window.AFK_PERF.render[name] = { calls: 0, executed: 0, coalesced: 0 };
        var lastRun = 0;
        var lastResult;
        var trailingTimer = null;
        var pendingThis = null;
        var pendingArgs = null;

        function execute(self, args) {
            lastRun = Date.now();
            st.executed++;
            lastResult = orig.apply(self, args);
            return lastResult;
        }
        function flush() {
            if (trailingTimer != null) { clearTimeout(trailingTimer); trailingTimer = null; }
            if (pendingArgs) {
                var self = pendingThis, args = pendingArgs;
                pendingThis = pendingArgs = null;
                return execute(self, args);
            }
            return lastResult;
        }
        flushers.push(flush);

        var wrapped = function () {
            st.calls++;
            var now = Date.now();
            var elapsed = now - lastRun;
            if (elapsed >= WINDOW_MS && trailingTimer == null) {
                return execute(this, arguments);
            }
            // 窗內爆發：只保留最後一次，窗尾補跑
            st.coalesced++;
            pendingThis = this;
            pendingArgs = arguments;
            if (trailingTimer == null) {
                trailingTimer = setTimeout(function () {
                    trailingTimer = null;
                    flush();
                }, Math.max(0, WINDOW_MS - elapsed));
            }
            return lastResult;
        };
        // 保留原函式身上的旗標屬性（如其他外掛的 __afkXxx 標記），避免重複包裝判斷失效
        try {
            Object.keys(orig).forEach(function (k) { wrapped[k] = orig[k]; });
        } catch (e) {}
        wrapped.__afkPerfRender = true;
        wrapped.__afkPerfOrig = orig;
        window[name] = wrapped;
        return true;
    }

    var wrappedAny = false;
    TARGETS.forEach(function (name) { if (wrap(name)) wrappedAny = true; });
    window.AFK_PERF.flushRender = function () {
        flushers.forEach(function (f) { try { f(); } catch (e) {} });
    };

    try {
        if (wrappedAny) console.log('[AFK-perfrender] hooks OK — updateUI/renderMobs 100ms 爆發合併已就緒。');
        else console.warn('[AFK-perfrender] 找不到 updateUI/renderMobs，節流停用（不影響遊戲）。');
    } catch (e) {}
})();
