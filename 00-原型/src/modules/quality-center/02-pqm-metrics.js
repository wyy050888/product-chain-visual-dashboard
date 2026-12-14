const qcPqmTaskHelp={
 summary:'按时完成率 = 按时完成任务数 ÷ 总任务数 × 100%',
 items:[
  ['计数条件',[
   '总任务数 = 计划结束日期 ∈ 筛选日期的任务数',
   '已完成数 = 总任务中满足「任务状态 = 已完成」的任务数',
   '按时完成任务数 = 已完成中实际结束日期 ≤ 计划结束日期的任务数'
  ].join('\n')],
  ['统计范围','自研、自选、迭代任务\n按项目品质负责人统计，开发环节按任务名称匹配']
 ]
};
const qcPqmQualityRules={
 '首批品质成功率':{
  summary:'首批品质成功率 = 达标新品数 ÷ 应复盘新品数 × 100%',
  items:[
   ['应复盘新品数','复盘日期 = 上市日 T + 15 天\n复盘日期 ∈ 筛选日期，且已到复盘日\n按项目品质负责人统计'],
   ['首批总退货率','全公司累计退货件数 ÷ 同期销量 × 100%\n统计区间：T 至 T+14'],
   ['达标新品数','应复盘新品中，首批总退货率 ≤ 目标退货率的新品数']
  ]
 },
 '上市90天退货率达成率':{
  summary:'上市90天退货率达成率 = 达标新品数 ÷ 本期上市新品数 × 100%',
  items:[
   ['本期上市新品数','上市日期 ∈ 筛选日期\n按项目品质负责人统计，按产品简称计数'],
   ['退货率取值','取上市自然月的SPU全公司总退货率。\n同一新品有多个 SPU 时，取该月销量最高的 SPU。'],
   ['达标新品数','本期上市新品中，所取总退货率 ≤ 目标退货率的新品数']
  ]
 }
};
const qcPqmGroups=[
 ...qcPqmTaskNames.map(label=>({section:'新品开发',label,columns:qcMetricProgressColumns,summaryLayout:'taskChart',sectionHelp:qcPqmTaskHelp,help:qcPqmTaskHelp,hideGroupHelp:true})),
 ...Object.entries(qcPqmQualityRules).map(([label,help])=>({section:'新品品质',label,columns:[label],summaryTone:'blue',help})),
 qcCorrectionInitiationMetric('新品'),
 {section:'新品品质',label:'普通整改闭环率',columns:['普通整改闭环率'],summaryTone:'green',help:qcCorrectionClosureHelp('新品','普通整改')},
 {section:'新品品质',label:'专项整改闭环率',columns:['专项整改闭环率'],summaryTone:'green',help:qcCorrectionClosureHelp('新品','专项整改')},
 ...qcAccountMetrics.map(([label,formula])=>({section:'新品品质',label,columns:[label],summaryTone:'purple',help:qcAccountHelp('新品',label,formula)})),
 ...pcProjectRiskMetrics.map(([key,label])=>({
  section:'项目管理',sectionNote:'不包含老品整改项目',label,columns:[label],projectRiskKey:key
 }))
];

