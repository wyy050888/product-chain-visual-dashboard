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
function pcProductLaunches(range,projects){
 const launchTypes={'自研':'自研','自选':'自选','产品迭代':'产品迭代','迭代':'产品迭代'};
 const iterations=new Set(kpmStrategySamples.filter(row=>row.category==='iteration').map(row=>row.newSpuId));
 const owner=pcProductOwners(projects),launches=[];
 for(const spu of sampleSpus){
  const {spuId,chain,developmentType}=spu;
  const person=owner(spuId);
  const type=iterations.has(spuId)?'产品迭代':launchTypes[developmentType];
  if(type&&pcWithin(upProduct(spu).actualLaunch,range.start,range.end))launches.push({type,chain,person});
 }
 return launches;
}

function pcProjectMetricCounts({projects,launches,events},range){
 const countable=projects.filter(pcProjectCountable);
 const riskCounts=kind=>ppRiskLights.map(light=>events.filter(event=>event.kind===kind&&event.risk.light===light).length);
 return {
  started:pcProjectTypeCounts(countable.filter(row=>pcWithin(row.started,range.start,range.end))),
  launched:pcProjectTypeCounts(launches),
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

// 合计只加自研和自选，缺少任一目标时不显示部分合计。
function pcProjectTotals(values){
 const sum=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)?a+b:null;
 return {...values,totalStarted:sum(values.selfStarted,values.selectedStarted),
  totalLaunched:sum(values.selfLaunched,values.selectedLaunched)};
}

function pcProjectPersonalValues(counts){
 const values=pcProjectTypeMetrics.flat().map(({key,count,index})=>[key,counts[count][index]]);
 return Object.fromEntries([...values,...pcProjectRiskMetrics.map(([key])=>[key,counts[key]])]);
}

function pcProjectPeopleMetrics(chain,range){
 const projects=pcProjectMetricRows(range),launches=pcProductLaunches(range,projects);
 const events=ppRiskEvents(projects,range),snapshot=pcActiveProjectSnapshot();
 const people=new Map();
 for(const name of pcMetricChains(chain)){
  const index=chains.indexOf(name),matches=row=>row.chain===index;
  const scope={projects:projects.filter(matches),launches:launches.filter(matches),
   events:events.filter(event=>matches(event.project))};
  for(const person of pcMetricManagerNames(name)){
   const values=pcProjectMetricCounts({
    projects:scope.projects.filter(row=>pcProjectPerson(row.productOwner)===person),
    launches:scope.launches.filter(row=>row.person===person),
    events:scope.events.filter(({risk})=>pcProjectPerson(risk.owner)===person)
   },range);
   // 已核对数替换对应人员的台账计算值。
   Object.assign(values,snapshot?.people[name]?.[person]);
   if(people.has(person))pcSumProjectMetrics(people.get(person),values);
   else people.set(person,values);
  }
 }
 return new Map([...people].map(([name,counts])=>[name,pcProjectPersonalValues(counts)]));
}
