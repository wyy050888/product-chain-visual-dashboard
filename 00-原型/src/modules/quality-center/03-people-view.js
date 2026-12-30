const qcPeopleState={view:'ratings',group:'all',mode:'quarter',date:''};
const qcRatingState={mode:'month',week:'',month:null,page:1};
const qcPeopleRatingContext={
 department:'quality',
 state:qcRatingState,pager:'qc-people-ratings-pager',afterPaint:qcQueueNavigation,
 scoring:pcProductRatingScoring,monthlyRoster:()=>qcRoster.filter(({name})=>qcBoardRatesPerson(name)),
 weeklyAssessment:{people(week,roster){
  const rows=qcWeeklyAssessment.people(week,roster);
  return rows.filter(person=>qcBoardRatesPerson(person.name));
 }},
 weeks:()=>pcDepartmentWeeklyRows(qcPreviousWeeklyRows(),'quality',qcWeeklyAiReports),defaultWeek:()=>qcRatingWeek,
 peopleForWeek(report){
  if(!report)return [];
  const week=report.monday;
  return qcRoster.filter(person=>qcBoardRatesPerson(person.name)&&(person.name!=='刘炜'||week>=shiftDate(qcRatingWeek,7))).map(person=>qcRatingPerson(person,week)).filter(person=>week===qcDecember.week||report.reports.quality||person.uploaded);
 }
};

function qcMetricRange(state=qcPeopleState){
 if(qcAccess?.systemBoard)return qcLbPeriod(qcPeopleState.mode,qcPeopleState.date);
 const {start,end}=pcPeopleRange(state.mode,state.date);
 return [start,end];
}

function qcMeasureMetricColumns(section){
 if(qcPeopleState.view!=='metrics')return;
 const tables=section.querySelectorAll('[data-qc-metric-panel]:not([hidden]) .qc-metrics-table');
 const updates=Array.from(tables,qcMeasureFrozenColumns).filter(Boolean);
 if(updates.length)return ()=>updates.forEach(update=>update());
}

function qcMeasureFrozenColumns(table){
 if(!table.checkVisibility())return;
 // 自动布局和手动拖宽都会改变冻结列的实际宽度。
 const head=table.tHead.rows[0];
 const personWidth=head.cells[0].getBoundingClientRect().width;
 const chainWidth=head.querySelector('.qc-fixed-chain')?.getBoundingClientRect().width||0;
 const chainOffset=personWidth+'px',frozenWidth=(personWidth+chainWidth)+'px';
 if(table.style.getPropertyValue('--qc-chain-offset')!==chainOffset||table.style.getPropertyValue('--qc-frozen-width')!==frozenWidth){
  return ()=>{
   table.style.setProperty('--qc-chain-offset',chainOffset);
   table.style.setProperty('--qc-frozen-width',frozenWidth);
  };
 }
}

function qcMetricRoleName(key,label){
 return ['pqm','pqe','sqe'].includes(key)?key.toUpperCase():label;
}

function qcRoleHasChain(role,chain){
 const model=qcMetricModels[role];
 return (model.showChain!==false||model.chainSections?.length>0)&&qcIncludesChain('people-metrics',chain,role);
}

function qcOverviewChainFilter(roles,hasChain=qcRoleHasChain){
 if(roles.length<2&&!['pqm','pqe'].includes(roles[0]?.[0]))return '';
 const options=chains.filter(chain=>roles.some(([role])=>hasChain(role,chain)));
 if(!options.length)return '';
 return `<div class="pc-metric-person-toolbar qc-overview-chains" role="group" aria-label="链群" hidden>
  <span>链群</span>${['',...options].map(chain=>
   `<button type="button" data-qc-overview-chain="${esc(chain)}" aria-pressed="${!chain}">${esc(chain||'全部')}</button>`).join('')}</div>`;
}

