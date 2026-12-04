function pcRatingPartHTML(part,i){
 const value=part.points===null?'—':part.points+'/'+[20,40,40][i];
 return value+(part.note?'<br><small class="qc-score-deduction">'+esc(part.note)+'</small>':'');
}
const pcScoreTones={绿灯:'green',黄灯:'orange',红灯:'red'};
let pcRatingPreviewObserver=null,pcRatingPreviewHost=null;

function pcScoreValue(score,display=fmt(score,1)){
 const light=pcPeopleScoreLight(score);
 if(!light)return '—';
 return `<b class="${pcScoreTones[light]}" data-pc-score-value aria-label="${display} 分，${light}">${display}</b>`;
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
function pcRatingSummaryCards(people,daily,monthly,deviationPeople){
 const {average,rated,reported,lights,deviations,deviationStats}=pcPeopleRatingSummary(people,deviationPeople);
 const card=(title,value,unit='',stats='')=>`<article class="gd-card">
  <div class="gd-card-head"><h3>${title}</h3></div>
  <div class="gd-card-number">${value}${unit?`<span>${unit}</span>`:''}</div>
  ${stats?`<div class="gd-card-stats">${stats}</div>`:''}</article>`;
 const distribution=Object.entries(lights).map(([label,count])=>`<span class="${pcScoreTones[label]}">${label}<b>${count} 人</b></span>`).join('');
 const deviationBreakdown=deviationStats.map(([label,count])=>`<span>${esc(label)}<b>${count}</b></span>`).join('');
 const demo=!daily?.counts&&Boolean(daily?.demoCounts);
 const counts=daily?.counts??daily?.demoCounts;
 const dailyCount=key=>counts?fmt(counts[key]):'—';
 return `<div class="gd-workspace pc-rating-summary" role="group" aria-label="人员评分概览">
  ${card(monthly?'本月评分':'本周评分',average===null?'—':fmt(average,1),average===null?'':'分',reported?`<span>已评分<b>${rated} / ${reported} 人</b></span>${distribution}`:'')}
  <article class="gd-card pc-daily-report-card"${demo?' title="用于演示，数值为虚构"':''}>
   <div class="gd-card-head"><h3>日报提交</h3></div>
   <div class="gd-card-number"><div class="pc-daily-report-pair"><span class="pc-daily-report-label">已交</span> ${dailyCount('submitted')}</div> <div class="pc-daily-report-pair"><span class="pc-daily-report-label">应交</span> ${dailyCount('expected')}</div></div>
   <div class="gd-card-stats"><span>未交<b>${dailyCount('missing')}</b></span><span>未按时交<b>${dailyCount('late')}</b></span></div>
  </article>
  ${card(monthly?'月工作偏差':'周工作偏差',reported?deviations:'—','',reported?deviationBreakdown:'')}
 </div>`;
}
const pcPeopleRatingContext={
 department:'product',
 ledger:week=>pcDailyReportWeeks[week]?.ledger,
 state:pcPeopleRatingState,pager:'pc-people-ratings-pager',
 weeks:()=>gdWeeklyReportRows(),defaultWeek:pcProductRatingDefaultWeek,peopleForWeek:pcProductRatingPeople,
 daily:week=>pcDailyReportSummary(week,pcChain()),afterPaint:pcQueueNavigation
};

function pcRatingPeriodHTML(prefix,monthFields=false){
 const monthId=prefix+'-rating-month-popover';
 const monthControl=monthFields?'<div class="period-picker" data-pc-rating-month data-pc-rating-month-fields></div>':
  `${dateRangeWeekTrigger(monthId,'选择人员评分所在月','data-pc-rating-month')}
   <div id="${monthId}" class="nsp-period-panel ui-natural-period" popover="auto" role="dialog" aria-label="选择人员评分所在月"></div>`;
 return `<div class="module-header-time pc-rating-period" data-pc-rating-period="week">
  <span class="pc-kpi-entry"><button type="button" class="btn small" data-quarter-kpi>导入绩效</button>${ppHelp('导入绩效','用户评定工作内容和绩效指标的匹配程度')}</span>
  <div class="period-segment" role="group" aria-label="人员评分时间粒度">
   <button type="button" data-pc-rating-mode="week" aria-pressed="true">周</button>
   <button type="button" data-pc-rating-mode="month" aria-pressed="false">月</button>
  </div>
  ${dateRangeWeekTrigger(prefix+'-rating-week-popover','选择人员评分所在周','data-pc-rating-week')}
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

function pcMountRatingPeriod(section,context,{setPeriod,minWeek=aiCoverageStart}={}){
 const {state,afterPaint}=context,controls=section.querySelector('.pc-rating-period');
 const refresh=()=>{
  state.page=1;
  pcPaintPeopleRatings(section,context);
  afterPaint?.();
 };
 controls.querySelector('[data-quarter-kpi]').onclick=()=>pcOpenKpiUpload(context,refresh);
 pcKpiRestore(context.department).then(count=>{
  if(count&&section.isConnected&&!controls.hidden)pcPaintPeopleRatings(section,context);
 });
 for(const button of controls.querySelectorAll('[data-pc-rating-mode]'))button.onclick=()=>{
  const mode=button.dataset.pcRatingMode;
  if(state.mode===mode)return;
  if(setPeriod){setPeriod(mode);return}
  state.mode=mode;
  refresh();
 };
 const weekTrigger=controls.querySelector('[data-pc-rating-week]');
 weekTrigger.onclick=()=>openDateWeekPicker(weekTrigger,dateRangeWeek(state.week),start=>{
  if(setPeriod){setPeriod('week',start);return}
  if(state.week===start)return;
  state.week=start;
  refresh();
 },{min:minWeek,max:dashboardSyncDate});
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

function pcRatingNarrativeFields(monthly){
 return [
  ['整改建议','advice',pcWeeklyLines],
  [monthly?'月度重点工作':'周重点工作','work',pcWeeklyLines],
  [monthly?'周报计划':'下周计划','plans',pcWeeklyLines],
  [monthly?'月工作偏差':'周工作偏差','deviations',pcWeeklyDeviations]
 ];
}
function pcPaintPeopleRatings(section,context=pcPeopleRatingContext){
 const {state,daily,pager}=context,{mode,week,month,people,deviationPeople}=pcPeopleRatingData(context);
 const monthly=mode==='month';
 state.week=week;
 if(monthly)state.month=month;
 const host=section.querySelector('.pc-people-ratings');
 const narrative=pcRatingNarrativeFields(monthly);
 const columns=[...pcRatingDimensions,...narrative.map(([title])=>title)];
 const configId=pager+'-columns';
 const heading=['姓名/岗位','人员评分',...columns,pcRatingConfigButton(configId)];
 const unscored=Number.MAX_SAFE_INTEGER;
 people.sort((first,second)=>(first.score??unscored)-(second.score??unscored));
 const page=pcPersonnelPage(people,state.page,pager);
 state.page=page.current;
 const rows=page.rows.map(person=>[
  `${esc(person.name)}<small>${esc(person.role)}</small>`,pcScoreValue(person.score,person.score),
  ...[...person.parts.map((part,i)=>pcRatingPartHTML(part,i)),...narrative.map(([,key,render])=>render(person[key]))]
   .map((cell,index)=>gdCellPreview(cell,columns[index])),
  `<button type="button" class="link" data-pc-rating-person="${esc(person.name)}">查看明细</button>`
 ]);
 const markup=`${pcRatingSummaryCards(people,monthly?null:daily?.(week),monthly,deviationPeople)}<div class="pc-data-scroll" tabindex="0" role="region" aria-label="人员评分">${table(heading,rows,'pc-data-table pc-rating-table')}</div>${pcRatingConfigPanel(configId,columns)}${page.pager}`;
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
 if(controls.dataset.pcRatingPeriod!==mode){
  controls.dataset.pcRatingPeriod=mode;
  for(const button of controls.querySelectorAll('[data-pc-rating-mode]'))button.setAttribute('aria-pressed',String(button.dataset.pcRatingMode===mode));
 }
 const weekLabel=controls.querySelector('[data-pc-rating-week] span'),monthControl=controls.querySelector('[data-pc-rating-month]');
 const weekText=pcRiskDate(week)+' — '+pcRiskDate(shiftDate(week,6)),monthText=uiNaturalPeriodLabel(month);
 if(weekLabel.textContent!==weekText)weekLabel.textContent=weekText;
 if(monthControl.hasAttribute('data-pc-rating-month-fields')){
  if(monthly)dashboardRenderMarkup(monthControl,periodSelectFields(month,'人员评分','data-period-month'));
 }else if(monthControl.firstElementChild.textContent!==monthText)monthControl.firstElementChild.textContent=monthText;
}
function pcScoreDetailTable(parts){
 const rows=parts.map((part,i)=>{
  const rule=pcRatingRules[i];
  return `<tr><td>${pcRatingDimensions[i]}</td><td><dl class="pc-score-criteria">
   <dt>评定范围</dt><dd>${esc(rule.scope)}</dd>
   <dt>扣分规则</dt><dd>${esc(rule.deduction)}</dd>
   <dt>计分方式</dt><dd>${esc(rule.calculation)}</dd>
  </dl></td><td>${pcRatingPartHTML(part,i)}</td></tr>`;
 }).join('');
 return '<table class="pc-score-rubric"><thead><tr><th>评分维度</th><th>评分标准</th><th>得分与扣分说明</th></tr></thead><tbody>'+rows+'</tbody></table>';
}
const pcScoreFieldIconPaths={
 work:'M3 7h18v13H3z M8 7V4h8v3 M3 11q9 5 18 0 M10 13h4',
 plans:'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16 M8 15l2 2 5-5',
 deviations:'M11 4a1.2 1.2 0 0 1 2 0l8 14a1.2 1.2 0 0 1-1 2H4a1.2 1.2 0 0 1-1-2z M12 9v4 M12 16v.3',
 advice:'M9 16c0-2-3-3-3-7a6 6 0 0 1 12 0c0 4-3 5-3 7z M9 19h6 M11 22h2'
};
function pcOpenPeopleScore(name,context=pcPeopleRatingContext){
 const {mode,label,people}=pcPeopleRatingData(context);
 const person=people.find(row=>row.name===name);
 if(!person)return;
 const light=pcPeopleScoreLight(person.score);
 const tone=pcScoreTones[light]||'pending';
 const score=light?person.score:'—';
 const fields=pcRatingNarrativeFields(mode==='month');
 const [advice,...activity]=fields.map(([title,key,render])=>`<section class="pc-score-field" data-field="${key}">
  <h3><svg class="pc-score-field-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${pcScoreFieldIconPaths[key]}"/></svg>${title}</h3>
  ${render(person[key])}</section>`);
 openModal(name+' · 人员明细',`<div class="pc-score-detail">
  <section class="pc-score-summary" aria-label="得分概览" data-tone="${tone}">
   <div class="pc-score-ring" role="img" aria-label="${light?`总分 ${score} 分，满分 100 分，${light}`:'暂无评分'}" style="--pc-score-progress:${person.score??0}%">
    <strong>${score}</strong>
    ${light?'<span>/ 100 分</span>':''}
   </div>
   <div class="pc-score-rules">
    <h3>人员评分</h3>
    ${mode==='month'?'<p>月度总分取当月已完整评分周的平均分。</p>':''}
    <ul class="pc-score-bands" aria-label="灯色对应分数">
     <li data-tone="red"><b>红灯</b><span>低于 60 分</span></li>
     <li data-tone="orange"><b>黄灯</b><span>60 分至不足 80 分</span></li>
     <li data-tone="green"><b>绿灯</b><span>80 分及以上</span></li>
    </ul>
   </div>
  </section>
  <h3 class="pc-score-section-title">评分明细</h3>
  ${pcScoreDetailTable(person.parts)}
  <div class="pc-score-fields">${activity.join('')}${advice}</div>
 </div>`,true,label+' · '+person.role);
}
const pcPreviousScoreDrawerProfile=drawerProfile;
drawerProfile=function(body,title){
 const root=body.querySelector(':scope>.pc-score-detail');
 return root?{root,entries:[{node:root,key:'shared'}],tabs:[]}:pcPreviousScoreDrawerProfile(body,title);
};
