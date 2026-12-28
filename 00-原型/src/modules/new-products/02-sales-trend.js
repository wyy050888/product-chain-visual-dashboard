// 右上角决定回看周期。按每期截止日判断是否在池，避免用今天的名单回算历史。
function nspSalesTrend(rows,period){
 const selected=upWindow(period),{end}=selected;
 // 趋势最细按月，日区间也从截止日所在月回看，不影响卡片和平台图的统计区间。
 const mode=period.mode==='day'?'month':period.mode;
 const count={month:12,quarter:8,year:2}[mode];
 const periods=salesComboPeriods(mode,end,end,count);
 const chain=nspChainSales(periods);
 const members=new Map();
 for(const row of nspFilterRows(rows)){
  for(const {spuId} of row.members){
   if(members.has(spuId))continue;
   const identity=upIdentity(spuId);
   members.set(spuId,{identity,product:upProduct(identity),exit:row.poolExitDate});
  }
 }
 function summarize(range){
  const pool=[];
  let fresh=0,sold=0;
  for(const {identity,product,exit} of members.values()){
   if(kpmIsNewLaunch(product,range.start,range.end)&&kpmListedBy(product,range.end,'all'))fresh++;
   if(product.actualLaunch>range.end||!nspIsInPool(exit,range.end))continue;
   const current=upSummary(identity,range.start,range.end);
   if(kpmHasSales(current))sold++;
   pool.push({current});
  }
  return {fresh,count:sold,pool};
 }
 const points=periods.map((range,i)=>{
  const {fresh,count,pool}=summarize(range);
  const {gsvCents,profitRate}=nspOperatingTotals(pool);
  return {...range,fresh,count,gsv:gsvCents===null?null:gsvCents/1e6,
   share:nspGsvShare(gsvCents,chain[i].totalGsv),margin:profitRate};
 });
 // 末列截止日与筛选一致，滚动期或自定义区间的起始日可能不同。
 const last=points.at(-1);
 const counts=last.start===selected.start?last:summarize(selected);
 return {trend:salesComboModel(mode,points,true),launched:counts.fresh,sold:counts.count};
}
