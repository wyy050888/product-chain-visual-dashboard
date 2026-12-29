// 右上角决定回看周期。按每期截止日判断是否在池，避免用今天的名单回算历史。
function nspSalesTrend(rows,period){
 const selected=upWindow(period),{end}=selected;
 // 趋势最细按月，日区间也从截止日所在月回看，不影响卡片和平台图的统计区间。
 const mode=period.mode==='day'?'month':period.mode;
 const count={month:12,quarter:8,year:2}[mode];
 const periods=salesComboPeriods(mode,end,end,count);
 const products=productRows(false),filters=nspDrawerFilters();
 const series=nspFilterRows(rows);
 function summarize(range){
  const fresh=kpmNewLaunchCount(series,range.start,range.end);
  const pool=series.filter(row=>row.actualLaunch<=range.end&&nspIsInPool(row.poolExitDate,range.end))
   .map(row=>({current:nspSeriesPeriodFacts(row,range)}));
  const {sold,gsvCents,profitRate}=nspOperatingTotals(pool);
  return {fresh,count:sold,gsv:gsvCents===null?null:gsvCents/1e6,margin:profitRate};
 }
 const points=periods.map(range=>({...range,...summarize(range),
  share:upNewGsvShare(products,range,'all',filters).share}));
 // 末列截止日与筛选一致，滚动期或自定义区间的起始日可能不同。
 const last=points.at(-1);
 const counts=last.start===selected.start?last:summarize(selected);
 return {trend:salesComboModel(mode,points,true),launched:counts.fresh,sold:counts.count};
}
