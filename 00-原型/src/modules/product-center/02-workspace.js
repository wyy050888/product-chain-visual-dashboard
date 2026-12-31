// 相同模块移动原DOM，保留ID、监听器及所有当前版本的筛选/抽屉，不复制旧模板。
const pcModuleLabels={risk:'风险预警',ai:'AI 总诊断',management:moduleNames.management,sales:'销售达成',new:'新品专项',projects:'项目进度',lifecycle:moduleNames.lifecycle,matrix:moduleNames.matrix,inventory:'库存管控'};
const pcModuleOrder=Object.keys(pcModuleLabels);
const pcSharedIds=pcModuleOrder.filter(id=>id!=='management');
let pcRenderedRole='',pcRenderedProjectScope='',dashboardDirectorNeedsRender=true;
// 降本增效仍由总看板与品质中心共用。
const pcSharedNodes=new Map([...pcSharedIds,'cost'].map(id=>{
 const node=$('#'+id),home=document.createComment('product-center-home:'+id);node.before(home);return [id,{node,home}];
}));
const pcDepartmentRender=renderDepartment;
const pcNavigationResize=new ResizeObserver(pcQueueNavigation);
function pcRestoreModules(){
 pcNavigationResize.disconnect();
 for(const id of pcSharedIds){const {node,home}=pcSharedNodes.get(id);home.after(node)}
 pcMounted=false;dpView.classList.remove('product-center-view','page');
 $('#risk .sectionhead h2').firstChild.textContent='全局高危预警';$('#ai .sectionhead h2').textContent='全局 AI 总诊断';
 document.body.classList.remove('product-center-active','product-center-manager');
}
function pcRenderWorkspace(){
 const refresh=!pcMounted||pcRenderedRole!==dpState.role;
 pcMounted=true;dpView.classList.add('page','product-center-view');document.body.classList.add('product-center-active');
 pcApplyFixedSelections(refresh);pcRenderedRole=dpState.role;
 const management=pcPersonnelSection();
 // 在清空工作区前保留共用节点；原生监听器、输入状态及图表观察器均保留。
 const fragment=document.createDocumentFragment();for(const id of pcSharedIds)fragment.append(pcSharedNodes.get(id).node);
 dpView.replaceChildren();
 const navigation=document.createElement('div');navigation.className='navigation-toolbar pc-navigation-toolbar';
 navigation.innerHTML=`<nav class="jumpnav" aria-label="产品中心模块导航">${pcModuleOrder.map(id=>`<a href="#dp-${id}">${pcModuleLabels[id]}</a>`).join('')}</nav>`;
 const actions=document.createElement('div');actions.className='navigation-actions';
 for(const original of navigationActions.children){
  if(getComputedStyle(original).display==='none')continue;
  const copy=original.cloneNode(true);copy.removeAttribute('id');copy.dataset.pcAction=original.id;copy.onclick=()=>original.click();actions.append(copy);
 }
 const rules=brcEntry.cloneNode(true);rules.removeAttribute('id');rules.onclick=()=>brcEntry.click();
 navigation.append(rules,actions);dpView.append(navigation);
 pcNavigationResize.disconnect();pcNavigationResize.observe(navigation);
 management.dataset.moduleSticky='';
 for(const id of pcModuleOrder){
  if(id==='management')dpView.append(management);
  else{
   const alias=document.createElement('span');alias.id='dp-'+id;alias.className='pc-module-anchor';alias.setAttribute('aria-hidden','true');
   const {node}=pcSharedNodes.get(id);if(id!=='inventory')node.hidden=false;dpView.append(alias,node);
  }
 }
 $('#ai .sectionhead h2').textContent='产品中心 AI 总诊断';
 $('#risk .sectionhead h2').firstChild.textContent='产品中心风险预警';
 const projectScope=JSON.stringify([ppProjectChains(),ppAnalysisDepartments()]);
 if(refresh){dashboardDirectorNeedsRender=true;renderAll(pcSharedIds)}
 else{
  if(projectScope!==pcRenderedProjectScope)renderProjects();
  ipRefreshInventoryAccess();
 }
 pcRenderedProjectScope=projectScope;
 pcPaintPersonnel(management);
 pcTrimScopedModules();pcQueueNavigation();
}
renderDepartment=function(){
 if(dwActive!=='product'){if(pcMounted)pcRestoreModules();return pcDepartmentRender()}
 pcRenderWorkspace();dpView.dataset.department='product';dpView.setAttribute('aria-label','产品中心看板');
};
function pcTrimScopedModules(){
 const chain=pcChain();
 if(chain!==null){
  // 品牌/平台模式继续使用同一链群的事实，其他链群行不可穿透展示。
  $('#lifetable')?.querySelectorAll('tbody tr').forEach(row=>{
   const name=row.cells[0]?.textContent.trim();row.hidden=chains.includes(name)&&name!==chains[chain];
  });
 }
}
const pcSwitchView=dpSwitchView;
dpSwitchView=function(view,...args){
 if(view!=='department'&&pcMounted)pcRestoreModules();
 const result=pcSwitchView(view,...args);
 // 进入总看板时才补齐专属模块和原范围。
 if(view==='director'&&dashboardDirectorNeedsRender){renderAll();dashboardDirectorNeedsRender=false}
 else if(view==='director')ipRefreshInventoryAccess();
 return result;
};

