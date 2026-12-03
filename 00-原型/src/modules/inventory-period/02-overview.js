// 总览与两表共用最新库存余额和所选期间业务指标。
function ipOverviewSummary(records,balance){
 const metrics=ipStockSum(records);
 const seasons=filterCatalog.seasons.map(label=>{
  const rows=records.filter(row=>pfIdentity(row).attribute===label);
  return {label,units:targetSum(rows.map(row=>row.staleUnits||0)),valueCents:targetSum(rows.map(row=>row.staleValueCents||0))};
 });
 const range=bounds(ipMetricPeriod);
 return {...metrics,seasons,unrefurbishedUnits:balance.unrefurbishedUnits,stockout:ipStockoutModel(records,range),metricPeriod:{...ipMetricPeriod},range,totalUnits:balance.totalUnits,goodsValueCents:balance.goodsValueCents,
  staleRatio:balance.totalUnits?metrics.staleUnits/balance.totalUnits*100:null,
  staleValueRatio:balance.goodsValueCents?metrics.staleValueCents/balance.goodsValueCents*100:null};
}
// 总览使用独立紧凑布局；库存快照、期间指标和产品详情仍共用原模型。
function ipOverviewCard({key,title,help='',quantity,value='',valueLabel='货值',className=''}){
 return `<article class="up-stock-card stock-balance-card stock-summary-card ${className}" data-stock-card="${key}"><div class="stock-card-head"><h4>${title}${help}</h4>${value?`<span class="stock-summary-label" data-up-basic>${valueLabel}</span>`:''}</div><div class="stock-summary-body"><div class="up-stock-card-value primary">${quantity}</div>${value?`<div class="stock-summary-worth"><div>${value}</div></div>`:''}</div></article>`;
}
function ipOverviewCards(model,balance){
 const share=value=>`<small class="stock-card-share">（${Number.isFinite(value)?fmt(value,1)+'%':'—'}）</small>`;
 const quantity=(key,value,ratio)=>`<strong data-stock-quantity="${key}" data-stock-raw="${value??''}">${stockQuantityMarkup(value)}</strong>${ratio===undefined?'':share(ratio)}`;
 // 同行数量和金额共用主数字样式；件、元、万元均作为辅助单位展示。
 const money=value=>formatStockValue(value).replace(/(万元|元)$/,'<span class="unit stock-money-unit">$1</span>');
 const worth=(key,value,ratio)=>`<strong data-stock-value="${key}" data-stock-raw="${value??''}">${money(value)}</strong>${ratio===undefined?'':share(ratio)}`;
 const definitions=[
  ['total','总库存','total','totalUnits','goodsValueCents'],
  ['warehouse','我司可售库存','warehouse','warehouse','warehouseValueCents'],
  ['factory','工厂可售库存','factoryAvailable','factoryAvailable','factoryAvailableValueCents'],
  ['transit','在途库存','transit','transit','transitValueCents']
 ];
 const stock=definitions.map(([key,title,rule,countKey,valueKey])=>ipOverviewCard({key,title,help:upBalanceHelp(rule,title),quantity:quantity(countKey,balance[countKey]),value:worth(valueKey,balance[valueKey])})).join('');
 const turnTone=ipSignal('turn',model.turn,model.metricPeriod.mode);
 const turn=ipOverviewCard({key:'turn',title:ipOverviewRules.turn.title,help:ipOverviewHelp('turn'),quantity:`<strong class="ip-signal ${turnTone==='none'?'muted':turnTone}" data-stock-turn="${model.turn??''}">${numberSignal(Number.isFinite(model.turn)?fmt(model.turn,2):'—',turnTone)}${Number.isFinite(model.turn)?'<span class="unit">次</span>':''}</strong>`,className:'stock-summary-single'});
 const deliveryTone=ipSignal('delivery',model.delivery,model.metricPeriod.mode);
 const delivery=ipOverviewCard({key:'delivery',title:ipOverviewRules.delivery.title,help:ipOverviewHelp('delivery'),quantity:`<strong class="ip-signal ${deliveryTone==='none'?'muted':deliveryTone}" data-stock-delivery="${model.delivery??''}">${numberSignal(Number.isFinite(model.delivery)?fmt(model.delivery,1)+'%':'—',deliveryTone)}</strong>`,className:'stock-summary-single'});
 return `<div class="stock-overview-cards">${stock}<div class="stock-period-cards">${turn}${delivery}${ipStockoutCard(model.stockout)}</div>${ipRefurbCard(model.refurb,model.unrefurbishedUnits)}</div>`;
}
