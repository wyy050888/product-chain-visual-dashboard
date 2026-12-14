// 公司与链群共用汇总指标与双表布局。
function msScopeValue(key,value,raw,tone=''){
 return `<strong class="${tone}" data-ms-metric="${key}" data-value="${Number.isFinite(raw)?raw:''}">${esc(value)}</strong>`;
}
function msScopeMetricGroup(key,label,values,detail=''){
 return `<div class="ms-summary-group" data-ms-group="${key}" role="group" aria-label="${label}">
  <span class="ms-scope-label">${label}</span>
  <div class="ms-scope-number">${values}</div>
  ${detail?'<small class="ms-scope-delta">'+detail+'</small>':''}
 </div>`;
}
function msScopeMetrics(row){
 const divider='<span class="ms-scope-divider" aria-hidden="true">/</span>';
 const gsv=msScopeValue('sale',msMoney(row.sale),row.sale)+divider+msScopeValue('target',msMoney(row.target),row.target);
 const margin=msScopeValue('actualMargin',msPercent(row.actualMargin),row.actualMargin)+divider+msScopeValue('targetMargin',msPercent(row.targetMargin),row.targetMargin);
 const scale=msScopeValue('scaleRate',msPercent(row.scaleRate),row.scaleRate,msTone(row.scaleDeviation))+msScaleProgress(row);
 const sku=Number.isFinite(row.sku)?fmt(row.sku):'--';
 return `<div class="ms-scope-metrics">
  ${msScopeMetricGroup('gsv','实际 / 目标 GSV',gsv,msDeltaContent('差额',msMoney(row.gap,true),msTone(row.gsvDeviation)))}
  ${msScopeMetricGroup('margin','实际 / 目标利润率',margin,msDeltaContent('差额',msDeviation(row.marginGap),msTone(row.marginGap)))}
  ${msScopeMetricGroup('scale','规模达成率',scale,msDeltaContent('偏差',msDeviation(row.scaleDeviation),msTone(row.scaleDeviation)))}
  ${msScopeMetricGroup('sku','SKU 总数',msScopeValue('sku',sku,row.sku)+(Number.isFinite(row.sku)?'<span class="ms-scope-unit">个</span>':''))}
 </div>`;
}
function msChainBrandTable(data,summary){
 const rows=msChainBrandRows(data).map(row=>{
  const share=summary.sale>0?msRatio(row.sale,summary.sale):null;
  const bar=share===null?'':`<span class="ms-brand-share-bar" aria-hidden="true"><i style="width:${Math.max(0,Math.min(100,share))}%"></i></span>`;
  return `<tr><th scope="row">${msBrandLabel(row.name)}</th><td class="ms-gsv-cell">${msGsvPair(row)}</td><td><div class="ms-brand-share-inline">${bar}<strong class="ms-brand-share-value">${msPercent(share)}</strong></div></td><td><strong class="ms-margin-actual">${msPercent(row.actualMargin)}</strong></td></tr>`;
 }).join('');
 return msTable(['分品牌','实际 / 目标GSV','GSV占比','利润率'],rows,summary.name+' · 品牌明细','ms-detail-table ms-chain-brand-table');
}
// 角纹沿用原图标的外轮廓，让深浅色带保持连贯。
const msChainScopeContours=new Map([
 ['清洁','<path d="m20 3-2.9 0-4.2 6.4m-3.1 4.9-2.7 4.4"/><rect x="10.7" y="8.5" width="4.3" height="7" rx="1.7" transform="rotate(33 12.85 12)"/><path d="M4 18.7h7a2.7 2.7 0 0 1 2.7 2.4H2.7A2.5 2.5 0 0 1 4 18.7Z"/>'],
 ['厨电','<path d="M5 10h14v6.5a2.8 2.8 0 0 1-2.8 2.8H7.8A2.8 2.8 0 0 1 5 16.5V10ZM3 12.5h2m14 0h2M8 9V7.9a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1V9m-4-2.2V5"/>'],
 ['环境','<circle cx="12" cy="10.5" r="7.6"/><path d="M12 18.1V21m-4 0h8"/>'],
 ['个护&健康','<path d="M12 20.2 4.5 13C.2 8.8 5.8 2.5 10.4 6.5L12 8l1.6-1.5c4.6-4 10.2 2.3 5.9 6.5L12 20.2Z"/>']
]);
function msScopeDecoration(name){
 const contour=msChainScopeContours.get(name);
 const graphic=contour?`<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" focusable="false"><g class="ms-scope-art-light">${contour}</g><g class="ms-scope-art-deep">${contour}</g></svg>`:'<span class="ms-company-scope-glyph"><i></i></span>';
 return `<span class="ms-scope-art" aria-hidden="true">${graphic}</span>`;
}
function msScopeSection(section){
 const {index,summary}=section,id='ms-scope-heading-'+(index+1);
 const panels=['brand','platform'].map(view=>{
  const label=view==='brand'?'分品牌':'分平台';
  const content=view==='brand'&&index>=0?msChainBrandTable(section.brand,summary):msBreakdownTable(section[view],view,summary.name,{heading:label});
  return `<section class="ms-scope-breakdown" data-ms-breakdown-view="${view}" aria-label="${esc(summary.name+label)}">${content}</section>`;
 }).join('');
 return `<section class="ms-scope-section" data-ms-section="${index}" aria-labelledby="${id}">
  <header class="ms-scope-overview">
   <div class="ms-scope-heading"><h3 id="${id}">${esc(summary.name)}</h3>${msScopeDecoration(summary.name)}</div>
   ${msScopeMetrics(summary)}
  </header>
  <div class="ms-scope-tables">${panels}</div>
 </section>`;
}
function msSectionsMarkup(sections){
 return `<div class="ms-sections-host">${sections.map(msScopeSection).join('')}</div>`;
}
