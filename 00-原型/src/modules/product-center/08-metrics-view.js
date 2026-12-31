function pcPersonnelPage(rows,page,key){
 const size=listPageSize(key,10);
 const current=Math.min(page,Math.max(1,Math.ceil(rows.length/size)));
 const start=(current-1)*size;
 return {current,rows:rows.slice(start,start+size),pager:listPager(rows.length,current,size)};
}
function pcBindPersonnelPager(host,key,onPage){
 bindListPager(host,page=>{
  onPage(page);
  pcScrollToModule('management');
  host.querySelector('.pc-data-scroll')?.focus({preventScroll:true});
 },key);
}
const pcPeopleProjectCache=new WeakMap();
function pcPeopleProjectData(panel,chain,range){
 const inputs=[pcPeopleState.mode,range.start,range.end,chain,dpStore,brcSaved,upRuleRevision,nspApprovalRevision];
 const previous=pcPeopleProjectCache.get(panel);
 if(previous&&inputs.every((value,index)=>value===previous.inputs[index]))return previous.data;
 const data=pcProjectPeopleMetrics(chain,range);
 pcPeopleProjectCache.set(panel,{inputs,data});
 return data;
}

function pcPaintMetricContent(panel,chain,samplePeople){
 const host=panel.querySelector('.pc-people-content');
 const range=pcPeopleRange();
 const projects=pcPeopleProjectData(panel,chain,range);
 const starts=pcProjectStarts(range);
 const period=pcPeoplePeriod(),planningTargets=pcPlanningTargets(period);
 const outcomes=pcPeopleOutcomes(samplePeople,period,range,chain);
 const dashboard=pcDashboardMetrics(period,range,chain,outcomes.launch);
 const members=samplePeople.map((person,index)=>{
  const metrics={
   projects:projects.get(person.name),
   system:pcPeopleArchive(person,chain,range),
   operations:pcOperationsTotals(pcPersonnelRecords(pcMeetingRecords,[person],chain,range))
  };
  const data=dashboard(person);
  return {...metrics,
   dashboard:data,risk:metrics.projects,
   projects:{...metrics.projects,...starts(person.chains),...data.listings,delisted:outcomes.delisted(person.name),targets:outcomes.goals[index]},
   planning:pcPlanningPersonValues(person,chain,range,planningTargets)};
 });
 const total=pcDepartmentMetrics(members,chain,period,planningTargets);
 total.dashboard=dashboard();
 Object.assign(total.projects,starts(pcMetricChains(chain)),total.dashboard.listings,{delisted:outcomes.delisted()});
 const scores=rmCanViewRatings('product')?pcMetricScores(pcProductPeopleRatingContext,range.start,range.end):new Map();
 host.innerHTML=pcDepartmentCard(total,chain)+pcMetricCardGrid(samplePeople,(person,index)=>pcMetricCard(person,members[index],index,scores));
 host.onclick=event=>{
  const detail=event.target.closest('[data-pc-launch-detail]');
  if(detail){
   const card=detail.closest('[data-pc-member-index]');
   const person=card?samplePeople[card.dataset.pcMemberIndex]:null;
   pcOpenLaunchDetail(detail.dataset.pcLaunchDetail,detail.dataset.pcLaunchType,person,chain,period,range);
   return;
  }
  const button=event.target.closest('[data-pc-archive-review]');
  if(!button)return;
  const card=button.closest('[data-pc-member-index]');
  pcOpenArchiveReview((card?members[card.dataset.pcMemberIndex]:total).system,range);
 };
}

