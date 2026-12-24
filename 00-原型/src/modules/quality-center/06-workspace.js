const qcModules=[
 ['risk','风险预警'],['ai','AI 总诊断'],['management'],['new','新品专项'],['projects','项目进度'],
 ['cost-benefit','品质经营'],['lifecycle',moduleNames.lifecycle],['matrix',moduleNames.matrix],['cost','降本增效']
];
const qcSharedIds=qcModules.map(([key])=>key).filter(key=>pcSharedNodes.has(key));
let qcMounted=false,qcDiagnosisState;

function qcIsActive(){return qcMounted&&(dpState.view==='quality'||dwActive==='research'&&dpState.view==='department')}

function qcTabKeys(event,activate=true){
 const tab=event.target.closest('[role="tab"]');
 if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 const tabs=[...tab.closest('[role="tablist"]').querySelectorAll('[role="tab"]')];
 const index=tabs.indexOf(tab),next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
 event.preventDefault();
 const id=tabs[next].id;if(activate)tabs[next].click();document.getElementById(id)?.focus({preventScroll:true});
}

function qcMountWorkspace(preferred,{prioritizeFirst=false}={}){
 const grants=qcResolveAccess();
 const roles=qcBoardRoles.filter(([key])=>grants.modules.includes('board-'+key));
 const hasDirector=qcModules.some(([key])=>qcModulePermissions[key].some(id=>grants.modules.includes(id)));
 const departmentBoard=['director','部门'];
 const boards=[...(hasDirector?[departmentBoard]:[]),...roles];
 const requested=preferred||qualityEntryView?.dataset.board||qcEntryBoard();
 const primary=boards.find(([key])=>key===requested)||boards[0];
 const selected=primary?.[0],pqm=selected==='pqm',pqe=selected==='pqe',lab=selected==='lab',system=selected==='system',special=lab||system,personal=pqm||pqe,directorSelected=primary?.[0]==='director';
 const access=system?qcSysBoardAccess(grants):lab?{...grants,modules:['rating','people-metrics'],scopes:{},peopleRole:'lab',labBoard:true}:pqe?qcPqeAccess(grants):pqm?qcPqmAccess(grants):grants;
 const signature=JSON.stringify([grants,access,primary?.[0]]);
 if(qcMounted&&qualityEntryView.dataset.signature!==signature){
  while(!$('#overlay').hidden)closeModal();
  document.querySelector('.pc-weekly-dialog[open]')?.close();
  document.querySelector('#qc-weekly-import-dialog[open]')?.close();
  qcRestoreWorkspace();
 }
 if(!qcMounted){
  if(pcMounted)pcRestoreModules();
  qcDiagnosisState={filters:gdState.filters,pages:gdState.pages,part:gdState.part};gdState.filters={};gdState.pages={};
  qcAccess=access;
  const visible=qcModules.filter(([key])=>qcModulePermissions[key].some(id=>access.modules.includes(id)));
  const navigationModules=system?qcSysSections:lab?qcLbSections:visible;
  const root=document.createElement('div');root.id='quality-department';root.className='qc-workspace';
  root.setAttribute('aria-label','品质中心看板');
  root.dataset.signature=signature;root.dataset.board=primary?.[0]||'';
  const roleButton=([key,label])=>`<button type="button" role="tab" id="qc-board-tab-${key}" data-qc-board="${key}" aria-controls="qc-board-${key}" aria-selected="${key===primary?.[0]}" tabindex="${key===primary?.[0]?0:-1}">${esc(label)}</button>`;
  root.innerHTML=`<div class="navigation-toolbar qc-navigation-toolbar">
   <div class="navigation-actions qc-board-selector" ${primary?'':'hidden'}><button type="button" class="btn navigation-action ui-icon-label" data-qc-board-switch aria-label="切换品质中心看板，当前${esc(primary?.[1]||'')}" aria-haspopup="dialog" aria-expanded="false" aria-controls="qc-board-picker" popovertarget="qc-board-picker"><span>${esc(primary?.[1]||'')}</span><i class="ui-dropdown-icon" aria-hidden="true"></i></button>
   <div id="qc-board-picker" class="pc-weekly-menu qc-board-menu" role="dialog" aria-label="切换品质中心看板" popover="auto"><div role="tablist" aria-label="品质中心看板">${hasDirector?roleButton(departmentBoard):''}${roles.length?`<div class="qc-role-group" role="group" aria-label="岗位看板"><span>岗位看板</span>${roles.map(roleButton).join('')}</div>`:''}</div></div></div>
   <nav class="jumpnav" aria-label="品质中心模块导航" ${directorSelected||personal||special?'':'hidden'}>${navigationModules.map(([key,label])=>`<a href="#qc-${key}">${key==='management'?moduleNames.management:label}</a>`).join('')}</nav></div>
   <div id="qc-board-director" class="page qc-director-panel" role="tabpanel" aria-labelledby="qc-board-tab-director" ${directorSelected?'':'hidden'}></div>
   ${roles.map(([key])=>`<div class="${['pqe','pqm','lab','system'].includes(key)?'page qc-director-panel':'qc-empty-board'}" id="qc-board-${key}" role="tabpanel" aria-labelledby="qc-board-tab-${key}" ${key===primary?.[0]?'':'hidden'}></div>`).join('')}
   ${primary?'':'<div class="empty">暂无品质中心看板权限</div>'}`;
  qualityEntryView=root;qcMounted=true;dpState.view='quality';
  if(personal)root.qcRestoreFilters=pqe?qcEnterPqeFilters():qcEnterPqmFilters();
  if(special){
   const prev={...qcPeopleState},today=dashboardSyncDate();
   const date=system?(qcSysDefaults.date<today?qcSysDefaults.date:today):prev.date;
   Object.assign(qcPeopleState,{view:'ratings',group:selected,mode:'month',date});
   root.qcRestoreFilters=()=>Object.assign(qcPeopleState,prev);
  }
  const director=root.querySelector(personal||special?'#qc-board-'+selected:'#qc-board-director');
  if(personal&&!visible.length)director.innerHTML='<div class="empty">暂无已授权模块</div>';
  qcBindSingleChainFilters(root);
  const enabled=new Set(visible.map(([key])=>key));
  const ids=qcSharedIds.filter(key=>enabled.has(key));
  const setSystemPeriod=system?(mode,date=qcPeopleState.date)=>{
   if(mode===qcPeopleState.mode&&date===qcPeopleState.date)return;
   Object.assign(qcPeopleState,{mode,date});
   root.qcPaintPeople?.();root.qcPaintSpecials?.(true);
  }:null;
  let refreshLab;
  function refreshRole(role){
   if(role==='pqm')qcPqmSampleCache=qcPqmDecemberCache=undefined;
   if(role==='pqe')qcPqeSampleCache=qcPqeDecemberCache=undefined;
   if(role==='lab')qcLbRealCache=undefined;
   // 部门页只更新选中的岗位指标，岗位页同时更新该岗位的业务模块。
   if(role!==selected)return;
   refreshLab?.();
   root.qcPaintSpecials?.();
   root.qcCancelRender?.();
   renderAll(ids);
   cost?.paint();
  }
  const people=enabled.has('management')?qcCreatePeopleSection(setSystemPeriod,refreshRole):null;
  const cost=enabled.has('cost-benefit')?qcCreateCostSection():null;
  if(cost)sectionStickyWatchHeader(cost.section);
  const sections=new Map();
  for(const [key] of qcModules){
   const section=key==='management'?people?.section:key==='cost-benefit'?cost?.section:pcSharedNodes.get(key).node;
   if(!section)continue;
   section.hidden=!enabled.has(key);
   if(section.hidden){director.append(section);continue;}
   if(section.id!=='qc-'+key){const anchor=document.createElement('span');anchor.id='qc-'+key;anchor.setAttribute('aria-hidden','true');director.append(anchor)}
   sections.set(key,section);director.append(section);
  }
  if(lab)refreshLab=qcLbMount(sections,director);
  if(system)qcSysMount(sections,director,root,setSystemPeriod);
  dpMain.append(root);
  const toolbar=root.querySelector('.qc-navigation-toolbar');
  toolbar.append(brcEntry,navigationActions);
  dpState.view='quality';
  $('#ai .sectionhead h2').textContent='品质中心 AI 总诊断';
  $('#risk .sectionhead h2').firstChild.textContent=system?'风险预警':'品质部高危预警榜单';
  const roleTrigger=root.querySelector('[data-qc-board-switch]'),roleMenu=root.querySelector('#qc-board-picker'),navigation=root.querySelector('.jumpnav');
  roleTrigger.addEventListener('click',event=>{
   event.preventDefault();
   if(roleMenu.matches(':popover-open')){roleMenu.hidePopover();return}
   roleMenu.showPopover();
   pcWeeklyPlaceMenu(roleMenu,roleTrigger,'start');
   roleMenu.querySelector('[aria-selected="true"]').focus({preventScroll:true});
  });
  roleMenu.addEventListener('toggle',()=>roleTrigger.setAttribute('aria-expanded',String(roleMenu.matches(':popover-open'))));
  root.addEventListener('click',event=>{
   const tab=event.target.closest('[data-qc-board]');
   if(tab){
    const key=tab.dataset.qcBoard;
    if(key==='pqe'||key==='pqm'||key==='lab'||key==='system'||special||personal){
     const changed=key!==root.dataset.board;
     if(changed)root.hidden=true;
     if(roleMenu.matches(':popover-open'))roleMenu.hidePopover();
     if(changed)qcMountWorkspace(key,{prioritizeFirst:true});
     if(qcAccess.profile?.preview){
      const chains=qcScope('projects');
      const label=key==='pqe'?'PQE':'链主';
      toast(`以${chains?.length===1?chains[0]+'类-':''}${qcAccess.accountName}模拟${label}看板。`);
     }
     if(changed)qcGoToFirstModule();
     qualityEntryView.querySelector('[data-qc-board-switch]').focus({preventScroll:true});
     return;
    }
    root.dataset.board=key;
    for(const button of roleMenu.querySelectorAll('[data-qc-board]')){
     pcSetPersonnelTab(button,button===tab);
     document.getElementById(button.getAttribute('aria-controls')).hidden=button!==tab;
    }
    navigation.hidden=tab.dataset.qcBoard!=='director';
    const label=tab.textContent.trim();roleTrigger.firstElementChild.textContent=label;
    roleTrigger.setAttribute('aria-label','切换品质中心看板，当前'+label);
    roleMenu.hidePopover();roleTrigger.focus({preventScroll:true});
    return;
   }
   const link=event.target.closest('.qc-navigation-toolbar a');
   if(link){
    event.preventDefault();
    qcGoToModule(root,link.hash.slice(4));
   }
  });
  roleMenu.addEventListener('keydown',event=>{if(event.target.closest('[data-qc-board]'))qcTabKeys(event,false)});
  qcNavigationObserver.disconnect();qcNavigationObserver.observe(toolbar);if(people){qcNavigationObserver.observe(people.section);root.qcPaintPeople=people.paint}
  root.qcSections=sections;
  qcMarkModule(root,'#qc-'+visible[0]?.[0]);
  people?.paint();
  if(visible.length){
   if(prioritizeFirst)qcQueueBoardRender(root,ids,sections.keys().next().value);
   else renderAll(ids);
  }
 }
 for(const node of dpMain.children)node.hidden=node!==qualityEntryView;
 dpState.view='quality';
 dpNavButtons.forEach((button,index)=>{
  button.classList.toggle('active',index===3);
  if(index===3)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
 });
}

