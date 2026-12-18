// 上架日期用于判断平台可售范围；产品管理另按所选期间的销量判断是否有业绩。
function kpmHasSales(facts){return facts?.sales>0}
function kpmListedBy({actualLaunch,platformStarts},end,platforms){
 if(!actualLaunch||actualLaunch>end)return false;
 if(!platformStarts)return true;
 const selected=platforms==='all'?filterCatalog.platforms:platforms;
 return selected.some(platform=>platformStarts[platform]&&platformStarts[platform]<=end);
}

// 按 SPU 汇总后计算比值，避免重复计数或平均各月比值。
function kpmSalesIndicators(facts){
 let soldSpus=0,gsvCents=0,netSales=0,complete=true;
 for(const row of facts){
  if(kpmHasSales(row))soldSpus++;
  if(Number.isFinite(row.gsvCents))gsvCents+=row.gsvCents;
  else complete=false;
  netSales+=row.netSales??NaN;
 }
 const efficiency={soldSpus,gsvCents:complete&&facts.length?gsvCents:null,
  wanPerSpu:complete&&soldSpus?gsvCents/1000000/soldSpus:null};
 const averageCents=complete&&Number.isFinite(netSales)&&netSales>0?Math.round(gsvCents/netSales):null;
 return {efficiency,averageCents};
}

function kpmProductStatistics(rows,{start,end},platforms){
 const bucket=()=>({spu:new Set(),sku:new Set()});
 const total=bucket(),brands=new Map(filterCatalog.dashboardBrands.map(name=>[name,bucket()]));
 const categories=new Map(filterCatalog.productCategories.map(name=>[name,bucket()]));
 const count=({spu,sku})=>({spu:spu.size,sku:sku.size});
 // 数量、分布与单品品效共用期间有销售的去重 SPU。
 const facts=[];
 if(start<=end)for(const row of rows){
  const identity=upIdentity(row);
  if(!identity||total.spu.has(identity.spuId)||!kpmHasSales(row.facts))continue;
  const product=upProduct(identity);
  if(!kpmListedBy(product,end,platforms))continue;
  facts.push(row.facts);
  const brand=brands.has(identity.brand)?identity.brand:'其他';
  if(!brands.has(brand))brands.set(brand,bucket());
  const category=ipStockCategory(identity);
  const skus=upStockSkus(identity).map(row=>row.skuId).filter(Boolean);
  for(const group of [total,brands.get(brand),categories.get(category)]){
   if(!group)continue;
   group.spu.add(identity.spuId);
   for(const sku of skus)group.sku.add(sku);
  }
 }
 const groups=source=>[...source].map(([name,group])=>({name,...count(group)}));
 return {total:count(total),brands:groups(brands),categories:groups(categories),...kpmSalesIndicators(facts)};
}

// 与明细共用前一等长时段的经营数据，上架、新老品和价格带按上期截止日判断。
function kpmPreviousStatistics(rows,start,platforms){
 const end=shiftDate(start,-1),spus=new Set(),skus=new Set(),facts=[];
 const byType=pfSelected(kpmFilters.productType).length>0;
 const byPrice=kpmFilters.price!=='all';
 const candidates=kpmFilterRows(rows,false,false,{...kpmFilters,productType:'all',price:'all'});
 for(const row of candidates){
  const identity=upIdentity(row);
  if(!identity||spus.has(identity.spuId)||!kpmHasSales(row.previous))continue;
  const product=upProduct(identity);
  if(!kpmListedBy(product,end,platforms))continue;
  if(byType&&!pfIncludes(kpmFilters.productType,upUsesNewProductAssessment(product,end,'matrix')?'新品':'老品'))continue;
  if(byPrice){
   const {gmvCents,sales}=upSummary(identity,shiftDate(end,-29),end,platforms);
   if(!kpmPriceMatch({priceCents:sales>0?Math.round(gmvCents/sales):null},kpmFilters))continue;
  }
  spus.add(identity.spuId);
  for(const {skuId} of upStockSkus(identity))if(skuId)skus.add(skuId);
  facts.push(row.previous);
 }
 return {total:{spu:spus.size,sku:skus.size},...kpmSalesIndicators(facts)};
}

function kpmStatTrend(current,previous){
 const growth=Number.isFinite(current)&&current===previous?0:periodRateGrowth(current,previous);
 const tone=!Number.isFinite(growth)||Math.round(Math.abs(growth)*10)===0?'':growth>0?'green':'red';
 return `<dd class="kpm-stat-trend" data-metric-help-disabled>环比 <b class="${tone}">${periodRateGrowthText(growth)}</b></dd>`;
}

// 差额和达成率共用卡片所选周期的实际值和同一年度目标。
function kpmStatComparison(actual,target){
 const gap=Number.isFinite(actual)&&Number.isFinite(target)?actual-target:null;
 const rate=gap!==null&&target>0?actual*100/target:null;
 return {gap,rate,tone:gap>0?'green':gap<0?'red':''};
}

