// 价格分布忽略自身筛选，条形与下方价格控件共用 price 状态。
function nspPriceDistributionRows(rows){
 return nspFilterRows(rows,{...nspFilters,price:'all'}).filter(p=>p.inNewPool);
}
function nspPriceDistribution(rows,averagePrice){
 const scope=nspPriceDistributionRows(rows);
 const band=(key,name,products)=>({key,name,count:products.length,...nspDistributionMetrics(products.map(p=>p.current))});
 const items=kpmPriceBands.filter(b=>!['all','custom'].includes(b.key))
  .map(({key,label})=>band(key,label,scope.filter(p=>kpmPriceMatch(p,{price:key}))));
 const missing=scope.filter(p=>!Number.isFinite(p.priceCents));
 if(missing.length)items.push(band(null,'暂无价格',missing));
 return nspDistributionChart(items,true,averagePrice);
}
