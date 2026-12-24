// Stub 實測：node perfpack-stub-test.js（在含 afk-perfpack.js/afk-perfrender.js 的目錄執行）
'use strict';
const fs = require('fs');
const vm = require('vm');
let pass = 0, fail = 0;
function ok(cond, name) { if (cond) { pass++; console.log('  ok -', name); } else { fail++; console.log('  FAIL -', name); } }

// ── 假瀏覽器環境 ──────────────────────────────────────────────────────────
let now = 1000000;
const nativeIntervals = new Map(); // id -> {fn, delay}
const nativeTimeouts = new Map();
let nextNativeId = 1;
let rafQueue = [];
const listeners = {};
const logEls = {};
function makeLogEl(n) {
  const el = { children: [], firstElementChild: null,
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); this.firstElementChild = this.children[0] || null; } };
  for (let i = 0; i < n; i++) el.children.push({ n: i });
  el.firstElementChild = el.children[0];
  return el;
}
logEls['combat-log'] = makeLogEl(80);
logEls['sys-log'] = makeLogEl(30);

class FakeMO {
  constructor(cb) { this.cb = cb; this.records = []; FakeMO.instances.push(this); }
  observe() {}
  disconnect() { this.disconnected = true; }
  takeRecords() { const r = this.records; this.records = []; return r; }
  emit(records) { this.cb(records, this); } // 模擬原生 microtask 交付
}
FakeMO.instances = [];

const sandbox = {
  console,
  Date: { now: () => now },
  document: {
    hidden: false,
    getElementById: id => logEls[id] || null,
    addEventListener: (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); },
  },
  MutationObserver: FakeMO,
  requestAnimationFrame: fn => { rafQueue.push(fn); return rafQueue.length; },
  cancelAnimationFrame: () => {},
  setInterval: (fn, delay, ...args) => { const id = nextNativeId++; nativeIntervals.set(id, { fn, delay, args }); return id; },
  clearInterval: id => { nativeIntervals.delete(id); },
  setTimeout: (fn, delay, ...args) => { const id = nextNativeId++; nativeTimeouts.set(id, { fn, delay, args, at: now + delay }); return id; },
  clearTimeout: id => { nativeTimeouts.delete(id); },
};
sandbox.window = sandbox;
vm.createContext(sandbox);
function load(file) { vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file }); }
function tickNative(delay) { // 觸發所有該 delay 的原生 interval 一輪
  [...nativeIntervals.values()].filter(t => t.delay === delay).forEach(t => t.fn(...t.args));
}
function advance(ms) { // 推進假時鐘並跑到期的 timeout（可連鎖）
  now += ms;
  let guard = 0;
  while (guard++ < 100) {
    const due = [...nativeTimeouts.entries()].filter(([, t]) => t.at <= now).sort((a, b) => a[1].at - b[1].at);
    if (!due.length) break;
    const [id, t] = due[0]; nativeTimeouts.delete(id); t.fn(...t.args);
  }
}
function runRaf() { const q = rafQueue; rafQueue = []; q.forEach(fn => fn()); }
function fireVisibility() { (listeners['visibilitychange'] || []).forEach(fn => fn()); }

load('afk-perfpack.js');
console.log('① setInterval 合併');
const calls = [];
const idA = sandbox.setInterval((x) => calls.push('A' + x), 1000, 1);
const idB = sandbox.setInterval(() => calls.push('B'), 1000);
const idC = sandbox.setInterval(() => calls.push('C'), 1500);
ok(idA < 0 && idB < 0 && idA !== idB, '合併 id 為不重複負數（與原生 id 不衝突）');
ok([...nativeIntervals.values()].filter(t => t.delay === 1000).length === 1, '兩個 1000ms 只建一個原生定時器（+日誌修剪同 bucket）');
tickNative(1000);
ok(calls.join(',') === 'A1,B', '同 tick 依註冊順序執行、參數正確：' + calls.join(','));
tickNative(1500);
ok(calls.join(',') === 'A1,B,C', '不同 delay 各自 bucket');

console.log('② 保守放行');
const before = nativeIntervals.size;
const fastId = sandbox.setInterval(() => {}, 100);
ok(fastId > 0 && nativeIntervals.size === before + 1, '100ms 快定時器原生放行');
const strId = sandbox.setInterval('void 0', 1000);
ok(strId > 0, '字串 callback 原生放行');
sandbox.clearInterval(fastId); sandbox.clearInterval(strId);
ok(!nativeIntervals.has(fastId), '原生 id clearInterval 正常');

console.log('③ clearInterval / clearTimeout 語意');
sandbox.clearInterval(idA);
calls.length = 0; tickNative(1000);
ok(calls.join(',') === 'B', '清掉 A 後 B 照跑');
sandbox.clearTimeout(idB); // 共用 id 池
calls.length = 0; tickNative(1000);
ok(calls.length === 0, 'clearTimeout 也能清合併定時器');
sandbox.clearInterval(idC);
ok(sandbox.AFK_PERF.stats().bucketsActive === 1, 'bucket 全清後只剩日誌修剪 bucket');