function qcQueueBoardRender(root,ids,first){
 const pending=ids.filter(id=>id!==first);
 for(const id of pending)root.qcSections.get(id).setAttribute('data-qc-pending','');
 if(ids.includes(first))renderModule(first);
 renderTimeControls();
 if(!pending.length)return;

 let frame=0,timer=0;
 const paintNext=()=>{
  const id=pending.shift();
  root.qcSections.get(id).removeAttribute('data-qc-pending');
  renderModule(id);
 };
 const schedule=()=>{
  if(pending.length)frame=requestAnimationFrame(()=>{
   timer=setTimeout(()=>{
    if(root!==qualityEntryView||!qcIsActive()||!pending.length)return;
    paintNext();
    schedule();
   },0);
  });
 };
 // 跳转时先补齐目标及上方待绘制区域，避免后续插入模块把目标推离。
 root.qcPaintThrough=key=>{
  for(const id of root.qcSections.keys()){
   if(pending[0]===id)paintNext();
   if(id===key)break;
  }
 };
 root.qcCancelRender=()=>{
  cancelAnimationFrame(frame);
  clearTimeout(timer);
  for(const id of pending)root.qcSections.get(id).removeAttribute('data-qc-pending');
  pending.length=0;
 };
 // 首屏和岗位标题先完成一次绘制，再分帧补齐下方模块。
 frame=requestAnimationFrame(schedule);
}

