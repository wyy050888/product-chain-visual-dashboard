// 从原始项目取数，不使用项目进度页的演示补价，也不把无供价类型的旧金额当作工厂供价。
function nspCostVersions(project){
 const versions=new Map();
 for(const [field,key] of [['targetCosts','target'],['finalQuotes','final']]){
  if(!Array.isArray(project[field])||project.sampleFields?.includes(field))continue;
  for(const line of project[field]){
   const version=String(line?.version??'').trim();
   const id=version==='无'?'':version;
   if(!versions.has(id))versions.set(id,{version:id||'未标版本'});
   const item=versions.get(id);
   // 同版本有冲突报价时不任取一笔。金额转为分后比较。
   const price=key==='final'&&ppProjectType(project.type)==='产品迭代'?line?.after:line?.factory;
   const amount=Number.isFinite(price)?Math.round(price*100):null;
   item[key]=key in item&&item[key]!==amount?null:amount;
  }
 }
 return [...versions.values()].map(({version,target=null,final=null})=>{
  const diff=target===null||final===null?null:final-target;
  return {version,target,final,diff};
 });
}

// 没有明确任务记录时不从项目进度、封样评审或其他报价阶段推断完成状态。
function nspSealQuoteTask(project,cutoff){
 const tasks=[...(project.tasks||[]),...(project.stageData||[]).flatMap(s=>s.tasks||[])];
 const quotes=tasks.filter(t=>t.name?.trim()==='封样报价');
 const owners=[...new Set(quotes.map(t=>String(t.owner??'').trim()).filter(Boolean))];
 // 同一项目多次封样报价时，展示截至统计日最近一次实际完成日期。
 let complete=false,quoteDate=null;
 for(const t of quotes){
  const date=ppDate(t.completedAt?.slice(0,10))||ppDate(t.actual?.slice(0,10));
  if(date&&date>cutoff)continue;
  if(!(t.done===true||t.status==='已完成'||(t.done==null&&!t.status&&date)))continue;
  complete=true;
  if(date&&(!quoteDate||date>quoteDate))quoteDate=date;
 }
 return {complete,quoteDate,buyer:owners.join('、')};
}

function nspCostAssessment(projects,{start,cutoff}){
 const rows=[];
 for(const p of new Map(projects.map(p=>[p.id,p])).values()){
  const type=ppProjectType(p.type);
  if(!['自研开发','自选开发','产品迭代'].includes(type)||['已取消','已暂停','已暂停/取消'].includes(p.projectState))continue;
  const launch=ppDate(p.actualLaunch??p.actual);
  if(!launch||launch<start||launch>cutoff)continue;
  const versions=nspCostVersions(p),{complete,buyer,quoteDate}=nspSealQuoteTask(p,cutoff);
  const missingFinal=!versions.length||versions.some(v=>v.final===null);
  const missingTarget=!versions.length||versions.some(v=>v.target===null);
  const over=versions.some(v=>v.diff>0);
  const passed=!missingFinal&&!missingTarget&&!over;
  const followUp=missingFinal&&complete;
  rows.push({id:p.id,name:p.name,type,image:p.image,salesChannels:projectSalesChannelValue(p),
   productGrade:ppNormalizeProductGrade(p.productGrade??p.developmentGrade??p['研发等级']),owner:p.productOwner,buyer,launch,quoteDate,versions,passed,over,missingTarget,missingFinal,followUp});
 }
 // 优先展示封样任务已完成仍缺报价的项目，每个项目只计一次。
 rows.sort((a,b)=>Number(b.followUp)-Number(a.followUp)||Number(a.passed)-Number(b.passed)||b.launch.localeCompare(a.launch));
 const total=rows.length,passed=rows.filter(p=>p.passed).length;
 return {rows,start,cutoff,total,passed,failed:total-passed,followUp:rows.filter(p=>p.followUp).length,rate:total?passed/total*100:null};
}


function nspCostProjects(){
 // 仅在原始台账整体没有实际上市日期时启用样例，筛选结果为空时不补数据。
 const demo=sampleProjectSource.length>0&&!sampleProjectSource.some(p=>ppDate(p.actualLaunch??p.actual));
 return demo?nspCostSamples:sampleProjectSource;
}
function nspCostSummary({start,end,label,annual},filters=nspDrawerFilters()){
 const origin=nspSelectedOrigin(filters);
 const scope=nspCostProjects().filter(p=>(filters.allowed===null||filters.allowed.includes(pfCategory(p)))&&pfIncludes(filters.category,pfCategory(p))
  &&(origin==='all'||nspSelectionType(p,p.id)===origin)
  &&pfIncludes(filters.season,p.season)&&pfIncludes(filters.brand,p.brand)
  &&pfIncludes(filters.developmentType,ppProjectType(p.type).replace(/开发$/,'')));
 return {...nspCostAssessment(scope,{start,cutoff:end}),label,annual};
}