function qcPaintMetricRole(panel,range,periodKey,refresh,chain,buildBoard=qcMetricBoard,overviewOnly=false,readScores){
 if(!refresh&&panel.dataset.period===periodKey)return;
 const group=panel.dataset.qcMetricPanel,content=panel.querySelector('[data-qc-metric-content]');
 const scrollPositions=Array.from(content.querySelectorAll('.qc-metrics-scroll'),grid=>grid.scrollLeft);
 const taskPerson=refresh?content.querySelector('[data-qc-minutes-person][aria-pressed="true"]')?.dataset.qcMinutesPerson:undefined;
 const supplierQuery=refresh?content.querySelector('.qc-sqe-grades input[type="search"]')?.value:'';
 const fixedHeaders='thead .qc-fixed-person,thead .qc-fixed-chain';
 for(const cell of content.querySelectorAll(fixedHeaders))qcNavigationObserver.unobserve(cell);
 const board=buildBoard(group,range,chain);
 panel.qcSummaryBlocks=board.blocks.filter(b=>b.summary).map(({label,summary,groups})=>({label,summary,groups}));
 const roleName=qcMetricRoleName(group,panel.querySelector('.qc-metric-role-title').textContent);
 if(group==='pqm'){
  const performance=qcPqmPerformance(range);
  panel.qcPerformance=performance;
  board.overviewIntro=performance;
 }
 const overview=qcRoleOverview(group,board.blocks,range,roleName,chain,board.overviewIntro);
 if(overviewOnly){
  content.innerHTML=overview?`<div data-qc-role-cards>${overview}</div>`:'';
  panel.dataset.period=periodKey;
  return;
 }
 const minutes=group==='pqe'?qcPqeMeetingPanel(board.allowed,range,chain):'';
 content.innerHTML=`<div data-qc-role-cards>${overview}${qcRolePeopleCards(group,board.blocks,range,board.personIntro,panel.qcPerformance,readScores?.())}</div>
  ${board.cardsOnly?'':`<div data-qc-role-comparison hidden>${qcMetricTable(board,range)}</div>`}
  <div class="qc-role-extras">${minutes}</div>`;
 for(const cell of content.querySelectorAll(fixedHeaders))qcNavigationObserver.observe(cell,{box:'border-box'});
 if(group==='pqe')qcRenderPqeTasks(content,range,taskPerson);
 if(group==='sqe'){
  qcMountSqeAssessment(content.querySelector('.qc-role-extras'),range[1].slice(0,7),board.allowed.flatMap(([,people])=>people));
  const search=content.querySelector('.qc-sqe-grades input[type="search"]');
  if(search&&supplierQuery){search.value=supplierQuery;search.dispatchEvent(new Event('input'))}
 }
 content.querySelectorAll('.qc-metrics-scroll').forEach((grid,i)=>{grid.scrollLeft=scrollPositions[i]||0});
 panel.dataset.period=periodKey;
}

function qcPositionGroup(tabs){
 return `<div class="qc-position-group"><span>岗位</span>${tabs}</div>`;
}

function qcMetricToolbar(metricRoles,roles,hasChain,grouped){
 const tabs=`<div class="${grouped?'qc-position-tabs':'rp-group-navigation'}" role="tablist" aria-label="岗位">${metricRoles.map(([key,label])=>`<button type="button" role="tab" id="qc-metric-tab-${key}" ${key==='all'?'data-qc-metric-all':`data-qc-metric="${key}"`} aria-controls="qc-metric-${key}">${esc(label)}</button>`).join('')}</div>`;
 const refresh=qcSourceRefreshButton('data-qc-refresh-role','重新读取当前岗位数据源');
 const chains=qcOverviewChainFilter(roles,hasChain);
 const nav='<nav class="pc-metric-person-tabs" aria-label="岗位人员指标导航"></nav>';
 if(!grouped)return `<div class="pc-people-toolbar qc-role-toolbar" hidden>${tabs}${refresh}</div>${chains}
  <div class="pc-metric-person-toolbar qc-role-anchors" hidden>${nav}</div>`;
 return `<div class="pc-people-toolbar qc-role-toolbar qc-filter-bar" hidden>
  ${qcPositionGroup(tabs)}${chains}
  <div class="qc-role-anchors pc-metric-people" hidden><span>人员</span>${nav}</div>
  ${refresh}</div>`;
}

