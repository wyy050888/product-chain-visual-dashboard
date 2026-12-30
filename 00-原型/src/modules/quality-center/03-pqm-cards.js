// 岗位和个人共用链群业绩。同一链群有多位负责人时，岗位按原始记录统计一次。
function qcPqmPerformance([start,end]){
 const period=pcPeoplePeriod(qcPeopleState.mode,qcPeopleState.date);
 const allowed=chains.filter(chain=>qcIncludesChain('people-metrics',chain,'pqm'));
 const outcomes=pcLaunchOutcomes(period,{start,end},row=>allowed.includes(pfCategory(row)));
 const {fresh}=pcDashboardNewRows(period,{start,end},category=>allowed.includes(category));
 const pool=fresh.filter(row=>row.inNewPool);
 const cache=new Map();
 return categories=>{
  const scope=allowed.filter(name=>categories.includes(name));
  const key=scope.join('|');
  if(!cache.has(key)){
   const rows=pool.filter(row=>scope.includes(row.category));
   const totals=type=>{
    const d=nspOperatingTotals(type?rows.filter(row=>row.type===type):rows);
    return pcNewBusiness({sales:d.gsvCents==null?null:d.gsvCents/1e6,margin:d.profitRate,launch:outcomes(scope,type)},period,end,scope,type);
   };
   cache.set(key,[totals(''),totals('自研'),totals('自选')]);
  }
  return cache.get(key);
 };
}

function qcRefreshPqmLaunch(){
 const panel=document.querySelector('#qc-metric-pqm');
 if(!panel)return;
 if(!qcIsActive()||panel.closest('[hidden]')){delete panel.dataset.period;return}
 qualityEntryView?.qcPaintPeople?.(true);
}
window.addEventListener('business-rules-updated',qcRefreshPqmLaunch);
window.addEventListener('new-approval-updated',qcRefreshPqmLaunch);
window.addEventListener('new-revenue-updated',qcRefreshPqmLaunch);
