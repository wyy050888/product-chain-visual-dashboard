// 总看板各模块共用原标题栏，不复制控件、不改变文档高度。
// 普通模块由 CSS 在自身边界释放；预警有分区导航时同样保持至本模块末尾。
const sectionStickyMain=$('main.page');
const sectionStickyModules=[...moduleIds,'people-rating'].map(id=>$('#'+id)).filter(node=>node?.parentElement===sectionStickyMain);
for(const section of sectionStickyModules)section.dataset.moduleSticky='';
// 标题随日期控件、换行和全屏变化；只在尺寸改变时更新筛选行的停靠位置。
const sectionStickyHeaders=new ResizeObserver(entries=>{
 for(const {target,borderBoxSize} of entries){
  const height=borderBoxSize[0]?.blockSize;
  if(height>0)target.parentElement?.style.setProperty('--module-head-height',height+'px');
 }
});
function sectionStickyWatchHeader(section){
 const head=section.querySelector(':scope>.sectionhead');
 if(head)sectionStickyHeaders.observe(head,{box:'border-box'});
}
for(const section of sectionStickyModules){
 if(section.matches('#new,#projects,#lifecycle,#matrix,#inventory,#people-rating'))sectionStickyWatchHeader(section);
}
const sectionStickyRisk=$('#risk'),sectionStickyAiTitle=$('#ai>.sectionhead h2');
function sectionStickyOffset(toolbar){
 const top=parseFloat(getComputedStyle(toolbar).top)||0;
 return Math.max(0,top+(toolbar.hasAttribute('data-nav-folded')?0:toolbar.getBoundingClientRect().height));
}
function sectionStickyMeasureTop(){
 const top=sectionStickyOffset(navigationToolbar)+'px';
 if(sectionStickyMain.style.getPropertyValue('--module-sticky-top')!==top)return ()=>sectionStickyMain.style.setProperty('--module-sticky-top',top);
}
function sectionStickyMeasureBoundary(){
 if(sectionStickyRisk.parentElement!==sectionStickyMain)return;
 const hasGroupNavigation=!!sectionStickyRisk.querySelector('#rp-group-navigation');
 const rect=(hasGroupNavigation?sectionStickyRisk:sectionStickyAiTitle).getBoundingClientRect();
 const head=sectionStickyRisk.querySelector(':scope>.sectionhead');
 const ended=String(rect.height>0&&(hasGroupNavigation?rect.bottom<=navigationToolbar.getBoundingClientRect().bottom+head.getBoundingClientRect().height:rect.top<innerHeight));
 if(sectionStickyRisk.dataset.moduleStickyEnded!==ended)return ()=>{sectionStickyRisk.dataset.moduleStickyEnded=ended};
}
function sectionStickyQueueBoundary(){dashboardQueueLayout(sectionStickyRisk,sectionStickyMeasureBoundary)}
function sectionStickyQueueLayout(){dashboardQueueLayout(sectionStickyMain,sectionStickyMeasureTop);sectionStickyQueueBoundary()}
const sectionStickyLayout=new ResizeObserver(sectionStickyQueueLayout);
for(const node of [navigationToolbar,$('.head')])sectionStickyLayout.observe(node);
const sectionStickyBoundary=new IntersectionObserver(sectionStickyQueueBoundary,{threshold:0});
sectionStickyBoundary.observe(sectionStickyAiTitle);
window.addEventListener('resize',sectionStickyQueueLayout,{passive:true});
window.addEventListener('scroll',sectionStickyQueueBoundary,{passive:true});
window.addEventListener('hashchange',sectionStickyQueueBoundary);
document.addEventListener('fullscreenchange',sectionStickyQueueLayout);
window.addEventListener('dashboard:ready',sectionStickyQueueLayout);
sectionStickyQueueLayout();
