/* afk-polynolimit.js — 變形卷軸所有變身不受等級限制（永久生效，不設開關）
* 隨機變身池、變形控制戒指 acc_117 指定清單與確認，全部解除等級門檻：
* 任何等級可變任何形態（含原形態、高等變身、新13隻；圖鑑若日後恢復，
* 其指定變身走 getPolyStateByName/confirmPolySelect 同樣不受限）。
* 武器類型（遠距/近距）判定保留不變。排在 afk-bossmorph2.js 之後。
* 不重新啟用已停用的 afk-poly / afk-bossmorph。 */
(function () {
'use strict';
function withMaxLv(fn, recalc) {
  return function () {
    var p = (typeof player !== 'undefined') ? player : null;
    if (!p) return fn.apply(this, arguments);
    var old = p.lv;
    p.lv = 9999;
    try { return fn.apply(this, arguments); }
    finally {
      p.lv = old;
      if (recalc && typeof calcStats === 'function') { try { calcStats(); } catch (e) {} }
      if (recalc && typeof updateUI === 'function') { try { updateUI(); } catch (e) {} }
    }
  };
}
var tries = 0;
function install() {
  var ok = true;
  if (typeof polyRandomCandidates === 'function' && !window.polyRandomCandidates.__afkNoLv) {
    var origPool = window.polyRandomCandidates;
    var wrappedPool = withMaxLv(origPool);
    wrappedPool.__afkNoLv = true;
    window.polyRandomCandidates = wrappedPool;
  } else if (typeof polyRandomCandidates !== 'function') ok = false;
  if (typeof openPolySelect === 'function' && !window.openPolySelect.__afkNoLv) {
    var wrappedOpen = withMaxLv(window.openPolySelect);
    wrappedOpen.__afkNoLv = true;
    window.openPolySelect = wrappedOpen;
  } else if (typeof openPolySelect !== 'function') ok = false;
  if (typeof confirmPolySelect === 'function' && !window.confirmPolySelect.__afkNoLv) {
    var wrappedConfirm = withMaxLv(window.confirmPolySelect, true);
    wrappedConfirm.__afkNoLv = true;
    window.confirmPolySelect = wrappedConfirm;
  } else if (typeof confirmPolySelect !== 'function') ok = false;
  if (ok) { console.log('[AFK-polynolimit] hooks OK'); return; }
  if (++tries < 20) setTimeout(install, 500);
  else console.log('[AFK-polynolimit] hooks OK (partial)');
}
install();
})();
