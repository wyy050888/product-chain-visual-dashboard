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

// 企划样例按市场、竞品、产品线排列。1～3 为季内交付月份，0 为本链群不安排。
// 各链群每季合计 3、3、1 份。每月各安排一份市场分析和竞品分析。
const ptTaskSampleMonths={
 2026:{环境:[1,1,1],清洁:[2,2,0],厨电:[3,0,0],'个护&健康':[0,3,0]}
};
function ptChainTaskQuarter(year,chain,quarter,defaults){
 // 仅兼容原本按链群保存的明细，不能由人员名单倒推目标。
 const saved=ptRead(['planning',year,quarter,chain].join('/'),null);
 if(!saved)return defaults;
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
  const defaults=ptTaskSampleMonths[year]?.[chain]?.map(month=>Number(month>0))??[];
  const quarters=ptQuarters.map((_,q)=>ptChainTaskQuarter(year,chain,q+1,defaults));
  return [chain,ptPlanningLabels.map((_,i)=>[...quarters.map(row=>row[i]??null),defaults.length?defaults[i]*4:null])];
 }));
}
function ptPeriodTasks(period,type){
 const {year,value,mode}=period,tasks=ptChainTasks(year,type);
 const custom=ptRead(ptTaskKey(year),{});
 return Object.fromEntries(ltCategories.map(chain=>{
  // 手动配置和导入的任务仍沿用季度均分、余数优先的规则。
  const useSchedule=mode==='month'&&!type&&!custom[chain]&&!ptRead(['planning',year,Math.ceil(value/3),chain].join('/'),null);
  const due=useSchedule?ptTaskSampleMonths[year]?.[chain]:null;
  return [chain,tasks[chain].map((values,i)=>ptQuarterGoal(values,period,due?.[i]))];
 }));
}
function ptQuarterGoal(values,period,dueMonth){
 if(period.mode==='year')return values[4]??null;
 if(period.mode==='month'){
  const total=values[Math.floor((period.value-1)/3)];
  if(total===1&&dueMonth)return Number((period.value-1)%3+1===dueMonth);
  return ltMonthValue(total,period.value);
 }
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
