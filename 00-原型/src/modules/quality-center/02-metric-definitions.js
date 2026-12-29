function qcMetricRatio(numerator,denominator){return {numerator,denominator}}

function qcMetricPercent({numerator,denominator}){
 return denominator>0?Number((100*numerator/denominator).toFixed(1))+'%':'—';
}

const qcMetricProgressColumns=['总任务 / 已完成','按时完成率'];

function qcProjectRiskGroups(sectionNote){
 return pcProjectRiskMetrics.map(([projectRiskKey,label])=>({
  section:'项目管理',sectionNote,label,columns:[label],projectRiskKey
 }));
}

// 岗位先筛选各自负责的项目。期末看在途存量，期间事件保留已完成项目及跨期风险。
function qcProjectRiskValues(projects,[start,end]){
 const active=projects.filter(p=>p.lightFrom<=end&&p.started<=end&&(!p.completed||p.completed>end));
 const events=ppRiskEvents(projects,{start,end});
 const values=[{lights:ppRiskLights.map(light=>active.filter(p=>p.light===light).length)}];
 for(const kind of ['new','closed']){
  values.push({lights:ppRiskLights.map(light=>events.filter(event=>event.kind===kind&&event.risk.light===light).length)});
 }
 return values;
}

function qcProjectRiskHelp(key,[start,end]){
 const shortDate=date=>date.slice(2).replaceAll('-','/');
 const dates=`${shortDate(start)}-${shortDate(end)}`;
 return {
  lights:`统计截至 ${end.slice(5).replaceAll('-','/')} 23:59:59 仍在进行的红灯项目数。黄灯、绿灯项目同理。`,
  newLights:`统计 ${dates} 新增的红灯 / 黄灯风险数`,
  closedLights:`统计 ${dates} 闭环的红灯 / 黄灯风险数`
 }[key];
}

function qcMetricProgress(total,completed,onTime){
 return [{total,completed},qcMetricRatio(onTime,total)];
}

const qcAccountMetrics=[
 ['整改总投入','Σ 所选项目「总投入」\n单项总投入 = 单量 ×（原始单件成本 + 改善新增单件成本）',row=>row.totalInvestment],
 ['整改总盈亏','Σ 所选项目「总盈亏」',row=>row.gain]
];
const qcAccountSource={emphasis:'《产品整改收益核算 （PQM&PQE）》',href:'https://alidocs.dingtalk.com/i/nodes/Amq4vjg890Z9O2g5ID5MznbDJ3kdP0wQ'};
function qcAccountHelp(cycle,label,formula){
 return {
  summary:`${label} = ${formula}\n数据源：${qcAccountSource.emphasis}`,
  items:[
   ['统计范围',`与整改收益明细一致，首批按闭环月、续批按出货月核算。\n周期 =「${cycle}」`],
   ['人员关联','按项目品质人员（PQM/PQE）和链群筛选']
  ],
  ...qcAccountSource
 };
}
function qcCorrectionInitiationMetric(cycle){
 const label=cycle+'整改立项数';
 const lifecycle=cycle==='新品'?'90天内新品':'大于90天老品';
 return {section:cycle+'品质',label,columns:[label],summaryTone:'green',help:{
  summary:label+' = 普通整改立项数 + 专项整改立项数',
  items:[['统计条件',`立项日期 ∈ 筛选日期\n生命周期 = ${lifecycle}\n按项目品质人员统计`],
   ['项目等级','S级、A级按整改项目立项时的等级分别统计。']]
 }};
}
// 新品和老品共用整改指标，顺序与人员对比表的数据列一致。
function qcCorrectionMetrics(cycle){
 const metric=(label,summaryTone,help)=>({section:cycle+'品质',label,columns:[label],summaryTone,help});
 return [
  qcCorrectionInitiationMetric(cycle),
  ...['普通整改','专项整改'].map(kind=>({
   ...metric(kind+'闭环率','green',qcCorrectionClosureHelp(cycle,kind)),goalKey:(cycle==='新品'?'new':'old')+(kind==='普通整改'?'Ordinary':'Special'),detail:'closure',cycle,kind
  })),
  ...qcAccountMetrics.map(([label,formula])=>metric(label,'purple',qcAccountHelp(cycle,label,formula)))
 ];
}
// 每个项目只归属一名品质人员。立项、应闭环、收益分别按各自日期归期。
function qcCorrectionValues(person,cycle,range,projects=qcCorrectionSource(range)){
 const rows=projects.filter(row=>row.correctionType.startsWith(cycle)&&row.owner===person.name&&qcPqmVisibleChain(person,row.category));
 const started=rows.filter(row=>qcPqmWithin(row.started,range));
 const ledger={action:'ledger',cycle,count:started.length};
 const accounts=new Map(rows.filter(row=>qcCorrectionHasResult(row,range))
  .map(row=>[row.id,qcCorrectionFinance(row,...range)]));
 const rates=['普通整改','专项整改'].map(kind=>{
  const due=rows.filter(row=>row.correctionType===cycle+kind&&row.started&&qcPqmWithin(row.closureDue,range));
  const closed=due.filter(row=>row.closed&&row.closed<=range[1]&&
   (accounts.get(row.id)??qcCorrectionFinance(row,row.closed,range[1])).effect==='整改有效');
  return qcMetricRatio(closed.length,due.length);
 });
 const totals=qcAccountTotals([...accounts.values()]);
 ledger.gradeCounts=Object.fromEntries(['S','A'].map(key=>[key,started.filter(row=>row.projectGrade===key).length]));
 ledger.byKind={};
 // 收益按核算期拆分，不能用本期立项或应闭环的项目代替。
 for(const kind of ['普通整改','专项整改']){
  ledger.byKind[kind]=started.filter(row=>row.correctionType===cycle+kind).length;
  const amounts=qcAccountTotals(rows.filter(row=>row.correctionType===cycle+kind&&accounts.has(row.id)).map(row=>accounts.get(row.id)));
  totals.forEach((total,index)=>(total.byKind??={})[kind]=amounts[index].amount);
 }
 return [ledger,...rates,...totals];
}
function qcCorrectionClosureHelp(cycle,kind){
 const metric=`${cycle}${kind}闭环率`;
 return {
  summary:`${metric} = 已闭环数 ÷ 应闭环数 × 100%`,emphasis:metric,
  items:[
   ['应闭环数',`计划闭环日期在所选周期内且截至统计日已到期的${cycle}${kind}项目数。含逾期未闭环项目，不含未到期的整改中项目。`],
   ['已闭环数','上述项目中，截至统计日已完成且整改成功的项目数。']
  ]
 };
}
function qcAccountTotals(rows){
 return qcAccountMetrics.map(([,,amount])=>({amount:rows.reduce((sum,row)=>sum+Math.round((amount(row)??0)*100),0)/100}));
}