// 部门可替换岗位数据和授权范围，页签、期间、人员导航及评分交互共用。
function qcCreatePeopleSection(setPeriod,refreshRole,profile={}){
 const peopleState=profile.state??qcPeopleState,hasChain=profile.hasChain??qcRoleHasChain;
 const ratingContext=profile.ratingContext??{...qcPeopleRatingContext,state:setPeriod?{mode:'month',week:'',month:null,page:1}:qcRatingState};
 const rating=qcCan('rating'),metrics=qcCan('people-metrics'),hasWeekly=qcCan(qcPeopleWeeklyPermission());
 const metricOrder=['pqm','pqe','sqe','lab','system'];
 const roles=profile.roles??qcPeopleRoles().slice().sort(([a],[b])=>metricOrder.indexOf(a)-metricOrder.indexOf(b));
 const metricRoles=roles.map(([key,label])=>[key,qcMetricRoleName(key,label)]);
 if(metricRoles.length>1)metricRoles.unshift(['all','全部']);
 let metricGroup=metricRoles.some(([key])=>key===peopleState.group)?peopleState.group:roles[0]?.[0];
 let ratingRole='all';
 const today=dashboardSyncDate();
 peopleState.date||=qcAccess?.labBoard&&today>'2026-11-30'?'2026-11-30':today;
 const views=[...(rating?['ratings']:[]),...(metrics?['metrics']:[]),...(hasWeekly?['weekly']:[])];
 if(!views.includes(peopleState.view))peopleState.view=views[0];
 const section=document.createElement('section');section.id='qc-management';section.className='section pc-personnel';section.dataset.moduleSticky='';
 section.innerHTML=`<div class="pc-personnel-header"><div class="sectionhead"><div class="titlegroup"><h2>${moduleNames.management}</h2>
  <div class="pc-people-view-tools"><div class="rp-group-navigation pc-people-tabs" role="tablist" aria-label="${moduleNames.management}">
   ${rating?'<button type="button" role="tab" id="qc-people-tab-ratings" data-qc-people-view="ratings" aria-controls="qc-people-ratings"><span class="ai-logo ai-logo--icon" aria-hidden="true"></span>员工评级</button>':''}
   ${metrics?'<button type="button" role="tab" id="qc-people-tab-metrics" data-qc-people-view="metrics" aria-controls="qc-people-metrics">关键指标大盘</button>':''}
   ${hasWeekly?'<button type="button" role="tab" id="qc-people-tab-weekly" data-qc-people-view="weekly" aria-controls="qc-people-weekly">人员周报</button>':''}
  </div></div></div>${pcRatingPeriodHTML('qc',qcAccess?.labBoard||qcAccess?.systemBoard,ratingContext.department==='research')}
  ${metrics?'<div class="module-header-time" data-qc-period-picker hidden></div>':''}
  ${hasWeekly?`<div class="module-header-time" data-qc-weekly-period hidden>
    <span class="period-segment"><span class="period-mode-current">周</span></span>
    ${dateRangeWeekTrigger('qc-weekly-popover','选择人员周报所在周','data-qc-weekly-week')}</div>`:''}</div>
  ${metrics?qcMetricToolbar(metricRoles,roles,hasChain,!profile.roles):''}
  ${hasWeekly?'<div class="pc-people-toolbar qc-filter-bar" data-qc-weekly-toolbar data-metric-help-disabled hidden></div>':''}</div>
  <div class="pc-people-ratings" id="qc-people-ratings" role="tabpanel" aria-labelledby="qc-people-tab-ratings" hidden></div>
  ${metrics?`<div id="qc-people-metrics" role="tabpanel" aria-labelledby="qc-people-tab-metrics" hidden><div id="qc-metric-all">${roles.map(([key,label])=>`<div id="qc-metric-${key}" data-qc-metric-panel="${key}" aria-labelledby="qc-metric-tab-${key}" hidden>
   <h3 class="qc-metric-role-title" hidden>${esc(label)}</h3><div data-qc-metric-content></div></div>`).join('')}</div></div>`:''}
  ${hasWeekly?'<div id="qc-people-weekly" role="tabpanel" aria-labelledby="qc-people-tab-weekly" data-metric-help-disabled hidden></div>':''}`;
 const minWeek=dashboardYears()[0]+'-01-01';
 if(rating){
  const allowed=new Set(ratingContext.monthlyRoster().map(person=>person.group));
  const options=(profile.positions??qcPositionOptions).filter(([key])=>key==='all'||allowed.has(key));
  ratingContext.filterPerson=person=>ratingRole==='all'||(profile.positionOf?profile.positionOf(person):qcRatingPosition(person.name))===ratingRole;
  section.querySelector('.pc-rating-period').insertAdjacentHTML('afterbegin',`<label class="unified-input-group qc-rating-role"><span class="unified-field-name">岗位</span>
   <select data-qc-rating-role aria-label="岗位">${options.map(([value,label])=>`<option value="${esc(value)}">${esc(label)}</option>`).join('')}</select></label>`);
 }
 pcMountRatingPeriod(section,ratingContext,{setPeriod});
 const controls=section.querySelector('[data-qc-period-picker]');
 const weeklyPeriod=section.querySelector('[data-qc-weekly-period]');
 const weeklyToolbar=section.querySelector('[data-qc-weekly-toolbar]');
 const weekly=hasWeekly?qcMountPeopleWeekly(section,setPeriod,weeklyToolbar):null;
 const metricPanels=section.querySelector('#qc-metric-all');
 const chainFilter=section.querySelector('.qc-overview-chains');
 const selectedChain=profile.roles?{all:''}:{all:'',pqm:'',pqe:''};
 const department=metrics&&!profile.roles&&roles.length>1?document.createElement('div'):null;
 if(department){department.id='qc-department-summary';metricPanels.before(department)}
 if(chainFilter)metricPanels.insertAdjacentHTML('afterend','<div class="empty" data-qc-no-metrics hidden>该链群暂无指标数据</div>');
 const metricToolbar=section.querySelector('.qc-role-toolbar'),anchors=section.querySelector('.qc-role-anchors');
 const paint=(refreshMetrics=false)=>{
  if(refreshMetrics&&metricPanels)for(const panel of metricPanels.children)delete panel.dataset.period;
  const ratings=peopleState.view==='ratings';
  section.querySelector('.pc-rating-period').hidden=!ratings;
  if(controls)controls.hidden=peopleState.view!=='metrics';
  if(metricToolbar)metricToolbar.hidden=peopleState.view!=='metrics';
  if(anchors)anchors.hidden=peopleState.view!=='metrics'||metricGroup==='all';
  if(chainFilter){
   chainFilter.hidden=peopleState.view!=='metrics'||!Object.hasOwn(selectedChain,metricGroup);
   for(const button of chainFilter.querySelectorAll('button')){
    const name=button.dataset.qcOverviewChain;
    button.hidden=!!name&&metricGroup!=='all'&&!hasChain(metricGroup,name);
    button.setAttribute('aria-pressed',String(name===selectedChain[metricGroup]));
   }
  }
  if(weeklyPeriod)weeklyPeriod.hidden=weeklyToolbar.hidden=peopleState.view!=='weekly';
  for(const button of section.querySelectorAll('[data-qc-people-view]')){
   const active=button.dataset.qcPeopleView===peopleState.view;
   pcSetPersonnelTab(button,active);
   section.querySelector('#'+button.getAttribute('aria-controls')).hidden=!active;
  }
  if(ratings){
   if(setPeriod){
    const month=pcPeoplePeriod('month',peopleState.date),state=ratingContext.state;
    if(state.month?.year!==month.year||state.month?.value!==month.value)Object.assign(state,{month,page:1});
   }
   pcPaintPeopleRatings(section,ratingContext);return;
  }
  if(peopleState.view==='weekly'){weekly();return}
  const all=metricGroup==='all';
  const chain=selectedChain[metricGroup]||'';
  metricPanels.setAttribute('role',all?'tabpanel':'presentation');
  if(all)metricPanels.setAttribute('aria-labelledby','qc-metric-tab-all');
  else metricPanels.removeAttribute('aria-labelledby');
  for(const tab of section.querySelectorAll('[data-qc-metric],[data-qc-metric-all]')){
   pcSetPersonnelTab(tab,(tab.dataset.qcMetric??'all')===metricGroup);
  }
  const range=qcMetricRange(peopleState);
  const periodKey=[peopleState.mode,...range].join('/');
  // 各岗位共用一份月评分，保留评级授权，不带入评级页临时选择的岗位。
  let scores;
  const scoreRange=peopleState.mode==='week'?[peopleState.date,peopleState.date]:range;
  const readScores=ratingContext.department==='quality'
   ?()=>scores??=(rating?pcMetricScores(qcPeopleRatingContext,...scoreRange):new Map())
   :null;
  if(!controls.hidden){
   const period=pcPeoplePeriod(peopleState.mode,peopleState.date);
   const key=setPeriod?periodKey:[period.mode,period.year,period.value,today].join('/');
   if(controls.dataset.selection!==key){
    if(setPeriod){
     controls.innerHTML=qcLbDeptTime(peopleState,'qc-system-metric',dashboardSyncDate());
     qcLbDeptBindTime(controls,peopleState,date=>{
      setPeriod(peopleState.mode,date);controls.querySelector('[data-lb-period-trigger],[data-period-month-value]')?.focus({preventScroll:true});
     },dashboardSyncDate,minWeek);
    }else controls.innerHTML=periodControls('people',{period,label:'人员指标',follow:false}).replaceAll('data-time-','data-qc-period-');
    controls.dataset.selection=key;
   }
  }
  for(const panel of metricPanels.children){
   const role=panel.dataset.qcMetricPanel;
   panel.hidden=all?Boolean(chain&&!hasChain(role,chain)):role!==metricGroup;
   panel.setAttribute('role',all?'region':'tabpanel');
   if(panel.hidden)continue;
   const overviewOnly=all&&!!chain;
   qcPaintMetricRole(panel,range,chain?periodKey+'/'+metricGroup+'/'+chain:periodKey,refreshMetrics,chain,profile.buildBoard,overviewOnly,readScores);
   if(overviewOnly){
    panel.hidden=!panel.querySelector('.qc-role-overview');
    continue;
   }
   panel.querySelector('.qc-role-people').hidden=all;
   panel.querySelector('.qc-role-extras').hidden=all;
   if(!anchors.hidden){
    const people=[...panel.querySelectorAll('[data-qc-role-person]')];
    const links=people.map(card=>`<a href="#${card.id}">${esc(card.dataset.qcRolePerson)}</a>`);
    dashboardRenderMarkup(anchors.querySelector('nav'),`<a href="#qc-role-${metricGroup}-summary" aria-current="location">汇总</a>${links.join('')}`);
   }
  }
  if(department){
   department.hidden=!all;
   if(all)department.innerHTML=qcDepartmentSummary(metricPanels,chain);
  }
  if(chainFilter)section.querySelector('[data-qc-no-metrics]').hidden=!chain||!!metricPanels.querySelector('[data-qc-metric-panel]:not([hidden])');
  qcQueueNavigation();
 };
 section.addEventListener('click',event=>{
  const option=event.target.closest('[data-qc-overview-chain]');
  if(option){
   if(option.getAttribute('aria-pressed')==='true')return;
   selectedChain[metricGroup]=option.dataset.qcOverviewChain;
   paint();
   qcGoToModule(qualityEntryView,'management');
   return;
  }
  const launch=event.target.closest('[data-qc-pqm-sales]');
  if(launch){
   const [start,end]=qcMetricRange(peopleState);
   const owner=launch.closest('[data-qc-role-person]')?.dataset.qcRolePerson;
   const scope={displayName:owner||(launch.closest('#qc-department-summary')?'部门':'岗位'),chains:launch.dataset.qcPqmSales.split('|')};
   pcOpenLaunchDetail('salesSuccess',launch.dataset.type||'all',scope,null,pcPeoplePeriod(peopleState.mode,peopleState.date),{start,end});
   return;
  }
  const detail=event.target.closest('[data-qc-quality-detail]');
  if(detail){
   if(detail.dataset.qcQualityDetail==='closure')qcOpenCorrectionList(detail.dataset);
   else qcOpenQualityDetail(detail.dataset,qcMetricRange());
   return;
  }
  const anchor=event.target.closest('.qc-role-anchors a');
  if(anchor){
   if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   const target=document.getElementById(anchor.hash.slice(1));
   const dock=anchors.closest('.pc-personnel-header');
   const toolbar=qualityEntryView.querySelector('.qc-navigation-toolbar');
   event.preventDefault();
   pcSetMetricLocation(anchor);
   window.scrollTo({top:scrollY+target.getBoundingClientRect().top-sectionStickyOffset(toolbar)-dock.offsetHeight-12,behavior:'instant'});
   target.focus({preventScroll:true});qcQueueNavigation();return;
  }
  const chain=event.target.closest('[data-qc-card-chain]');
  if(chain){
   const card=chain.closest('[data-qc-role-person]');
   for(const button of card.querySelectorAll('[data-qc-card-chain]'))button.setAttribute('aria-pressed',String(button===chain));
   for(const panel of card.querySelectorAll('[data-qc-card-chain-panel]'))panel.hidden=panel.dataset.qcCardChainPanel!==chain.dataset.qcCardChain;
   return;
  }
  if(event.target.closest('[data-qc-refresh-role]')&&peopleState.view==='metrics'){
   for(const [role] of roles)if(metricGroup==='all'||role===metricGroup)refreshRole?.(role);
   paint(true);
   toast('已刷新当前岗位数据源');
   return;
  }
  const tab=event.target.closest('[data-qc-people-view],[data-qc-metric],[data-qc-metric-all]');
  const person=event.target.closest('[data-pc-rating-person]');
  if(tab){
   if(tab.dataset.qcPeopleView)peopleState.view=tab.dataset.qcPeopleView;
   else{
    metricGroup=tab.dataset.qcMetric??'all';
    if(roles.length>1)peopleState.group=metricGroup;
   }
   paint();
   if(!tab.dataset.qcPeopleView)qcGoToModule(qualityEntryView,'management');
  }else if(person)pcOpenPeopleScore(person.dataset.pcRatingPerson,ratingContext);
  const sharedMode=event.target.closest('[data-lb-mode]')?.dataset.lbMode;
  if(setPeriod&&sharedMode){
   setPeriod(sharedMode);controls.querySelector('[data-lb-mode="'+sharedMode+'"]').focus({preventScroll:true});
  }
  const mode=event.target.closest('[data-qc-period-mode]')?.dataset.qcPeriodMode;
  if(mode&&mode!==peopleState.mode){
   peopleState.mode=mode;paint();
   section.querySelector('[data-qc-period-mode="'+mode+'"]').focus({preventScroll:true});
  }
  const ledger=event.target.closest('[data-qc-ledger-person]');
  const minutes=event.target.closest('[data-qc-minutes-person]');
  if(minutes)qcRenderPqeTasks(minutes.closest('#qc-metric-pqe'),qcMetricRange(),minutes.dataset.qcMinutesPerson);
  if(ledger)qcCorrectionLedgerToast(qcMetricRange(),ledger.dataset);
 });
 section.addEventListener('change',event=>{
  const field=event.target;
  if(field.matches('[data-qc-rating-role]')){
   ratingRole=field.value;
   ratingContext.state.page=1;
   paint();
   return;
  }
  if(!field.matches('[data-qc-period-year],[data-qc-period-value]'))return;
  const period=pcPeoplePeriod(peopleState.mode,peopleState.date);
  const key=field.hasAttribute('data-qc-period-year')?'year':'value';
  period[key]=Number(field.value);
  peopleState.date=bounds(normalizePeriod(period)).cutoff;
  paint();section.querySelector('[data-qc-period-'+key+']').focus({preventScroll:true});
 });
 section.addEventListener('keydown',qcTabKeys);
 return {section,paint};
}
