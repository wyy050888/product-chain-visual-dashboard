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
 // 公司年度指标与产品管理共用。
 const initial=[2025,2026].includes(year)?{efficiency:1700,price:185}:{};
 return ptRead('business/'+year,null)?.all??initial;
}
const ptPlanningLabels=['市场分析报告','竞品分析报告','产品线规划'];
const ptQuarters=['Q1','Q2','Q3','Q4'];
const ptTaskKey=year=>'chain-tasks/'+year;

// 沿用原有季度总量，固定到链群，人员变动不影响目标。
const ptQuarterlyTaskSamples={
 2026:{环境:[11,8,4],清洁:[8,6,2],厨电:[3,3,1],'个护&健康':[2,1,1]}
};
function ptChainTaskQuarter(year,chain,quarter){
 // 仅兼容原本按链群保存的明细，不能由人员名单倒推目标。
 const saved=ptRead(['planning',year,quarter,chain].join('/'),null);
 if(!saved)return ptQuarterlyTaskSamples[year]?.[chain]??[];
 const rows=Object.values(saved);
 return ptPlanningLabels.map((_,i)=>{
  const counts=rows.map(row=>row?.[i]).filter(Number.isFinite);
  return counts.length?targetSum(counts):null;
 });
}
function ptChainTasks(year,type=''){

 const overrides=ptRead(ptTaskKey(year),{});
 return Object.fromEntries(ltCategories.map(chain=>{
  const key=type?chain+'/'+type:chain;
  if(overrides[key])return [chain,overrides[key]];
  if(type)return [chain,ptPlanningLabels.map(()=>Array(5).fill(null))];
  const quarters=ptQuarters.map((_,q)=>ptChainTaskQuarter(year,chain,q+1));
  return [chain,ptPlanningLabels.map((_,i)=>[...quarters.map(row=>row[i]??null),(ptQuarterlyTaskSamples[year]?.[chain]?.[i]*4)||null])];
 }));
}
function ptQuarterGoal(values,period){
 if(period.mode==='year')return values[4]??null;
 if(period.mode==='month')return ltMonthValue(values[Math.floor((period.value-1)/3)],period.value);
 return values[period.value-1]??null;
}
function ptRefresh(key){
 if(key.startsWith('performance/'))return;
 if(key.startsWith('operators/')){
  kpmRender();document.dispatchEvent(new Event('pb:turnover-targets-updated'));return;
 }
 if(['business/','dashboard/','market/'].some(prefix=>key.startsWith(prefix)))kpmRender();
 if(!key.startsWith('draft/'))pcRefreshOutcomes();
}
window.addEventListener('storage',e=>{
 if(e.key===null){kpmRender();pcRefreshOutcomes()}
 else if(e.key.startsWith(ptPrefix))ptRefresh(e.key.slice(ptPrefix.length));
});
