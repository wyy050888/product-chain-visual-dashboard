function pcProjectPerson(value){
 const names=new Set(ppValues(value).filter(name=>typeof name==='string').map(name=>name.trim()).filter(name=>name&&name!=='待指定'&&name!=='—'));
 return names.size===1?[...names][0]:null;
}

function pcProductOwners(projects){
 const ownersBySpu=new Map();
 for(const {spuId,chain,productOwner} of projects){
  const person=pcProjectPerson(productOwner);
  if(!spuId||!person||upIdentity(spuId)?.chain!==chain)continue;
  if(!ownersBySpu.has(spuId))ownersBySpu.set(spuId,new Set());
  ownersBySpu.get(spuId).add(person);
 }
 return spuId=>{
  const spu=upIdentity(spuId);
  return pcProjectPerson(spu?.productOwner)??pcProjectPerson([...(ownersBySpu.get(spuId)??[])])??pcResponsibilitySamples[chains[spu?.chain]]?.products[spuId];
 };
}

const pcStartTypes=['self','selected','iteration','innovation'];
// 与全局产品规划共用去重后的项目。人员和部门均按链群取数，不依赖产品经理字段。
function pcProjectStarts(range){
 const period=pcMetricPeriod(range);
 const byType=pcStartTypes.map(type=>{
  const key=type+'Started';
  return [key,ppLifecycleCompletedProjects(ptProjectStages[key],'period',period)];
 });
 return categories=>Object.fromEntries(byType.map(([key,rows])=>
  [key,rows.filter(row=>categories.includes(row.category)).length]));
}

function pcProjectMetricCounts({projects,events}){
 const riskCounts=kind=>ppRiskLights.map(light=>events.filter(event=>event.kind===kind&&event.risk.light===light).length);
 return {
  lights:ppRiskLights.map(light=>projects.filter(row=>row.status===light&&row.projectState==='进行中').length),
  newLights:riskCounts('new'),
  closedLights:riskCounts('closed')
 };
}

function pcSumProjectMetrics(totals,values){
 for(const [key,total] of Object.entries(totals)){
  totals[key]=Array.isArray(total)?total.map((value,i)=>value+values[key][i]):total+values[key];
 }
}

// 立项含四类，上品只合计自研和自选。
function pcProjectTotals(values){
 return {...values,totalStarted:pcDashSum(pcStartTypes.map(type=>values[type+'Started'])),
  totalLaunched:pcDashSum([values.selfLaunched,values.selectedLaunched])};
}

// 风险事件按月累计，在手红黄灯项目数只取统计截止日的状态。
function pcProjectPeopleMetrics(chain,range){
 const people=new Map();
 for(let start=range.start;start<=range.end;){
  const monthEnd=bounds(pcPeoplePeriod('month',start)).end;
  const end=monthEnd<range.end?monthEnd:range.end;
  for(const [person,counts] of pcMonthlyProjectCounts(chain,{start,end})){
   const total=people.get(person);
   if(!total)people.set(person,counts);
   else{
    for(const key of ['newLights','closedLights']){
     total[key]=total[key].map((value,i)=>value+counts[key][i]);
    }
    total.lights=counts.lights;
   }
  }
  start=shiftDate(end,1);
 }
 return people;
}

function pcMonthlyProjectCounts(chain,range){
 const november=pcWithin(pcNovemberProjectSnapshot.end,range.start,range.end);
 const december=pcWithin(pcDecemberSampleDate,range.start,range.end);
 const projects=pcProjectMetricRows(range),events=ppRiskEvents(projects,range);
 const people=new Map();
 for(const name of pcMetricChains(chain)){
  const index=chains.indexOf(name);
  const assigned=projects.filter(row=>row.chain===index);
  const risks=events.filter(event=>event.project.chain===index);
  for(const person of pcMetricManagerNames(name)){
   // 12 月提供个人风险台账，11 月只覆盖已核实的字段。不得修改原始快照。
   const sample=december&&pcDecemberPeopleSamples[person];
   const verified=november&&pcNovemberProjectSnapshot.people[name]?.[person];
   const values=pcProjectMetricCounts({
    projects:sample?[]:assigned.filter(row=>pcProjectPerson(row.productOwner)===person),
    events:sample?[]:risks.filter(({risk})=>pcProjectPerson(risk.owner)===person)
   });
   const source=sample?.chain===name?sample.projects:verified;
   for(const key of Object.keys(values))if(source?.[key])values[key]=[...source[key]];
   if(people.has(person))pcSumProjectMetrics(people.get(person),values);
   else people.set(person,values);
  }
 }
 return people;
}
