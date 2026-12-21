/* ==========================================================================
 * afk-dbltap.js — 所有物品雙擊/雙點:背包使用·裝備、已裝備脫下
 *
 * 核心現況與缺口:
 *   - 背包(js/10):武器/防具/飾品雙擊裝備、藥水/卷軸/技能書/有效果 misc
 *     雙擊使用——但 modal 有「使用」的 etc+eff 道具不在雙擊名單內。
 *   - 裝備欄(js/10 裝備分頁):單擊立即開視窗、沒有雙擊脫下。
 *   - 裝備視窗(js/19):有 ondblclick 脫下,但單擊立即開視窗,第二下常落
 *     在視窗上而非格子,手機雙點幾乎觸發不了。
 *   - 手機雙點要靠瀏覽器判定 dblclick(約 300ms 內、手指不能移),成功率低
 *     (afk-sellguard 記載的賣裝事故就是這樣來的)。
 *
 * 本外掛作法(不動核心,事件捕獲層攔截):
 *   - 在背包/裝備欄(#tab-content-panel)與裝備視窗(#equipment-window)內,
 *     對「可動作」物品列/格子接管點擊:第一下先不開視窗,等 280ms;
 *     450ms 內同物品第二下(距離 ≤30px)→ 直接動作;逾時 → 照常開視窗。
 *   - 動作判定與物品視窗按鈕一致:武器/防具/飾品→裝備(equipItem);
 *     藥水/技能書/卷軸/misc·etc 有效果且非 noUse→使用(useItem);
 *     已裝備→脫下(unequipItem,詛咒裝備由核心擋下並提示)。
 *   - 吞掉核心 ondblclick,避免與本外掛重複觸發。
 *   - 不接管:回憶蠟燭(維持核心單擊直接進配點重置)、快速強化/快速廢品
 *     勾選模式的列、無使用/裝備動作的物品(材料等照常單擊開視窗)、
 *     倉庫清單(存取由 afk-warehouse/whbatch 自理)。
 * 永久生效,不另做開關。
 * ========================================================================== */
