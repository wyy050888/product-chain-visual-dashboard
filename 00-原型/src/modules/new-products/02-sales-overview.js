// 同期同链群的 GSV 取全部已上市商品，SPU 占比只比较有销量的商品。
function nspChainSales(periods,{daily=false,members}={}){
 const categories=pfControlValue($('#newchain'));
 const totals=periods.map(()=>({total:0,totalGsv:0,sold:0}));
 if(!periods.length)return totals;
 const seen=new Set();
 for(const product of productRows(false)){
  if(seen.has(product.spuId)||!pfIncludes(categories,pfCategory(product)))continue;
  seen.add(product.spuId);
  const identity=upIdentity(product);
  const days=daily?upDaily(identity,'all',periods[0].start,periods.at(-1).end):null;
  periods.forEach(({start,end},i)=>{
   if(!kpmListedBy(product,end,'all'))return;
   const facts=days?days[i]:upSummary(identity,start,end);
   totals[i].totalGsv+=facts.gsvCents;
   if(!kpmHasSales(facts))return;
   totals[i].total++;
   if(members?.has(product.spuId))totals[i].sold++;
  });
 }
 return totals;
}
function nspGsvShare(gsvCents,totalGsv){
 return gsvCents!==null&&totalGsv>0?gsvCents/totalGsv*100:null;
}
// 新品列表按系列展示，SPU 数和品效按系列内的独立 SPU 计算。
function nspSalesIndicators(rows,range){
 const {gsvCents,profitRate,averagePriceCents}=nspOperatingTotals(rows);
 const members=new Set(rows.flatMap(row=>row.members.map(member=>member.spuId)));
 const [{total,totalGsv,sold}]=nspChainSales([range],{members});
 return {sales:gsvCents,margin:profitRate,averagePrice:averagePriceCents,spu:sold,
  spuShare:total?sold/total*100:null,
  share:nspGsvShare(gsvCents,totalGsv),totalGsv,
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

function nspProjectGsvShares(rows,totalGsv){
 // 分子沿用新品系列的项目类型，未归类的系列只计入新品总占比。
 const shares=['自研','自选'].map(type=>{
  const included=rows.length&&pfIncludes(nspFilters.developmentType,type);
  const cents=included?rows.reduce((sum,row)=>sum+(row.developmentType===type?row.current.gsvCents:0),0):null;
  const value=upPercent(nspGsvShare(cents,totalGsv));
  return `<div data-nsp-share-type="${type}"><dt>${type}</dt><dd>${value}</dd></div>`;
 });
 return `<dl class="nsp-project-shares" aria-label="各项目类型新品GSV占比" data-metric-help-disabled>${shares.join('')}</dl>`;
}

function nspOperatingKpis(rows,period){
 const {current,prior}=nspSalesComparison(rows,period);
 const metrics=[
  ['sales','新品GSV',upMoney],
  ['share','新品GSV占比',upPercent,'新品 GSV ÷ 同期同链群全部商品 GSV。自研、自选分别用该类型的新品 GSV 计算，分母相同。未归类新品只计入总占比。'],
  ['margin','新品利润率',upPercent],
  ['spu','新品动销SPU数',n=>fmt(n),'筛选期内有销量的新品 SPU 数，同一 SPU 只计一次。占比 = 新品动销SPU数 ÷ 同期同链群动销 SPU 总数。'],
  ['efficiency','新品品效',n=>fmt(n,1)+'w','新品品效 = 新品 GSV ÷ 新品动销SPU数'],
  ['averagePrice','新品平均客单价',n=>fmt(n/100,2),'平均客单价 = GSV ÷ 去退后销量']
 ];
 return metrics.map(([key,label,format,help])=>{
  const value=current[key],count=key==='spu';
  const unit=count?'个':key==='averagePrice'?'元':'';
  const change=count?null:periodRateGrowth(value,prior[key]);
  const tone=!Number.isFinite(change)||Math.abs(change)<0.05?'':change>0?'green':'red';
  const comparison=count?upPercent(current.spuShare):periodRateGrowthText(change);
  return `<div class="newmetric" data-nsp-operating="${key}" data-value="${value??''}">
   <span>${esc(label)}${help?nspKpiHelp(label,help):''}</span>
   <strong class="num">${value===null?'—':esc(format(value))+(unit?'<span class="unit">'+unit+'</span>':'')}</strong>
   ${key==='share'?nspProjectGsvShares(rows,current.totalGsv):''}
   <small data-metric-help-disabled>${count?'占比':'环比'} <b class="${tone}">${comparison}</b></small>
  </div>`;
 }).join('');
}

// 季度使用完整季度目标，年度合计四季。
function nspStructurePlan(period){
 const annual=period.mode==='year',mode=annual?'year':'quarter';
 const {end}=upWindow(period);
 const {start}=kpmGradeWindow(end,mode);
 const label=annual?end.slice(2,4)+'年':'Q'+Math.ceil(Number(end.slice(5,7))/3);
 const {values:targets,ops}=performanceGoals('structurePlan',mode,end);
 return {title:label+'上新产品结构达成',targets,ops,start,end,mode};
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

function nspStructureTable(rows,period){
 const plan=nspStructurePlan(period),{title,targets}=plan;
 const levels=nspStructureActuals(rows,plan);
 const sum=counts=>kpmGradeOrder.reduce((total,level)=>total+counts[level],0);
 const row=(level,actual,target)=>{
  const gap=actual-target;
  const op=level?plan.ops[level]:new Set(Object.values(plan.ops)).size===1?plan.ops.S:null;
  const missed=op&&goalMissed(actual,target,op);
  const badge=level?`<span class="kpm-grade ${level}">${level}级</span>`:'合计';
  return `<tr class="kpm-target-row" data-kpm-target-level="${level||'total'}">
   <th scope="row">${badge}</th><td>${kpmProductCountValue(actual,target,op)}</td><td>${goalPrefix(op)}${kpmProductCountValue(target)}</td>
   <td><span class="${missed?'red':op&&gap!==0?'green':''}">${gap>0?'+':''}${kpmProductCountValue(gap)}</span></td>
  </tr>`;
 };
 return `<section class="kpm-structure-targets" aria-label="${esc(title)}">
  <h4>${esc(title)}</h4>
  <table aria-label="${esc(title)}（SPU 数，单位为个）" data-up-basic data-metric-help-disabled>
   <thead><tr><th scope="col">等级</th><th scope="col">实际</th><th scope="col">目标</th><th scope="col">差额</th></tr></thead>
   <tbody>${kpmGradeOrder.map(level=>row(level,levels[level],targets[level])).join('')}</tbody>
   <tfoot>${row(null,sum(levels),sum(targets))}</tfoot>
  </table>
 </section>`;
}

