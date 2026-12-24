// 趋势按截止日向前滚动。用完整上架池回看，避免漏掉当前筛选期内无销量的历史动销产品。
function kpmTrendPeriod(listed,start,end,platforms){
 const available=[],priceStart=shiftDate(end,-29);
 for(const row of listed){
  const identity=upIdentity(row),product=upProduct(identity);
  if(!kpmListedBy(product,end,platforms))continue;
  const observed=upSummary(identity,start,end,platforms);
  const price=start===priceStart?observed:upSummary(identity,priceStart,end,platforms);
  available.push({...row,
   productType:upUsesNewProductAssessment(product,end,'matrix')?'新品':'老品',
   priceCents:price.sales>0?Math.round(price.gmvCents/price.sales):null,
   facts:{...observed,netSales:observed.sales-observed.returned}
  });
 }
 const filtered=kpmFilterRows(available,false,false);
 const rows=filtered.filter(row=>kpmHasSales(row.facts));
 const stats=kpmProductStatistics(rows,{start,end},platforms);
 const {gsv,margin}=kpmPriceBandFacts(rows);
 const newGsv=rows.reduce((sum,row)=>sum+(row.productType==='新品'?row.facts.gsvCents:0),0);
 const share=gsv>0?newGsv/gsv*100:null;
 const fresh=filtered.filter(row=>kpmIsNewLaunch(row,start,end)).length;
 const values={...stats.total,fresh,share,gsv:gsv===null?null:gsv/1e6,eff:stats.efficiency.wanPerSpu,
  price:stats.averageCents===null?null:stats.averageCents/100,margin};
 return {start,end,stats,values,priceRows:available.filter(row=>kpmHasSales(row.facts))};
}

// 季、年动销取已覆盖月份的月均数。分布按整期去重，金额和比率按整期汇总。
function kpmSalesTrend(listed,end,platforms,mode){
 const step=mode==='year'?12:mode==='quarter'?3:1;
 const count=step===12?2:step===3?8:12;
 const anchor=dateRangeMonthShift(end.slice(0,7),-((Number(end.slice(5,7))-1)%step));
 const period=offset=>{
  const first=dateRangeMonthShift(anchor,offset*step);
  const last=shiftDate(dateRangeMonthShift(first,step)+'-01',-1);
  const cutoff=last>end?end:last;
  const point=kpmTrendPeriod(listed,first+'-01',cutoff,platforms);
  const month=Number(first.slice(5)),year=first.slice(0,4);
  const unit=step===12?'':step===3?'Q'+Math.ceil(month/3):month+'月';
  point.label=step===12?year+'年':step===3?year.slice(2)+'年 '+unit:unit;
  point.caption=year+'年'+unit;
  point.partial=cutoff<last;
  if(step>1){
   const months=Number(cutoff.slice(5,7))-month+1;
   let spus=0,skus=0;
   for(let m=0;m<months;m++){
    const start=dateRangeMonthShift(first,m)+'-01';
    const finish=m===months-1?cutoff:shiftDate(dateRangeMonthShift(first,m+1)+'-01',-1);
    const {total}=kpmTrendPeriod(listed,start,finish,platforms).stats;
    spus+=total.spu;skus+=total.sku;
   }
   const spu=Math.round(spus/months),sku=Math.round(skus/months),{gsv}=point.values;
   Object.assign(point.values,{spu,sku,eff:spu&&gsv!==null?gsv/spu:null});
  }
  return point;
 };
 const points=Array.from({length:count},(_,i)=>period(i+1-count));
 if(step===1&&points[0].start.slice(0,4)!==end.slice(0,4)){
  for(const point of points)if(point===points[0]||point.label==='1月')point.label=point.caption.slice(2);
 }
 return {points,monthlyAverage:step>1};
}
