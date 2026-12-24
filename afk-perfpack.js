/**
 * afk-perfpack.js — 效能整理（定時器合併／隱藏暫停／MutationObserver 節流／日誌上限）
 *
 * 背景：外掛已 161 支載入、約 85 處 setInterval、12 支 MutationObserver（2026-12-22 盤點）。
 * 本檔不改任何其他外掛、不改核心、不動視覺（不關濾鏡/光暈/動畫——那是已停用的
 * afk-mobileperf 範圍，本檔刻意不重做），只在外掛層做四件通用整理：
 *
 *   ① 同頻率 setInterval 合併：之後載入的外掛呼叫 setInterval(fn, delay) 時，
 *      delay 相同者共用一個原生定時器、同一 tick 依註冊順序依序執行各 callback。
 *      省的是定時器數量與喚醒次數，不改變每個 callback 的執行頻率與次數。
 *   ② 頁面隱藏時暫停非必要定時器：delay >= 1000ms 的合併定時器在 document.hidden
 *      期間跳過執行；切到隱藏當下先把 delay >= 5000ms 的跑一輪（保住自動存檔類），
 *      回到前景當下把 >= 1000ms 的跑一輪補上畫面/狀態，再恢復原節奏。
 *   ③ MutationObserver 回呼節流合併：之後建立的 observer，其 records 先累積，
 *      最多每 32ms（且對齊 rAF）合併交付一次，records 一筆不丟。
 *      不更動各外掛 observe() 的目標與選項（無法替別人縮小盯的面板，改以節流回呼）。
 *   ④ 戰鬥/系統日誌 DOM 上限 50 則：每秒檢查 #combat-log / #sys-log，
 *      超過 50 個子元素就從最舊（最上方；最新在底部）移除。
 *
 * 保守邊界（避免破壞功能）：
 *   - 只攔截「函式 callback 且 delay >= 250ms」的 setInterval；更快的定時器
 *     （戰鬥/動畫節奏類）與字串 callback 一律原生放行、完全不碰。
 *   - 核心 js/* 在外掛之前載入，核心自己的定時器/observer 不受本檔影響。
 *   - setTimeout 不攔截（一次性語意重要）；clearInterval/clearTimeout 對合併
 *     定時器與原生定時器都正確（合併 id 用負數，與原生正數 id 不衝突）。
 *   - 單一 callback 丟例外不影響同 bucket 其他 callback（比照原生隔離）。
 *   - 永久生效、不做開關（依定案）；要停用就是拿掉 index.html 的標籤。
 *
 * 載入位置：必須緊接 afk-toggles.js 之後、其他外掛之前，攔截才涵蓋得到後面的外掛。
 * 診斷：console 執行 AFK_PERF.stats() 看合併數量/跳過次數/日誌移除數。
 */
