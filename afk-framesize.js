/* afk-framesize.js — 背包/管理外框與其他外框同樣大小（永久，不設開關）
   其他分頁外框標準：#col-right 寬 380px、.panel 邊框 2px、圓角 0.35rem；
   手機 #tab-content-panel 高 min(72dvh,680px)、min-height 520px。
   背包（武器/防具/道具分頁）與管理面板（#afk-admin-box）統一成同寬同高同邊框。 */
(function(){
'use strict';
var css = [
/* 背包外框：與其他分頁外框同寬同高，不隨內容伸縮 */
'#tab-content-panel{width:100%;box-sizing:border-box}',
'@media(max-width:900px){',
'  #tab-content-panel{height:min(72dvh,680px)!important;min-height:520px!important}',
'  body.m-mobile #tab-content-panel:not(.equipment-panel-host){height:min(72dvh,680px)!important;min-height:520px!important;overflow:hidden!important}',
'}',
/* 管理面板外框：同寬（380px 上限、手機留 16px 邊距）、同高、同邊框圓角 */
'#afk-admin-ov{align-items:center!important;padding:8px;box-sizing:border-box}',
'#afk-admin-box{width:min(380px,calc(100vw - 16px))!important;max-width:380px!important;height:min(72dvh,680px)!important;max-height:min(72dvh,680px)!important;min-height:min(520px,72dvh)!important;border-width:2px!important;border-radius:0.35rem!important;box-sizing:border-box}'
].join('\n');
var st=document.createElement('style');
st.id='afk-framesize-style';
st.textContent=css;
(document.head||document.documentElement).appendChild(st);
console.log('[AFK-framesize] hooks OK');
})();
