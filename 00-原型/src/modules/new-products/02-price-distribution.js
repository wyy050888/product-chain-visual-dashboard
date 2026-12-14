// 价格分布忽略自身筛选，条形与下方价格控件共用 price 状态。
function nspPriceDistributionRows(rows){
 return nspFilterRows(rows,{...nspFilters,price:'all'}).filter(p=>p.inNewPool);
}
function nspPriceBandMetrics(products,totalGsv){
 const count=products.length,{gsvCents,profitRate}=nspOperatingTotals(products);
 return {count,amount:count?fmt(gsvCents/1000000,1):'—',share:count&&totalGsv>0?upPercent(gsvCents/totalGsv*100):'—',
  margin:products.every(p=>Number.isFinite(p.current.profitCents))?profitRate:null};
}
function nspPriceBandValues({count,amount,share,margin}){
 return `<strong>${count?fmt(count)+'<small>个</small>':'—'}</strong><span data-nsp-price-gsv>${count?amount+'w':amount}</span><span data-nsp-price-share>${share}</span><span data-nsp-price-margin class="${margin<0?'negative':''}">${margin===null?'—':upPercent(margin)}</span>`;
}
function nspPriceDistribution(rows){
 const scope=nspPriceDistributionRows(rows),bands=kpmPriceBands.filter(b=>!['all','custom'].includes(b.key));
 const totalGsv=scope.reduce((sum,p)=>sum+p.current.gsvCents,0);
 const metrics=bands.map(band=>nspPriceBandMetrics(scope.filter(p=>kpmPriceMatch(p,{price:band.key})),totalGsv));
 const max=Math.max(1,...metrics.map(band=>band.count));
 const missing=nspPriceBandMetrics(scope.filter(p=>!Number.isFinite(p.priceCents)),totalGsv);
 const buttons=bands.map((band,i)=>{
  const {count,amount,share,margin}=metrics[i];
  const label=count?`${band.label}，共 ${count} 个，GSV ${amount} 万元，GSV 占比 ${share}，利润率 ${upPercent(margin)}`:`${band.label}，暂无产品`;
  const bar=count?`<span class="nsp-price-track" aria-hidden="true"><i style="width:${count/max*100}%"></i></span>`:'<span class="nsp-price-empty">暂无产品</span>';
  return `<button type="button" aria-pressed="${nspFilters.price===band.key}" data-nsp-price="${band.key}" data-price-count="${count}" aria-label="${esc(label)}"><span class="nsp-price-band-label"><span>${band.label}</span>${bar}</span>${nspPriceBandValues(metrics[i])}</button>`;
 }).join('');
 return `<section class="nsp-price-distribution"><h3>新品价格带分布</h3>
  <div class="nsp-price-bands" role="group" aria-label="新品价格带筛选">
   <div class="nsp-price-columns" data-metric-help-disabled><span>个数</span><span>GSV</span><span>GSV占比</span><span>利润率</span></div>
   ${buttons}
   ${missing.count?`<div class="nsp-price-missing"><span>暂无价格</span>${nspPriceBandValues(missing)}</div>`:''}
  </div>
 </section>`;
}
