// 全部产品和新品分别配置，月度数量由各等级季度目标拆分。
function ptDashboardKey(year,chain){
 return ['dashboard',year,chain||'全部','汇总'].join('/');
}
// 各期分别考核在售产品数量。仅未配置的 2026 年使用样例，保留手动清空和 0。
function ptAllGradeRows(year){
 const saved=ptRead(ptDashboardKey(year,''),{});
 if(year!==2026||Object.values(saved).some(row=>kpmGradeOrder.some(k=>Object.hasOwn(row??{},'hit'+k))))return saved;
 const rows={...saved};
 for(const key of ['quarter1','quarter2','quarter3','quarter4','year1']){
  const goals=key==='year1'?{hitS:5,hitA:15,hitB:16,hitC:14}:{hitS:15,hitA:15,hitB:12,hitC:9};
  rows[key]={...rows[key],...goals};
 }
 return rows;
}
function ptGradeGoals(period,scope='',all=false){
 const data=scope===null||!['month','quarter','year'].includes(period.mode)?{}:all?ptAllGradeRows(period.year):ptGoalRows('new-grades',period.year,scope);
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
 const noScope=!categories.length;
 // 新品等级只按项目类型配置，上市数和销售目标还可以匹配链群。
 const byType=type=>{
  // 人员即使覆盖全部链群，仍取各链群目标，利润率按目标 GSV 加权。
  const sales=member&&categories.length>1
   ?newSalesAggregate(categories.map(category=>nspPeriodGoal(mode,end,[category],type)))
   :nspPeriodGoal(mode,end,categories,type);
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
