// 全部产品和新品分别配置，月度数量由各等级季度目标拆分。
function ptDashboardKey(year,chain){
 return ['dashboard',year,chain||'全部','汇总'].join('/');
}
function ptGradeGoals(period,scope='',all=false){
 const data=scope===null||!['month','quarter','year'].includes(period.mode)?{}:all?ptRead(ptDashboardKey(period.year,''),{}):ptGoalRows('new-grades',period.year,scope);
 const row=data[ptPeriodKey(period)]||{};
 return Object.fromEntries(kpmGradeOrder.map(k=>{
  const n=row[all?'hit'+k:k]??null;
  return [k,period.mode==='month'?ltMonthValue(n,period.value):n];
 }));
}
function ptListingGoal(period,categories,type=''){
 const indices=categories.map(c=>ltCategories.indexOf(c)).filter(i=>i>=0);
 const stages=type==='自研'?[0]:type==='自选'?[1]:[0,1];
 return ltAggregate(stages.map(stage=>ltTargetFor(stage,indices,period).value)).value;
}
function ptDashboardGoals(period,chain,member,end){
 const {year,mode}=period,scope=chain===null?'':chains[chain],company=!scope&&!member;
 const categories=ltCategories.filter(c=>(!scope||c===scope)&&(!member||member.chains.includes(c)));
 const noScope=member&&categories.length===ltCategories.length;
 // 新品等级只按项目类型配置，上市数和销售目标还可以匹配链群。
 const byType=type=>{
  const sales=noScope?{}:nspPeriodGoal(mode,end,categories,type);
  const structureGoals=ptGradeGoals(period,company?type:null);
  const saGoal=ltAggregate([structureGoals.S,structureGoals.A]).value;
  const listedGoal=noScope||!['month','quarter','year'].includes(mode)?null:ptListingGoal(period,categories,type);
  return {structureGoals,saGoal,listedGoal,goals:{sales:sales.gsv,margin:sales.margin}};
 };
 const hitGoals=ptGradeGoals(period,company?'':null,true);
 const {efficiency,price}=company&&mode==='year'?ptBusinessTargets(year):{};
 const all=byType('');
 return {...all,hitGoals,goals:{...all.goals,efficiency,price},self:byType('自研'),selected:byType('自选')};
}
