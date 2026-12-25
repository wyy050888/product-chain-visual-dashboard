// 分布按批次统计，趋势先汇总分子分母再算金额占比；缺失快照不补零。
// 库龄按整天统计，分布表和榜单共用含首尾的区间。
const ipStagnantMinAgeDays=91;
const ipStaleAgeBands=[ipStagnantMinAgeDays,121,151,361].map((min,index,starts)=>{
 const max=(starts[index+1]??Infinity)-1;
 return {min,max,label:Number.isFinite(max)?min+'–'+max+'天':min+'天及以上'};
});
function ipStaleAgeBand(age,bands=ipStaleAgeBands){
 if(Number.isSafeInteger(age))return bands.find(item=>age>=item.min&&age<=item.max);
}
// 以入库批次为准，未提供库龄的余额不推算。压缩的历史样例已按同一规则汇总。
function ipStaleBalance(row,batches,date){
 const totals={warningUnits:0,warningValueCents:0,staleUnits:0,staleValueCents:0};
 if(!batches?.length&&String(row.spuId).startsWith('sample:')){
  return {...totals,staleUnits:row.staleUnits,staleValueCents:row.staleValueCents};
 }
 for(const batch of batches||[]){
  const age=aiFlowDayDiff(batch.receivedDate,date);
  if(!Number.isSafeInteger(age)||age<=60||!(batch.units>0))continue;
  const group=age<ipStagnantMinAgeDays?'warning':'stale';
  totals[group+'Units']+=batch.units;
  totals[group+'ValueCents']+=batch.valueCents??0;
 }
 return totals;
}
function ipStaleSeasonRows(){return filterCatalog.seasons.map((label,index)=>({label,index,units:0,valueCents:0}))}
function ipSnapshotChain(row){return row.chain??ipSnapshotChains.get(row.spuId)}
function ipSnapshotRows(snapshot,selection,chains=null){
 return (snapshot?.rows||[]).filter(row=>pfIncludes(selection,row.season)&&(chains===null||chains.includes(ipSnapshotChain(row))));
}
function ipStaleDistribution(snapshot,selection=ipSeasonSelection,chains=null){
 const seasons=ipStaleSeasonRows(),bands=ipStaleAgeBands.map(band=>({...band,seasons:ipStaleSeasonRows(),units:0,valueCents:0})),other={units:0,valueCents:0,seasons:ipStaleSeasonRows()},unknown={units:0,valueCents:0,seasons:ipStaleSeasonRows()};
 let units=0,valueCents=0,totalUnits=0,totalValueCents=0;
 for(const raw of ipSnapshotRows(snapshot,selection,chains)){
  const row={...raw,...ipStaleBalance(raw,raw.batches,snapshot.date)};
  totalUnits+=row.totalUnits;totalValueCents+=row.totalValueCents;
  units+=row.staleUnits;valueCents+=row.staleValueCents;
  const season=seasons.find(item=>item.label===row.season);season.units+=row.staleUnits;season.valueCents+=row.staleValueCents;
  let knownUnits=0,knownValue=0;
  for(const batch of row.batches){
   const target=ipStaleAgeBand(aiFlowDayDiff(batch.receivedDate,snapshot.date),bands);
   if(!target)continue;
   target.units+=batch.units;target.valueCents+=batch.valueCents??0;knownUnits+=batch.units;knownValue+=batch.valueCents??0;
   const part=target.seasons.find(item=>item.label===row.season);part.units+=batch.units;part.valueCents+=batch.valueCents??0;
  }
  unknown.units+=row.staleUnits-knownUnits;unknown.valueCents+=row.staleValueCents-knownValue;
  const pending=unknown.seasons.find(item=>item.label===row.season);pending.units+=row.staleUnits-knownUnits;pending.valueCents+=row.staleValueCents-knownValue;
 }
 return {date:snapshot?.date??null,seasons,bands,other,unknown,units,valueCents,totalUnits,totalValueCents,knownUnits:units-unknown.units,knownValueCents:valueCents-unknown.valueCents};
}
function ipStaleTrendPeriods(mode,end){
 const step={month:1,quarter:3,year:12}[mode],d=new Date(end+'T00:00:00Z'),year=d.getUTCFullYear(),month=d.getUTCMonth(),last=mode==='quarter'?Math.floor(month/3)*3:mode==='year'?0:month;
 const count={month:12,quarter:8,year:5}[mode],periods=[];
 for(let index=count-1;index>=0;index--){
  const start=new Date(Date.UTC(year,last-index*step,1)),finish=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+step,0));
  if(start.getUTCFullYear()<2025)continue;
  const startDate=iso(start),endDate=iso(finish),y=start.getUTCFullYear(),m=start.getUTCMonth()+1;
  periods.push({start:startDate,end:endDate>end?end:endDate,label:mode==='month'?String(y).slice(-2)+'/'+String(m).padStart(2,'0'):mode==='quarter'?String(y).slice(-2)+' Q'+Math.ceil(m/3):String(y)+'年'});
 }
 return periods;
}
function ipStaleTrend(snapshots,mode,end,selection=ipSeasonSelection,chains=null){
 return ipStaleTrendPeriods(mode,end).map(period=>{
  const snapshot=snapshots.filter(item=>item.date>=period.start&&item.date<=period.end).sort((a,b)=>b.date.localeCompare(a.date)||Number(b.scope===ipTotalStockScope)-Number(a.scope===ipTotalStockScope))[0];
  const missingChain=chains!==null&&snapshot?.rows.some(row=>pfIncludes(selection,row.season)&&!ipSnapshotChain(row));
  if(!snapshot||chains?.length===0||missingChain)return {...period,date:null,totalValueCents:null,staleValueCents:null,ratio:null};
  const rows=ipSnapshotRows(snapshot,selection,chains),totalValueCents=targetSum(rows.map(row=>row.totalValueCents)),staleValueCents=targetSum(rows.map(row=>ipStaleBalance(row,row.batches,snapshot.date).staleValueCents??row.staleValueCents));
  return {...period,date:snapshot.date,scope:snapshot.scope,totalValueCents,staleValueCents,ratio:totalValueCents>0?staleValueCents/totalValueCents*100:null};
 });
}
function ipStaleAnalysisModel(chains=ipEffectiveChains(ipInventoryAccess())){
 const latest=ipStaleSnapshots.filter(item=>item.date<=DATA_CUTOFF&&item.scope===ipTotalStockScope).sort((a,b)=>b.date.localeCompare(a.date))[0];
 return {distribution:ipStaleDistribution(latest,ipSeasonSelection,chains),trend:ipStaleTrend(ipStaleSnapshots,ipMetricPeriod.mode,bounds(ipMetricPeriod).cutoff,ipSeasonSelection,chains),metrics:['units','valueCents'],mode:ipMetricPeriod.mode};
}
window.inventoryStaleAnalysisAudit=()=>{
 const access=ipInventoryAccess(),snapshots=access.full?ipStaleSnapshots:ipStaleSnapshots.map(snapshot=>({...snapshot,rows:ipSnapshotRows(snapshot,'all',access.chains)}));
 return JSON.parse(JSON.stringify({...ipStaleAnalysisModel(ipEffectiveChains(access)),snapshots}));
};
