function nspSalesTrend(rows,period){
 const {start,end}=upWindow(period),mode=period.mode==='recent30'?'day':period.mode;
 const periods=salesComboPeriods(mode,start,end);
 // 保留当前筛选范围，逐期按上市日和系列出池日还原在池 SPU，金额按分累加。
 const members=new Map();
 for(const row of nspFilterRows(rows)){
  for(const member of row.members)members.set(member.spuId,{...member,exit:row.poolExitDate});
 }
 const buckets=periods.map(()=>[]);
 for(const {spuId,actualLaunch,exit} of members.values()){
  if(!periods.length||!nspIsInPool(exit,periods[0].end))continue;
  const identity=upIdentity(spuId),daily=mode==='day'?upDaily(identity,'all',start,end):null;
  periods.forEach((p,i)=>{
   if(actualLaunch<=p.end&&nspIsInPool(exit,p.end)){
    buckets[i].push({current:daily?daily[i]:upSummary(identity,p.start,p.end)});
   }
  });
 }
 const chainSales=nspChainSales(periods,{daily:mode==='day'});
 const points=periods.map((p,i)=>{
  const {gsvCents,profitRate}=nspOperatingTotals(buckets[i]);
  return {...p,gsv:gsvCents===null?null:gsvCents/1e6,count:buckets[i].length,
   share:nspGsvShare(gsvCents,chainSales[i].totalGsv),margin:profitRate};
 });
 return salesComboModel(mode,points,true);
}
