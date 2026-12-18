// 沿用产品统计的筛选结果，按各期截点排除尚未上架的 SPU。
function kpmSalesTrend(rows,period,platforms){
 const {start,end}=upWindow(period),mode=period.mode==='recent30'?'day':period.mode;
 const periods=salesComboPeriods(mode,start,end);
 const totals=periods.map(()=>({count:0,gsvCents:0,profitCents:0}));
 for(const row of rows){
  const identity=upIdentity(row),product=upProduct(identity);
  const daily=mode==='day'?upDaily(identity,platforms,start,end):null;
  periods.forEach((p,i)=>{
   if(!kpmListedBy(product,p.end,platforms))return;
   const facts=daily?daily[i]:upSummary(identity,p.start,p.end,platforms);
   const total=totals[i];
   total.count++;
   total.gsvCents+=facts.gsvCents;
   total.profitCents+=facts.profitCents;
  });
 }
 const points=periods.map((p,i)=>{
  const {count,gsvCents,profitCents}=totals[i];
  return {...p,count,gsv:count?gsvCents/1e6:null,margin:gsvCents?profitCents/gsvCents*100:null};
 });
 return salesComboModel(mode,points);
}