console.log('④ 例外隔離');
const order = [];
sandbox.setInterval(() => { order.push('x'); throw new Error('boom'); }, 2000);
sandbox.setInterval(() => order.push('y'), 2000);
tickNative(2000);
ok(order.join(',') === 'x,y', 'callback 丟例外不擋同 bucket 其他 callback');

console.log('⑤ 隱藏暫停 / 回前景補跑 / 切隱藏 flush 慢定時器');
let ui = 0, save = 0;
sandbox.setInterval(() => ui++, 1000);
sandbox.setInterval(() => save++, 10000);
sandbox.document.hidden = true; fireVisibility();
ok(save === 1 && ui === 0, '切隱藏當下 >=5000ms 跑一輪（存檔類）、1000ms 不跑');
tickNative(1000); tickNative(10000);
ok(ui === 0 && save === 1, '隱藏期間 >=1000ms tick 跳過');
sandbox.document.hidden = false; fireVisibility();
ok(ui === 1 && save === 2, '回前景當下補跑一輪');
tickNative(1000);
ok(ui === 2, '回前景後恢復原節奏');

console.log('⑥ MutationObserver 節流合併');
const deliveries = [];
const obs = new sandbox.MutationObserver((records, o) => deliveries.push({ n: records.length, sameObs: o === obs }));
ok(obs instanceof FakeMO, 'instanceof 維持成立');
obs.emit([{ type: 'childList' }]); obs.emit([{ type: 'attributes' }, { type: 'childList' }]);
ok(deliveries.length === 0, 'records 先累積不立即交付');
runRaf();
ok(deliveries.length === 1 && deliveries[0].n === 3 && deliveries[0].sameObs, '合併成一次交付、records 不丟、observer 參數正確');
obs.emit([{ type: 'childList' }]);
advance(10); runRaf();
ok(deliveries.length === 1, '32ms 最小間隔內不交付');
advance(30); runRaf();
ok(deliveries.length === 2, '間隔到後交付');
obs.emit([{ type: 'x' }, { type: 'y' }]);
const taken = obs.takeRecords();
ok(taken.length === 2, 'takeRecords 含未交付累積 records');
advance(300); runRaf();
ok(deliveries.length === 2, 'takeRecords 後不再交付');
obs.emit([{ type: 'z' }]); obs.disconnect();
advance(300); runRaf();
ok(deliveries.length === 2 && FakeMO.instances[FakeMO.instances.length - 1].disconnected, 'disconnect 取消待交付並轉原生');

console.log('⑦ 日誌上限 50');
ok(logEls['combat-log'].children.length === 50, '載入當下 combat-log 80→50');
ok(logEls['combat-log'].children[0].n === 30, '移除最舊（上方）、保留最新 50');
ok(logEls['sys-log'].children.length === 30, '未超限不動');
for (let i = 80; i < 90; i++) logEls['combat-log'].children.push({ n: i });
sandbox.AFK_PERF.flushLogs();
ok(logEls['combat-log'].children.length === 50 && logEls['combat-log'].children[49].n === 89, '再修剪保留最新');

console.log('⑧ updateUI/renderMobs 爆發合併（afk-perfrender）');
let uiRuns = [], mobRuns = 0;
sandbox.updateUI = function (tag) { uiRuns.push(tag); return 'r' + tag; };
sandbox.updateUI.__afkStatlist = true;
sandbox.renderMobs = function () { mobRuns++; };
load('afk-perfrender.js');
ok(sandbox.updateUI.__afkStatlist === true, '原函式旗標屬性保留');
advance(1000);
ok(sandbox.updateUI('a') === 'ra' && uiRuns.join() === 'a', 'leading edge 立即同步執行並回傳');
sandbox.updateUI('b'); const ret = sandbox.updateUI('c');
ok(uiRuns.join() === 'a' && ret === 'ra', '100ms 內爆發不重複執行、回上次結果');
advance(100);
ok(uiRuns.join() === 'a,c', '窗尾補跑最後一次參數');
advance(200); sandbox.updateUI('d');
ok(uiRuns.join() === 'a,c,d', '窗外呼叫恢復立即執行');
sandbox.renderMobs(); sandbox.renderMobs(); sandbox.renderMobs();
ok(mobRuns === 1, 'renderMobs 同樣合併');
sandbox.AFK_PERF.flushRender();
ok(mobRuns === 2, 'flushRender 強制補跑');

console.log('⑨ stats');
const s = sandbox.AFK_PERF.stats();
console.log('   ', JSON.stringify(s), JSON.stringify(sandbox.AFK_PERF.render));
ok(s.intervalsMerged >= 7 && s.observers === 1 && s.logTrimmed >= 40, 'stats 計數合理');

console.log(`\n結果：${pass} 通過、${fail} 失敗`);
process.exit(fail ? 1 : 0);
