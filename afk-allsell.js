/* afk-allsell.js — 全道具可販售 */
(function(){function init(){if(typeof DB==='undefined'||!DB.items)return;
Object.keys(DB.items).forEach(function(id){var d=DB.items[id];if(!d)return;
if(d.noSell)delete d.noSell;
if(!d.p||d.p<1)d.p=1;});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
setTimeout(init,1000);})();
