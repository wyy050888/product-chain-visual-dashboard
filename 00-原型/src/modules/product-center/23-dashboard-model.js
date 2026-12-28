// 仅按人员大盘的周期、权限和链群取数，不带入其他模块的搜索及临时筛选。
function pcDashboardMetrics(period,range,chain,owner){
 const {start,end}=range,company=chain===null;
 const scoped=row=>company||row.chain===chain;
 const poolPeriod=period.mode==='year'?period:pcPeoplePeriod('quarter',end);
 const plan=nspStructurePlan(poolPeriod);
 plan.end=end;
 const series=pcWithModulePeriod('new',poolPeriod,()=>nspRows({start:plan.start,cutoff:end}));
 const newBySpu=new Map();
 for(const row of series){
  if(!company&&pfCategory(row)!==chains[chain])continue;
  for(const member of row.members){
   newBySpu.set(member.spuId,{...member,inPool:row.inNewPool,person:owner(member.spuId)});
  }
 }
 const products=[],seen=new Set();
 for(const row of productRows(false)){
  const identity=upIdentity(row);
  if(!identity||!scoped(identity)||seen.has(identity.spuId)||!kpmListedBy(upProduct(identity),end,'all'))continue;
  seen.add(identity.spuId);
  const facts=upSummary(identity,start,end);
  const level=kpmClassifyGrade(facts.gsvCents/1e6,facts.profitRate,facts.sales,period.mode);
  products.push({person:owner(identity.spuId),facts:{...facts,netSales:facts.sales-facts.returned},level});
 }
 const fresh=[...newBySpu.values()].map(member=>{
  const identity=upIdentity(member.spuId),product=upProduct(identity);
  return {...member,current:upSummary(identity,start,end),listed:kpmIsNewLaunch(product,start,end)&&kpmListedBy(product,end,'all')};
 });
 const innovation=pcProjectMetricRows(range).filter(p=>scoped(p)&&pcProjectCountable(p)&&
  ppProjectType(p.type)==='创新研发'&&pcWithin(p.started,start,end)).map(p=>pcProjectPerson(p.productOwner));
 const innovationGoal=ltTargetFor(ltInnovationStage,pcMetricChains(chain).map(c=>ltCategories.indexOf(c)),period).value;
 const newGoals=nspPeriodGoal(period.mode,end),business=ptBusinessTargets(period.year);
 const monthly=period.mode==='month',month=Number(end.slice(5,7));
 // 按累计目标拆月，保证各级合计与新品专项的月度上市目标一致。
 let cumulative=0;
 const levelTargets=Object.fromEntries(kpmGradeOrder.map(k=>{
  const before=cumulative;
  cumulative+=plan.targets[k];
  return [k,monthly?ltMonthValue(cumulative,month)-ltMonthValue(before,month):plan.targets[k]];
 }));
 // 公司数量目标未拆到个人和链群，不用公司总量判个人达成。
 return name=>{
  const overall=company&&!name,assigned=row=>!name||row.person===name;
  const all=products.filter(assigned),mine=fresh.filter(assigned),pool=mine.filter(m=>m.inPool);
  const sales=nspOperatingTotals(pool),stats=kpmSalesIndicators(all.map(row=>row.facts));
  const returns=nspReturnAchievement([{members:pool}],plan);
  const assessed=nspStructureActuals([{members:pool}],plan);
  const levels=monthly?nspStructureActuals([{members:pool}],{start,end,mode:'month'}):assessed;
  const structureGoals=overall?levelTargets:{};
  const sa=assessed.S+assessed.A,saGoal=overall?plan.targets.S+plan.targets.A:null;
  const countGoal=nspStructureTotal(plan.targets);
  return {
   mode:period.mode,year:period.year,
   sales:sales.gsvCents===null?null:sales.gsvCents/1e6,margin:sales.profitRate,
   efficiency:stats.efficiency.wanPerSpu,price:stats.averageCents===null?null:stats.averageCents/100,
   targets:overall?{sales:newGoals.gsv,margin:newGoals.margin,...business}:{},
   levels,structureGoals,returns,sa,saGoal,returnGoal:brcNumber('new.returnAchievementRate'),
   listed:mine.filter(m=>m.listed).length,listedGoal:overall?(monthly?ltMonthValue(countGoal,month):countGoal):null,
   hits:Object.fromEntries(['S','A'].map(k=>[k,all.filter(p=>p.level===k).length])),
   innovation:name?innovation.filter(person=>person===name).length:innovation.length,
   innovationGoal:name?null:innovationGoal
  };
 };
}