function kpmStatAttainment(rate){
 const value=rate===null?'—':fmt(rate,1)+'%';
 return `<span class="kpm-attainment-tag ${rate===null?'muted':status(rate)}" title="所选周期实际值 ÷ 年度目标">达成率 <b data-kpm-attainment>${value}</b></span>`;
}

function kpmStatisticCard({card,label,name,formula,actual,comparison}){
 return `<div class="${card}${comparison?'':' kpm-actual-only'}">
  <dt>${label?esc(label)+' ':''}${name}<button type="button" class="metric-help" aria-label="查看${name}指标口径" data-metric-rule-title="计算规则" data-metric-rule="${esc(formula)}"></button></dt>
  ${actual}
  ${comparison?`<dd class="kpm-stat-comparison" data-metric-help-disabled>
   <span>${comparison.year}年目标 ${comparison.target}</span>
   <span>${kpmStatAttainment(comparison.rate)}<span class="kpm-gap-value" title="所选周期实际值 − 年度目标">差额 ${comparison.gap}</span></span>
  </dd>`:''}
 </div>`;
}

function kpmPriceAverageCard(actual,label,year,previous,target){
 const kpmAveragePriceTargetCents=target==null?null:Math.round(target*100);
 const {gap,rate,tone}=kpmStatComparison(actual,kpmAveragePriceTargetCents);
 const yuan=(cents,digits=2)=>cents===null?'—':fmt(cents/100,digits)+'<span class="unit">元</span>';
 return kpmStatisticCard({
  card:'kpm-price-average',label,name:'平均客单价',formula:'平均客单价 = GSV ÷ 去退后销量',
  actual:`<dd data-kpm-price-actual>${yuan(actual)}</dd>${kpmStatTrend(actual,previous)}`,
  comparison:year&&{
   year,rate,
   target:`<b data-kpm-price-target>${yuan(kpmAveragePriceTargetCents,target%1?2:0)}</b>`,
   gap:`<b class="${tone}" data-kpm-price-gap>${gap>0?'+':''}${yuan(gap)}</b>`
  }
 });
}

function kpmSpuEfficiencyCard({wanPerSpu},label,year,previous,kpmAnnualEfficiencyTarget){
 const actual=Number.isFinite(wanPerSpu)?Math.round(wanPerSpu*10)/10:null;
 const {gap,rate,tone}=kpmStatComparison(actual,kpmAnnualEfficiencyTarget);
 const value=actual===null?'—':fmt(actual,1)+'<span class="kpm-efficiency-wan">w</span>';
 return kpmStatisticCard({
  card:'kpm-spu-efficiency',label,name:'单品品效',formula:'单品品效 = GSV ÷ 销售 SPU 数',
  actual:`<dd data-kpm-spu-efficiency>${value}</dd>${kpmStatTrend(wanPerSpu,previous)}`,
  comparison:year&&{
   year,rate,
   target:`<b data-kpm-efficiency-target>${kpmAnnualEfficiencyTarget==null?'—':fmt(kpmAnnualEfficiencyTarget,kpmAnnualEfficiencyTarget%1?1:0)+'w'}</b>`,
   gap:`<b class="${tone}" data-kpm-efficiency-gap>${gap===null?'—':(gap>0?'+':'')+fmt(gap,1)+'w'}</b>`
  }
 });
}

function kpmRenderStatisticsTooltip(host,group){
 const header=metricRuleNode(host,'header','');
 metricRuleNode(header,'h4',group.dataset.kpmStatBrand||group.dataset.kpmStatCategory);
 const {start,end}=upWindow(periodFor('matrix'));
 metricRuleNode(header,'p',start===end?start:`${start} — ${end}`);
 const list=metricRuleNode(host,'dl','');
 for(const count of group.querySelectorAll('[data-kpm-stat-count]')){
  const key=count.dataset.kpmStatCount;
  metricRuleNode(list,'dt',key.toUpperCase()+' 数').dataset.kpmStatSeries=key;
  const cell=metricRuleNode(list,'dd','');
  metricRuleNode(cell,'strong',count.textContent);
  metricRuleNode(cell,'small','个');
 }
}

