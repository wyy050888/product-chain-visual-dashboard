// 产品统计中的价格带分布。
function kpmPriceDistributionRows(rows){
 // 卡片只筛选明细；价格带忽略等级、异动和自身价格条件。
 return kpmFilterRows(rows,false,false,{...kpmFilters,price:'all'});
}
// 价格带使用统计截止日的主销渠道指导价；经营指标取所选期间，利润率按汇总GSV加权。
function kpmPriceBandFacts(rows){
 const sum=key=>rows.length&&rows.every(p=>Number.isFinite(p.facts[key]))?rows.reduce((total,p)=>total+p.facts[key],0):null;
 const gsv=sum('gsvCents'),profit=sum('profitCents');
 return {count:rows.length,gsv,margin:gsv&&profit!==null?profit/gsv*100:null};
}
function kpmPriceBandRow({key,label,count,gsv,margin},total,peak){
 const share=gsv!==null&&total>0?gsv/total*100:null;
 const rateClass=margin===null?' missing':margin<0?' negative':'';
 const amount=gsv===null?'—':fmt(gsv/1000000,1)+'万';
 const track=count?`<i aria-hidden="true" style="--ratio:${Math.max(0,gsv??0)/peak}"></i><b data-kpm-price-gsv>${amount}</b>`
  :'<span class="kpm-price-empty">暂无产品</span>';
 return `<div role="listitem" ${key?'data-kpm-price-band="'+key+'"':'class="kpm-price-missing"'} data-price-count="${count}">
  <span class="kpm-band-label">${esc(label)}</span><div class="kpm-gsv-track">${track}</div>
  <span data-kpm-price-share>${upPercent(share)}</span>
  <strong>${count?kpmProductCountValue(count):'—'}</strong>
  <span class="kpm-distribution-rate${rateClass}" data-kpm-price-margin>${upPercent(margin)}</span>
 </div>`;
}
function kpmPriceDistribution(rows){
 const scope=kpmPriceDistributionRows(rows),{gsv}=kpmPriceBandFacts(scope);
 const groups=kpmPriceBands.filter(b=>!['all','custom'].includes(b.key))
  .map(({key,label})=>({key,label,...kpmPriceBandFacts(scope.filter(p=>kpmPriceMatch(p,{price:key})))}));
 const missing=scope.filter(p=>!Number.isFinite(p.priceCents));
 if(missing.length)groups.push({label:'暂无价格',...kpmPriceBandFacts(missing)});
 const peak=Math.max(1,...groups.map(g=>g.gsv??0));
 return `<section class="kpm-price-distribution" aria-label="产品价格带分布">
  <h4>产品价格带分布</h4>
  <div class="kpm-price-heading" data-metric-help-disabled><span>价格带</span><span>GSV</span><span>GSV占比</span><span>SPU 数</span><span>利润率</span></div>
  <div class="kpm-price-bands" role="list">${groups.map(group=>kpmPriceBandRow(group,gsv,peak)).join('')}</div>
 </section>`;
}

function kpmRenderSidebar(scope,managementRows,base){
 const plot=$('#matrix .matrixplot');let sidebar=plot.closest('.kpm-sidebar');
 if(!sidebar){
  sidebar=document.createElement('aside');sidebar.className='kpm-sidebar';sidebar.setAttribute('aria-label',moduleNames.matrix+'经营概览');plot.before(sidebar);
  sidebar.innerHTML=kpmManagementView();
  sidebar.querySelector('[data-kpm-plot-slot]').replaceWith(plot);
  plot.setAttribute('aria-label','产品经营矩阵');
 }
 const list=$('#matrix .matrixlist');let structure=$('#matrix-structure-summary');
 if(!structure){
  structure=document.createElement('section');structure.id='matrix-structure-summary';
  structure.className='kpm-grade-overview';structure.setAttribute('aria-labelledby','kpm-details-title');
  structure.innerHTML=`<h3 class="kpm-details-title" id="kpm-details-title" aria-live="polite"></h3>
   <div class="kpm-structure-summary" role="group" aria-label="等级升降及规模、经营两组指标"></div>`;
 }
 if(structure.nextElementSibling!==list||structure.parentNode!==list.parentNode)list.before(structure);
 kpmRenderProductStatistics(sidebar,base,scope);
 kpmRenderManagementFacts(managementRows,base);
}

