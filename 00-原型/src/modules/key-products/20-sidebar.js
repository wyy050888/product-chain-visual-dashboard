// 价格带与品牌、类目一起展示，分级经营位于矩阵和明细之间。
function kpmPriceDistributionRows(rows){
 // 卡片只筛选明细；价格带忽略等级、异动和自身价格条件。
 return kpmFilterRows(rows,false,false,{...kpmFilters,price:'all'});
}
// 价格带沿用近30天成交均价；经营指标取所选期间，利润率按汇总GSV加权。
function kpmPriceBandFacts(rows){
 if(!rows.length)return {count:0,gsv:null,margin:null};
 const sum=key=>rows.every(p=>Number.isFinite(p.facts[key]))?rows.reduce((total,p)=>total+p.facts[key],0):null;
 const gsv=sum('gsvCents'),profit=sum('profitCents');
 return {count:rows.length,gsv,margin:Number.isFinite(gsv)&&gsv!==0&&Number.isFinite(profit)?profit/gsv*100:null};
}
function kpmPriceBandMetrics(facts,totalGsv){
 const hasGsv=Number.isFinite(facts.gsv);
 const share=hasGsv&&totalGsv>0?upPercent(facts.gsv/totalGsv*100):'—';
 return `<span class="kpm-band-gsv" data-kpm-price-gsv>${hasGsv?upMoney(facts.gsv):'—'}</span><span class="kpm-band-share" data-kpm-price-share>${share}</span><span class="kpm-band-margin ${facts.margin<0?'negative':''}" data-kpm-price-margin>${Number.isFinite(facts.margin)?upPercent(facts.margin):'—'}</span>`;
}
function kpmPriceDistribution(rows){
 const scope=kpmPriceDistributionRows(rows),bands=kpmPriceBands.filter(b=>!['all','custom'].includes(b.key));
 const totalGsv=kpmPriceBandFacts(scope).gsv;
 const groups=bands.map(b=>kpmPriceBandFacts(scope.filter(p=>kpmPriceMatch(p,{price:b.key})))),max=Math.max(1,...groups.map(g=>g.count));
 const missing=kpmPriceBandFacts(scope.filter(p=>!Number.isFinite(p.priceCents)));
 const bandRows=bands.map((band,i)=>{
  const facts=groups[i];
  return `<div role="listitem" data-kpm-price-band="${band.key}" data-price-count="${facts.count}" aria-label="${band.label}，${facts.count?'共'+facts.count+'个':'暂无产品'}"><span class="kpm-band-label"><span>${band.label}</span>${facts.count?`<span class="kpm-price-track" aria-hidden="true"><i style="width:${facts.count/max*100}%"></i></span>`:'<span class="kpm-price-empty">暂无产品</span>'}</span><strong>${facts.count?kpmProductCountValue(facts.count):'—'}</strong>${kpmPriceBandMetrics(facts,totalGsv)}</div>`;
 }).join('');
 return `<section class="kpm-price-distribution" aria-label="产品价格带分布">
 <h4>产品价格带分布</h4>
 <div class="kpm-price-heading"><span data-up-basic>个数</span><span data-up-basic>GSV</span><span data-up-basic>GSV占比</span><span data-up-basic>利润率</span></div>
 <div class="kpm-price-bands" role="list">${bandRows}</div>
 ${missing.count?`<div class="kpm-price-missing"><span>暂无价格</span><strong>${kpmProductCountValue(missing.count)}</strong>${kpmPriceBandMetrics(missing,totalGsv)}</div>`:''}
 </section>`;
}

function kpmRenderSidebar(rows,managementRows,base){
 const plot=$('#matrix .matrixplot');let sidebar=plot.closest('.kpm-sidebar');
 if(!sidebar){
  sidebar=document.createElement('aside');sidebar.className='kpm-sidebar';sidebar.setAttribute('aria-label',moduleNames.matrix+'经营概览');plot.before(sidebar);
  sidebar.innerHTML=kpmManagementView(managementRows);
  sidebar.querySelector('[data-kpm-plot-slot]').replaceWith(plot);
  plot.setAttribute('aria-label','产品经营矩阵');
 }
 const list=$('#matrix .matrixlist');let structure=$('#matrix-structure-summary');
 if(!structure){
  structure=document.createElement('section');structure.id='matrix-structure-summary';
  structure.className='kpm-grade-overview';structure.setAttribute('aria-label','产品分级经营');
 }
 if(structure.nextElementSibling!==list||structure.parentNode!==list.parentNode)list.before(structure);
 kpmRenderProductStatistics(sidebar,base,rows);
 kpmRenderManagementFacts(managementRows,base);
}

