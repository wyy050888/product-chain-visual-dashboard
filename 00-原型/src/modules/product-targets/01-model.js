// 每个周期整表写入，保留明确的 0 和未配置值。
const ptPrefix='product-chain-targets-v1/';
function ptRead(key,fallback){
 try{
  const raw=localStorage.getItem(ptPrefix+key);
  return raw===null?fallback:JSON.parse(raw);
 }catch{return fallback}
}
function ptWrite(key,value){
 localStorage.setItem(ptPrefix+key,JSON.stringify(value));
}
function ptBusinessTargets(year){
 // 经营目标只考核公司整体。兼容旧版存储，仅取公司值。
 const initial=[2025,2026].includes(year)?{efficiency:1700,price:185}:{};
 return ptRead('business/'+year,null)?.all??initial;
}
const ptProjectFields=[
 ['selfStarted','自研立项'],['selectedStarted','自选立项'],['iterationStarted','迭代立项'],
 ['selfLaunched','自研上品'],['selectedLaunched','自选上品']
];
function ptRoster(chain){
 return pcMetricSampleRoster(pcRoster(null)).filter(person=>!chain||person.chains.includes(chain));
}
const ptPlanningLabels=['市场分析报告','竞品分析报告','产品线规划'];
const ptPlanningKey=(year,q,chain)=>['planning',year,q,chain].join('/');
// 旧版 people 行前三列是个人企划总数，后三列是每月迭代上品。
function ptPlanningQuarter(year,q,roster){
 const legacy=ptRead('people/'+year+'/'+q,{});
 const plans={};
 for(const chain of ltCategories){
  const saved=ptRead(ptPlanningKey(year,q,chain),{});
  plans[chain]={};
  for(const person of roster){
   if(!person.chains.includes(chain))continue;
   const {name}=person;
   const fallback=legacy[name]?(person.chains.length===1?legacy[name]:null):pcQuarterlyPlanningSamples[year]?.[chain]?.[name];
   const row=saved[name]??fallback;
   plans[chain][name]=ptPlanningLabels.map((_,i)=>row?.[i]??null);
  }
 }
 return {plans,legacy};
}
function ptIterationQuarter(year,q,draft=false){
 const prefix=draft?'draft/':'';
 const saved=ptRead(prefix+'iteration/'+year+'/'+q,null);
 if(saved)return saved;
 if(draft&&ptRead('iteration/'+year+'/'+q,null))return null;
 const legacy=ptRead(prefix+'people/'+year+'/'+q,null);
 if(legacy)return Object.fromEntries(Object.entries(legacy).map(([name,row])=>[name,row.slice(3,6)]));
 if(draft)return null;
 return Object.fromEntries(ptRoster().map(({name})=>[name,Array(3).fill(pcMonthlyProjectSamples[year]?.[name]?.launched[2]??null)]));
}
function ptIterationPlan(name,period){
 const months=targetIndexes(period.mode,period.value);
 return ltAggregate(months.map(i=>ptIterationQuarter(period.year,1+Math.floor(i/3))[name]?.[i%3])).value;
}
function ptAllocationKey(period,chain){return ['allocation',period.year,period.value,chain].join('/')}
function ptMonthlyGoals(period,chain){
 const category=ltCategories.indexOf(chain);
 return ptProjectFields.map(([key])=>ltTargetFor(pcLifeStages[key],[category],period).value);
}
function ptMonthlyAllocation(period,chain){
 const saved=ptRead(ptAllocationKey(period,chain),null);
 if(saved)return saved;
 const roster=ptRoster(chain);
 const weights=roster.map(({name})=>pcPersonProjectTargets(name,period));
 const columns=ptMonthlyGoals(period,chain).map((total,i)=>{
  if(total===null||!roster.length)return [];
  const key=ptProjectFields[i][0];
  return splitTarget(total,weights.map(w=>w?.[key]??1));
 });
 return Object.fromEntries(roster.map(({name},i)=>[name,columns.map(col=>col[i]??null)]));
}
function ptRefresh(key){
 if(key.startsWith('performance/'))return;
 if(key.startsWith('operators/')){
  kpmRender();document.dispatchEvent(new Event('pb:turnover-targets-updated'));return;
 }
 if(key.startsWith('business/'))kpmRender();
 else if(!key.startsWith('draft/'))pcRefreshOutcomes();
}
window.addEventListener('storage',e=>{
 if(e.key===null){kpmRender();pcRefreshOutcomes()}
 else if(e.key.startsWith(ptPrefix))ptRefresh(e.key.slice(ptPrefix.length));
});
