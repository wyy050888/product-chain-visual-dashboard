// 按上架日期确定产品范围，零销量产品也保留。
function kpmListedBy({actualLaunch,platformStarts},end,platforms){
 if(!actualLaunch||actualLaunch>end)return false;
 if(!platformStarts)return true;
 const selected=platforms==='all'?filterCatalog.platforms:platforms;
 return selected.some(platform=>platformStarts[platform]&&platformStarts[platform]<=end);
}

function kpmProductStatistics(rows,{start,end},platforms,structure){
 const bucket=()=>({spu:new Set(),sku:new Set()});
 const levels={S:0,A:0,B:0,C:0};
 const total=bucket(),brands=new Map(filterCatalog.dashboardBrands.map(name=>[name,bucket()]));
 const categories=new Map(filterCatalog.productCategories.map(name=>[name,bucket()]));
 const count=({spu,sku})=>({spu:spu.size,sku:sku.size});
 // 总数含已上架零销量产品，品效分母只计期间有销售的去重 SPU。
 let soldSpus=0,gsvCents=0,complete=true,netSales=0;
 if(start<=end)for(const row of rows){
  const identity=upIdentity(row);
  if(!identity||total.spu.has(identity.spuId))continue;
  const product=upProduct(identity);
  if(!kpmListedBy(product,end,platforms))continue;
  if(row.facts.sales>0)soldSpus++;
  // 日、月筛选仍按季初至截止日的累计 GSV 分级，其他统计卡沿用所选周期。
  if(row.productType==='新品'&&product.actualLaunch>=structure.start){
   const level=structure.regrade?kpmGradeAssessment(identity,end,platforms,structure.mode,structure.start).level:row.level;
   if(Object.hasOwn(levels,level))levels[level]++;
  }
  if(Number.isFinite(row.facts.gsvCents))gsvCents+=row.facts.gsvCents;
  else complete=false;
  netSales+=row.facts.netSales??NaN;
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
 const efficiency={soldSpus,gsvCents:complete&&total.spu.size?gsvCents:null,
  wanPerSpu:complete&&soldSpus?gsvCents/1000000/soldSpus:null};
 const averageCents=complete&&Number.isFinite(netSales)&&netSales>0?Math.round(gsvCents/netSales):null;
 return {total:count(total),brands:groups(brands),categories:groups(categories),efficiency,averageCents,levels};
}

// 以 2027 年品效目标为对标值，近 30 日和月按一个月折算。
const kpmAnnualEfficiencyTarget=1700;
function kpmEfficiencyComparison(actual,period){
 const months=period.mode==='day'?(aiFlowDayDiff(period.start,period.end)+1)/30:brcGradeFactor(period.mode);
 // 以卡片展示精度计算，差额与两项读数相符。
 const targetTenths=Math.round(kpmAnnualEfficiencyTarget*months*10/12);
 const gap=Number.isFinite(actual)?(Math.round(actual*10)-targetTenths)/10:null;
 return {target:targetTenths/10,gap};
}

// 客单价目标各周期共用，差额按分计算。
const kpmAveragePriceTargetCents=18500;
function kpmPriceAverageCard(actual,label){
 const gap=actual===null?null:actual-kpmAveragePriceTargetCents;
 const tone=gap>0?'green':gap<0?'red':'';
 const yuan=(cents,digits=2)=>cents===null?'—':fmt(cents/100,digits)+'<span class="unit">元</span>';
 return `<div class="kpm-price-average">
  <dt>${esc(label)} 平均客单价<button type="button" class="metric-help" aria-label="查看平均客单价指标口径" data-metric-rule-title="计算规则" data-metric-rule="平均客单价 = GSV ÷ 去退后销量&#10;差额 = 平均客单价 − 目标客单价"></button></dt>
  <dd data-kpm-price-actual>${yuan(actual)}</dd>
  <dd class="kpm-stat-comparison" data-metric-help-disabled>
   <span>目标 <b data-kpm-price-target>${yuan(kpmAveragePriceTargetCents,0)}</b></span>
   <span>差额 <b class="${tone}" data-kpm-price-gap>${gap>0?'+':''}${yuan(gap)}</b></span>
  </dd>
 </div>`;
}

function kpmSpuEfficiencyCard({wanPerSpu},label){
 const period=periodFor('matrix');
 const {target,gap}=kpmEfficiencyComparison(wanPerSpu,period);
 const tone=gap>0?'green':gap<0?'red':'';
 const help='<button type="button" class="metric-help" aria-label="查看单品品效指标口径" data-metric-rule-title="计算规则" data-metric-rule="单品品效 = GSV ÷ 销售 SPU 数&#10;差额 = 实际品效 − 目标品效（万元）"></button>';
 const value=wanPerSpu===null?'—':fmt(wanPerSpu,1)+'<span class="kpm-efficiency-wan">w</span>';
 return `<div class="kpm-spu-efficiency">
  <dt>${esc(label)} 单品品效${help}</dt>
  <dd data-kpm-spu-efficiency>${value}</dd>
  <dd class="kpm-stat-comparison" data-metric-help-disabled>
   <span>目标 <b data-kpm-efficiency-target>${fmt(target,Number.isInteger(target)?0:1)}w</b></span>
   <span>差额 <b class="${tone}" data-kpm-efficiency-gap>${gap===null?'—':(gap>0?'+':'')+fmt(gap,1)+'w'}</b></span>
  </dd>
 </div>`;
}

function kpmRenderStatisticsTooltip(host,group){
 const header=metricRuleNode(host,'header','');
 metricRuleNode(header,'h4',group.dataset.kpmStatBrand||group.dataset.kpmStatCategory);
 metricRuleNode(header,'p','截至 '+upWindow(periodFor('matrix')).end.replaceAll('-','/'));
 const list=metricRuleNode(host,'dl','');
 for(const count of group.querySelectorAll('[data-kpm-stat-count]')){
  const key=count.dataset.kpmStatCount;
  metricRuleNode(list,'dt',key.toUpperCase()+' 数').dataset.kpmStatSeries=key;
  const cell=metricRuleNode(list,'dd','');
  metricRuleNode(cell,'strong',count.textContent);
  metricRuleNode(cell,'small','个');
 }
}

// 以实际柱宽定位，零值组仍以基线为锚点。
function kpmPositionStatisticsTooltip(host,group,box){
 const plot=group.closest('.kpm-stat-groups').getBoundingClientRect();
 const [first,last]=Array.from(group.querySelectorAll('.kpm-stat-fill'),bar=>bar.getBoundingClientRect());
 const gap=10,edge=8;
 const right=last.right+gap,left=first.left-gap-box.width;
 const roomRight=right+box.width<=Math.min(plot.right,innerWidth-edge);
 const roomLeft=left>=Math.max(plot.left,edge);
 const useRight=roomRight||(!roomLeft&&innerWidth-last.right>=first.left);
 const baseline=first.bottom,peak=Math.min(first.top,last.top);
 const top=Math.max(plot.top,Math.min(peak-box.height/2,baseline-box.height));
 host.style.left=Math.max(edge,Math.min(useRight?right:left,innerWidth-box.width-edge))+'px';
 host.style.top=Math.max(edge,Math.min(top,innerHeight-box.height-edge))+'px';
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

// 全年 128 个，S/A/B/C 按 1:2:3:2 分配。每季使用完整季度目标。
const kpmAnnualStructureTargets={S:16,A:32,B:48,C:32};
function kpmStructurePlan(period){
 const annual=period.mode==='year',mode=annual?'year':'quarter';
 const {end}=upWindow(period);
 const {start}=kpmGradeWindow(end,mode);
 const label=annual?end.slice(2,4)+'年':'Q'+Math.ceil(Number(end.slice(5,7))/3);
 const targets=Object.fromEntries(Object.entries(kpmAnnualStructureTargets).map(([level,count])=>[level,annual?count:count/4]));
 return {title:label+'上新产品结构达成',targets,start,mode,regrade:period.mode!==mode};
}

function kpmStructureTargets(levels,{title,targets}){
 const sum=counts=>kpmGradeOrder.reduce((total,level)=>total+counts[level],0);
 const row=(level,actual,target)=>{
  const gap=actual-target;
  const badge=level?`<span class="kpm-grade ${level}">${level}级</span>`:'合计';
  return `<tr class="kpm-target-row" data-kpm-target-level="${level||'total'}">
   <th scope="row">${badge}</th><td>${fmt(actual)}</td><td>${fmt(target)}</td>
   <td><span class="${gap<0?'red':gap>0?'green':''}">${gap>0?'+':''}${fmt(gap)}</span></td>
  </tr>`;
 };
 return `<section class="kpm-structure-targets" aria-label="${esc(title)}">
  <header><h4>${esc(title)}</h4><small>仅包含新品</small></header>
  <table aria-label="${esc(title)}（SPU 数，单位为个）" data-up-basic data-metric-help-disabled>
   <thead><tr><th scope="col">等级</th><th scope="col">实际</th><th scope="col">目标</th><th scope="col">差额</th></tr></thead>
   <tbody>${kpmGradeOrder.map(level=>row(level,levels[level],targets[level])).join('')}</tbody>
   <tfoot>${row(null,sum(levels),sum(targets))}</tfoot>
  </table>
 </section>`;
}

function kpmRenderProductStatistics(sidebar,rows,priceRows){
 let section=sidebar.previousElementSibling;
 if(!section?.matches('.kpm-statistics')){
  section=document.createElement('section');section.className='kpm-statistics';
  section.setAttribute('aria-labelledby','kpm-statistics-heading');sidebar.before(section);
 }
 const period=periodFor('matrix'),structure=kpmStructurePlan(period);
 const stats=kpmProductStatistics(rows,upWindow(period),kpmBusinessPlatforms(),structure);
 const totals=['spu','sku'].map(key=>`<div><dt${key==='sku'?' data-metric-help-disabled':''}>${key.toUpperCase()} 总数</dt><dd data-kpm-stat-total="${key}">${fmt(stats.total[key])}</dd></div>`).join('');
 const label=periodShortText(period).replace('近30天','近30日');
 dashboardRenderMarkup(section,`
  <header class="kpm-statistics-heading"><h3 id="kpm-statistics-heading">产品统计</h3></header>
  <div class="kpm-statistics-layout"><dl class="kpm-statistics-totals">${totals}${kpmSpuEfficiencyCard(stats.efficiency,label)}${kpmPriceAverageCard(stats.averageCents,label)}</dl>
   ${kpmStatisticsChart('分品牌',stats.brands)}
   ${kpmStatisticsChart('分类目',stats.categories)}
   ${kpmPriceDistribution(priceRows)}
   ${kpmStructureTargets(stats.levels,structure)}
  </div>`);
}
