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
  detail:'first',
  goalKey:'first',
  summary:'首批品质成功率 = 达标新品数 ÷ 应复盘新品数 × 100%',
  items:[
   ['应复盘新品数','复盘日期 = 上市日 T + 15 天\n复盘日期 ∈ 筛选日期，且已到复盘日\n按项目品质负责人统计'],
   ['首批总退货率','全公司累计退货件数 ÷ 同期销量 × 100%\n统计区间：T 至 T+14'],
   ['达标新品数','应复盘新品中，首批总退货率 ≤ 目标退货率的新品数']
  ]
 },
 '上市90天退货率达成率':{
  detail:'day90',
  goalKey:'day90',
  summary:'上市90天退货率达成率 = 达标新品数 ÷ 应复盘新品数 × 100%',
  items:[
   ['应复盘新品数','复盘日期 = 上市日 T + 89 天\n复盘日期 ∈ 筛选日期，且已到复盘日\n按项目品质负责人统计'],
   ['近30天总退货率','全公司累计退货件数 ÷ 同期销量 × 100%\n统计区间：T+60 至 T+89'],
   ['达标新品数','应复盘新品中，近30天总退货率 ≤ 目标退货率的新品数']
  ]
 }
};
const qcPqmGroups=[
 ...qcPqmTaskNames.map(label=>({section:'新品开发',label,columns:qcMetricProgressColumns,summaryLayout:'taskChart',sectionHelp:qcPqmTaskHelp,help:qcPqmTaskHelp,hideGroupHelp:true})),
 ...Object.entries(qcPqmQualityRules).map(([label,{goalKey,detail,...help}])=>({section:'新品品质',label,columns:[label],summaryTone:'blue',goalKey,detail,help})),
 ...qcCorrectionMetrics('新品'),
 ...qcProjectRiskGroups('不包含老品整改项目')
];

function qcPqmWithin(date,[start,end]){return Boolean(date&&date>=start&&date<=end)}
function qcPqmVisibleChain(person,category){
 return qcIncludesChain('people-metrics',category,person.group)&&(!person.chain||filterCatalog.normalizeChain(category==='厨房'?'厨电':category)===person.chain);
}
function qcPqmVisible(person,field,rows){
 return rows.filter(row=>row[field]===person.name&&qcPqmVisibleChain(person,row.category));
}
function qcPqmSalesTotals(days,range){
 return days.reduce((sum,day)=>{
  if(qcPqmWithin(day.date,range)){sum.sold+=day.sold;sum.returned+=day.returned}
  return sum;
 },{sold:0,returned:0});
}
function qcPqmAttained(totals,target){return totals.sold>0&&totals.returned*100<=target*totals.sold}
// 卡片与抽屉共用到期记录。监控中的新品只展示截至当日的实际销量和退货。
function qcPqmReviewRows(launches,range,first,includePending=false){
 const cutoff=first&&!qcUsesDecember(range)?qcPqmCutoff:qcDecember.asOf;
 const asOf=range[1]<cutoff?range[1]:cutoff;
 const rows=[];
 for(const product of launches){
  const review=first?product.review:shiftDate(product.launch,89);
  const pending=review>asOf;
  if(product.launch>asOf||review<range[0]||(pending&&!includePending))continue;
  const end=pending?asOf:first?shiftDate(review,-1):review;
  const start=first||shiftDate(end,-29)<product.launch?product.launch:shiftDate(end,-29);
  const totals=qcPqmSalesTotals(product.spus.flatMap(spu=>spu.daily),[start,end]);
  rows.push({product,review,start,end,asOf,...totals,pending,passed:!pending&&qcPqmAttained(totals,product.target)});
 }
 return rows;
}
function qcPqmLaunchMetrics(launches,range,firstLaunches=launches){
 const rate=rows=>qcMetricRatio(rows.filter(row=>row.passed).length,rows.length);
 return [rate(qcPqmReviewRows(firstLaunches,range,true)),rate(qcPqmReviewRows(launches,range,false))];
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
 const launches=qcPqmVisible(person,'quality',source.launches);
 const firstLaunches=source.firstReviewLaunches&&qcPqmVisible(person,'quality',source.firstReviewLaunches);
 values.push(...qcPqmLaunchMetrics(launches,range,firstLaunches));
 return [...values,...qcCorrectionValues(person,'新品',range),...qcPqmRiskValues(person,source.projects,range)];
}

function qcPqmRiskValues(person,projects,range){
 const managed=projects.filter(project=>{
  if(!qcPqmVisibleChain(person,project.category))return false;
  if(project.type==='品质整改')return project.lifecycle!=='大于90天老品'&&project.manager===person.name;
  return qcPqmDevelopmentTypes.includes(project.type)&&project.quality===person.name;
 });
 return qcProjectRiskValues(managed,range);
}

const qcPqmMetrics={groups:qcPqmGroups,values:qcPqmValues};
