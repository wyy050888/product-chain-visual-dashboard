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

// 原型按 SKU 拆分同一份 SPU 批次。每批和每个 SKU 的件数均守恒。
function ipSampleSkuBatches(record,rows,date,season){
 const remaining=rows.map(r=>r.staleUnits),groups=rows.map(()=>[]);
 if(!record.staleOldestReceivedDate||!remaining.every(n=>Number.isSafeInteger(n)&&n>=0))return groups;
 const batches=ipStaleSampleBatches({...record,season,staleValueCents:0},date,{date:record.staleOldestReceivedDate,units:record.staleOldestSellableUnits});
 for(const batch of batches){
  const oldest=rows.map(r=>r.staleOldestSellableUnits??0);
  const parts=batch.receivedDate===record.staleOldestReceivedDate&&oldest.reduce((a,b)=>a+b,0)===batch.units?oldest:splitTarget(batch.units,remaining);
  parts.forEach((units,i)=>{remaining[i]-=units;if(units)groups[i].push({receivedDate:batch.receivedDate,units})});
 }
 return groups;
}
function ipSkuRankingBands(record,rows,date,season,snapshotRow){
 const actual=snapshotRow?.batches??record.staleBatches;
 const groups=Array.isArray(actual)?rows.map(r=>actual.filter(b=>b.skuId===r.skuId)):ipSampleSkuBatches(record,rows,date,season);
 return rows.map((row,i)=>{
  const batches=row.staleBatches??groups[i];
  const band=ipHighestStaleBand(batches,date,row.staleUnits,row.staleMaxAgeDays);
  return {...band,...ipStaleBalance(row,batches,date)};
 });
}
