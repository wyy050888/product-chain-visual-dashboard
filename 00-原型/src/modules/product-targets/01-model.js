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
function ptQuarter(year,q){
 const samples=pcQuarterlyPlanningSamples[year]||{};
 const defaults=Object.fromEntries(ptRoster().map(({name})=>[name,[
  ...(samples[name]||[null,null,null]),...Array(3).fill(pcMonthlyProjectSamples[year]?.[name]?.launched[2]??null)
 ]]));
 return ptRead('people/'+year+'/'+q,defaults);
}
function ptIterationPlan(name,period){
 const months=targetIndexes(period.mode,period.value);
 return ltAggregate(months.map(i=>ptQuarter(period.year,1+Math.floor(i/3))[name]?.[3+i%3])).value;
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
 if(key.startsWith('business/'))kpmRender();
 else if(!key.startsWith('draft/'))pcRefreshOutcomes();
}
window.addEventListener('storage',e=>{
 if(e.key===null){kpmRender();pcRefreshOutcomes()}
 else if(e.key.startsWith(ptPrefix))ptRefresh(e.key.slice(ptPrefix.length));
});
