// 产品与品质岗位共用在池范围和期间经营数据，避免带入新品专项的临时筛选。
function pcDashboardNewRows(period,range,includes){
 const {end}=range;
 const poolPeriod=period.mode==='year'?period:pcPeoplePeriod('quarter',end);
 const plan=nspStructurePlan(poolPeriod);
 plan.end=end;
 const series=pcWithModulePeriod('new',poolPeriod,()=>nspRows({start:plan.start,cutoff:end}));
 // 保留每个简称的首发日期和成员，月度业绩与季度考核分别取数。
 const fresh=series.filter(row=>includes(pfCategory(row))).map(row=>({
  ...row,category:pfCategory(row),type:row.developmentType,current:nspSeriesPeriodFacts(row,range)
 }));
 return {plan,fresh};
}

// 业务目标按链群和项目类型分别取数。规模达成与销售达成共用封顶和时间进度口径。
const pcScaleRule='新品规模达成率 =（新品 GSV × 新品利润率）÷（目标 GSV × 目标利润率）× 100%，最高 100%。偏差 = 达成率 − 时间进度。自研和自选分别使用对应的目标。';
function pcNewBusiness(actual,period,end,categories,type='',goal=nspPeriodGoal(period.mode,end,categories,type)){
 const sales=actual.sales,margin=actual.margin;
 const gsv=goal.gsv??goal.sales;
 const progress=['quarter','year'].includes(period.mode)?msProgress(period):null;
 const scale=gsv>0&&goal.margin>0&&Number.isFinite(sales)&&Number.isFinite(margin)
  ?msAchievementRatio(sales*margin,gsv*goal.margin):null;
 return {...actual,scale,targets:{sales:gsv,margin:goal.margin,scale:scale==null?null:progress}};
}
function pcDashboardMetrics(period,range,chain,launch){
 const {start,end}=range,company=chain===null;
 const scoped=row=>company||row.chain===chain;
 const {plan,fresh}=pcDashboardNewRows(period,range,category=>company||category===chains[chain]);
 const products=[],seen=new Set();
 for(const row of productRows(false)){
  const identity=upIdentity(row);
  if(!identity||!scoped(identity)||seen.has(identity.spuId)||!kpmListedBy(upProduct(identity),end,'all'))continue;
  seen.add(identity.spuId);
  const facts=upSummary(identity,start,end);
  const level=kpmClassifyGrade(facts.gsvCents/1e6,facts.profitRate,facts.sales,period.mode);
  const type=nspSeriesFor(upProduct(identity),end).developmentType;
  products.push({category:pfCategory(identity),type,facts:{...facts,netSales:facts.sales-facts.returned},level});
 }
 const monthly=period.mode==='month';
 const iterationSpus=new Set(kpmStrategySamples.filter(row=>row.category==='iteration'&&row.newSpuId).map(row=>row.newSpuId));
 const isIteration=row=>row.type==='产品迭代'||row.members.some(member=>iterationSpus.has(member.spuId));
 // 同一批明细分别计算整体和两类实际值。未分类产品仅纳入整体。
 const cache=new Map();
 function actuals(categories,type){
  const key=JSON.stringify([categories,type]);
  if(cache.has(key))return cache.get(key);
  const matches=row=>(!categories||categories.includes(row.category))&&(!type||row.type===type);
  const all=products.filter(matches),newRows=fresh.filter(matches),pool=newRows.filter(row=>row.inNewPool);
  const sales=nspOperatingTotals(pool),stats=kpmSalesIndicators(all.map(row=>row.facts));
  const levels=nspStructureActuals(newRows,monthly?{start,end,mode:'month'}:plan);
  const metrics={
   sales:sales.gsvCents===null?null:sales.gsvCents/1e6,margin:sales.profitRate,
   efficiency:stats.efficiency.wanPerSpu,price:stats.averageCents===null?null:stats.averageCents/100,
   launch:launch(categories,type),returns:nspReturnAchievement(pool,plan),
   levels,sa:levels.S+levels.A,listed:kpmNewLaunchCount(newRows,start,end),
   iterationListed:type?null:kpmNewLaunchCount(newRows.filter(isIteration),start,end),
   hits:Object.fromEntries(kpmGradeOrder.map(k=>[k,all.filter(p=>p.level===k).length]))
  };
  cache.set(key,metrics);
  return metrics;
 }
 return person=>{
  // 名单已按权限和所选链群收窄。部门独立取数，避免多名经理共管时重复累计。
  const categories=person?.chains;
  const {listedGoal,hitGoals,structureGoals,saGoal,goals,self,selected}=ptDashboardGoals(period,chain,person,end);
  const scope=ltCategories.filter(c=>(company||c===chains[chain])&&(!categories||categories.includes(c)));
  const part=(type,targets)=>({
   ...pcNewBusiness(actuals(categories,type),period,end,scope,type,targets.goals),
   listedGoal:targets.listedGoal,structureGoals:targets.structureGoals,saGoal:targets.saGoal
  });
  const all=pcNewBusiness(actuals(categories,''),period,end,scope,'',goals);
  const selfData=part('自研',self),selectedData=part('自选',selected);
  // 上品与新品上市共用简称首销日和链群范围，不能累加共管人员的结果。
  return {
   ...all,self:selfData,selected:selectedData,
   listings:{selfLaunched:selfData.listed,selectedLaunched:selectedData.listed,iterationLaunched:all.iterationListed},
   mode:period.mode,year:period.year,value:period.value,targets:{...goals,...all.targets},hitGoals,structureGoals,
   saGoal,returnGoal:brcNumber('new.returnAchievementRate'),
   listedGoal,department:company&&!person,individual:!!person,marketChains:company&&!person?null:scope
  };
 };
}