(function () {
    'use strict';

    var NEED = ['openModal', 'useItem', 'equipItem', 'unequipItem'];
    for (var i = 0; i < NEED.length; i++) {
        if (typeof window[NEED[i]] !== 'function') {
            try { console.warn('[AFK-dbltap] 缺核心函式 ' + NEED[i] + '，雙擊操作停用。'); } catch (e) {}
            return;
        }
    }

    var TAP_MS = 550;      // 兩下間隔上限(比瀏覽器 dblclick 寬,手機較好觸發)
    var MODAL_DELAY = 280; // 第一下後等第二下的時間,逾時開物品視窗
    var DIST = 40;         // 兩下距離上限(px),避免滑動誤判
    // 手機版：點一下不開內文，長按才開（雙點使用/裝備照舊）；桌機維持單擊開視窗
    var IS_TOUCH = false;
    try { IS_TOUCH = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window); } catch (e) {}
    var LONG_MS = 450;     // 長按判定時間
    var _lp = null;        // {r, x, y, timer, fired}
    var _suppressClickUntil = 0;

    function findInv(uid) {
        var inv = (typeof player !== 'undefined' && player && player.inv) || [];
        for (var i = 0; i < inv.length; i++) if (inv[i] && inv[i].uid === uid) return inv[i];
        return null;
    }
    function findEq(uid) {
        var eq = (typeof player !== 'undefined' && player && player.eq) || {};
        for (var k in eq) if (eq[k] && eq[k].uid === uid) return { slot: k, item: eq[k] };
        return null;
    }
    function usable(d) {
        return d && (d.type === 'pot' || d.type === 'skillbk' || d.type === 'scroll' ||
            ((d.type === 'misc' || d.type === 'etc') && d.eff && !d.noUse));
    }
    function resolve(el) {
        if (!el || !el.getAttribute) return null;
        var uid = el.getAttribute('data-tip-uid'), src = el.getAttribute('data-tip-src');
        if (!uid || (src !== 'inv' && src !== 'eq')) return null;
        if (el.querySelector && el.querySelector('input[type="checkbox"]')) return null; // 快速強化/廢品勾選列
        if (src === 'eq') {
            var f = findEq(uid);
            return f ? { uid: uid, src: src, slot: f.slot, item: f.item, act: 'unequip' } : null;
        }
        var it = findInv(uid);
        if (!it || it.id === 'candle') return null; // 蠟燭維持核心單擊進配點重置
        var d = (typeof DB !== 'undefined' && DB.items) ? DB.items[it.id] : null;
        if (!d) return null;
        if (d.type === 'wpn' || d.type === 'arm' || d.type === 'acc') return { uid: uid, src: src, item: it, act: 'equip' };
        if (usable(d)) return { uid: uid, src: src, item: it, act: 'use' };
        return null;
    }
    function resolveAny(el) { // 長按開內文用：任何背包/裝備物品（含材料等 resolve 不處理者）
        if (!el || !el.getAttribute) return null;
        var uid = el.getAttribute('data-tip-uid'), src = el.getAttribute('data-tip-src');
        if (!uid || (src !== 'inv' && src !== 'eq')) return null;
        if (el.querySelector && el.querySelector('input[type="checkbox"]')) return null;
        if (src === 'eq') { var f = findEq(uid); return f ? { uid: uid, src: src, slot: f.slot, item: f.item } : null; }
        var it = findInv(uid);
        return it ? { uid: uid, src: src, item: it } : null;
    }
    function inScope(el) {
        return !!(el.closest && (el.closest('#tab-content-panel') || el.closest('#equipment-window')));
    }
    function openSingle(r) { try { openModal(r.item, r.src === 'eq', r.slot); } catch (e) {} }
    function doAct(r) {
        try {
            if (r.act === 'equip') equipItem(r.item);
            else if (r.act === 'use') useItem(r.uid);
            else unequipItem(r.slot);
        } catch (e) {}
    }

    var pend = null; // {uid, src, x, y, t, r, timer}
    document.addEventListener('click', function (e) {
        var el = e.target && e.target.closest ? e.target.closest('[data-tip-uid]') : null;
        if (!el || !inScope(el)) return;
        if (e.target.closest('button,input,a,select,textarea')) return;
        var r = resolve(el);
        if (!r) {
            // 手機版：材料等一般道具點二下開內文（點一下不動作、長按也開內文）
            if (IS_TOUCH) {
                var ra = resolveAny(el);
                if (ra) {
                    e.preventDefault(); e.stopPropagation();
                    var nowA = Date.now(), xA = e.clientX || 0, yA = e.clientY || 0;
                    if (pend && pend.uid === ra.uid && pend.src === ra.src && (nowA - pend.t) <= TAP_MS && Math.hypot(xA - pend.x, yA - pend.y) <= DIST) {
                        clearTimeout(pend.timer); pend = null; openSingle(ra); return;
                    }
                    if (Date.now() < _suppressClickUntil) return;
                    if (pend) { clearTimeout(pend.timer); pend = null; }
                    var recA = { uid: ra.uid, src: ra.src, x: xA, y: yA, t: nowA, r: ra, timer: null };
                    recA.timer = setTimeout(function () { if (pend === recA) pend = null; }, MODAL_DELAY);
                    pend = recA;
                }
            }
            return;
        }
        e.preventDefault();
        e.stopPropagation();
        var now = Date.now(), x = e.clientX || 0, y = e.clientY || 0;
        if (pend && pend.uid === r.uid && pend.src === r.src &&
            (now - pend.t) <= TAP_MS && Math.hypot(x - pend.x, y - pend.y) <= DIST) {
            clearTimeout(pend.timer);
            pend = null;
            doAct(r);
            return;
        }
        if (Date.now() < _suppressClickUntil) return; // 長按已開視窗，吞掉放開時的 click
        if (pend) { clearTimeout(pend.timer); var p = pend; pend = null; if (!IS_TOUCH) openSingle(p.r); }
        var rec = { uid: r.uid, src: r.src, x: x, y: y, t: now, r: r, timer: null };
        rec.timer = setTimeout(function () { if (pend === rec) { pend = null; if (!IS_TOUCH) openSingle(r); } }, MODAL_DELAY);
        pend = rec;
    }, true);

    // 長按開內文（手機版）：按住 450ms 不動 → 開物品視窗
    if (IS_TOUCH) {
        document.addEventListener('pointerdown', function (e) {
            var el = e.target && e.target.closest ? e.target.closest('[data-tip-uid]') : null;
            if (!el || !inScope(el)) return;
            if (e.target.closest('button,input,a,select,textarea')) return;
            var r = resolveAny(el);
            if (!r) return;
            var rec = { r: r, x: e.clientX || 0, y: e.clientY || 0, fired: false, timer: null };
            rec.timer = setTimeout(function () {
                if (_lp === rec) { rec.fired = true; _suppressClickUntil = Date.now() + 600; if (pend) { clearTimeout(pend.timer); pend = null; } openSingle(r); }
            }, LONG_MS);
            _lp = rec;
        }, true);
        document.addEventListener('pointermove', function (e) {
            if (_lp && Math.hypot((e.clientX || 0) - _lp.x, (e.clientY || 0) - _lp.y) > 12) { clearTimeout(_lp.timer); _lp = null; }
        }, true);
        ['pointerup', 'pointercancel'].forEach(function (ev) {
            document.addEventListener(ev, function () { if (_lp) { clearTimeout(_lp.timer); _lp = null; } }, true);
        });
    }

    document.addEventListener('dblclick', function (e) {
        var el = e.target && e.target.closest ? e.target.closest('[data-tip-uid]') : null;
        if (!el || !inScope(el) || !resolve(el)) return;
        e.preventDefault();
        e.stopPropagation(); // 吞掉核心 ondblclick,避免重複觸發
    }, true);

    console.log('[AFK-dbltap] hooks OK — 雙擊使用/裝備/脫下就緒。');
})();
