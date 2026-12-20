/* ============================================================================
 * afk-expboost.js — 經驗加倍時段（永久生效）
 *
 * 每日 20:00–21:00 經驗 ×2：加倍時段內升級所需經驗減半（getExpReq ÷2）。
 * 入口：新功能總覽頁開啟 __afkExpBoostOpen 查看目前狀態。
 * ========================================================================== */
(function () {
'use strict';
function enabled() { return true; }

window.__afkExpBoostActive = function () { return new Date().getHours() === 20; };

// ---------- 面板 ----------
var overlay = null;
function buildOverlay() {
if (overlay) return overlay;
overlay = document.createElement('div');
overlay.id = 'afk-expboost-overlay';
overlay.style.cssText = 'display:none;position:fixed;inset:0;z-index:10050;background:rgba(2,6,23,.72);align-items:center;justify-content:center;padding:18px';
overlay.innerHTML =
'<div style="background:#14161f;border:2px solid #8b6a2f;border-radius:12px;max-width:460px;width:100%;max-height:86vh;overflow-y:auto;padding:16px;color:#e2e8f0">' +
'<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">經驗加倍時段</h3>' +
'<button type="button" class="btn" onclick="window.__afkExpBoostClose()">關閉</button></div>' +
'<div id="afk-expboost-body" style="line-height:1.8;margin-top:.5em"></div></div>';
overlay.addEventListener('click', function (e) { if (e.target === overlay) window.__afkExpBoostClose(); });
document.body.appendChild(overlay);
return overlay;
}
function pad(n) { return (n < 10 ? '0' : '') + n; }
function panelHTML() {
var now = new Date();
var hhmm = pad(now.getHours()) + ':' + pad(now.getMinutes());
return '<p>每日 20:00–21:00 經驗 ×2</p>' +
'<p>目前時間 ' + hhmm + '・<b>' + (window.__afkExpBoostActive() ? '加倍中' : '未加倍') + '</b></p>';
}
window.__afkExpBoostOpen = function () {
buildOverlay();
overlay.style.display = 'flex';
var el = document.getElementById('afk-expboost-body');
if (el) el.innerHTML = panelHTML();
};
window.__afkExpBoostClose = function () { if (overlay) overlay.style.display = 'none'; };

// ---------- 加倍提示（每 session 只提示一次） ----------
var notified = false;
function checkNotify() {
try {
if (notified || !enabled()) return;
if (!player || !player.cls) return;
if (!window.__afkExpBoostActive()) return;
notified = true;
if (typeof logSys === 'function') logSys('<span class="text-amber-300">⏰ 經驗加倍時段中（20:00–21:00 經驗 ×2）</span>');
} catch (e) {}
}

function init() {
if (typeof window.getExpReq === 'function' && !window.getExpReq.__afkExpBoost) {
var origExp = window.getExpReq;
window.getExpReq = function () { var r = origExp.apply(this, arguments); try { return window.__afkExpBoostActive() ? Math.max(1, Math.floor(r / 2)) : r; } catch (e) { return r; } };
window.getExpReq.__afkExpBoost = true;
}
checkNotify();
setInterval(checkNotify, 2000);
console.log('[AFK-expboost] hooks OK — 經驗加倍時段（每日 20:00–21:00 經驗 ×2）已就緒。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
