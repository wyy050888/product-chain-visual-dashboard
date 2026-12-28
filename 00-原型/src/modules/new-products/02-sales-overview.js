// 总量取截至该期末已上市的全部 SPU，包含未动销产品。
function nspChainSales(periods){
 const categories=pfControlValue($('#newchain'));
 const totals=periods.map(()=>({totalGsv:0}));
 if(!periods.length)return totals;
 const seen=new Set();
 for(const product of productRows(false)){
  if(seen.has(product.spuId)||!pfIncludes(categories,pfCategory(product)))continue;
  seen.add(product.spuId);
  const identity=upIdentity(product);
  periods.forEach(({start,end},i)=>{
   if(!kpmListedBy(product,end,'all'))return;
   const facts=upSummary(identity,start,end);
   totals[i].totalGsv+=facts.gsvCents;
  });
 }
 return totals;
}
function nspGsvShare(gsvCents,totalGsv){
 return gsvCents!==null&&totalGsv>0?gsvCents/totalGsv*100:null;
}
// 同一系列可能只有部分 SPU 动销，按当期净销量为正的成员去重。
function nspSalesIndicators(rows,range){
 const {gsvCents,profitRate,averagePriceCents}=nspOperatingTotals(rows);
 const sold=new Set(rows.flatMap(row=>row.members.filter(member=>member.sold).map(member=>member.spuId)));
 const [{totalGsv}]=nspChainSales([range]);
 return {sales:gsvCents,margin:profitRate,averagePrice:averagePriceCents,
  share:nspGsvShare(gsvCents,totalGsv),totalGsv,
  efficiency:sold.size&&gsvCents!==null?gsvCents/1000000/sold.size:null};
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

function nspProjectGsvShares(rows,totalGsv){
 // 分子沿用新品系列的项目类型，未归类的系列只计入新品总占比。
 const shares=['自研','自选'].map(type=>{
  const included=rows.length&&pfIncludes(nspFilters.developmentType,type);
  const cents=included?rows.reduce((sum,row)=>sum+(row.developmentType===type?row.current.gsvCents:0),0):null;
  const value=upPercent(nspGsvShare(cents,totalGsv));
  return `<div data-nsp-share-type="${type}" data-project-type="${type}"><dt>${type}</dt><dd>${value}</dd></div>`;
 });
 return `<dl class="nsp-project-shares" aria-label="各项目类型新品GSV占比" data-metric-help-disabled>${shares.join('')}</dl>`;
}

function nspStructureTotal(counts){
 return kpmGradeOrder.reduce((total,level)=>total+counts[level],0);
}
function nspCountGapBadge(gap){
 if(!Number.isFinite(gap))return '';
 return `<div class="nsp-goal-badges"><b class="nsp-goal-badge" data-status="${gap<0?'missed':'met'}">差额 ${gap>0?'+':''}${fmt(gap)}个</b></div>`;
}
function nspLaunchKpi(launched,sold,period,plan){
 const reference=period.mode==='day',month=Number(plan.end.slice(5,7));
 const total=nspStructureTotal(plan.targets);
 const target=reference||period.mode==='month'?ltMonthValue(total,month):total;
 const gap=reference||!Number.isFinite(target)?null:launched-target;
 return `<div class="newmetric" data-nsp-operating="spu" data-value="${launched}">
  <span>新品上市数${nspKpiHelp('新品上市数')}</span>
  <strong class="num${gap<0?' target-missed':''}">${fmt(launched)}<span class="unit">个</span></strong>
  ${nspCountGapBadge(gap)}
  <div class="nsp-kpi-details"><small>动销新品数 ${fmt(sold)}个</small>
   <span class="nsp-success-target">${reference?month+'月参考目标':'目标'} ${Number.isFinite(target)?fmt(target)+'个':'—'}</span>
  </div>
 </div>`;
}
function nspOperatingKpis(rows,period){
 const {current,prior}=nspSalesComparison(rows,period);
 const goal=nspPeriodGoal(period.mode,upWindow(period).end);
 const metrics=[
  ['sales','新品GSV',upMoney],
  ['margin','新品利润率',upPercent],
  ['share','新品GSV占比',upPercent],
  ['efficiency','新品品效',n=>fmt(n,1)+'w'],
  ['averagePrice','新品平均单价',n=>fmt(n/100,2)]
 ];
 const cards={};
 for(const [key,label,format] of metrics){
  const value=current[key];
  const unit=key==='averagePrice'?'元':'';
  const change=periodRateGrowth(value,prior[key]);
  const tone=!Number.isFinite(change)||Math.abs(change)<0.05?'':change>0?'green':'red';
  const comparison=periodRateGrowthText(change);
  const hasGoal=key==='sales'||key==='margin';
  cards[key]=`<div class="newmetric" data-nsp-operating="${key}" data-value="${value??''}">
   <span${hasGoal?' data-metric-help-disabled':''}>${esc(label)}${hasGoal?'':nspKpiHelp(label)}</span>
   <strong class="num">${value===null?'—':esc(format(value))+(unit?'<span class="unit">'+unit+'</span>':'')}</strong>
   ${hasGoal?nspGoalLine(key,value,goal,period):''}
   ${key==='share'?nspProjectGsvShares(rows,current.totalGsv):''}
   <small data-metric-help-disabled>环比 <b class="${tone}">${comparison}</b></small>
  </div>`;
 }
 return cards;
}

// 季度使用完整季度目标，年度合计四季。
function nspStructurePlan(period){
 const annual=period.mode==='year',mode=annual?'year':'quarter';
 const {end}=upWindow(period);
 const {start}=kpmGradeWindow(end,mode);
 const {values:targets,ops}=performanceGoals('structurePlan',mode,end);
 return {title:'上新产品结构达成',targets,ops,start,end,mode};
}

function nspStructureActuals(rows,{start,end,mode}){
 const levels={S:0,A:0,B:0,C:0},seen=new Set();
 for(const row of rows){
  for(const member of row.members){
   if(seen.has(member.spuId)||!member.actualLaunch||member.actualLaunch<start||member.actualLaunch>end)continue;
   seen.add(member.spuId);
   const {level}=kpmGradeAssessment(upIdentity(member),end,'all',mode,start);
   if(Object.hasOwn(levels,level))levels[level]++;
  }
 }
 return levels;
}

function nspStructureTable(plan,levels,periodTag){
 const {title,targets}=plan;
 const row=(level,actual,target)=>{
  const gap=actual-target;
  const op=level?plan.ops[level]:new Set(Object.values(plan.ops)).size===1?plan.ops.S:null;
  const missed=op&&goalMissed(actual,target,op);
  const badge=level?`<span class="kpm-grade ${level}">${level}级</span>`:'合计';
  return `<tr class="kpm-target-row" data-kpm-target-level="${level||'total'}">
   <th scope="row">${badge}</th><td>${kpmProductCountValue(actual,target,op)}</td><td>${kpmProductCountValue(target)}</td>
   <td><span class="${missed?'red':op&&gap!==0?'green':''}">${gap>0?'+':''}${kpmProductCountValue(gap)}</span></td>
  </tr>`;
 };
 return `<section class="kpm-structure-targets" aria-label="${esc(title)}">
  <h4>${esc(title)}${periodTag}</h4>
  <table aria-label="${esc(title)}（SPU 数，单位为个）" data-up-basic data-metric-help-disabled>
   <thead><tr><th scope="col">等级</th><th scope="col">实际</th><th scope="col">目标</th><th scope="col">差额</th></tr></thead>
   <tbody>${kpmGradeOrder.map(level=>row(level,levels[level],targets[level])).join('')}</tbody>
  <tfoot>${row(null,nspStructureTotal(levels),nspStructureTotal(targets))}</tfoot>
  </table>
 </section>`;
}

