/* afk-flamedkimg.js — 烈焰的死亡騎士圖片改用 52 級死亡騎士圖（永久生效，不設開關）
* 變身清單（圖鑑）與變戒清單中「烈焰的死亡騎士」形態圖片，全部改成
* 變身表 Lv52「死亡騎士」的圖片：assets/morphanim/烈焰的死亡騎士{,F,2}/
* 一律對應到 assets/morphanim/死亡騎士{,F,2}/（F=正面、2=左前，方向後綴保留；
* 兩者幀數表相同 idle/attack/skill/hurt/death 各幀一一對應）。
* 作法：外掛層攔截圖片載入——MutationObserver 換 <img src> 與 inline
* background-image，另包 _probeFramesWin 改寫探測 URL（戰鬥圖同源一併換）。
* 形態名稱/等級/屬性/攻速不變，只換圖；不手改核心、不動 assets。
* 成長劍專屬變身為 data URI 內嵌圖，不受影響。排在 afk-bossmorph2.js 之後。 */
(function () {
'use strict';
var FROM = '烈焰的死亡騎士';
var TO = '死亡騎士';
function mapUrl(url) {
  if (!url || typeof url !== 'string') return url;
  return url.replace(/assets\/morphanim\/([^/?#]+)\//g, function (whole, folder) {
    var name;
    try { name = decodeURIComponent(folder); } catch (e) { name = folder; }
    if (name === FROM) return 'assets/morphanim/' + encodeURIComponent(TO) + '/';
    if (name === FROM + 'F') return 'assets/morphanim/' + encodeURIComponent(TO + 'F') + '/';
    if (name === FROM + '2') return 'assets/morphanim/' + encodeURIComponent(TO + '2') + '/';
    return whole;
  });
}
function fixImg(img) {
  try {
    var src = img.getAttribute('src') || '';
    var mapped = mapUrl(src);
    if (mapped !== src) img.src = mapped;
    var srcset = img.getAttribute('srcset') || '';
    if (srcset) {
      var mappedSet = mapUrl(srcset);
      if (mappedSet !== srcset) img.setAttribute('srcset', mappedSet);
    }
  } catch (e) {}
}
function fixBg(el) {
  try {
    if (!el.style || !el.style.backgroundImage) return;
    var bg = el.style.backgroundImage;
    var mapped = mapUrl(bg);
    if (mapped !== bg) el.style.backgroundImage = mapped;
  } catch (e) {}
}
function fixTree(root) {
  if (!root || root.nodeType !== 1) return;
  if (root.tagName === 'IMG') fixImg(root);
  fixBg(root);
  if (root.querySelectorAll) {
    root.querySelectorAll('img').forEach(fixImg);
    root.querySelectorAll('[style*="morphanim"]').forEach(fixBg);
  }
}
function watchImgs() {
  fixTree(document.documentElement);
  new MutationObserver(function (muts) {
    muts.forEach(function (mu) {
      if (mu.type === 'attributes') { fixTree(mu.target); return; }
      mu.addedNodes.forEach(fixTree);
    });
  }).observe(document.documentElement, {
    childList: true, subtree: true,
    attributes: true, attributeFilter: ['src', 'srcset', 'style']
  });
}
var probeTries = 0;
function patchProbe() {
  if (typeof window._probeFramesWin === 'function') {
    if (!window._probeFramesWin.__afkFlameDkImg) {
      var orig = window._probeFramesWin;
      var wrapped = function (urlFor, maxF, minF, done, schedule) {
        var mappedFor = function (i) { return mapUrl(urlFor(i)); };
        return orig.call(this, mappedFor, maxF, minF, done, schedule);
      };
      wrapped.__afkFlameDkImg = true;
      window._probeFramesWin = wrapped;
    }
    return;
  }
  if (++probeTries < 20) setTimeout(patchProbe, 500);
}
function init() {
  watchImgs();
  patchProbe();
  console.log('[AFK-flamedkimg] hooks OK');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
