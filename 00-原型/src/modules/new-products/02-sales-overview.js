function nspSalesIndicators(rows,range){
 const {gsvCents,profitRate,averagePriceCents,sold}=nspOperatingTotals(rows);
 const shareFacts=upNewGsvShare(productRows(false),range,'all',nspDrawerFilters());
 return {sales:gsvCents,margin:profitRate,averagePrice:averagePriceCents,
  share:shareFacts.share,shareFacts,
  efficiency:sold&&gsvCents!==null?gsvCents/1000000/sold:null};
}

function nspSalesComparison(rows,period){
 const range=upWindow(period),days=aiFlowDayDiff(range.start,range.end)+1;
 const previous={start:shiftDate(range.start,-days),end:shiftDate(range.start,-1)};
 // 还原上期截止日的在池名单，包含本期已出池的新品。
 const prior=drawerWithPeriod(drawerPeriodFromRange(previous),()=>{
  const scoped=nspCategoryRows(nspFilters.season,{start:previous.start,cutoff:previous.end});
  return nspSalesIndicators(nspPoolRows(scoped),previous);
 },'new');
 return {current:nspSalesIndicators(rows,range),prior};
}

function nspProjectGsvShares(rows,{byType,totalGsv}){
 if(pfSelected(nspFilters.developmentType).length)return '';
 const shares=Object.entries(byType).map(([type,cents])=>[type,upPercent(upGsvPercent(rows.length?cents:null,totalGsv))]);
 return `<button type="button" class="nsp-project-shares" data-metric-rule="分类占比" data-nsp-shares="${esc(JSON.stringify(shares))}" aria-label="查看新品GSV分类占比">分类占比 <span aria-hidden="true">ⓘ</span></button>`;
}

function nspRenderShareTooltip(host,shares){
 const body=metricRuleCard(host,'新品 GSV 分类占比');
 const list=metricRuleNode(body,'dl','','nsp-share-list');
 for(const [type,value] of JSON.parse(shares)){
  const label=metricRuleNode(list,'dt');
  metricRuleNode(label,'span',type==='产品迭代'?'迭代':type).dataset.projectType=type;
  metricRuleNode(list,'dd',value);
 }
 metricRuleNode(body,'p','各类在池新品 GSV ÷ 同范围全部商品 GSV');
}

function nspStructureTotal(counts){
 return kpmGradeOrder.reduce((total,level)=>total+counts[level],0);
}
function nspCountGapBadge(gap){
 if(!Number.isFinite(gap))return '';
 return `<div class="nsp-goal-badges"><b class="nsp-goal-badge" data-status="${gap<0?'missed':'met'}">差额 ${gap>0?'+':''}${fmt(gap)}个</b></div>`;
}
function nspSoldKpi(sold){
 return `<div class="newmetric" data-nsp-operating="sold" data-value="${sold}">
  <span data-metric-help-disabled>动销新品数</span>
  <strong class="num">${fmt(sold)}<span class="unit">个</span></strong>
 </div>`;
}
function nspLaunchKpi(launched,period){
 const {categories,type}=nspGoalScope();
 const target=categories.length&&['month','quarter','year'].includes(period.mode)?ptListingGoal(period,categories,type):null;
 const gap=Number.isFinite(target)?launched-target:null;
 return `<div class="newmetric" data-nsp-operating="spu" data-value="${launched}">
  <span>新品上市数${nspLeadIcon('launch')}${nspKpiHelp('新品上市数')}</span>
  <strong class="num${gap<0?' target-missed':''}">${fmt(launched)}<span class="unit">个</span></strong>
  <div class="nsp-kpi-details">
   ${Number.isFinite(target)?`<span class="nsp-success-target">目标 ${fmt(target)}个</span>`:''}
   ${nspCountGapBadge(gap)}
  </div>
 </div>`;
}
function nspProgressKpi(key,title,rate,period,digits){
 const progress=Number.isFinite(rate)?msProgress(period):null;
 const delta=progress===null?null:Number((rate-progress).toFixed(digits));
 const comparison=delta===null?'':`<div class="nsp-goal-badges"><b class="nsp-goal-deviation" data-status="${delta<0?'missed':'met'}">偏差 ${delta>0?'+':''}${fmt(delta,digits)}%</b></div>
  <div class="nsp-time-progress">时间进度 ${fmt(progress,2)}%</div>`;
 return `<div class="newmetric" data-nsp-operating="${key}" data-value="${rate??''}">
  <span data-metric-help-disabled>${title}</span>
  <strong class="num${delta<0?' target-missed':''}">${rate===null?'—':fmt(rate,digits)+'%'}</strong>
  ${comparison}
 </div>`;
}
function nspOperatingKpis(rows,period){
 const {current,prior}=nspSalesComparison(rows,period);
 const {categories,type}=nspGoalScope();
 const goal=nspPeriodGoal(period.mode,upWindow(period).end,categories,type);
 const metrics=[
  ['sales','新品GSV',upMoney],
  ['margin','新品利润率',upPercent],
  ['share','新品GSV占比',upPercent],
  ['efficiency','新品品效',n=>fmt(n,1)+'w'],
  ['averagePrice','新品平均单价',n=>fmt(n/100,2)]
 ];
 // GSV 达成率沿用新品原口径；规模达成与销售达成模块一致，按利润额计算并封顶。
 const target=goal.gsv>0?Math.round(goal.gsv*1e6):null;
 const gsvRate=msRatio(current.sales,target);
 const scale=target&&goal.margin>0&&Number.isFinite(current.sales)&&Number.isFinite(current.margin)
  ?msAchievementRatio(current.sales*current.margin,target*goal.margin):null;
 const cards={
  gsvRate:nspProgressKpi('gsvRate','新品GSV达成率',gsvRate,period,1),
  scale:nspProgressKpi('scale','新品规模达成率',scale,period,2)
 };
 for(const [key,label,format] of metrics){
  const value=current[key];
  const unit=key==='averagePrice'?'元':'';
  const change=periodRateGrowth(value,prior[key]);
  const tone=!Number.isFinite(change)||Math.abs(change)<0.05?'':change>0?'green':'red';
  const comparison=periodRateGrowthText(change);
  const target=key==='sales'?goal.gsv==null?null:Math.round(goal.gsv*1e6):goal[key];
  const hasGoal=Number.isFinite(target);
  cards[key]=`<div class="newmetric" data-nsp-operating="${key}" data-value="${value??''}">
   <span${key==='sales'||key==='margin'?' data-metric-help-disabled':''}>${esc(label)}${key==='sales'?nspLeadIcon('operating'):key==='margin'?'':nspKpiHelp(label)}</span>
   <strong class="num${goalMissed(value,target)?' target-missed':''}">${value===null?'—':esc(format(value))+(unit?'<span class="unit">'+unit+'</span>':'')}</strong>
   ${hasGoal?nspGoalLine(key,value,goal):''}
   ${key==='share'?nspProjectGsvShares(rows,current.shareFacts):''}
   <small data-metric-help-disabled>环比 <b class="${tone}">${comparison}</b></small>
  </div>`;
 }
 return cards;
}

