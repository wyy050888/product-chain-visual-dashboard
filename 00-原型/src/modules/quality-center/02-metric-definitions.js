function qcMetricRatio(numerator,denominator){return {numerator,denominator}}

function qcMetricPercent({numerator,denominator}){
 return denominator>0?Number((100*numerator/denominator).toFixed(1))+'%':'—';
}

const qcMetricProgressColumns=['总任务 / 已完成','按时完成率'];

function qcMetricProgress(total,completed,onTime){
 return [{total,completed},qcMetricRatio(onTime,total)];
}

const qcAccountMetrics=[
 ['整改总投入','Σ 所选项目「总投入」\n单项总投入 = 单台增加成本 × 销量（含工厂承担部分）',row=>row.totalInvestment??0],
 ['实际盈亏','Σ 所选项目「整改盈亏」',row=>row.gain]
];
const qcAccountSource={emphasis:'《整改核算收益清单》',href:'https://www.kdocs.cn/l/coMNYIj785V5'};
function qcAccountHelp(cycle,label,formula){
 return {
  summary:`${label} = ${formula}\n数据源：${qcAccountSource.emphasis}`,
  items:[
   ['统计范围',`验证完成月份 ∈ 筛选日期覆盖月份\n周期 =「${cycle}」`],
   ['人员关联','按 PQM/PQE 字段归属人员，并按链群筛选']
  ],
  ...qcAccountSource
 };
}
function qcCorrectionInitiationMetric(cycle){
 const label=cycle+'整改立项数';
 const lifecycle=cycle==='新品'?'90天内新品':'大于90天老品';
 return {section:cycle+'品质',label,columns:[label],summaryTone:'green',help:{
  summary:label+' = 普通整改立项数 + 专项整改立项数',
  items:[['统计条件',`立项日期 ∈ 筛选日期\n生命周期 = ${lifecycle}\n按项目经理统计`]]
 }};
}
function qcCorrectionClosureHelp(cycle,kind){
 const metric=`${cycle}${kind}闭环率`;
 return {
  summary:`${metric} = 闭环项目数 ÷ 本期立项数 × 100%`,emphasis:metric,
  items:[
   ['本期立项数',`立项日期 ∈ 筛选日期\n整改类型 =「${cycle}${kind}」\n按项目经理统计`],
   ['闭环项目数','本期立项中，截至当前已完成且整改成功的项目数']
  ]
 };
}
function qcAccountTotals(rows){
 return qcAccountMetrics.map(([,,amount])=>({amount:rows.reduce((sum,row)=>sum+amount(row),0)}));
}
function qcAccountValues(person,accounts,range,cycle){
 const months=range.map(date=>date.slice(0,7));
 const verified=qcPqmVisible(person,'pqmPqe',accounts)
  .filter(row=>row.cycle===cycle&&qcPqmWithin(row.verifiedAt?.slice(0,7),months));
 return qcAccountTotals(verified);
}