(function () {
    'use strict';
    if (window.__afkPerfPack) return;
    window.__afkPerfPack = true;

    var MIN_MERGE_MS = 250;      // 小於此 delay 的定時器原生放行
    var HIDDEN_PAUSE_MS = 1000;  // >= 此 delay 且頁面隱藏時暫停
    var HIDDEN_FLUSH_MS = 5000;  // 切隱藏當下先跑一輪的門檻（自動存檔類）
    var OBS_MIN_MS = 32;         // MutationObserver 回呼最小間隔
    var OBS_MAX_RECORDS = 500;   // 累積到此量立即交付，避免隱藏頁面無限累積
    var LOG_CAP = 50;            // 日誌 DOM 上限（則）
    var LOG_IDS = ['combat-log', 'sys-log'];

    var nativeSetInterval = window.setInterval;
    var nativeClearInterval = window.clearInterval;
    var nativeClearTimeout = window.clearTimeout;
    var nativeSetTimeout = window.setTimeout;

    var stats = {
        intervalsMerged: 0,   // 被合併的 setInterval 註冊數（累計）
        intervalsActive: 0,   // 目前活著的合併定時器數
        bucketsActive: 0,     // 目前原生定時器 bucket 數
        hiddenSkips: 0,       // 隱藏期間跳過的 bucket tick 數
        observers: 0,         // 經節流包裝建立的 MutationObserver 數
        observerDeliveries: 0,
        observerRecords: 0,
        logTrimmed: 0,
        errors: 0
    };
    window.AFK_PERF = window.AFK_PERF || {};
    window.AFK_PERF.stats = function () {
        var s = {}, k;
        for (k in stats) s[k] = stats[k];
        s.bucketDelays = Object.keys(buckets).map(Number).sort(function (a, b) { return a - b; });
        return s;
    };

    // ── ①② setInterval 合併 + 隱藏暫停 ─────────────────────────────────────
    var buckets = {};   // delay -> { delay, nativeId, entries: [] }
    var byId = {};      // 合併 id（負數） -> entry
    var nextId = -1;

    function runEntry(entry) {
        try { entry.fn.apply(window, entry.args); }
        catch (e) { stats.errors++; try { console.error('[AFK-perfpack] 定時器 callback 例外（已隔離）', e); } catch (e2) {} }
    }
    function runBucket(bucket, reason) {
        if (reason === 'tick' && bucket.delay >= HIDDEN_PAUSE_MS &&
            typeof document !== 'undefined' && document.hidden) {
            stats.hiddenSkips++;
            return;
        }
        // 先複製清單：callback 內註冊的新定時器不該在同一 tick 被跑到；
        // callback 內被 clear 掉的，輪到它之前要檢查 active（比照原生語意）。
        var list = bucket.entries.slice();
        for (var i = 0; i < list.length; i++) {
            if (list[i].active) runEntry(list[i]);
        }
    }
    function getBucket(delay) {
        var b = buckets[delay];
        if (!b) {
            b = buckets[delay] = { delay: delay, nativeId: null, entries: [] };
            b.nativeId = nativeSetInterval.call(window, function () { runBucket(b, 'tick'); }, delay);
            stats.bucketsActive++;
        }
        return b;
    }
    function removeEntry(entry) {
        if (!entry.active) return false;
        entry.active = false;
        delete byId[entry.id];
        stats.intervalsActive--;
        var b = entry.bucket;
        var i = b.entries.indexOf(entry);
        if (i >= 0) b.entries.splice(i, 1);
        if (!b.entries.length) {
            nativeClearInterval.call(window, b.nativeId);
            delete buckets[b.delay];
            stats.bucketsActive--;
        }
        return true;
    }

    window.setInterval = function (fn, delay) {
        var d = Number(delay);
        // 保守放行：非函式 callback、過快、或異常 delay 一律原生行為
        if (typeof fn !== 'function' || !isFinite(d) || d < MIN_MERGE_MS || d > 2147483647) {
            return nativeSetInterval.apply(window, arguments);
        }
        var args = Array.prototype.slice.call(arguments, 2);
        var entry = { id: nextId--, fn: fn, args: args, active: true, bucket: getBucket(d) };
        entry.bucket.entries.push(entry);
        byId[entry.id] = entry;
        stats.intervalsMerged++;
        stats.intervalsActive++;
        return entry.id;
    };
    function clearMergedOrNative(nativeClear, id) {
        var entry = byId[id];
        if (entry) { removeEntry(entry); return; }
        return nativeClear.call(window, id);
    }
    window.clearInterval = function (id) { return clearMergedOrNative(nativeClearInterval, id); };
    // 瀏覽器 setTimeout/setInterval 共用 id 池，clearTimeout 也可能被拿來清 interval
    window.clearTimeout = function (id) { return clearMergedOrNative(nativeClearTimeout, id); };

    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('visibilitychange', function () {
            var delays = Object.keys(buckets);
            for (var i = 0; i < delays.length; i++) {
                var b = buckets[delays[i]];
                if (!b) continue;
                if (document.hidden) {
                    // 切背景當下：慢定時器（自動存檔/結算類）先跑一輪再暫停
                    if (b.delay >= HIDDEN_FLUSH_MS) runBucket(b, 'flush');
                } else {
                    // 回前景當下：被暫停的跑一輪補齊，再恢復原節奏
                    if (b.delay >= HIDDEN_PAUSE_MS) runBucket(b, 'resume');
                }
            }
        });
    }

    // ── ③ MutationObserver 回呼節流合併 ────────────────────────────────────
    var NativeMO = window.MutationObserver;
    if (typeof NativeMO === 'function') {
        var WrappedMO = function (callback) {
            if (typeof callback !== 'function') return new NativeMO(callback);
            var pending = [];
            var scheduled = null;   // { raf: id|null, timer: id|null }
            var lastDeliver = 0;
            var obs = new NativeMO(function (records) {
                for (var i = 0; i < records.length; i++) pending.push(records[i]);
                stats.observerRecords += records.length;
                if (pending.length >= OBS_MAX_RECORDS) { deliver(); return; }
                schedule();
            });
            function cancelScheduled() {
                if (!scheduled) return;
                if (scheduled.raf != null && window.cancelAnimationFrame) window.cancelAnimationFrame(scheduled.raf);
                if (scheduled.timer != null) nativeClearTimeout.call(window, scheduled.timer);
                if (scheduled.waitTimer != null) nativeClearTimeout.call(window, scheduled.waitTimer);
                scheduled = null;
            }
            function deliver() {
                cancelScheduled();
                if (!pending.length) return;
                var records = pending;
                pending = [];
                lastDeliver = Date.now();
                stats.observerDeliveries++;
                try { callback.call(obs, records, obs); }
                catch (e) { stats.errors++; try { console.error('[AFK-perfpack] MutationObserver callback 例外（已隔離）', e); } catch (e2) {} }
            }
            function schedule() {
                if (scheduled) return;
                var mine = scheduled = { raf: null, timer: null, waitTimer: null };
                var wait = OBS_MIN_MS - (Date.now() - lastDeliver);
                var fire = function () {
                    if (scheduled !== mine || !pending.length) return;   // 已被 takeRecords/disconnect 取消
                    // rAF 對齊繪製；隱藏頁面 rAF 不觸發時靠下方 fallback timer 保底
                    if (window.requestAnimationFrame) {
                        mine.raf = window.requestAnimationFrame(function () { deliver(); });
                    } else { deliver(); }
                };
                if (wait > 0) mine.waitTimer = nativeSetTimeout.call(window, fire, wait);
                else fire();
                // 保底：最遲 200ms 交付（rAF 在隱藏頁面不跑、records 不可無限等）
                if (scheduled === mine) mine.timer = nativeSetTimeout.call(window, function () { deliver(); }, 200);
            }
            // takeRecords 必須包含尚未交付的累積 records（原生語意）
            var nativeTake = obs.takeRecords.bind(obs);
            obs.takeRecords = function () {
                var out = pending;
                pending = [];
                cancelScheduled();
                var rest = nativeTake();
                for (var i = 0; i < rest.length; i++) out.push(rest[i]);
                return out;
            };
            var nativeDisconnect = obs.disconnect.bind(obs);
            obs.disconnect = function () {
                pending = [];
                cancelScheduled();
                return nativeDisconnect();
            };
            stats.observers++;
            return obs;
        };
        WrappedMO.prototype = NativeMO.prototype;   // instanceof 檢查維持成立
        window.MutationObserver = WrappedMO;
    }

    // ── ④ 日誌 DOM 上限 50 則 ──────────────────────────────────────────────
    function trimLogs() {
        if (typeof document === 'undefined' || !document.getElementById) return;
        for (var i = 0; i < LOG_IDS.length; i++) {
            var el = document.getElementById(LOG_IDS[i]);
            if (!el || !el.children) continue;
            // 最新訊息在底部（核心有「回到最新」捲到底），從最上方移除最舊
            while (el.children.length > LOG_CAP) {
                var first = el.firstElementChild || el.children[0];
                if (!first) break;
                el.removeChild(first);
                stats.logTrimmed++;
            }
        }
    }
    window.AFK_PERF.flushLogs = trimLogs;
    trimLogs();
    window.setInterval(trimLogs, 1000);   // 自己也走合併定時器

    try { console.log('[AFK-perfpack] hooks OK — 定時器合併/隱藏暫停/Observer節流/日誌上限50 已就緒。'); } catch (e) {}
})();
