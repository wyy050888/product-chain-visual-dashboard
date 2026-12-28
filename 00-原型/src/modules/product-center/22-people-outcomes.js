// 周、月视图沿用新品专项的季度考核，年度单独计算。明细筛选不改变部门口径。
function pcLaunchOutcomes(period,range,scope,owner){
 const annual=period.mode==='year';
 const assessment=nspSuccessPeriod(annual?period:pcPeoplePeriod('month',range.end),annual);
 assessment.end=range.end;
 const selected=annual?period:pcPeoplePeriod('quarter',range.end);
 const sales=pcWithModulePeriod('new',selected,()=>nspRows({...bounds(selected),cutoff:range.end}))
  .filter(row=>scope(row)&&row.successAssessment.included);
 const projects=sampleProjectSource.filter(scope);
 const byId=new Map(projects.map(p=>[p.id,pcProjectPerson(p.productOwner)]));
 const delivery=nspDeliveryAssessment(projects,nspDeliverySamples,nspDeliveryRange(assessment));
 const cost=nspCostAssessment(nspCostProjects().filter(scope),{start:assessment.start,cutoff:range.end});
 const records={
  salesSuccess:sales.map(row=>[owner?pcProjectPerson(row.members.map(member=>owner(member.spuId))):null,row.successAssessment.success]),
  onTimeLaunch:delivery.rows.map(row=>[byId.get(row.projectId),row.onTime]),
  costPass:cost.rows.map(row=>[pcProjectPerson(row.owner),row.passed])
 };
 const targets={salesSuccess:assessment.target,onTimeLaunch:brcNumber('new.deliveryRate'),costPass:brcNumber('new.costRate')};
 return name=>{
  const values={targets,label:annual?period.year+'年':assessment.label};
  for(const [key,rows] of Object.entries(records)){
   const assigned=name?rows.filter(([person])=>person===name):rows;
   const passed=assigned.filter(([,pass])=>pass).length,total=assigned.length;
   values[key]={passed,total,rate:msRatio(passed,total)};
  }
  return values;
 };
}

// 生命周期按月取整后再累计，避免季度切换时个人目标与三个月合计不一致。
const pcLifeStages={selfStarted:2,selectedStarted:3,iterationStarted:4,selfLaunched:0,selectedLaunched:1};
function pcLifecycleGoals(people,period,chain){
 const categories=pcMetricChains(chain).map(name=>ltCategories.indexOf(name));
 const goals=people.map(({name,sharedPlan})=>({iterationLaunched:sharedPlan?null:ptIterationPlan(name,period),delisted:0}));
 const add=(index,key,count)=>{
  const previous=goals[index][key];
  goals[index][key]=Number.isFinite(previous)&&Number.isFinite(count)?previous+count:null;
 };
 for(const key of Object.keys(pcLifeStages))for(const plan of goals)plan[key]=0;
 for(const indexInYear of targetIndexes(period.mode,period.value)){
  const p={mode:'month',year:period.year,value:indexInYear+1};
  for(const category of categories){
   const name=ltCategories[category];
   const allocations=ptMonthlyAllocation(p,name);
   const indices=people.flatMap((person,i)=>person.chains.includes(name)?[i]:[]);
   for(const i of indices){
    const values=allocations[people[i].name];
    ptProjectFields.forEach(([key],j)=>add(i,key,values?.[j]));
   }
   const goal=ltTargetFor(7,[category],p).value;
   const parts=Number.isFinite(goal)?splitTarget(goal,indices.map(()=>1)):[];
   indices.forEach((index,i)=>add(index,'delisted',parts[(i+indexInYear)%indices.length]));
  }
 }
 return goals;
}

function pcPeopleOutcomes(people,period,range,chain){
 const owner=pcProductOwners(sampleProjectRows());
 const launch=pcLaunchOutcomes(period,range,row=>chain===null||pfCategory(row)===chains[chain],owner);
 const plan=period.mode==='week'?pcPeoplePeriod('month',range.end):period;
 const goals=pcLifecycleGoals(people,plan,chain);
 const records=lifecycleCompletionProducts(7,period.mode==='week'?'year':'period',plan)
  .filter(row=>(chain===null||row.chain===chain)&&pcWithin(row.date,range.start,range.end));
 if(period.mode==='week'&&range.start.slice(0,4)!==range.end.slice(0,4)){
  const prior=pcPeoplePeriod('month',range.start);
  records.push(...lifecycleCompletionProducts(7,'period',prior).filter(row=>
   (chain===null||row.chain===chain)&&pcWithin(row.date,range.start,range.end)));
 }
 const owners=records.map(row=>owner(row.spuId));
 return {goals,launch,owner,delisted:name=>name?owners.filter(person=>person===name).length:records.length};
}

function pcRefreshOutcomes(){
 if(!pcIsActive()||pcPeopleState.view!=='metrics')return;
 const panel=document.querySelector('#dp-management #pc-people-metrics');
 if(panel)pcPaintPeopleMetrics(panel);
}
for(const event of ['business-rules-updated','new-approval-updated','lifecycle-targets-updated']){
 window.addEventListener(event,pcRefreshOutcomes);
}