function qcPqmWithin(date,[start,end]){return Boolean(date&&date>=start&&date<=end)}
function qcPqmVisibleChain(person,category){
 return qcIncludesChain('people-metrics',category,person.group)&&(!person.chain||filterCatalog.normalizeChain(category==='厨房'?'厨电':category)===person.chain);
}
function qcPqmVisible(person,field,rows){
 return rows.filter(row=>row[field]===person.name&&qcPqmVisibleChain(person,row.category));
}
function qcPqmCorrections(projects){
 return projects.filter(row=>row.type==='品质整改'&&row.lifecycle==='90天内新品');
}
function qcPqmLedger(projects,range){
 return qcPqmCorrections(projects).filter(row=>qcPqmWithin(row.started,range)&&['专项整改','普通整改'].includes(row.correctionKind));
}
function qcPqmSalesTotals(days,range){
 return days.reduce((sum,day)=>{
  if(qcPqmWithin(day.date,range)){sum.sold+=day.sold;sum.returned+=day.returned}
  return sum;
 },{sold:0,returned:0});
}
function qcPqmAttained(totals,target){return totals.sold>0&&totals.returned*100<=target*totals.sold}
function qcPqmLaunchMetrics(launches,range){
 const cutoff=qcUsesDecember(range)?qcDecember.asOf:qcPqmCutoff;
 const review=launches.filter(product=>qcPqmWithin(product.review,range)&&product.review<=cutoff);
 const first=review.filter(product=>{
  const days=product.spus.flatMap(spu=>spu.daily);
  return qcPqmAttained(qcPqmSalesTotals(days,[product.launch,shiftDate(product.review,-1)]),product.target);
 });
 const launched=launches.filter(product=>qcPqmWithin(product.launch,range));
 const achieved=launched.filter(product=>{
  const month=product.launch.slice(0,7),calendar=[month+'-01',shiftDate(dateRangeMonthShift(month,1)+'-01',-1)];
  const ranked=product.spus.map(spu=>({...qcPqmSalesTotals(spu.daily,calendar),id:spu.id}))
   .sort((a,b)=>b.sold-a.sold||a.id.localeCompare(b.id));
  return ranked.length&&qcPqmAttained(ranked[0],product.target);
 });
 return [qcMetricRatio(first.length,review.length),qcMetricRatio(achieved.length,launched.length)];
}

function qcPqmValues(person,range){
 const source=qcPqmSources(range);
 const tasks=qcPqmVisible(person,'quality',source.tasks).filter(task=>qcPqmDevelopmentTypes.includes(task.type)
  &&qcPqmWithin(task.due,range));
 const values=qcPqmTaskNames.flatMap(name=>{
  const matches=tasks.filter(task=>task.name.includes(name));
  const completed=matches.filter(task=>task.status==='已完成');
  const onTime=completed.filter(task=>task.actual&&task.actual<=task.due).length;
  return qcMetricProgress(matches.length,completed.length,onTime);
 });
 values.push(...qcPqmLaunchMetrics(qcPqmVisible(person,'quality',source.launches),range));
 const projects=qcPqmVisible(person,'manager',source.projects);
 values.push({action:'ledger',cycle:'新品',count:qcPqmLedger(projects,range).length});
 const initiated=qcPqmCorrections(projects).filter(row=>qcPqmWithin(row.started,range));
 for(const kind of ['普通整改','专项整改']){
  const matching=initiated.filter(row=>row.correctionKind===kind);
  values.push(qcMetricRatio(matching.filter(row=>row.completed&&row.success===true).length,matching.length));
 }
 return [...values,...qcAccountValues(person,source.accounts,range,'新品'),...qcPqmRiskValues(person,source.projects,range)];
}

function qcPqmRiskValues(person,projects,range){
 const managed=projects.filter(project=>{
  if(!qcPqmVisibleChain(person,project.category))return false;
  if(project.type==='品质整改')return project.manager===person.name;
  return qcPqmDevelopmentTypes.includes(project.type)&&project.quality===person.name;
 });
 const active=managed.filter(project=>project.lightFrom<=range[1]&&project.started<=range[1]&&(!project.completed||project.completed>range[1]));
 const events=ppRiskEvents(managed,{start:range[0],end:range[1]});
 const values=[{lights:ppRiskLights.map(light=>active.filter(project=>project.light===light).length)}];
 for(const kind of ['new','closed']){
  values.push({lights:ppRiskLights.map(light=>events.filter(event=>event.kind===kind&&event.risk.light===light).length)});
 }
 return values;
}

function qcPqmProjectRiskHelp(key,[start,end]){
 const shortDate=date=>date.slice(2).replaceAll('-','/');
 const dates=`${shortDate(start)}-${shortDate(end)}`;
 return {
  lights:`统计截至 ${end.slice(5).replaceAll('-','/')} 23:59:59 仍在进行的红灯项目数。黄灯、绿灯项目同理。`,
  newLights:`统计 ${dates} 新增的红灯 / 黄灯风险数`,
  closedLights:`统计 ${dates} 闭环的红灯 / 黄灯风险数`
 }[key];
}

const qcPqmMetrics={groups:qcPqmGroups,values:qcPqmValues};
