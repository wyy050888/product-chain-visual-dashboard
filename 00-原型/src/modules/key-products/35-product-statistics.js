// 在所选经营范围内先汇总整期销量和退货件数，再判断是否动销。
function kpmHasSales(facts){return !!facts&&(facts.netSales??(facts.sales-facts.returned))>0}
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

// 与 SKU 经营明细共用去退后销量。
function kpmSoldSkuIds(identity,facts){
 const net=upSkuNetSalesSample(facts);
 return upStockSkus(identity).filter((sku,i)=>sku.skuId&&net[i]>0).map(sku=>sku.skuId);
}

// 分布按 SPU 去重，调用方提供对应口径的 SKU 清单。
function productDistributionCounts(products){
 const bucket=()=>({spu:new Set(),sku:new Set()});
 const total=bucket(),brands=new Map(filterCatalog.dashboardBrands.map(name=>[name,bucket()]));
 const categories=new Map(filterCatalog.productCategories.map(name=>[name,bucket()]));
 const count=({spu,sku})=>({spu:spu.size,sku:sku.size});
 for(const {identity,skus} of products){
  if(total.spu.has(identity.spuId))continue;
  const brand=brands.has(identity.brand)?identity.brand:'其他';
  if(!brands.has(brand))brands.set(brand,bucket());
  const category=ipStockCategory(identity);
  for(const group of [total,brands.get(brand),categories.get(category)]){
   if(!group)continue;
   group.spu.add(identity.spuId);
   for(const sku of skus)group.sku.add(sku);
  }
 }
 const groups=source=>[...source].map(([name,group])=>({name,...count(group)}));
 return {total:count(total),brands:groups(brands),categories:groups(categories)};
}

function kpmProductStatistics(rows,{start,end},platforms){
 const products=[],facts=[],seen=new Set();
 if(start<=end)for(const row of rows){
  const identity=upIdentity(row);
  if(!identity||!kpmHasSales(row.facts))continue;
  const product=upProduct(identity);
  if(!kpmListedBy(product,end,platforms))continue;
  if(seen.has(identity.spuId))continue;
  seen.add(identity.spuId);
  facts.push(row.facts);
  products.push({identity,skus:kpmSoldSkuIds(identity,row.facts)});
 }
 return {...productDistributionCounts(products),...kpmSalesIndicators(facts)};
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
   const price=upSpuChannelPrice(identity,{start:row.previous.start,end},platforms);
   if(!kpmPriceMatch(price,kpmFilters))continue;
  }
  spus.add(identity.spuId);
  for(const skuId of kpmSoldSkuIds(identity,row.previous))skus.add(skuId);
  facts.push(row.previous);
 }
 return {total:{spu:spus.size,sku:skus.size},...kpmSalesIndicators(facts)};
}

function kpmStatTrend(current,previous){
 const growth=Number.isFinite(current)&&current===previous?0:periodRateGrowth(current,previous);
 const tone=!Number.isFinite(growth)||Math.round(Math.abs(growth)*10)===0?'':growth>0?'green':'red';
 return `<dd class="kpm-stat-trend" data-metric-help-disabled>环比 <b class="${tone}">${periodRateGrowthText(growth)}</b></dd>`;
}

// 按年视图的截止日统计。不能只看选中月份已上架或有销量的产品。
function kpmAnnualIndicators(year,platforms){
 const {start,end}=upWindow({mode:'year',year});
 const facts=new Map();
 for(const row of productRows(false)){
  const identity=upIdentity(row);
  if(!identity||facts.has(identity.spuId)||!kpmListedBy(upProduct(identity),end,platforms))continue;
  const {gsvCents,sales,returned}=upSummary(identity,start,end,platforms);
  if(sales>returned)facts.set(identity.spuId,{gsvCents,netSales:sales-returned});
 }
 return kpmSalesIndicators([...facts.values()]);
}

function kpmStatComparison(actual,target){
 const gap=Number.isFinite(actual)&&Number.isFinite(target)?actual-target:null;
 const rate=gap!==null&&target>0?actual*100/target:null;
 return {gap,rate,tone:goalMissed(actual,target)?'red':gap?'green':''};
}

