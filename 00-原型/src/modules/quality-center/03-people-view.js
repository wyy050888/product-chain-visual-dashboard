const qcPeopleState={view:'ratings',group:'pqm',mode:'month',date:''};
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

function qcMetricRange(){
 if(qcAccess?.systemBoard)return qcLbPeriod(qcPeopleState.mode,qcPeopleState.date);
 const {start,end}=pcPeopleRange(qcPeopleState.mode,qcPeopleState.date);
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

function qcPaintMetricRole(panel,range,periodKey,refresh){
 if(!refresh&&panel.dataset.period===periodKey)return;
 const group=panel.dataset.qcMetricPanel,content=panel.querySelector('[data-qc-metric-content]');
 const scrollPositions=Array.from(content.querySelectorAll('.qc-metrics-scroll'),grid=>grid.scrollLeft);
 const taskPerson=refresh?content.querySelector('[data-qc-minutes-person][aria-pressed="true"]')?.dataset.qcMinutesPerson:undefined;
 const supplierQuery=refresh?content.querySelector('.qc-sqe-grades input[type="search"]')?.value:'';
 const fixedHeaders='thead .qc-fixed-person,thead .qc-fixed-chain';
 for(const cell of content.querySelectorAll(fixedHeaders))qcNavigationObserver.unobserve(cell);
 content.innerHTML=qcMetricTable(group,range);
 for(const cell of content.querySelectorAll(fixedHeaders))qcNavigationObserver.observe(cell,{box:'border-box'});
 if(group==='pqe')qcRenderPqeTasks(content,range,taskPerson);
 if(group==='sqe'){
  qcMountSqeAssessment(content,range[1].slice(0,7),qcMetricRoster(group).flatMap(([,people])=>people));
  const search=content.querySelector('.qc-sqe-grades input[type="search"]');
  if(search&&supplierQuery){search.value=supplierQuery;search.dispatchEvent(new Event('input'))}
 }
 content.querySelectorAll('.qc-metrics-scroll').forEach((grid,i)=>{grid.scrollLeft=scrollPositions[i]||0});
 panel.dataset.period=periodKey;
}

function qcCreatePeopleSection(setPeriod,refreshRole){
 const rating=qcCan('rating'),metrics=qcCan('people-metrics'),hasWeekly=qcCan(qcPeopleWeeklyPermission());
 const roles=qcPeopleRoles();
 const metricRoles=roles.length>1?[['all','全部'],...roles]:roles;
 let metricGroup=metricRoles.some(([key])=>key===qcPeopleState.group)?qcPeopleState.group:roles[0]?.[0];
 let ratingRole='all';
 const today=dashboardSyncDate();
 qcPeopleState.date||=today<'2026-11-30'?today:'2026-11-30';
 const views=[...(rating?['ratings']:[]),...(metrics?['metrics']:[]),...(hasWeekly?['weekly']:[])];
 if(!views.includes(qcPeopleState.view))qcPeopleState.view=views[0];
 const section=document.createElement('section');section.id='qc-management';section.className='section pc-personnel';section.dataset.moduleSticky='';
 section.innerHTML=`<div class="sectionhead"><div class="titlegroup"><h2>${moduleNames.management}</h2>
  <div class="pc-people-view-tools"><div class="rp-group-navigation pc-people-tabs" role="tablist" aria-label="${moduleNames.management}">
   ${rating?'<button type="button" role="tab" id="qc-people-tab-ratings" data-qc-people-view="ratings" aria-controls="qc-people-ratings"><span class="ai-logo ai-logo--icon" aria-hidden="true"></span>人员评分</button>':''}
   ${metrics?'<button type="button" role="tab" id="qc-people-tab-metrics" data-qc-people-view="metrics" aria-controls="qc-people-metrics">关键指标大盘</button>':''}
   ${hasWeekly?'<button type="button" role="tab" id="qc-people-tab-weekly" data-qc-people-view="weekly" aria-controls="qc-people-weekly">人员周报</button>':''}
  </div></div></div>${pcRatingPeriodHTML('qc',qcAccess?.labBoard||qcAccess?.systemBoard)}
  ${metrics?'<div class="module-header-time" data-qc-period-picker hidden></div>':''}
  ${hasWeekly?`<div class="module-header-time" data-qc-weekly-period hidden>
    <span class="period-segment"><span class="period-mode-current">周</span></span>
    ${dateRangeWeekTrigger('qc-weekly-popover','选择人员周报所在周','data-qc-weekly-week')}</div>`:''}</div>
  <div class="pc-people-ratings" id="qc-people-ratings" role="tabpanel" aria-labelledby="qc-people-tab-ratings" hidden></div>
  ${metrics?`<div id="qc-people-metrics" role="tabpanel" aria-labelledby="qc-people-tab-metrics" hidden><div class="pc-people-toolbar">
   <div class="rp-group-navigation" role="tablist" aria-label="岗位">${metricRoles.map(([key,label])=>`<button type="button" role="tab" id="qc-metric-tab-${key}" ${key==='all'?'data-qc-metric-all':`data-qc-metric="${key}"`} aria-controls="qc-metric-${key}">${esc(label)}</button>`).join('')}</div>
   ${qcSourceRefreshButton('data-qc-refresh-role','重新读取当前岗位数据源')}
  </div><div id="qc-metric-all">${roles.map(([key,label])=>`<div id="qc-metric-${key}" data-qc-metric-panel="${key}" aria-labelledby="qc-metric-tab-${key}" hidden>
   <h3 class="qc-metric-role-title" hidden>${esc(label)}</h3><div data-qc-metric-content></div></div>`).join('')}</div></div>`:''}
  ${hasWeekly?'<div id="qc-people-weekly" role="tabpanel" aria-labelledby="qc-people-tab-weekly" data-metric-help-disabled hidden></div>':''}`;
 const minWeek=dashboardYears()[0]+'-01-01';
 const ratingContext={...qcPeopleRatingContext,state:setPeriod?{mode:'month',week:'',month:null,page:1}:qcRatingState};
 if(rating){
  const allowed=new Set(qcRoster.filter(({name})=>qcBoardRatesPerson(name)).map(({group})=>group));
  const options=qcPositionOptions.filter(([key])=>key==='all'||allowed.has(key));
  ratingContext.filterPerson=({name})=>ratingRole==='all'||qcRatingPosition(name)===ratingRole;
  section.querySelector('.pc-rating-period').insertAdjacentHTML('afterbegin',`<label class="unified-input-group qc-rating-role"><span class="unified-field-name">岗位</span>
   <select data-qc-rating-role aria-label="岗位">${options.map(([value,label])=>`<option value="${esc(value)}">${esc(label)}</option>`).join('')}</select></label>`);
 }
 pcMountRatingPeriod(section,ratingContext,{setPeriod});
 const controls=section.querySelector('[data-qc-period-picker]');
 const weeklyPeriod=section.querySelector('[data-qc-weekly-period]');
 const weekly=hasWeekly?qcMountPeopleWeekly(section,setPeriod):null;
 const metricPanels=section.querySelector('#qc-metric-all');
 const paint=(refreshMetrics=false)=>{
  const ratings=qcPeopleState.view==='ratings';
  section.querySelector('.pc-rating-period').hidden=!ratings;
  if(controls)controls.hidden=qcPeopleState.view!=='metrics';
  if(weeklyPeriod)weeklyPeriod.hidden=qcPeopleState.view!=='weekly';
  for(const button of section.querySelectorAll('[data-qc-people-view]')){
   const active=button.dataset.qcPeopleView===qcPeopleState.view;
   pcSetPersonnelTab(button,active);
   section.querySelector('#'+button.getAttribute('aria-controls')).hidden=!active;
  }
  if(ratings){
   if(setPeriod){
    const month=pcPeoplePeriod('month',qcPeopleState.date),state=ratingContext.state;
    if(state.month?.year!==month.year||state.month?.value!==month.value)Object.assign(state,{month,page:1});
   }
   pcPaintPeopleRatings(section,ratingContext);return;
  }
  if(qcPeopleState.view==='weekly'){weekly();return}
  const all=metricGroup==='all';
  metricPanels.setAttribute('role',all?'tabpanel':'presentation');
  if(all)metricPanels.setAttribute('aria-labelledby','qc-metric-tab-all');
  else metricPanels.removeAttribute('aria-labelledby');
  for(const tab of section.querySelectorAll('[data-qc-metric],[data-qc-metric-all]')){
   pcSetPersonnelTab(tab,(tab.dataset.qcMetric??'all')===metricGroup);
  }
  const range=qcMetricRange();
  const periodKey=[qcPeopleState.mode,...range].join('/');
  if(!controls.hidden){
   const period=pcPeoplePeriod(qcPeopleState.mode,qcPeopleState.date);
   const key=setPeriod?periodKey:[period.mode,period.year,period.value,today].join('/');
   if(controls.dataset.selection!==key){
    if(setPeriod){
     controls.innerHTML=qcLbDeptTime(qcPeopleState,'qc-system-metric',dashboardSyncDate());
     qcLbDeptBindTime(controls,qcPeopleState,date=>{
      setPeriod(qcPeopleState.mode,date);controls.querySelector('[data-lb-period-trigger],[data-period-month-value]')?.focus({preventScroll:true});
     },dashboardSyncDate,minWeek);
    }else controls.innerHTML=periodControls('people',{period,label:'人员指标',follow:false}).replaceAll('data-time-','data-qc-period-');
    controls.dataset.selection=key;
   }
  }
  for(const panel of metricPanels.children){
   panel.hidden=!all&&panel.dataset.qcMetricPanel!==metricGroup;
   panel.setAttribute('role',all?'region':'tabpanel');
   panel.firstElementChild.hidden=!all;
   if(!panel.hidden)qcPaintMetricRole(panel,range,periodKey,refreshMetrics);
  }
  qcQueueNavigation();
 };
 section.addEventListener('click',event=>{
  if(event.target.closest('[data-qc-refresh-role]')&&qcPeopleState.view==='metrics'){
   for(const [role] of roles)if(metricGroup==='all'||role===metricGroup)refreshRole(role);
   paint(true);
   toast('已刷新当前岗位数据源');
   return;
  }
  const tab=event.target.closest('[data-qc-people-view],[data-qc-metric],[data-qc-metric-all]');
  const person=event.target.closest('[data-pc-rating-person]');
  if(tab){
   if(tab.dataset.qcPeopleView)qcPeopleState.view=tab.dataset.qcPeopleView;
   else{
    metricGroup=tab.dataset.qcMetric??'all';
    if(roles.length>1)qcPeopleState.group=metricGroup;
   }
   paint();
  }else if(person)pcOpenPeopleScore(person.dataset.pcRatingPerson,ratingContext);
  const sharedMode=event.target.closest('[data-lb-mode]')?.dataset.lbMode;
  if(setPeriod&&sharedMode){
   setPeriod(sharedMode);controls.querySelector('[data-lb-mode="'+sharedMode+'"]').focus({preventScroll:true});
  }
  const mode=event.target.closest('[data-qc-period-mode]')?.dataset.qcPeriodMode;
  if(mode&&mode!==qcPeopleState.mode){
   qcPeopleState.mode=mode;paint();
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
  const period=pcPeoplePeriod(qcPeopleState.mode,qcPeopleState.date);
  const key=field.hasAttribute('data-qc-period-year')?'year':'value';
  period[key]=Number(field.value);
  qcPeopleState.date=bounds(normalizePeriod(period)).cutoff;
  paint();section.querySelector('[data-qc-period-'+key+']').focus({preventScroll:true});
 });
 section.addEventListener('keydown',qcTabKeys);
 return {section,paint};
}
