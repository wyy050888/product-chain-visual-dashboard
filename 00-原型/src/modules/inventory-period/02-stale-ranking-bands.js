// 只有批次件数与该 SKU 的呆滞余额对平，才显示区间合计。
function ipHighestStaleBand(batches,date,expected,knownMax){
 const totals=new Map();let units=0,max=null,valid=true;
 for(const batch of batches||[]){
  if(batch.units===0)continue;
  const age=aiFlowDayDiff(batch.receivedDate,date);
  if(!Number.isSafeInteger(batch.units)||batch.units<0||!Number.isSafeInteger(age)||age<0){valid=false;continue}
  units+=batch.units;
  const band=ipStaleAgeBand(age);
  if(!band)continue;
  max=max===null?age:Math.max(max,age);
  totals.set(band.label,(totals.get(band.label)||0)+batch.units);
 }
 const complete=Array.isArray(batches)&&valid&&units===expected;
 const days=complete?max:(ipStaleAgeBand(knownMax)?knownMax:null),label=ipStaleAgeBand(days)?.label??null;
 return {staleMaxAgeDays:days,staleAgeBand:label,staleAgeBandUnits:complete&&label?totals.get(label):null};
}

// 台账有 SKU 时按原批次归属。仅无 SKU 的 SPU 样例按库存权重拆分，金额跟随分到的件数。
function ipSkuRankingBands(batches,rows,date){
 const groups=rows.map(()=>[]),weights=rows.map(row=>row.warehouse);
 for(const batch of batches){
  if(!(batch.units>0))continue;
  if(batch.skuId!=null){
   const index=rows.findIndex(row=>String(row.skuId)===String(batch.skuId));
   groups[index]?.push(batch);
   continue;
  }
  const quantities=splitTarget(batch.units,weights),values=splitTarget(batch.valueCents??0,quantities);
  quantities.forEach((units,i)=>{
   if(units)groups[i].push({receivedDate:batch.receivedDate,units,valueCents:values[i]});
  });
 }
 return groups.map(group=>({...ipStaleBalance({},group,date),
  ...ipHighestStaleBand(group,date,group.reduce((sum,batch)=>sum+batch.units,0),null)}));
}
