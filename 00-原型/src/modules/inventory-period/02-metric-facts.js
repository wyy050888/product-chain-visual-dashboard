// 期间成本/交付/翻新从日期台账读取，库存余额保持最新。
const ipMetricMonthCache=boundedCache(36),ipMetricCostCache=boundedCache(24);
function ipMetricMonths(start,end){
 const keys=[];let cursor=start.slice(0,7)+'-01';
 while(cursor<=end){keys.push(cursor.slice(0,7));const d=new Date(cursor+'T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);cursor=iso(d)}return keys;
}
function ipMetricMonth(month){
 const cached=ipMetricMonthCache.get(month);if(cached)return cached;
 const period={mode:'month',year:+month.slice(0,4),value:+month.slice(5,7)},range=bounds(period);
 const rows=ipWithMetricPeriod(period,()=>upWithRange({start:range.start,end:range.cutoff},ipInventoryLedger));
 const days=aiFlowDayDiff(range.start,range.cutoff)+1;
 const result={...range,rows:new Map(rows.map(row=>{
  // 本地台账的本月累计交付按有效日整数分配，切换期间不改变已生成的日期事实。
  const planned=splitTarget(row.monthDue,Array(days).fill(1)),delivered=splitTarget(row.monthOn,planned);
  return [row.spuId,{...row,planned,delivered}];
 }))};ipMetricMonthCache.set(month,result);return result;
}
function ipMetricRecords(records,period){
 const range=bounds(period),months=ipMetricMonths(range.start,range.cutoff).map(ipMetricMonth);
 // 按采购月读取。到期单需回溯 33 天，周期分布另需覆盖样例最长实际交付周期。
 const lookback=Math.max(IP_REFURB_STANDARD_DAYS,Math.max(...ipSampleTransitDays)+Math.max(...ipSampleRefurbDays));
 const earliestOrder=shiftDate(range.start,-lookback);
 const priorMonths=months.length?ipMetricMonths(earliestOrder,shiftDate(range.start.slice(0,7)+'-01',-1)).map(ipMetricMonth):[];
 const refurbMonths=priorMonths.concat(months);
 const key=range.start+'|'+range.cutoff;let costs=ipMetricCostCache.get(key);
 if(!costs){costs=new Map(upWithRange({start:range.start,end:range.cutoff},ipInventoryLedger).map(row=>[row.spuId,{cost:row.cost,avg:row.avg}]));ipMetricCostCache.set(key,costs)}
 return records.map(record=>{
  let deliveryOn=0,deliveryDue=0;
  for(const month of months){
   const row=month.rows.get(record.spuId);if(!row)continue;
   const start=range.start>month.start?range.start:month.start,end=range.cutoff<month.cutoff?range.cutoff:month.cutoff;
   const first=aiFlowDayDiff(month.start,start),last=aiFlowDayDiff(month.start,end);
   deliveryDue+=targetSum(row.planned.slice(first,last+1));deliveryOn+=targetSum(row.delivered.slice(first,last+1));
  }
  const sourceOrders=ipRefurbEligible(record)?refurbMonths.flatMap(month=>month.rows.get(record.spuId)?.refurbOrders||[]):[];
  const refurbOrders=ipRefurbPeriodOrders(sourceOrders,range.start,range.cutoff);
  const refurbCycleOrders=ipRefurbPeriodOrders(sourceOrders,range.start,range.cutoff,'completedAt');
  const {cost=0,avg=0}=costs.get(record.spuId)||{};
  const row={...record,cost,avg,deliveryOn,deliveryDue,refurbOrders,refurbCycleOrders,refurbStart:range.start,refurbEnd:range.cutoff};
  return {...row,...ipStockSum([row])};
 });
}
