/* ============================================================================
 * afk-omnisword.js — 新遺物「萬象賦予劍」（小帆拍板，永久生效）
 * 集所有可賦予屬性於一身的遺物武器：
 *  屬性詞綴最高階「帕格里奧」（火5階，傷害+9、額外魔法點數+9）
 *  遠古系四詞全含：永恆（詞綴本身 傷害+4）＋遠古/太初/不朽烘焙進基礎值（傷害+2、魔法傷害+3、命中+4）
 *  祝福詞綴（傷害+1、命中+1、額外魔法點數+2）
 *  名稱顯示三詞（帕格里奧 永恆 祝福的），圖示七彩霓虹閃爍（afk-rainbow）。
 * 取得：擊殺頭目 2% 掉落；進遺物收集冊。
 * ========================================================================== */
(function () {
'use strict';

var ID = 'relic_omni_sword';
var ICON = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCABAAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD5UooooAKKKKAClAzSquTXovwo+HF7411bZn7Pp0OHubph8sa+g9WPYUN2V2NJvYxPAngPWfGl+bfSoQIk5muZW2RQr6s39BzUvxL8L6d4R1K106w1GTULjyy9xMUCJnOBsHXHB5PX0FfSHiXUNG8H+D2h0dFtdFsztByN95L6DuxPUnoPoK+UPEWqz61q9zf3RHmTNnA6KOwHsBW06aUVJf8ABMaVRTuuqM2iipbaCW5nSG3jaSVyFVEGSx9AKxNSKnKpJwKu6jpN9pk6w6jaTWszKHCSoVbB6HBr0H4YfC/UvFhjvWMdrpAkKy3UrDAx1AXqx9hTjZ9QehW+Ffw31HxrqgSBfJsosNcXLj5Il/qfQd6+jddn0vwj4LNnpci2mg2gxNOv+suZccj3Y/p9KluL3SPCWhtoulE2OkWY3XdwwG5zgZJPdj0x+FfNvxV8fTeKb9YLZTb6TbZW2tgeFH95vVj3NaRr1KUopx03LoTpKUryvboYfjnxbe+Jb8PcNstohsggU/LGv+J7nvXKmlY5NNpVKjqScmZRgoK0Qq7o2oS6VqdvfW23z7dxIm4ZAYdD+HWqVS28EtxOkMCM8rnaqqMkms9yj2jwjr1p8QpJLXxfa28t5Eu6K6j+WQjqRjv0/WvTvFDReGPCljb6I32KxmQt5i9BkkuAByCB1J/+vXhNjdweB7OaAiObVZ1xNKvJtyP4EPc88+lP0HxcNXmXS9VRmiucRB93K9gK45Qacrxun5vTvodUWmo62a8tx3xQ8Ww6mbOx0m7aawjjDufmG6U9c59Og/GvN2Yk810Pjjw3N4X1cWU8yzFoxKrKCMqScfyrnK751JTtfocrVmFFFFQBreFtN/tbXrOzaKaWOSRVdYvvYz69vr2r1fxJoWk+DNPlbS7crqbRFpJzIZPs4xkhCQMk5x0yP5eb+C/EzeGHvLiAS/a5VVI2QgBRklj9emPxqXxP441bXpHWSXybQqVWBAMKD97nrz3rOUVO+6atbt5mkXy9mvxObubh7iQvIcn0pLa4ltp0mgdo5UOVZeoPrUVFaGZZvr66v5Fe8uJZ3VQitI5YhR2Ge1VqKKACiiigD//Z";

function register() {
  if (typeof DB === 'undefined' || !DB.items || DB.items[ID]) return;
  DB.items[ID] = {
    id: ID, n: '萬象賦予劍', type: 'wpn', relic: true, __afkRelicStat: true,
    dmgS: 30, dmgL: 30, hit: 19, dmgBonus: 2, mdmg: 3, ele: 'fire',
    price: 0, gachaWeight: 0, req: 'all',
    icon: ICON, img: ICON,
    d: '集所有賦予屬性於一身的傳說遺物。基礎傷害 30、命中 +19（不朽+4）、額外傷害 +2（遠古）、魔法傷害 +3（遠古+太初）；自帶最高階屬性詞綴「帕格里奧」、遠古系「永恆」與「祝福的」三詞，圖示七彩霓虹閃爍。擊殺頭目 2% 掉落。',
    desc: '集所有賦予屬性於一身的傳說遺物。基礎傷害 30、命中 +19（不朽+4）、額外傷害 +2（遠古）、魔法傷害 +3（遠古+太初）；自帶最高階屬性詞綴「帕格里奧」、遠古系「永恆」與「祝福的」三詞，圖示七彩霓虹閃爍。擊殺頭目 2% 掉落。'
  };
  try {
    if (typeof RELIC_CAT_ITEMS !== 'undefined' && RELIC_CAT_ITEMS) {
      var key = RELIC_CAT_ITEMS.sword ? 'sword' : (RELIC_CAT_ITEMS.wpn ? 'wpn' : Object.keys(RELIC_CAT_ITEMS).find(function (k) { return RELIC_CAT_ITEMS[k].some(function (x) { var d = DB.items[x]; return d && d.type === 'wpn'; }); }));
      if (key && RELIC_CAT_ITEMS[key].indexOf(ID) < 0) {
        RELIC_CAT_ITEMS[key].push(ID);
        if (typeof RELIC_ITEM_CAT !== 'undefined' && RELIC_ITEM_CAT) RELIC_ITEM_CAT[ID] = key;
      }
    }
  } catch (e) {}
}
function blessInstance(it) {
  if (!it || it.id !== ID) return;
  if (!it.attr) it.attr = 'fr5';
  if (!it.anc) it.anc = 'eternal';
  if (!it.bless) it.bless = true;
}
function init() {
  register();
  setInterval(register, 2000);
  if (typeof window.gainItem === 'function' && !window.gainItem.__afkOmni) {
    var origGain = window.gainItem;
    window.gainItem = function (id) {
      var r = origGain.apply(this, arguments);
      try {
        if (id === ID) (player.inv || []).forEach(blessInstance);
      } catch (e) {}
      return r;
    };
    window.gainItem.__afkOmni = true;
  }
  if (typeof window.killMob === 'function' && !window.killMob.__afkOmni) {
    var origKill = window.killMob;
    window.killMob = function (mob) {
      var r = origKill.apply(this, arguments);
      try {
        if (mob && mob.boss && Math.random() < 0.02) {
          if (typeof gainItem === 'function') gainItem(ID, 1);
          if (typeof logSys === 'function') logSys('<span class="text-amber-300 font-bold">★ 頭目掉落了傳說遺物「萬象賦予劍」！</span>');
        }
      } catch (e) {}
      return r;
    };
    window.killMob.__afkOmni = true;
  }
  console.log('[AFK-omnisword] hooks OK — 萬象賦予劍已啟用。');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
