// 人员卡片和部门汇总都按负责链群读取产品链目标。
const ptProjectStages={
 selfStarted:2,selectedStarted:3,iterationStarted:4,innovationStarted:ltInnovationStage,
 selfLaunched:0,selectedLaunched:1,delisted:7
};
function ptProjectTargets(period,assigned){
 const categories=ltCategories.flatMap((name,c)=>assigned.includes(name)?[c]:[]);
 const goals=Object.fromEntries(Object.entries(ptProjectStages).map(([key,stage])=>
  [key,ltTargetFor(stage,categories,period).value]));
 goals.iterationLaunched=ltAggregate(categories.map(c=>ltPlanPeriod(period.year,c,ltIterationLaunch.id,period))).value;
 return goals;
}
