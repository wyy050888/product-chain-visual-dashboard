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
function qcAccountValues(person,accounts,range,cycle){
 const verified=qcPqmVisible(person,'pqmPqe',accounts).filter(row=>row.cycle===cycle&&qcPqmWithin(row.verifiedAt,range));
 return qcAccountMetrics.map(([,,key])=>({amount:verified.reduce((sum,row)=>sum+row[key],0)}));
}
