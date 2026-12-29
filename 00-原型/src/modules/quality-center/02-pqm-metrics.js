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
 '新品品质成功率':{
  detail:'first',
  goalKey:'first',
  summary:'新品品质成功率 = 达标新品数 ÷ 应复盘新品数 × 100%',
  items:[
   ['应复盘新品数','复盘日期 = 上市日 T + 15 天\n复盘日期 ∈ 筛选日期，且已到复盘日\n按项目品质负责人统计'],
   ['首批总退货率','全公司累计退货件数 ÷ 同期销量 × 100%\n统计区间：T 至 T+14'],
   ['达标新品数','应复盘新品中，首批总退货率 ≤ 目标退货率的新品数']
  ]
 },
 '新品退货目标达成率':{
  detail:'returns',
  goalKey:'day90',
  summary:'新品退货目标达成率 = 达标新品数 ÷ 纳入统计的新品数 × 100%',
  items:[
   ['统计范围','按品质负责人统计期末在池的产品简称。月、季从当季初统计，年从年初统计。'],
   ['考核对象','同一简称取期内全平台累计 GSV 最高的 SPU，再取该 SPU 累计 GSV 最高的平台。两次均只取正值。'],
   ['达标条件','主销平台实际总退率 ≤ 该平台目标总退率。缺少实际值或目标不纳入统计。']
  ]
 }
};
const qcPqmGroups=[
 ...qcPqmTaskNames.map(label=>({section:'新品开发',label,columns:qcMetricProgressColumns,summaryLayout:'taskChart',sectionHelp:qcPqmTaskHelp,help:qcPqmTaskHelp,hideGroupHelp:true})),
 ...Object.entries(qcPqmQualityRules).map(([label,{goalKey,detail,...help}])=>({section:'新品品质',label,columns:[label],summaryTone:'blue',goalKey,detail,help,countLabels:detail==='returns'?['纳入数','达标数']:undefined})),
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
function qcPqmReviewRows(launches,range,includePending=false){
 const cutoff=!qcUsesDecember(range)?qcPqmCutoff:qcDecember.asOf;
 const asOf=range[1]<cutoff?range[1]:cutoff;
 const rows=[];
 for(const product of launches){
  const review=product.review;
  const pending=review>asOf;
  if(product.launch>asOf||review<range[0]||(pending&&!includePending))continue;
  const end=pending?asOf:shiftDate(review,-1);
  const start=product.launch;
  const totals=qcPqmSalesTotals(product.spus.flatMap(spu=>spu.daily),[start,end]);
  rows.push({product,review,start,end,asOf,...totals,pending,passed:!pending&&qcPqmAttained(totals,product.target)});
 }
 return rows;
}
function qcPqmReturnRatio(rows){
 return qcMetricRatio(rows.filter(p=>p.returnAssessment.passed).length,rows.length);
}
function qcPqmTypeRates(rows,read,ratio){
 const groups={'自研':[],'自选':[]};
 for(const row of rows)groups[read(row)]?.push(row);
 return {...ratio(rows),byType:{自研:ratio(groups.自研),自选:ratio(groups.自选)}};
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
 const launches=qcPqmVisible(person,'quality',source.firstReviewLaunches||source.launches);
 const first=qcPqmReviewRows(launches,range);
 const returns=qcPqmVisible(person,'quality',qcPqmReturnRows(range));
 values.push(
  qcPqmTypeRates(first,row=>upIdentity(row.product.spuId)?.developmentType,rows=>qcMetricRatio(rows.filter(row=>row.passed).length,rows.length)),
  qcPqmTypeRates(returns,row=>row.developmentType,qcPqmReturnRatio)
 );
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