function qcRestoreWorkspace(){
 if(!qcMounted)return false;
 qcNavigationObserver.disconnect();
 qualityEntryView.qcCancelRender?.();
 navigationToolbar.append(brcEntry,navigationActions);
 for(const key of qcSharedIds){
  const {node,home}=pcSharedNodes.get(key);node.hidden=false;home.after(node);
 }
 $('#ai .sectionhead h2').textContent='全局 AI 总诊断';
 $('#risk .sectionhead h2').firstChild.textContent='全局高危预警';
 qualityEntryView.qcRestoreFilters?.();
 Object.assign(gdState,qcDiagnosisState);
 qualityEntryView.remove();qualityEntryView=null;qcMounted=false;
 return true;
}

function qcGoToModule(root,key){
 const section=root.qcSections.get(key),toolbar=root.querySelector('.qc-navigation-toolbar');
 if(!section)return;
 root.qcPaintThrough?.(key);
 window.scrollTo({top:Math.max(0,scrollY+section.getBoundingClientRect().top-sectionStickyOffset(toolbar)-16),behavior:'instant'});
 qcMarkModule(root,'#qc-'+key);
}

function qcGoToFirstModule(){
 if(!qcIsActive())return;
 const cost=qualityEntryView.qcSections.get('cost-benefit');
 if(cost?.hasAttribute('data-qc-cost-linked')){
  requestAnimationFrame(()=>{
   if(cost.isConnected&&qcIsActive())qcGoToModule(qualityEntryView,'cost-benefit');
  });
  return;
 }
 const first=qualityEntryView.querySelector('.jumpnav:not([hidden]) a');
 if(first)qcGoToModule(qualityEntryView,first.hash.slice(4));
}

