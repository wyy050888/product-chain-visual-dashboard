// 全部产品和新品分别配置，月度数量由各等级季度目标拆分。
function ptDashboardKey(year,chain){
 return ['dashboard',year,chain||'全部','汇总'].join('/');
}
function ptAllGradeTargets(year){
 const data=ptRead(ptDashboardKey(year,''),{});
 // 仅为尚未设置等级目标的 2026 年提供初始值，保留用户的零值和清空记录。
 if(+year!==2026||Object.values(data).some(row=>kpmGradeOrder.some(k=>Object.hasOwn(row??{},'hit'+k))))return data;
 const initial={
  quarter1:{hitS:33,hitA:30,hitB:36,hitC:42},
  quarter2:{hitS:36,hitA:33,hitB:35,hitC:40},
  quarter3:{hitS:40,hitA:35,hitB:32,hitC:38},
  quarter4:{hitS:45,hitA:39,hitB:30,hitC:36},
  year1:{hitS:46,hitA:41,hitB:32,hitC:37}
 };
 for(const [key,values] of Object.entries(initial))data[key]={...data[key],...values};
 return data;
}
function ptGradeGoals(period,scope='',all=false){
 const data=scope===null||!['month','quarter','year'].includes(period.mode)?{}:all?ptAllGradeTargets(period.year):ptGoalRows('new-grades',period.year,scope);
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