function kpmStatAttainment(rate){
 const value=rate===null?'—':fmt(rate,1)+'%';
 return `<span class="kpm-attainment-tag ${rate===null?'muted':status(rate)}" title="年度实际值 ÷ 年度目标">达成率 <b data-kpm-attainment>${value}</b></span>`;
}

function kpmStatHeading(name,formula,label){
 return `<dt>${label?esc(label)+' ':''}${name}<button type="button" class="metric-help" aria-label="查看${name}指标口径" data-metric-rule-title="计算规则" data-metric-rule="${esc(formula)}"></button></dt>`;
}

function kpmStatisticCard({card,label,name,formula,actual,comparison}){
 return `<div class="${card}${comparison?'':' kpm-actual-only'}">
  ${kpmStatHeading(name,formula,label)}
  ${actual}
  ${comparison?`<dd class="kpm-stat-comparison" data-metric-help-disabled>
   <span>${comparison.year}年目标 ${comparison.target}</span>
   <span>${kpmStatAttainment(comparison.rate)}<span class="kpm-gap-value" title="年度实际值 − 年度目标">差额 ${comparison.gap}</span></span>
  </dd>`:''}
 </div>`;
}

function kpmPriceAverageCard(actual,previous,{year,stats,goals:{price:target}}){
 const kpmAveragePriceTargetCents=target==null?null:Math.round(target*100);
 const {gap,rate,tone}=kpmStatComparison(stats?.averageCents,kpmAveragePriceTargetCents);
 const yuan=(cents,digits=2)=>cents===null?'—':fmt(cents/100,digits)+'<span class="unit">元</span>';
 return kpmStatisticCard({
  card:'kpm-price-average',name:'平均单价',formula:'平均单价 = GSV ÷ 去退后销量',
  actual:`<dd data-kpm-price-actual${tone==='red'?' class="target-missed"':''}>${yuan(actual)}</dd>${kpmStatTrend(actual,previous)}`,
  comparison:year&&Number.isFinite(target)&&{
   year,rate,
   target:`<b data-kpm-price-target>${target==null?'—':formatTargetAmount(target,true)+'<span class="unit">元</span>'}</b>`,
   gap:`<b class="${tone}" data-kpm-price-gap>${gap>0?'+':''}${yuan(gap)}</b>`
  }
 });
}

function kpmSpuEfficiencyCard({wanPerSpu},previous,{year,stats,goals:{efficiency:target}}){
 const rounded=value=>Number.isFinite(value)?Math.round(value*100)/100:null;
 const actual=rounded(wanPerSpu);
 const {gap,rate,tone}=kpmStatComparison(rounded(stats?.efficiency.wanPerSpu),target);
 const value=actual===null?'—':fmt(actual,2)+'<span class="kpm-efficiency-wan">w</span>';
 return kpmStatisticCard({
  card:'kpm-spu-efficiency',name:'单品品效',formula:'单品品效 = GSV ÷ 动销 SPU 数',
  actual:`<dd data-kpm-spu-efficiency${tone==='red'?' class="target-missed"':''}>${value}</dd>${kpmStatTrend(wanPerSpu,previous)}`,
  comparison:year&&Number.isFinite(target)&&{
   year,rate,
   target:`<b data-kpm-efficiency-target>${formatTargetAmount(target,true)}w</b>`,
   gap:`<b class="${tone}" data-kpm-efficiency-gap>${gap===null?'—':(gap>0?'+':'')+fmt(gap,2)+'w'}</b>`
  }
 });
}

