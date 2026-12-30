// 趋势按截止日向前滚动。用完整上架池回看，避免漏掉当前筛选期内无销量的历史动销产品。
function kpmTrendPeriod(listed,start,end,platforms){
 const available=[];
 for(const row of listed){
  const identity=upIdentity(row),product=upProduct(identity);
  if(!kpmListedBy(product,end,platforms))continue;
  const observed=upSummary(identity,start,end,platforms);
  const price=upSpuChannelPrice(identity,{start,end},platforms);
  available.push({...row,
   productType:upUsesNewProductAssessment(product,end,'matrix')?'新品':'老品',
   ...price,
   facts:{...observed,netSales:observed.sales-observed.returned}
  });
 }
 const filtered=kpmFilterRows(available,false,false);
 const rows=filtered.filter(row=>kpmHasSales(row.facts));
 const stats=kpmProductStatistics(rows,{start,end},platforms);
 const {gsv,margin}=kpmPriceBandFacts(rows);
 const {share}=upNewGsvShare(available,{start,end},platforms,kpmFilters);
 const fresh=kpmNewLaunchCount(filtered,start,end);
 const values={...stats.total,fresh,share,gsv:gsv===null?null:gsv/1e6,eff:stats.efficiency.wanPerSpu,
  price:stats.averageCents===null?null:stats.averageCents/100,margin};
 return {start,end,stats,values,priceRows:available.filter(row=>kpmHasSales(row.facts))};
}

// 每个趋势点独立按整期统计，动销、品效与卡片和分布共用同一份结果。
function kpmSalesTrend(listed,end,platforms,mode){
 return kpmTrendPeriods(end,mode).map(period=>({...kpmTrendPeriod(listed,period.start,period.end,platforms),...period}));
}

// 经营趋势与市占率共用自然周期及回看长度，截止日分别来自各自的数据源。
function kpmTrendPeriods(end,mode){
 const step=mode==='year'?12:mode==='quarter'?3:1;
 const count=step===12?2:step===3?8:12;
 const anchor=dateRangeMonthShift(end.slice(0,7),-((Number(end.slice(5,7))-1)%step));
 const period=offset=>{
  const first=dateRangeMonthShift(anchor,offset*step);
  const last=shiftDate(dateRangeMonthShift(first,step)+'-01',-1);
  const cutoff=last>end?end:last;
  const point={start:first+'-01',end:cutoff};
  const month=Number(first.slice(5)),year=first.slice(0,4);
  const unit=step===12?'':step===3?'Q'+Math.ceil(month/3):month+'月';
  point.label=step===12?year+'年':step===3?year.slice(2)+'年 '+unit:unit;
  point.caption=year+'年'+unit;
  point.partial=cutoff<last;
  return point;
 };
 const points=Array.from({length:count},(_,i)=>period(i+1-count));
 if(step===1&&points[0].start.slice(0,4)!==end.slice(0,4)){
  for(const point of points)if(point===points[0]||point.label==='1月')point.label=point.caption.slice(2);
 }
 return points;
}
