function qcMetricRatio(numerator,denominator){return {numerator,denominator}}

function qcMetricPercent({numerator,denominator}){
 return denominator>0?Number((100*numerator/denominator).toFixed(1))+'%':'—';
}

const qcMetricProgressColumns=['总任务 / 已完成','按时完成率'];

function qcMetricProgress(total,completed,onTime){
 return [{total,completed},qcMetricRatio(onTime,total)];
}

const qcAccountMetrics=[
 ['改进总收益','总收益','income'],
 ['改进总投入','总投入','cost'],
 ['改进项目净收益','项目净收益','netIncome']
];
const qcAccountSource={emphasis:'《整改核算收益清单》',href:'https://www.kdocs.cn/l/coMNYIj785V5'};
function qcAccountHelp(cycle,field){
 return {
  summary:`按 PQM/PQE 归属人员，汇总《整改核算收益清单》中验证完成日期在所选时段内、周期为「${cycle}」的项目「${field}」金额（元）。`,
  ...qcAccountSource
 };
}
function qcCorrectionClosureHelp(cycle,kind){
 const metric=`${cycle}${kind}闭环率`;
 return {
  summary:`${metric} = 闭环项目数 ÷ 本期立项数 × 100%`,emphasis:metric,
  items:[
   ['本期立项数',`按项目经理统计所选期间内立项的${cycle}${kind}项目数。`],
   ['闭环项目数','上述立项项目中，已完成且整改成功的项目数。']
  ]
 };
}
function qcAccountValues(person,accounts,range,cycle){
 const verified=qcPqmVisible(person,'pqmPqe',accounts).filter(row=>row.cycle===cycle&&qcPqmWithin(row.verifiedAt,range));
 return qcAccountMetrics.map(([,,key])=>({amount:verified.reduce((sum,row)=>sum+row[key],0)}));
}
