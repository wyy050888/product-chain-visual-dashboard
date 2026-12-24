const pcScoreTones={绿灯:'green',黄灯:'orange',红灯:'red'};
let pcRatingPreviewObserver=null,pcRatingPreviewHost=null;

function pcScoreValue(score,bands){
 if(score===null)return '—';
 const grade=bands?.find(band=>score>=band.min);
 const label=grade?.label||pcPeopleScoreLight(score),tone=grade?.tone||pcScoreTones[label];
 return `<b class="${tone}" data-pc-score-value aria-label="${score} 分，${label}">${bands?fmt(score,1):score}</b>${grade?`<small class="pc-rating-grade">${label}</small>`:''}`;
}
function pcWeeklyLines(entries=[]){
 return entries.length?`<ol class="pc-weekly-lines">${entries.map(item=>`<li>${esc(item.text)}</li>`).join('')}</ol>`:'—';
}
function pcWeeklyDeviations(entries=[]){
 const kinds=new Map(gdTabs.resource);
 const unclassified=entries.filter(item=>!kinds.has(item.kind));
 const groups=Array.from(kinds,([kind,label])=>{
  const items=entries.filter(item=>item.kind===kind);
  return items.length?`<div class="pc-weekly-deviation"><strong>【${esc(label)}】</strong>${pcWeeklyLines(items)}</div>`:'';
 }).join('');
 return groups+(unclassified.length?pcWeeklyLines(unclassified):'')||'—';
}
function pcRatingDistribution(lights,bands){
 return (bands||Object.keys(lights).map(label=>({label,tone:pcScoreTones[label]})))
  .map(({label,tone})=>`<span class="${tone}">${label} ${lights[label]} 人</span>`).join('');
}
function pcRatingSummaryCards(people,deviationPeople,bands){
 const {average,rated,reported,lights,deviations,deviationStats}=pcPeopleRatingSummary(people,deviationPeople,bands);
 const card=(title,value,stats)=>`<article>
  <h3>${title}</h3>
  <div class="pc-rating-card-value">${value}</div>
  <div class="pc-rating-card-meta">${stats}</div>
 </article>`;
 const distribution=pcRatingDistribution(lights,bands);
 const deviationBreakdown=deviationStats.map(([label,count])=>`<span>${esc(label)} ${count}</span>`).join('');
 const daily=people.map(person=>person.daily);
 const counts=daily.length&&daily.every(Boolean)?Object.fromEntries(['submitted','expected','missing','late'].map(key=>[key,daily.reduce((sum,row)=>sum+row[key],0)])):null;
 return `<div class="pc-rating-summary" role="group" aria-label="人员评分概览">
  ${card('本月评分',average===null?'<strong>—</strong>':`<strong>${fmt(average,1)}</strong><span>分</span>`,
   `<span>已评分 ${rated} / ${reported} 人</span>${distribution}`)}
  ${card('日报提交',counts?`<span>已交</span><strong>${fmt(counts.submitted)}</strong><span>应交</span><strong>${fmt(counts.expected)}</strong>`:'<strong>—</strong>',
   counts?`<span>迟交 ${fmt(counts.late)}</span><span>未交 ${fmt(counts.missing)}</span>`:'当前月份暂无日报提交记录')}
  ${card('月工作偏差',`<strong>${reported?deviations:'—'}</strong>`,reported?deviationBreakdown:'当前月份暂无可核对的工作偏差记录')}
 </div>`;
}
function pcRatingPeriodHTML(prefix,monthFields=false,showKpi=true){
 const monthId=prefix+'-rating-month-popover';
 const monthControl=monthFields?'<div class="period-picker" data-pc-rating-month data-pc-rating-month-fields></div>':
  `${dateRangeWeekTrigger(monthId,'选择人员评分所在月','data-pc-rating-month')}
   <div id="${monthId}" class="nsp-period-panel ui-natural-period" popover="auto" role="dialog" aria-label="选择人员评分所在月"></div>`;
 return `<div class="module-header-time pc-rating-period" data-pc-rating-period="month">
  ${showKpi?`<span class="pc-kpi-entry"><button type="button" class="btn small" data-quarter-kpi>导入绩效</button>${ppHelp('导入绩效','用户评定工作内容和绩效指标的匹配程度')}</span>`:''}
  ${monthControl}
 </div>`;
}

function pcMeasureRatingViewport(section,workspace,top){
 const controls=section?.querySelector('.pc-rating-period');
 const bounds=controls&&!controls.hidden?controls.getBoundingClientRect():null;
 const active=Boolean(bounds?.height&&bounds.bottom>top&&bounds.top<innerHeight);
 if(workspace.classList.contains('pc-rating-in-view')===active)return;
 if(!active)return ()=>workspace.classList.remove('pc-rating-in-view');
 const sizes=dashboardOffscreenSizes([...workspace.children].filter(node=>node!==section&&node.matches('.section')));
 return ()=>{
  // 保留屏外模块高度供导航定位，模块接近视口时由浏览器恢复渲染。
  for(const {node,contentHeight} of sizes){
   node.style.setProperty('--pc-rating-intrinsic-height',contentHeight+'px');
   node.classList.add('pc-rating-deferred');
  }
  workspace.classList.add('pc-rating-in-view');
 };
}

