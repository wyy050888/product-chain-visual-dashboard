// 复用总看板的真实模块节点和部门授权过滤器，研发只维护自己的导航与两个专属板块。
const rdSections=[
 ['risk','风险预警',['violation','returns-worse','returns-gap']],
 ['ai','AI 总诊断',Object.values(qcDiagnosisPermissions)],
 ['management',moduleNames.management,['rating','people-metrics']],
 ['projects','项目进度',['projects','project-risk']],['new','新品专项',['new']],
 ['lifecycle',moduleNames.lifecycle,['lifecycle']],['matrix',moduleNames.matrix,['key-products']],
 ['innovation','创新研发',rdInnovationKeys],
 ['cost','降本增效',['cost']],['inventory','库存管控',['inventory']]
];
function rdStockSection(){
 const node=document.createElement('section'),access=ipInventoryAccess('research');
 node.id='dp-inventory';node.className='section dp-section';
 node.innerHTML=dpWith('inventory',()=>`<div class="sectionhead"><div class="titlegroup"><h2>库存管控</h2>${dpInventoryChainFilter(access)}</div><div class="dp-controls">${dpPeriodHTML('inventory')}</div></div>${dpRenderInventory(access)}`);
 return node;
}
function rdMountWorkspace(){
 if(pcMounted)pcRestoreModules();
 if(qcMounted){
  while(!$('#overlay').hidden)closeModal();
  qcRestoreWorkspace();
 }
 const grants=qcResolveAccess(ipPreviewAccountId,'research');
 const permitted=new Set(rmDashboardItems(rmBoards.find(board=>board.id==='research')).map(item=>item.id));
 qcAccess={...grants,research:true,modules:grants.modules.filter(key=>permitted.has(key))};
 const visible=rdSections.filter(([, ,keys])=>keys.some(key=>qcAccess.modules.includes(key)));
 qcDiagnosisState={filters:gdState.filters,pages:gdState.pages,part:gdState.part};
 gdState.filters={};gdState.pages={};
 const root=document.createElement('div');
 root.className='qc-workspace rd-workspace';root.dataset.research='true';
 dpView.dataset.department='research';dpView.setAttribute('aria-label','研发中心看板');
 dpView.replaceChildren(root);qualityEntryView=root;qcMounted=true;dpState.view='department';
 root.innerHTML=`<div class="navigation-toolbar qc-navigation-toolbar">
  <nav class="jumpnav" aria-label="研发中心模块导航">${visible.map(([key,label])=>`<a href="#rd-department-${key}" data-rd-nav="${key}">${label}</a>`).join('')}</nav></div>
  <div class="page qc-director-panel">${visible.length?'':'<div class="empty">暂无研发中心看板权限</div>'}</div>`;
 const toolbar=root.firstElementChild,panel=root.lastElementChild;
 toolbar.append(brcEntry,navigationActions);
 const sections=root.qcSections=new Map(),ids=[];
 qcBindSingleChainFilters(root);
 const costTitle=$('#cost .sectionhead h2').firstChild,previousTitle=costTitle.textContent;
 costTitle.textContent='研发中心降本增效';
 const reset=root.qcRestoreFilters;
 root.qcRestoreFilters=()=>{costTitle.textContent=previousTitle;reset?.()};
 for(const key of qcSharedIds)pcSharedNodes.get(key).node.hidden=true;
 for(const [key] of visible){
  const section=key==='management'?rdPeopleSection():key==='innovation'?rdInnovationSection():key==='inventory'?rdStockSection():pcSharedNodes.get(key).node;
  section.dataset.moduleSticky='';
  panel.append(section);section.hidden=false;
  if(key==='innovation')sectionStickyWatchHeader(section);
  sections.set(key,section);
  if(qcSharedIds.includes(key))ids.push(key);
 }
 $('#ai .sectionhead h2').textContent='研发中心 AI 总诊断';
 $('#risk .sectionhead h2').firstChild.textContent='研发中心高危预警榜单';
 toolbar.addEventListener('click',event=>{
  const link=event.target.closest('[data-rd-nav]');if(!link)return;
  event.preventDefault();qcGoToModule(root,link.dataset.rdNav);
 });
 qcNavigationObserver.observe(toolbar);
 if(sections.has('management')){
  qcNavigationObserver.observe(sections.get('management'));
  root.qcPaintPeople();
 }
 qcMarkModule(root,'#qc-'+visible[0]?.[0]);
 renderAll(ids);
 qcQueueNavigation();
}