function nspStructurePlan(period,scope=''){
 const mode=['year','month'].includes(period.mode)?period.mode:'quarter';
 const {end}=upWindow(period);
 const {start}=mode==='month'?upWindow(period):kpmGradeWindow(end,mode);
 const targets=ptGradeGoals(pcPeoplePeriod(mode,end),scope);
 const ops=Object.fromEntries(kpmGradeOrder.map(k=>[k,'gte']));
 return {title:'上新产品结构达成',targets,ops,start,end,mode};
}

// 季、年使用对应销售考核名单，保留首次成功当季。产品中心独立月表仍只看当月首发。
function nspStructureActuals(rows,{start,end,mode}){
 const levels={S:0,A:0,B:0,C:0};
 for(const row of rows){
  const included=mode==='month'?kpmIsNewLaunch(row,start,end):row.successAssessment.included;
  if(!included)continue;
  const facts=nspSeriesPeriodFacts(row,{start,end});
  const level=kpmClassifyGrade(facts.gsvCents/1e6,facts.profitRate,facts.sales,mode);
  if(Object.hasOwn(levels,level))levels[level]++;
 }
 return levels;
}

function nspStructureTable(plan,levels,periodTag){
 const {title,targets}=plan;
 const compare=Object.values(targets).some(Number.isFinite);
 const row=(level,actual,target)=>{
  const gap=Number.isFinite(target)?actual-target:null;
  const op=level?plan.ops[level]:new Set(Object.values(plan.ops)).size===1?plan.ops.S:null;
  const missed=op&&goalMissed(actual,target,op);
  const badge=level?`<span class="kpm-grade ${level}">${level}级</span>`:'合计';
  return `<tr class="kpm-target-row" data-kpm-target-level="${level||'total'}">
   <th scope="row">${badge}</th><td>${kpmProductCountValue(actual,target,op)}</td>${!compare?'':gap===null?'<td>—</td><td>—</td>':`<td>${kpmProductCountValue(target)}</td>
   <td><span class="${missed?'red':op&&gap!==0?'green':''}">${gap>0?'+':''}${kpmProductCountValue(gap)}</span></td>`}
  </tr>`;
 };
 return `<section class="kpm-structure-targets" aria-label="${esc(title)}">
  <h4>${esc(title)}${periodTag}</h4>
  <table aria-label="${esc(title)}（按${plan.mode==='year'?'年度':plan.mode==='month'?'月度':'季度'}考核名单统计各等级的产品简称数，单位为个）" data-up-basic data-metric-help-disabled>
   <thead><tr><th scope="col">等级</th><th scope="col">实际</th>${compare?'<th scope="col">目标</th><th scope="col">差额</th>':''}</tr></thead>
   <tbody>${kpmGradeOrder.map(level=>row(level,levels[level],targets[level])).join('')}</tbody>
  <tfoot>${row(null,nspStructureTotal(levels),ltAggregate(Object.values(targets)).value)}</tfoot>
  </table>
 </section>`;
}

