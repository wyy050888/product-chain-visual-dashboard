const qcPeopleState={view:'ratings',group:'pqm',mode:'month',date:''};
const qcRatingState={mode:'week',week:'',month:null,page:1};
const qcPeopleRatingContext={
 department:'quality',
 state:qcRatingState,pager:'qc-people-ratings-pager',afterPaint:qcQueueNavigation,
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
 const tables=section.querySelectorAll('#qc-metric-'+qcPeopleState.group+' .qc-metrics-table');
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

function qcCreatePeopleSection(setPeriod,refreshRole){
 const rating=qcCan('rating'),metrics=qcCan('people-metrics');
 const roles=qcPeopleRoles();
 if(!roles.some(([key])=>key===qcPeopleState.group))qcPeopleState.group=roles[0][0];
 const today=dashboardSyncDate();
 qcPeopleState.date||=today<'2026-11-30'?today:'2026-11-30';
 if(qcPeopleState.view==='ratings'&&!rating)qcPeopleState.view='metrics';
 if(qcPeopleState.view!=='ratings'&&!metrics)qcPeopleState.view='ratings';
 const section=document.createElement('section');section.id='qc-management';section.className='section pc-personnel';section.dataset.moduleSticky='';
 section.innerHTML=`<div class="sectionhead"><div class="titlegroup"><h2>人员管理</h2>
  <div class="pc-people-view-tools"><div class="rp-group-navigation pc-people-tabs" role="tablist" aria-label="人员管理">
   ${rating?'<button type="button" role="tab" id="qc-people-tab-ratings" data-qc-people-view="ratings" aria-controls="qc-people-ratings"><span class="ai-logo ai-logo--icon" aria-hidden="true"></span>人员评分</button>':''}
   ${metrics?'<button type="button" role="tab" id="qc-people-tab-metrics" data-qc-people-view="metrics" aria-controls="qc-people-metrics">人员指标大盘</button>':''}
   ${metrics?'<button type="button" role="tab" id="qc-people-tab-weekly" data-qc-people-view="weekly" aria-controls="qc-people-weekly">人员周报</button>':''}
  </div></div></div>${pcRatingPeriodHTML('qc',qcAccess?.labBoard||qcAccess?.systemBoard)}
  ${metrics?`<div class="module-header-time" data-qc-period-picker hidden></div>
   <div class="module-header-time" data-qc-weekly-period hidden>
    <span class="period-segment"><span class="period-mode-current">周</span></span>
    ${dateRangeWeekTrigger('qc-weekly-popover','选择人员周报所在周','data-qc-weekly-week')}</div>`:''}</div>
  <div class="pc-people-ratings" id="qc-people-ratings" role="tabpanel" aria-labelledby="qc-people-tab-ratings" hidden></div>
  ${metrics?`<div id="qc-people-metrics" role="tabpanel" aria-labelledby="qc-people-tab-metrics" hidden><div class="pc-people-toolbar">
   <div class="rp-group-navigation" role="tablist" aria-label="岗位指标">${roles.map(([key,label])=>`<button type="button" role="tab" id="qc-metric-tab-${key}" data-qc-metric="${key}" aria-controls="qc-metric-${key}">${esc(label)}</button>`).join('')}</div>
   ${qcSourceRefreshButton('data-qc-refresh-role','重新读取当前岗位数据源')}
  </div>${roles.map(([key])=>`<div id="qc-metric-${key}" role="tabpanel" aria-labelledby="qc-metric-tab-${key}" hidden></div>`).join('')}</div>
  <div id="qc-people-weekly" role="tabpanel" aria-labelledby="qc-people-tab-weekly" data-metric-help-disabled hidden></div>`:''}`;
 const minWeek=dashboardYears()[0]+'-01-01';
 const ratingContext=setPeriod?{...qcPeopleRatingContext,state:{mode:'week',week:'',month:null,page:1}}:qcPeopleRatingContext;
 pcMountRatingPeriod(section,ratingContext,setPeriod?{setPeriod,minWeek}:undefined);
 const controls=section.querySelector('[data-qc-period-picker]');
 const weeklyPeriod=section.querySelector('[data-qc-weekly-period]');
 const weekly=metrics?qcMountPeopleWeekly(section,setPeriod):null;
 const paint=(refreshMetrics=false)=>{
  const ratings=qcPeopleState.view==='ratings';
  section.querySelector('.pc-rating-period').hidden=!ratings;
  if(controls)controls.hidden=qcPeopleState.view!=='metrics';
  if(weeklyPeriod)weeklyPeriod.hidden=qcPeopleState.view!=='weekly';
  for(const button of section.querySelectorAll('[data-qc-people-view],[data-qc-metric]')){
   const active=button.dataset.qcPeopleView===qcPeopleState.view||button.dataset.qcMetric===qcPeopleState.group;
   pcSetPersonnelTab(button,active);
   section.querySelector('#'+button.getAttribute('aria-controls')).hidden=!active;
  }
  if(ratings){
   if(setPeriod){
    const {mode,date}=qcPeopleState,week=dateRangeWeek(date).start,month=pcPeoplePeriod('month',date),state=ratingContext.state;
    if(state.mode!==mode||state.week!==week||state.month?.year!==month.year||state.month?.value!==month.value){
     Object.assign(state,{mode,week,month,page:1});
    }
   }
   pcPaintPeopleRatings(section,ratingContext);return;
  }
  if(qcPeopleState.view==='weekly'){weekly();return}
  const group=qcPeopleState.group,panel=section.querySelector('#qc-metric-'+group);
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
  if(refreshMetrics||panel.dataset.period!==periodKey){
   const scrollPositions=Array.from(panel.querySelectorAll('.qc-metrics-scroll'),grid=>grid.scrollLeft);
   const taskPerson=refreshMetrics?panel.querySelector('[data-qc-minutes-person][aria-pressed="true"]')?.dataset.qcMinutesPerson:undefined;
   const supplierQuery=refreshMetrics?panel.querySelector('.qc-sqe-grades input[type="search"]')?.value:'';
   const fixedHeaders='thead .qc-fixed-person,thead .qc-fixed-chain';
   for(const cell of panel.querySelectorAll(fixedHeaders))qcNavigationObserver.unobserve(cell);
   panel.innerHTML=qcMetricTable(group,range);
   for(const cell of panel.querySelectorAll(fixedHeaders))qcNavigationObserver.observe(cell,{box:'border-box'});
   if(group==='pqe')qcRenderPqeTasks(panel,range,taskPerson);
   if(group==='sqe'){
    qcMountSqeAssessment(panel,range[1].slice(0,7),qcMetricRoster(group).flatMap(([,people])=>people));
    const search=panel.querySelector('.qc-sqe-grades input[type="search"]');
    if(search&&supplierQuery){search.value=supplierQuery;search.dispatchEvent(new Event('input'))}
   }
   panel.querySelectorAll('.qc-metrics-scroll').forEach((grid,i)=>{grid.scrollLeft=scrollPositions[i]||0});
   panel.dataset.period=periodKey;
  }
  qcQueueNavigation();
 };
 section.addEventListener('click',event=>{
  if(event.target.closest('[data-qc-refresh-role]')&&qcPeopleState.view==='metrics'){
   refreshRole(qcPeopleState.group);
   paint(true);
   toast('已刷新当前岗位数据源');
   return;
  }
  const tab=event.target.closest('[data-qc-people-view],[data-qc-metric]');
  const person=event.target.closest('[data-pc-rating-person]');
  if(tab){
   if(tab.dataset.qcPeopleView)qcPeopleState.view=tab.dataset.qcPeopleView;
   else qcPeopleState.group=tab.dataset.qcMetric;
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