function qcMarkModule(root,hash){
 if(root.dataset.research)hash=hash.replace('#qc-','#rd-department-');
 for(const link of root.querySelectorAll('.qc-navigation-toolbar a')){
  const active=link.hash===hash;
  link.classList.toggle('is-current',active);
  if(active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
 }
}

function qcQueueNavigation(){
 const root=qualityEntryView,toolbar=qcIsActive()?root.querySelector('.qc-navigation-toolbar'):null;
 if(!toolbar?.checkVisibility())return;
 dashboardQueueLayout(toolbar,()=>{
  const offset=sectionStickyOffset(toolbar),stickyTop=offset+'px';
  const people=root.qcSections.get('management');
  const updateMetricColumns=people&&qcMeasureMetricColumns(people);
  const updateMetricAnchor=people&&qcMeasureRoleAnchors(people);
  const updateRatingViewport=people&&pcMeasureRatingViewport(people,people.parentElement,offset);
  // 研发末屏可能不足一屏，滚到底时最后一节无法再靠近导航。
  const atEnd=root.dataset.research&&scrollY>0&&scrollY+innerHeight>=document.documentElement.scrollHeight-1;
  const bottom=atEnd?innerHeight:toolbar.getBoundingClientRect().bottom+36;
  let current=root.qcSections.keys().next().value;for(const [key,section] of root.qcSections){
   if(!section.hasAttribute('data-qc-pending')&&section.getBoundingClientRect().top<=bottom)current=key;
  }
  return ()=>{
   if(root.style.getPropertyValue('--module-sticky-top')!==stickyTop)root.style.setProperty('--module-sticky-top',stickyTop);
   updateMetricColumns?.();
   updateMetricAnchor?.();
   updateRatingViewport?.();
   if(!toolbar.querySelector('.jumpnav').hidden)qcMarkModule(root,'#qc-'+current);
   const menu=root.querySelector('#qc-board-picker:popover-open');
   if(menu)pcWeeklyPlaceMenu(menu,root.querySelector('[data-qc-board-switch]'),'start');
  };
 });
}
const qcNavigationObserver=new ResizeObserver(qcQueueNavigation);
window.addEventListener('scroll',qcQueueNavigation,{passive:true});
window.addEventListener('resize',qcQueueNavigation);
document.addEventListener('fullscreenchange',qcQueueNavigation);
window.addEventListener('storage',event=>{
 if(qcIsActive()&&!smActiveRoute&&event.key?.startsWith('qc-person-weekly-v1/')){
  qualityEntryView.qcPaintPeople?.();qualityEntryView.qcPaintSpecials?.();
 }
 if(qcIsActive()&&!smActiveRoute&&[rmStorageKey,smChainMembershipKey].includes(event.key)){
  if(qualityEntryView.dataset.research)rdMountWorkspace();
  else qcMountWorkspace();
 }
});