function kpmStatisticsChart(title,rows){
 const dimension=title==='分品牌'?'brand':'category';
 // 各图单独取筛选后的峰值，刻度按实际整数位置排列。
 const maximum=Math.max(1,...rows.flatMap(({spu,sku})=>[spu,sku])),intervals=Math.min(4,maximum);
 const axis=Array.from({length:intervals+1},(_,i)=>{
  const tick=Math.round(i*maximum/intervals);
  return `<span class="kpm-stat-tick" style="--kpm-stat-position:${tick/maximum*100}%"><span>${fmt(tick)}</span></span>`;
 }).join('');
 const groups=rows.map(({name,spu,sku})=>{
  const label=esc(name),logo=dimension==='brand'?dashboardBrandLogo(name,24):'';
  const accessible=`${label}，SPU ${fmt(spu)} 个，SKU ${fmt(sku)} 个`;
  const bars=[['spu',spu],['sku',sku]].map(([key,value])=>`<span class="kpm-stat-column" style="--kpm-stat-position:${value/maximum*100}%"><i class="kpm-stat-fill" data-kpm-stat-series="${key}"></i><span class="kpm-stat-value" data-kpm-stat-count="${key}">${fmt(value)}</span></span>`).join('');
  return `<li data-kpm-stat-${dimension}="${label}" tabindex="0" aria-label="${accessible}" data-metric-rule="${accessible}"><div class="kpm-stat-bars" aria-hidden="true">${bars}</div><span class="kpm-stat-name" aria-hidden="true">${logo}${dimension==='brand'?`<span class="kpm-stat-brand-text">${label}</span>`:label}</span></li>`;
 }).join('');
 return `<section class="kpm-stat-chart" aria-label="${title}"><header><h4>${title}</h4><div class="kpm-stat-legend"><span data-kpm-stat-series="spu">SPU 数</span><span data-kpm-stat-series="sku">SKU 数</span></div></header>
  <div class="kpm-stat-chart-body"><div class="kpm-stat-axis" aria-hidden="true">${axis}</div><ul class="kpm-stat-groups" role="list">${groups}</ul></div></section>`;
}

function kpmSpuDetailNotice(){
 toast(['跳转数智罗盘 → 首页 → 产品 → 产品结构',
  '滚动至「商品明细」列表，新增「项目类型」筛选。',
  '可选项为'+kpmProjectTypes.join('、')+'。',
  '悬浮说明：'+kpmProjectTypeRule].join('\n'));
}
function kpmRenderProductStatistics(sidebar,rows,{rows:priceRows,listed}){
 let section=sidebar.previousElementSibling;
 if(!section?.matches('.kpm-statistics')){
  section=document.createElement('div');section.className='kpm-statistics';
  sidebar.before(section);
 }
 const period=periodFor('matrix');
 const range=upWindow(period),platforms=kpmBusinessPlatforms();
 const compare=kpmBusinessScope==='all'&&['season','category','productType','projectType'].every(key=>!pfSelected(kpmFilters[key]).length);
 const stats=kpmProductStatistics(rows,range,platforms);
 const trend=kpmSalesTrend(rows,period,platforms);
 const targetYear=compare?range.end.slice(2,4):null;
 const goals=compare?ptBusinessTargets(Number(range.end.slice(0,4))):{};
 const previous=kpmPreviousStatistics(listed,range.start,platforms);
 const totals=['spu','sku'].map(key=>{
  const count=fmt(stats.total[key]);
  const amount=`<span data-kpm-stat-total="${key}">${count}</span><span class="unit">个</span>`;
  const value=key==='spu'
   ?`<button type="button" class="kpm-spu-link" aria-label="SPU 总数 ${count} 个，查看商品明细跳转说明">${amount}</button>`
   :amount;
  return `<div class="kpm-actual-only"><dt data-metric-help-disabled>${key.toUpperCase()} 总数</dt>
   <dd>${value}</dd>${kpmStatTrend(stats.total[key],previous.total[key])}</div>`;
 }).join('');
 const label=periodShortText(period).replace('近30天','');
 dashboardRenderMarkup(section,`
  <section aria-labelledby="kpm-statistics-heading">
   <header class="kpm-statistics-heading"><h3 id="kpm-statistics-heading">产品统计</h3></header>
   <div class="kpm-statistics-layout">
    <dl class="kpm-statistics-totals">${totals}</dl>
    ${kpmStatisticsChart('分品牌',stats.brands)}
    ${kpmStatisticsChart('分类目',stats.categories)}
   </div>
  </section>
  <section aria-labelledby="kpm-sales-heading">
   <header class="kpm-statistics-heading"><h3 id="kpm-sales-heading">产品销售表现</h3></header>
   <div class="kpm-statistics-layout">
    <dl class="kpm-statistics-totals">
     ${kpmSpuEfficiencyCard(stats.efficiency,label,targetYear,previous.efficiency.wanPerSpu,goals.efficiency)}
     ${kpmPriceAverageCard(stats.averageCents,label,targetYear,previous.averageCents,goals.price)}
    </dl>
    ${salesComboChart(trend)}
    ${kpmPriceDistribution(priceRows)}
   </div>
  </section>`);
 section.querySelector('.kpm-spu-link').onclick=kpmSpuDetailNotice;
 bindSalesCombo(section.querySelector('.nsp-sales-trend'),trend);
}