function kpmRenderStatisticsTooltip(host,group){
 const header=metricRuleNode(host,'header','');
 metricRuleNode(header,'h4',group.dataset.kpmStatBrand||group.dataset.kpmStatCategory);
 const {start,end}=group.closest('[data-kpt-distribution]').dataset;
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

// 两轴分别取整到易读的上限，共用四等分网格。小计数只标整数刻度。
function kpmDistributionScale(rows,key){
 const peak=Math.max(1,...rows.map(row=>row[key]));
 if(peak<=2)return peak;
 const step=peak/4,base=10**Math.floor(Math.log10(step));
 const factor=[1,2,2.5,5,10].find(n=>n*base>=step);
 return 4*Math.ceil(factor*base);
}

function kpmStatisticsChart(title,rows,heading='动销产品分布'){
 const tabs=['分品牌','分类目'].map(name=>`<button type="button" data-kpt-tab="${name}" aria-pressed="${title===name}">${name}</button>`).join('');
 const dimension=title==='分品牌'?'brand':'category';
 const maximum={spu:kpmDistributionScale(rows,'spu'),sku:kpmDistributionScale(rows,'sku')};
 const axis=Array.from({length:5},(_,i)=>{
  const tick=key=>{
   const value=maximum[key]*i/4;
   return `<span data-kpm-axis="${key}">${Number.isInteger(value)?fmt(value):''}</span>`;
  };
  return `<span class="kpm-stat-tick" style="--kpm-stat-position:${i*25}%">${tick('spu')}${tick('sku')}</span>`;
 }).join('');
 const groups=rows.map(({name,spu,sku})=>{
  const label=esc(name),logo=dimension==='brand'?dashboardBrandLogo(name,24):'';
  const accessible=`${label}，SPU ${fmt(spu)} 个，SKU ${fmt(sku)} 个`;
  const bars=[['spu',spu],['sku',sku]].map(([key,value])=>`<span class="kpm-stat-column" style="--kpm-stat-position:${value/maximum[key]*100}%"><i class="kpm-stat-fill" data-kpm-stat-series="${key}"></i><span class="kpm-stat-value" data-kpm-stat-count="${key}">${fmt(value)}</span></span>`).join('');
  return `<li data-kpm-stat-${dimension}="${label}" tabindex="0" aria-label="${accessible}" data-metric-rule="${accessible}"><div class="kpm-stat-bars" aria-hidden="true">${bars}</div><span class="kpm-stat-name" aria-hidden="true">${logo}${dimension==='brand'?`<span class="kpm-stat-brand-text">${label}</span>`:label}</span></li>`;
 }).join('');
 return `<section class="kpm-stat-chart" aria-label="${title}"><header><h4>${esc(heading)}</h4><div class="kpt-tabs">${tabs}</div></header><header><div class="kpm-stat-legend"><span data-kpm-stat-series="spu">SPU 数</span><span data-kpm-stat-series="sku">SKU 数</span></div></header>
  <div class="kpm-stat-chart-body"><div class="kpm-stat-axis" aria-hidden="true">${axis}</div><ul class="kpm-stat-groups" role="list">${groups}</ul></div></section>`;
}

function kpmSpuDetailNotice({start,end}){
 toast(['跳转数智罗盘 → 首页 → 产品 → 产品结构',
  '时间筛选：'+start+' 至 '+end,
  '滚动至「商品明细」列表，新增「项目类型」筛选。',
  '可选项为'+kpmProjectTypes.join('、')+'。',
  '悬浮说明：'+kpmProjectTypeRule].join('\n'));
}

function kpmSoldCard(key,actual,previous){
 const name=key.toUpperCase()+' 数';
 return `<div><dt>${name}</dt>
  <dd data-kpm-stat-total="${key}">${fmt(actual)}<span class="unit">个</span></dd>
  ${kpmStatTrend(actual,previous)}</div>`;
}

function kpmSaCard({goals,structure},calendar){
 const count=structure.reduce((sum,group)=>sum+(['S','A'].includes(group.level)?group.count:0),0);
 if(!calendar)return kpmStatisticCard({
  card:'kpm-sa',name:'SA 产品数',formula:'SA 产品数 = S 级 SPU 数 + A 级 SPU 数',
  actual:`<dd data-kpm-sa-actual>${fmt(count)}<span class="unit">个</span></dd>`
 });
 const target=ltAggregate([goals.S,goals.A]).value;
 const {gap,rate,tone}=kpmStatComparison(count,target);
 const quantity=value=>value===null?'—':`<b>${fmt(value)}</b> 个`;
 return `<div class="kpm-sa">
  ${kpmStatHeading('SA 目标达成率','全部产品中，SA 目标达成率 =（S 级 SPU 数 + A 级 SPU 数）÷（S 级目标 + A 级目标）× 100%')}
  <dd data-kpm-sa-rate${tone==='red'?' class="target-missed"':''}>${rate===null?'—':fmt(rate,1)+'%'}</dd>
  <dd class="kpm-sa-comparison" data-metric-help-disabled>
   <span data-kpm-sa-target>目标 ${quantity(target)}</span>
   <span class="kpm-sa-result"><span data-kpm-sa-actual>实际 ${quantity(count)}</span><span data-kpm-sa-gap class="${tone}">差额 ${gap>0?'+':''}${quantity(gap)}</span></span>
  </dd>
 </div>`;
}

// 趋势末列只作高亮，卡片和分布始终跟随模块时间筛选。
const kpmTrendView={hidden:[],more:false,tab:'分品牌'};
function kpmRenderProductStatistics(sidebar,rows,{rows:priceRows,listed,grades}){
 let section=sidebar.previousElementSibling;
 if(!section?.matches('.kpm-statistics')){
  section=document.createElement('div');section.className='kpm-statistics';sidebar.before(section);
 }
 const period=periodFor('matrix'),range=upWindow(period),platforms=kpmBusinessPlatforms();
 const points=kpmSalesTrend(listed,range.end,platforms,period.mode);
 const state=kpmTrendView;
 const compare=kpmCompanyGoalsAvailable();
 const calendar=['month','quarter','year'].includes(period.mode);
 const point=calendar?points.at(-1):{...range,stats:kpmProductStatistics(rows,range,platforms),priceRows};
 function cards(){
  const prior=points.at(-2);
  const prev=calendar?prior.stats:kpmPreviousStatistics(listed,range.start,platforms);
  const year=Number(point.end.slice(0,4));
  const goals=compare?ptBusinessTargets(year):{};
  const annual={year:point.end.slice(2,4),goals};
  if(Number.isFinite(goals.efficiency)||Number.isFinite(goals.price)){
   annual.stats=period.mode==='year'?point.stats:kpmAnnualIndicators(year,platforms);
  }
  const counts=point.stats.total,base=prev.total;
  const efficiency=point.stats.efficiency;
  return `<dl class="kpm-statistics-totals" aria-label="${esc(point.caption||periodShortText(period))}" aria-live="polite">
    ${kpmSoldCard('spu',counts.spu,base.spu)}
    ${kpmSoldCard('sku',counts.sku,base.sku)}
    ${kpmSaCard(grades,calendar)}
    ${kpmSpuEfficiencyCard(efficiency,prev.efficiency.wanPerSpu,annual)}
    ${kpmPriceAverageCard(point.stats.averageCents,prev.averageCents,annual)}
   </dl>`;
 }
 dashboardRenderMarkup(section,`<div class="kpm-kpi-strip">${cards()}</div>
  <section aria-labelledby="kpm-sales-heading" ></section>
  ${compare?'<section class="pt-market-summary" hidden></section>':''}
  <section aria-labelledby="kpm-statistics-heading" data-kpt-distribution></section>`);
 const trend=section.querySelector('[aria-labelledby="kpm-sales-heading"]'),distribution=section.lastElementChild;
 if(compare)kpmMountMarket(section.querySelector('.pt-market-summary'),period,range.end);
 function renderDistribution(){
  distribution.dataset.start=point.start;distribution.dataset.end=point.end;
  dashboardRenderMarkup(distribution,`<header class="kpm-statistics-heading">
    <h3 id="kpm-statistics-heading">产品分布</h3>
   </header>
   <div class="kpm-statistics-layout">
    ${kpmStatisticsChart(state.tab,state.tab==='分品牌'?point.stats.brands:point.stats.categories)}
    ${kpmPriceDistribution(point.priceRows)}
   </div>`);
 }
 distribution.onclick=event=>{
  const button=event.target.closest('button');
  if(button?.dataset.kptTab)state.tab=button.dataset.kptTab;
  else return;
  renderDistribution();
 };
 mountSalesTrend(trend,state,points,{
  openSpu:kpmSpuDetailNotice
 });
 renderDistribution();
}