function pcMountRatingPeriod(section,context,{setPeriod}={}){
 const {state,afterPaint}=context,controls=section.querySelector('.pc-rating-period');
 const refresh=()=>{
  state.page=1;
  pcPaintPeopleRatings(section,context);
  afterPaint?.();
 };
 const importKpi=controls.querySelector('[data-quarter-kpi]');
 if(importKpi){
  importKpi.onclick=()=>pcOpenKpiUpload(context,refresh);
  pcKpiRestore(context.department).then(count=>{
   if(count&&section.isConnected&&!controls.hidden)pcPaintPeopleRatings(section,context);
  });
 }
 const monthTrigger=controls.querySelector('[data-pc-rating-month]');
 const changeMonth=(date,selection)=>{
  if(setPeriod){setPeriod('month',date);return}
  if(state.month?.year===selection.year&&state.month.value===selection.value)return;
  state.month=selection;refresh();
 };
 if(monthTrigger.hasAttribute('data-pc-rating-month-fields')){
  bindPeriodMonthFields(monthTrigger,()=>pcRatingMonth(state),(date,selection)=>{
   changeMonth(date,selection);monthTrigger.querySelector('[data-period-month-value]')?.focus({preventScroll:true});
  });
  return;
 }
 uiBindNaturalPeriod({trigger:monthTrigger,panel:controls.querySelector('.ui-natural-period'),modes:['month'],
  getSelection:()=>pcRatingMonth(state),getMaxDate:dashboardSyncDate,
  onApply:(selection,range)=>changeMonth(range.start,selection)
 });
}

const pcRatingNarrativeFields=[
  ['整改建议','advice',pcWeeklyLines],
  ['月重点工作','work',pcWeeklyLines],
  ['下月计划','plans',pcWeeklyLines],
  ['月工作偏差','deviations',pcWeeklyDeviations]
];
function pcRatingPersonKey(person,context){return String(context.scoring&&person.personId||person.name)}
function pcPaintPeopleRatings(section,context){
 const {state,pager,scoring}=context,{month,people,deviationPeople}=pcPeopleRatingData(context);
 state.month=month;
 const host=section.querySelector('.pc-people-ratings');
 const narrative=pcRatingNarrativeFields;
 const optionalColumns=narrative.map(([title,key])=>[key,title]);
 const configId=pager+'-columns';
 const heading=['姓名/岗位','人员评分',...narrative.map(([title])=>title),pcRatingConfigButton(configId)];
 const unscored=Number.MAX_SAFE_INTEGER;
 people.sort((first,second)=>(first.score??unscored)-(second.score??unscored));
 const page=pcPersonnelPage(people,state.page,pager);
 state.page=page.current;
 const rows=page.rows.map(person=>[
  `${esc(person.name)}<small>${esc(person.role)}</small>`,pcScoreValue(person.score,scoring?.bands),
  ...narrative.map(([title,key,render])=>gdCellPreview(render(person[key]),title)),
  `<button type="button" class="link" data-pc-rating-person="${esc(pcRatingPersonKey(person,context))}">查看明细</button>`
 ]);
 const markup=`${pcRatingSummaryCards(people,deviationPeople,scoring?.bands)}<div class="pc-data-scroll" tabindex="0" role="region" aria-label="人员评分">${table(heading,rows,'pc-data-table pc-rating-table')}</div>${pcRatingConfigPanel(configId,optionalColumns)}${page.pager}`;
 const changed=dashboardRenderMarkup(host,markup);
 if(changed){
  pcBindRatingColumns(host,context);
  pcBindPersonnelPager(host,pager,next=>{
   state.page=next;
   pcPaintPeopleRatings(section,context);
  });
  host.querySelector('thead th:nth-child(2)').setAttribute('aria-sort','ascending');
 }
 if(changed||pcRatingPreviewHost!==host){
  pcRatingPreviewObserver?.disconnect();
  pcRatingPreviewHost=host;
  pcRatingPreviewObserver=gdObserveTaskPreviews(host,[...host.querySelectorAll('.gd-task-preview')]);
 }
 const controls=section.querySelector('.pc-rating-period');
 const monthControl=controls.querySelector('[data-pc-rating-month]'),monthText=uiNaturalPeriodLabel(month);
 if(monthControl.hasAttribute('data-pc-rating-month-fields')){
  dashboardRenderMarkup(monthControl,periodSelectFields(month,'人员评分','data-period-month'));
 }else if(monthControl.firstElementChild.textContent!==monthText)monthControl.firstElementChild.textContent=monthText;
}
function pcOpenPeopleScore(personKey,context){
 const {label,range,people}=pcPeopleRatingData(context);
 const person=people.find(row=>pcRatingPersonKey(row,context)===personKey);
 if(person)pcOpenPeopleScoreDetail(person,{label,range});
}