function pcMountPeoplePeriod(host){
 function paint(focus){
  const period=pcPeoplePeriod();
  // 沿用页面的周期选择器，隔离事件避免回写其他模块的期间。
  host.innerHTML=periodControls('people',{period,label:'人员指标',follow:false}).replaceAll('data-time-','data-pc-people-');
  if(focus)host.querySelector(focus)?.focus({preventScroll:true});
 }
 function refresh(focus){
  paint(focus);pcPaintPersonnel(host.closest('.pc-personnel'));pcQueueNavigation();
 }
 host.addEventListener('click',event=>{
  const mode=event.target.closest('[data-pc-people-mode]')?.dataset.pcPeopleMode;
  if(mode&&mode!==pcPeopleState.mode){
   pcPeopleState.mode=mode;refresh(`[data-pc-people-mode="${mode}"]`);
  }
 });
 host.addEventListener('change',event=>{
  const field=event.target,period=pcPeoplePeriod();
  if(field.matches('[data-pc-people-year]'))period.year=+field.value;
  else if(field.matches('[data-pc-people-value]'))period.value=+field.value;
  else return;
  pcPeopleState.date=bounds(normalizePeriod(period)).cutoff;
  refresh(field.matches('[data-pc-people-year]')?'[data-pc-people-year]':'[data-pc-people-value]');
 });
 paint();
}
const pcProductPeopleRatingContext={
 department:'product',
 state:{mode:'month',week:'',month:null,page:1},
 pager:'pc-people-ratings-pager',
 afterPaint:pcQueueNavigation,
 weeks:()=>gdWeeklyReportRows(),
 defaultWeek:pcProductRatingDefaultWeek,
 peopleForWeek:pcProductReportedPeople,
 monthlyRoster:pcProductRatingRoster,
 scoring:pcProductRatingScoring,
 ledger:week=>pcDailyReportWeeks[week]?.ledger,
 daily:week=>pcChain()===null?pcDailyReportWeeks[week]:null,
 filterPerson(person){
  const chain=pcChain();
  return chain===null||person.chains?.includes(chains[chain]);
 }
};
function pcPersonnelSection(){
 const section=document.createElement('section');section.id='dp-management';section.className='section pc-personnel';
 section.innerHTML=`<div class="pc-personnel-header">
  <div class="sectionhead">
   <div class="titlegroup"><h2>${moduleNames.management}</h2>
    <div class="pc-people-view-tools"><div class="rp-group-navigation pc-people-tabs" role="tablist" aria-label="${moduleNames.management}">
     <button type="button" role="tab" id="pc-people-tab-ratings" data-pc-people-view="ratings" aria-controls="pc-people-ratings"><span class="ai-logo ai-logo--icon" aria-hidden="true"></span>员工评级</button>
     <button type="button" role="tab" id="pc-people-tab-metrics" data-pc-people-view="metrics" aria-controls="pc-people-metrics">关键指标大盘</button>
    </div></div>
   </div>
   ${pcRatingPeriodHTML('pc',false,false)}
   <div class="module-header-time pc-people-period"></div>
  </div>
  <div class="pc-metric-person-toolbar">
   ${pcChain()===null?`<div class="pc-metric-chain-tabs qc-overview-chains" role="group" aria-label="链群筛选">
    <span>链群</span>${['',...filterCatalog.chains].map(name=>`<button type="button" data-pc-metric-chain="${esc(name)}">${esc(name||'全部')}</button>`).join('')}
   </div>`:''}
   <div class="pc-metric-people qc-overview-chains"><span>人员${ppHelp('人员归属',pcPeopleScopeRule,{titled:true})}</span><nav class="pc-metric-person-tabs" aria-label="人员指标导航"></nav></div>
  </div>
 </div>
  <div id="pc-people-ratings" class="pc-people-ratings" role="tabpanel" aria-labelledby="pc-people-tab-ratings" hidden></div>
  <div id="pc-people-metrics" role="tabpanel" aria-labelledby="pc-people-tab-metrics">
   <div class="pc-people-content" id="pc-person-metrics-content" tabindex="-1"></div>
  </div>`;
 pcMountRatingPeriod(section,pcProductPeopleRatingContext);
 pcMountPeoplePeriod(section.querySelector('.pc-people-period'));return section;
}
function pcSetPersonnelTab(button,active){
 const selected=String(active);
 if(button.getAttribute('aria-selected')===selected)return;
 button.setAttribute('aria-selected',selected);button.classList.toggle('is-current',active);button.tabIndex=active?0:-1;
}
function pcPaintPeopleMetrics(panel){
 const chain=pcChain()??pcPeopleState.chain;
 const samplePeople=pcMetricSampleRoster(pcRoster(chain));
 const toolbar=panel.closest('.pc-personnel').querySelector('.pc-metric-person-toolbar');
 for(const button of toolbar.querySelectorAll('[data-pc-metric-chain]')){
  button.setAttribute('aria-pressed',String(button.dataset.pcMetricChain===(chains[chain]??'')));
 }
 const navigation=toolbar.querySelector('.pc-metric-person-tabs');
 const links=samplePeople.map(({displayName},index)=>`<a href="#pc-metric-person-${index}">${esc(displayName)}</a>`);
 dashboardRenderMarkup(navigation,'<a href="#pc-person-metrics-content" aria-current="location">全部</a>'+links.join(''));
 pcPaintMetricContent(panel,chain,samplePeople);
 pcQueueNavigation();
}
const pcMetricAnchorGap=12;
function pcSetMetricLocation(link){
 const current=link.parentElement.querySelector('[aria-current="location"]');
 if(current===link)return;
 current?.removeAttribute('aria-current');
 link.setAttribute('aria-current','location');
}
function pcMeasurePeopleMetricNavigation(workspace){
 const navigation=workspace.querySelector('.pc-metric-person-tabs');
 if(!navigation?.firstElementChild||navigation.closest('[hidden]'))return;
 const header=navigation.closest('.pc-personnel-header'),dock=header.getBoundingClientRect();
 if(dock.bottom<=0||dock.top>=innerHeight)return;
 // 卡片标题进入吸顶栏下方的可读区域时，即同步高亮人员。
 const pin=Math.min(dock.bottom+48,innerHeight);
 const current=navigation.querySelector('[aria-current="location"]');
 let active=navigation.firstElementChild;
 const listGap=workspace.querySelector('#pc-person-metrics-content').getBoundingClientRect().top-dock.bottom;
 // 回到吸顶前高亮“全部”；同一滚动位置保留主动点击的首排锚点。
 const beforeDock=dock.top>parseFloat(getComputedStyle(header).top)+1;
 if(beforeDock||listGap>pcMetricAnchorGap+1||(current===active&&listGap>=pcMetricAnchorGap-1)){
  if(active!==current)return ()=>pcSetMetricLocation(active);
  return;
 }
 for(let link=active.nextElementSibling;link;link=link.nextElementSibling){
  const top=document.getElementById(link.hash.slice(1)).getBoundingClientRect().top;
  if(top>pin)break;
  active=link;
 }
 if(active!==current)return ()=>pcSetMetricLocation(active);
}
function pcPaintPersonnel(section=$('#dp-management')){
 if(!section||!pcIsActive())return;
 const canRate=rmCanViewRatings('product');
 const tab=section.querySelector('#pc-people-tab-ratings');
 tab.hidden=!canRate;
 if(!canRate){
  pcPeopleState.view='metrics';
  section.querySelector('#pc-people-ratings').replaceChildren();
 }
 const showRatings=pcPeopleState.view==='ratings';
 for(const button of section.querySelectorAll('[data-pc-people-view]')){
  const active=button.dataset.pcPeopleView===pcPeopleState.view;
  pcSetPersonnelTab(button,active);
  section.querySelector('#'+button.getAttribute('aria-controls')).hidden=!active;
 }
 section.querySelector('.pc-rating-period').hidden=!showRatings;
 section.querySelector('.pc-people-period').hidden=showRatings;
 section.querySelector('.pc-metric-person-toolbar').hidden=showRatings;
 if(showRatings){pcPaintPeopleRatings(section,pcProductPeopleRatingContext);return}
 pcPaintPeopleMetrics(section.querySelector('#pc-people-metrics'));
}
dpView.addEventListener('click',event=>{
 if(!pcIsActive())return;
 const view=event.target.closest('[data-pc-people-view]');
 if(view&&view.dataset.pcPeopleView!==pcPeopleState.view){
  pcPeopleState.view=view.dataset.pcPeopleView;pcPaintPersonnel(view.closest('.pc-personnel'));pcQueueNavigation();return;
 }
 const rating=event.target.closest('#pc-people-ratings [data-pc-rating-person]');
 if(rating){pcOpenPeopleScore(rating.dataset.pcRatingPerson,pcProductPeopleRatingContext);return}
 const filter=event.target.closest('[data-pc-metric-chain]');
 if(filter&&pcChain()===null){
  const name=filter.dataset.pcMetricChain;
  const chain=name?chains.indexOf(name):null;
  if(chain===-1||chain===pcPeopleState.chain)return;
  pcPeopleState.chain=chain;
  const section=filter.closest('.pc-personnel');
  pcPaintPeopleMetrics(section.querySelector('#pc-people-metrics'));
  if(section.getBoundingClientRect().top<section.querySelector('.pc-personnel-header').getBoundingClientRect().top)pcScrollToModule('management');
  return;
 }
 const link=event.target.closest('.pc-metric-person-tabs a');
 if(!link||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 const target=document.getElementById(link.hash.slice(1));
 const dock=link.closest('.pc-personnel-header');
 const offset=sectionStickyOffset(dpView.querySelector('.pc-navigation-toolbar'))+dock.offsetHeight+pcMetricAnchorGap;
 event.preventDefault();
 pcSetMetricLocation(link);
 window.scrollTo({top:scrollY+target.getBoundingClientRect().top-offset,behavior:'instant'});
 target.focus({preventScroll:true});
 pcQueueNavigation();
});
dpView.addEventListener('keydown',event=>{
 const tab=event.target.closest('[data-pc-people-view]');
 if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 const tabs=[...tab.parentElement.children].filter(button=>!button.hidden);
 const offset=event.key==='ArrowRight'?1:-1;
 const target=event.key==='Home'?tabs[0]:event.key==='End'?tabs.at(-1):tabs[(tabs.indexOf(tab)+offset+tabs.length)%tabs.length];
 event.preventDefault();target.click();if(target.isConnected)target.focus({preventScroll:true});
});

window.addEventListener('dashboard-role-change',()=>pcPaintPersonnel());