// 共用模块日期使用原处理器；专属模块日期保留原部门状态。
const pcPreviousRenderSales=renderSales;
renderSales=function(...args){
 const result=pcPreviousRenderSales(...args);
 if(pcIsActive())pcTrimScopedModules();
 return result;
};
const pcRenderLife=renderLife;
renderLife=function(...args){
 const result=pcRenderLife(...args);
 if(pcIsActive()){pcTrimScopedModules();pcRenderLifecycleBrands()}
 return result;
};
function pcMeasureNavigation(){
  if(!pcIsActive())return;
  const toolbar=dpView.querySelector('.pc-navigation-toolbar'),top=toolbar.getBoundingClientRect().bottom+20;
  const stickyTop=sectionStickyOffset(toolbar),offset=(stickyTop+18)+'px';
  let current='risk';for(const id of pcModuleOrder){const node=pcSharedNodes.get(id)?.node||$('#dp-'+id);if(node.hidden)continue;if(node.getBoundingClientRect().top<=top+1)current=id;else break}
  const nav=toolbar.querySelector('.jumpnav'),selected=nav.querySelector('a[href="#dp-'+current+'"]'),item=selected.getBoundingClientRect(),viewport=nav.getBoundingClientRect();
  const scroll=item.left<viewport.left?nav.scrollLeft+item.left-viewport.left-8:item.right>viewport.right?nav.scrollLeft+item.right-viewport.right+8:null;
  return ()=>{
  if(dpView.style.getPropertyValue('--module-sticky-top')!==stickyTop+'px')dpView.style.setProperty('--module-sticky-top',stickyTop+'px');
  if(dpView.style.getPropertyValue('--dashboard-anchor-offset')!==offset)dpView.style.setProperty('--dashboard-anchor-offset',offset);
  for(const link of toolbar.querySelectorAll('.jumpnav a')){
   const active=link.hash==='#dp-'+current;
   if(link.classList.contains('is-current')!==active)link.classList.toggle('is-current',active);
   if(active){if(link.getAttribute('aria-current')!=='location')link.setAttribute('aria-current','location')}
   else if(link.hasAttribute('aria-current'))link.removeAttribute('aria-current');
  }
  if(scroll!==null)nav.scrollLeft=scroll;
  };
}
function pcQueueNavigation(){
 if(!pcIsActive())return;
 dashboardQueueLayout(dpView,pcMeasureNavigation);
 dashboardQueueLayout(dpView,pcMeasurePeopleMetricNavigation);
}
function pcScrollToModule(id){
 const node=pcSharedNodes.get(id)?.node||document.getElementById('dp-'+id),toolbar=dpView.querySelector('.pc-navigation-toolbar');
 if(!node||!toolbar)return;
 // 旧链接仍能定位到原模块，刷新时不再带模块锚点。
 if(dashboardEntryView==='product'&&location.hash.startsWith('#dp-')){
  history.replaceState(history.state,'',location.href.split('#')[0]);
 }
 // 只扣一次导航高度，避免scroll-padding与scroll-margin叠加后仍高亮上一模块。
 window.scrollTo({top:Math.max(0,scrollY+node.getBoundingClientRect().top-sectionStickyOffset(toolbar)-18),behavior:'instant'});
 pcQueueNavigation();
}
window.addEventListener('scroll',pcQueueNavigation,{passive:true});window.addEventListener('resize',pcQueueNavigation);
window.addEventListener('hashchange',()=>{
 if(dashboardEntryView==='product'&&pcIsActive()&&!smActiveRoute&&location.hash.startsWith('#dp-')){
  pcScrollToModule(location.hash.slice(4));
 }
});
document.addEventListener('fullscreenchange',()=>{
 pcQueueNavigation();
 for(const copy of dpView.querySelectorAll('[data-pc-action]')){
  const original=document.getElementById(copy.dataset.pcAction);if(!original)continue;
  copy.innerHTML=original.innerHTML;for(const attr of ['aria-label','aria-pressed'])if(original.hasAttribute(attr))copy.setAttribute(attr,original.getAttribute(attr));
 }
});
document.addEventListener('click',event=>{
 const link=event.target.closest('.pc-navigation-toolbar .jumpnav a');if(!link||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 event.preventDefault();
 pcScrollToModule(link.hash.slice(4));
});
