function kpmProductStatistics(rows,{start,end},platforms){
 const bucket=()=>({spu:new Set(),sku:new Set()});
 const total=bucket(),brands=new Map(filterCatalog.dashboardBrands.map(name=>[name,bucket()]));
 const categories=new Map(filterCatalog.productCategories.map(name=>[name,bucket()]));
 const selected=platforms==='all'?filterCatalog.platforms:platforms;
 const count=({spu,sku})=>({spu:spu.size,sku:sku.size});
 if(start<=end)for(const row of rows){
  const identity=upIdentity(row);
  if(!identity||!brands.has(identity.brand)||total.spu.has(identity.spuId))continue;
  const {actualLaunch,platformStarts}=upProduct(identity);
  // 使用上架日期判断归属；零销量产品仍属于已上架渠道。
  if(!actualLaunch||actualLaunch>end||platformStarts&&!selected.some(platform=>platformStarts[platform]&&platformStarts[platform]<=end))continue;
  const category=ipStockCategory(identity);
  const skus=upStockSkus(identity).map(row=>row.skuId).filter(Boolean);
  for(const group of [total,brands.get(identity.brand),categories.get(category)]){
   if(!group)continue;
   group.spu.add(identity.spuId);
   for(const sku of skus)group.sku.add(sku);
  }
 }
 const groups=source=>[...source].map(([name,group])=>({name,...count(group)}));
 return {total:count(total),brands:groups(brands),categories:groups(categories)};
}

function kpmStatisticsChart(title,rows,step){
 const dimension=title==='分品牌'?'brand':'category',maximum=step*4;
 const axis=Array.from({length:5},(_,i)=>`<span class="kpm-stat-tick" style="--kpm-stat-position:${i*25}%"><span>${fmt(i*step)}</span></span>`).join('');
 const groups=rows.map(({name,spu,sku})=>{
  const label=esc(name),logo=dimension==='brand'?dashboardBrandLogo(name,24):'';
  const accessible=`${label}，SPU ${fmt(spu)} 个，SKU ${fmt(sku)} 个`;
  const bars=[['spu',spu],['sku',sku]].map(([key,value])=>`<span class="kpm-stat-column" style="--kpm-stat-position:${value/maximum*100}%"><i class="kpm-stat-fill" data-kpm-stat-series="${key}"></i><span class="kpm-stat-value" data-kpm-stat-count="${key}">${fmt(value)}</span></span>`).join('');
  return `<li data-kpm-stat-${dimension}="${label}" aria-label="${accessible}" title="${accessible}"><div class="kpm-stat-bars" aria-hidden="true">${bars}</div><span class="kpm-stat-name" aria-hidden="true">${logo}${dimension==='brand'?`<span class="kpm-stat-brand-text">${label}</span>`:label}</span></li>`;
 }).join('');
 return `<section class="kpm-stat-chart" aria-label="${title}"><h4>${title}</h4><div class="kpm-stat-chart-body"><div class="kpm-stat-axis" aria-hidden="true">${axis}</div><ul class="kpm-stat-groups" role="list">${groups}</ul></div></section>`;
}

function kpmRenderProductStatistics(sidebar,rows,priceRows){
 let section=sidebar.previousElementSibling;
 if(!section?.matches('.kpm-statistics')){
  section=document.createElement('section');section.className='kpm-statistics';
  section.setAttribute('aria-labelledby','kpm-statistics-heading');sidebar.before(section);
 }
 const stats=kpmProductStatistics(rows,upWindow(),kpmBusinessPlatforms());
 const highest=Math.max(1,...[...stats.brands,...stats.categories].flatMap(({spu,sku})=>[spu,sku]));
 const magnitude=10**Math.floor(Math.log10(Math.max(1,highest/4)));
 const step=[1,2,5,10].find(factor=>factor*magnitude>=highest/4)*magnitude;
 const totals=['spu','sku'].map(key=>`<div><dt${key==='sku'?' data-metric-help-disabled':''}>${key.toUpperCase()} 总数</dt><dd data-kpm-stat-total="${key}">${fmt(stats.total[key])}</dd></div>`).join('');
 dashboardRenderMarkup(section,`
  <header class="kpm-statistics-heading"><h3 id="kpm-statistics-heading">产品统计</h3><div class="kpm-stat-legend"><span data-kpm-stat-series="spu">SPU 数</span><span data-kpm-stat-series="sku">SKU 数</span></div></header>
  <div class="kpm-statistics-layout"><dl class="kpm-statistics-totals">${totals}</dl>
   ${kpmStatisticsChart('分品牌',stats.brands,step)}
   ${kpmStatisticsChart('分类目',stats.categories,step)}
   ${kpmPriceDistribution(priceRows)}
  </div>`);
}
