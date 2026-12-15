// 二级导航只响应页面的主动滚动。点击锚点、筛选重绘或表格内部滚动不触发收起。
(()=>{
 const passive={passive:true};
 const scrollKeys=new Set(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' ']);
 let folded=null,previous=scrollY,distance=0,inputUntil=0,dragging=false;

 function currentToolbar(){
  if(smActiveRoute)return null;
  if(pcIsActive())return dpView.querySelector('.pc-navigation-toolbar');
  if(qcIsActive())return qualityEntryView.querySelector('.qc-navigation-toolbar');
  return dpState.view==='director'?navigationToolbar:null;
 }
 function refreshNavigation(){
  if(pcIsActive())pcQueueNavigation();
  else if(qcIsActive())qcQueueNavigation();
  else{sectionStickyQueueLayout();queueNavigation()}
 }
 function setFolded(toolbar){
  if(toolbar===folded)return;
  folded?.removeAttribute('data-nav-folded');
  folded=toolbar;
  folded?.setAttribute('data-nav-folded','');
  distance=0;
  refreshNavigation();
 }
 function reset(){
  previous=scrollY;distance=0;inputUntil=0;
  setFolded(null);
 }
 function intent(){inputUntil=performance.now()+500}
 function onScroll(){
  const y=Math.max(0,scrollY),delta=y-previous;
  previous=y;
  if(y<=8&&delta<=0){reset();return}
  if(!dragging&&performance.now()>inputUntil){distance=0;return}
  if(!delta)return;
  distance=distance*delta<0?delta:distance+delta;
  if(folded){
   if(distance<=-8)setFolded(null);
   return;
  }
  if(distance<24||y<80)return;
  const bar=currentToolbar();
  if(!bar||bar.matches(':has(:focus-visible,:popover-open)'))return;
  setFolded(bar);
 }

 window.addEventListener('wheel',e=>{if(e.deltaY&&!e.ctrlKey)intent()},passive);
 window.addEventListener('touchmove',intent,passive);
 window.addEventListener('keydown',e=>{
  if(e.defaultPrevented)return;
  if(scrollKeys.has(e.key))intent();
  else if(folded?.contains(document.activeElement))reset();
 });
 window.addEventListener('pointerdown',e=>{
  dragging=e.clientX>=document.documentElement.clientWidth||e.button===1;
  inputUntil=0;distance=0;
 },passive);
 window.addEventListener('pointerup',()=>{dragging=false},passive);
 window.addEventListener('pointercancel',()=>{dragging=false},passive);
 window.addEventListener('scroll',onScroll,passive);
 document.addEventListener('transitionend',e=>{
  if(e.propertyName==='translate'&&e.target.matches('.navigation-toolbar'))refreshNavigation();
 });
 window.addEventListener('resize',reset,passive);
 window.addEventListener('hashchange',reset);
 document.addEventListener('fullscreenchange',reset);
 document.addEventListener('focusin',e=>{if(folded?.contains(e.target))reset()});
})();