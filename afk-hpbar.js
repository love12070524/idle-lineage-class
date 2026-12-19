/* afk-hpbar.js — HP/MP 水晶條樣式（斜切水晶面，套角色與怪物血條，無開關） */
(function () {
  'use strict';
  function init() {
    var s = document.createElement('style');
    s.id = 'afk-hpbar-style';
    s.textContent =
      '.bar-bg,.mv-bar{transform:skewX(-12deg) !important;border-radius:3px !important;border:1px solid #7dd3fc !important;background:#082f49 !important;overflow:hidden}' +
      '#bar-hp,#mv-hp-fill{background:linear-gradient(90deg,#f43f5e,#fb7185,#fecdd3) !important}' +
      '#bar-mp,#mv-mp-fill{background:linear-gradient(90deg,#0284c7,#38bdf8,#e0f2fe) !important}' +
      '.bar-text{transform:skewX(12deg)}' +
      '.mob-hp-bar>div{transform:skewX(-12deg);border:1px solid #7dd3fc !important;border-radius:3px !important}' +
      '.mob-hp-bar>div>div{background:linear-gradient(90deg,#f43f5e,#fb7185,#fecdd3) !important}';
    document.head.appendChild(s);
    var st=document.createElement('style');st.textContent='#status-panel{background:transparent!important;border:none!important;box-shadow:none!important}#status-panel .panel-header{border:none!important;background:transparent!important}#st-lv{font-size:24px!important}.compact-vital-bar{height:10px!important;border-radius:999px!important;background:#1e293b!important;border:none!important;overflow:hidden}.compact-vital-bar .bar-fill{border-radius:999px!important}.compact-vital-bar .bar-text{font-size:11px!important;line-height:10px!important}.status-exp-bar{height:6px!important;border-radius:999px!important;border:none!important;background:#1e293b!important}';document.head.appendChild(st);
setInterval(function(){try{var el=document.getElementById('st-class');var cn=document.getElementById('st-classname');if(cn){cn.style.color='';cn.title='';}if(!el||typeof player==='undefined'||!player)return;var v=Math.max(-32767,Math.min(32767,player.alignmentValue||0));var t=v/32767;var c=t>0.05?'rgb('+Math.round(255-180*t)+','+Math.round(255-80*t)+',255)':(t<-0.05?'rgb(255,'+Math.round(255+200*t)+','+Math.round(255+200*t)+')':'#ffffff');el.style.color=c;el.style.fontWeight='800';el.title='性向 '+(v>0?'正義 +'+v:(v<0?'邪惡 '+v:'中立'));}catch(e){}},1000);
console.log('[AFK-hpbar] hooks OK — HP/MP 水晶條已啟用。');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
