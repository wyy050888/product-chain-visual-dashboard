// 周、月视图沿用新品专项的季度考核，年度单独计算。明细筛选不改变部门口径。
function pcLaunchPeriod(period,range){
 const annual=period.mode==='year';
 const assessment=nspSuccessPeriod(annual?period:pcPeoplePeriod('month',range.end),annual);
 assessment.end=range.end;
 return assessment;
}
function pcLaunchProjectType(p){return ppProjectType(p.type)?.replace(/开发$/,'')}

// 人员按负责链群考核。只带入本次点击的范围，避免与新品专项的临时筛选相互影响。
function pcOpenLaunchDetail(key,type,person,chain,period,range){
 const allowed=chain===null?person?.chains??null:[chains[chain]].filter(name=>!person||person.chains.includes(name));
 const filters={...nspDefaultFilters,category:'all',allowed,developmentType:type};
 const assessment=pcLaunchPeriod(period,range);
 if(key==='costPass')return nspOpenCost(nspCostSummary(assessment,filters),filters);
 if(key!=='salesSuccess'&&key!=='returns')return;
 const totalLabel=person?person.displayName+'汇总':'部门汇总';
 return nspOpenAssessment(null,'all',assessment.annual?'year':'quarter',key==='returns'?'returns':'sales',
  {source:pcMetricPeriod(range),filters,totalLabel});
}

function pcLaunchOutcomes(period,range,scope){
 const assessment=pcLaunchPeriod(period,range),{annual}=assessment;
 const selected=annual?period:pcPeoplePeriod('quarter',range.end);
 const sales=pcWithModulePeriod('new',selected,()=>nspRows({...bounds(selected),cutoff:range.end}))
  .filter(row=>scope(row)&&row.successAssessment.included);
 const projects=sampleProjectSource.filter(scope);
 const byId=new Map(projects.map(p=>[p.id,p]));
 const delivery=nspDeliveryAssessment(projects,nspDeliverySamples,nspDeliveryRange(assessment));
 const costs=nspCostProjects().filter(scope),costById=new Map(costs.map(p=>[p.id,p]));
 const cost=nspCostAssessment(costs,{start:assessment.start,cutoff:range.end});
 const record=(row,pass,type)=>({category:pfCategory(row),type,pass});
 const records={
  salesSuccess:sales.map(row=>record(row,row.successAssessment.success,row.developmentType)),
  onTimeLaunch:delivery.rows.map(row=>record(row,row.onTime,pcLaunchProjectType(byId.get(row.projectId)))),
  costPass:cost.rows.map(row=>record(costById.get(row.id),row.passed,pcLaunchProjectType(row)))
 };
 const targets={salesSuccess:assessment.target,onTimeLaunch:brcNumber('new.deliveryRate'),costPass:brcNumber('new.costRate')};
 return (categories,type)=>{
  const values={targets,label:annual?period.year+'年':assessment.label};
  for(const [key,rows] of Object.entries(records)){
   const assigned=rows.filter(row=>(!categories||categories.includes(row.category))&&(!type||type===row.type));
   const passed=assigned.filter(row=>row.pass).length,total=assigned.length;
   values[key]={passed,total,rate:msRatio(passed,total)};
  }
  return values;
 };
}

function pcPeopleOutcomes(people,period,range,chain){
 const owner=pcProductOwners(sampleProjectRows());
 const launch=pcLaunchOutcomes(period,range,row=>chain===null||pfCategory(row)===chains[chain]);
 const plan=period.mode==='week'?pcPeoplePeriod('month',range.end):period;
 const goals=people.map(person=>ptProjectTargets(plan,person.chains));
 const records=lifecycleCompletionProducts(7,period.mode==='week'?'year':'period',plan)
  .filter(row=>(chain===null||row.chain===chain)&&pcWithin(row.date,range.start,range.end));
 if(period.mode==='week'&&range.start.slice(0,4)!==range.end.slice(0,4)){
  const prior=pcPeoplePeriod('month',range.start);
  records.push(...lifecycleCompletionProducts(7,'period',prior).filter(row=>
   (chain===null||row.chain===chain)&&pcWithin(row.date,range.start,range.end)));
 }
 const owners=records.map(row=>owner(row.spuId));
 return {goals,launch,delisted:name=>name?owners.filter(person=>person===name).length:records.length};
}

function pcRefreshOutcomes(){
 if(!pcIsActive()||pcPeopleState.view!=='metrics')return;
 const panel=document.querySelector('#dp-management #pc-people-metrics');
 if(panel)pcPaintPeopleMetrics(panel);
}
for(const event of ['business-rules-updated','new-approval-updated','lifecycle-targets-updated']){
 window.addEventListener(event,pcRefreshOutcomes);
}
