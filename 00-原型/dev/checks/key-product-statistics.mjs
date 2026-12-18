import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

const categories=['个护类','环境类','清洁类','厨电类','健康类'];
const coreBrands=['苏泊尔','美的','创维','海尔','康佳'];

export function verifyKeyProductStatisticsModel(){
 const products=new Map([
  ['A',{spuId:'A',brand:'创维',category:'个护类',actualLaunch:'2026-10-08',platformStarts:{抖音:'2026-10-08'},skus:['A1','A2','A2']}],
  ['B',{spuId:'B',brand:'康佳',category:'健康类',actualLaunch:'2026-10-12',platformStarts:{天猫:'2026-10-15'},skus:['B1']}],
  ['C',{spuId:'C',brand:'创维',category:'环境类',actualLaunch:'2026-11-01',skus:['C1','C2']}],
  ['D',{spuId:'D',brand:'爱视健',category:'健康类',actualLaunch:'2026-10-01',skus:['D1']}]
 ]);
 const context=createContext({
  filterCatalog:{dashboardBrands:coreBrands,productCategories:categories,platforms:['抖音','天猫']},upIdentity:row=>products.get(row.spuId),
  upProduct:identity=>identity,ipStockCategory:identity=>identity.category,
  upStockSkus:identity=>identity.skus.map(skuId=>({skuId})),esc:String,fmt:String,dashboardBrandLogo:()=>''
 });
 runInContext(readFileSync(new URL('../../src/modules/key-products/35-product-statistics.js',import.meta.url),'utf8'),context);
 Object.assign(context,{upWindow:p=>p,window:{},brcGradeRules:()=>[]});
 runInContext(readFileSync(new URL('../../src/modules/key-products/07-grade-model.js',import.meta.url),'utf8'),context);
 runInContext(readFileSync(new URL('../../src/modules/new-products/02-sales-overview.js',import.meta.url),'utf8'),context);
 for(const mode of ['day','month','quarter','year']){
  const plan=context.nspStructurePlan({mode,start:'2026-03-18',end:'2026-04-16'});
  assert.equal(plan.start,mode==='year'?'2026-01-01':'2026-04-01');
  assert.equal(plan.title,mode==='year'?'26年上新产品结构达成':'Q2上新产品结构达成');
  assert.deepEqual(Object.values(plan.targets),mode==='year'?[16,32,48,32]:[4,8,12,8]);
 }
 const rows=['A','B','A','C','D'].map(spuId=>({spuId,productType:'新品',level:spuId==='B'?null:'S',facts:{sales:0}}));
 const scope={start:'2026-10-01',end:'2026-10-31'};
 const model=(period,platform)=>JSON.parse(JSON.stringify(context.kpmProductStatistics(rows,period,platform,period)));
 const empty=model(scope,'all');
 assert.deepEqual(empty.total,{spu:0,sku:0},'只有上市记录、周期内无销量的产品不计入');
 assert.equal(empty.efficiency.wanPerSpu,null);
 assert.equal(empty.averageCents,null);
 // 上期截止 10/10，B 当时尚未上架，A 的重复 SPU、SKU 只计一次。
 Object.assign(context,{
  kpmFilters:{productType:'all',price:'all'},pfSelected:()=>[],kpmFilterRows:items=>items,
  shiftDate:(date,offset)=>{assert.equal(date,'2026-10-11');assert.equal(offset,-1);return '2026-10-10'}
 });
 const previous=context.kpmPreviousStatistics(rows.map(row=>({...row,previous:{sales:3,netSales:2,gsvCents:2000000}})),'2026-10-11','all');
 assert.equal(previous.total.spu,2);
 assert.equal(previous.total.sku,3);
 assert.equal(previous.efficiency.wanPerSpu,2);
 assert.equal(previous.averageCents,1000000);
 const priorOnly=context.kpmPreviousStatistics(rows.map(row=>({...row,previous:{sales:row.spuId==='D'?2:0}})),'2026-10-11','all');
 assert.equal(priorOnly.total.spu,1,'上期独立判断是否有销售');
 runInContext(readFileSync(new URL('../../src/modules/period/00-rate-growth.js',import.meta.url),'utf8'),context);
 assert.match(context.kpmStatTrend(12,10),/class="green">↑ 20%/);
 assert.match(context.kpmStatTrend(9,10),/class="red">↓ 10%/);
 assert.match(context.kpmStatTrend(4,4),/持平/);
 assert.match(context.kpmStatTrend(4,0),/—/);
 const originalGrade=context.kpmGradeAssessment;
 context.kpmGradeAssessment=identity=>({level:identity===products.get('B')?null:'S'});
 const members=['A','B','A','D'].map(spuId=>({spuId,actualLaunch:spuId==='D'?'2026-10-08':'2026-10-01'}));
 const actuals=start=>context.nspStructureActuals([{members}],{...scope,start,mode:'quarter'});
 assert.equal(actuals(scope.start).S,2,'不重复统计 SPU，排除未分级');
 assert.equal(actuals('2026-10-08').S,1,'按系列内独立 SPU 上市日统计，含首日');
 assert.equal(actuals('2026-10-09').S,0);
 context.kpmGradeAssessment=originalGrade;
 for(const [actual,target,delta,percent,color] of [[492.6,1700,-1207.4,29,'red'],[49696,18500,31196,268.6,'green'],[1700,1700,0,100,'']]){
  const {gap,rate,tone}=context.kpmStatComparison(actual,target);
  assert.deepEqual([gap,Math.round(rate*10)/10,tone],[delta,percent,color]);
 }
 for(const [actual,target] of [[null,1700],[10,0],[10,null]])assert.equal(context.kpmStatComparison(actual,target).rate,null);
 for(const row of rows){
  const sales={A:2,B:0,C:6,D:4}[row.spuId];
  row.facts={sales,netSales:sales,gsvCents:sales*1000000};
 }
 assert.equal(model(scope,'all').averageCents,1000000);
 const metrics=model(scope,'all');
 assert.deepEqual(metrics.total,{spu:2,sku:3},'仅统计当期有销售的 A、D 及其去重 SKU');
 rows.at(-1).productType='老品';
 assert.deepEqual(model(scope,'all').total,metrics.total,'有销售的老品也计入');
 rows.at(-1).productType='新品';
 assert.deepEqual(model(scope,'all').efficiency,{soldSpus:2,gsvCents:6000000,wanPerSpu:3},'排除未上架产品，零销量不计分母，重复 SPU 只计一次');
 assert.equal(model(scope,['天猫']).efficiency.wanPerSpu,4);
 assert.deepEqual(metrics.brands.map(row=>[row.name,row.spu,row.sku]),[['苏泊尔',0,0],['美的',0,0],['创维',1,2],['海尔',0,0],['康佳',0,0],['其他',1,1]]);
 assert.deepEqual(metrics.categories.map(row=>[row.name,row.spu,row.sku]),[['个护类',1,2],['环境类',0,0],['清洁类',0,0],['厨电类',0,0],['健康类',1,1]]);
 assert.deepEqual(model(scope,['抖音']).total,{spu:2,sku:3});
 assert.deepEqual(model({...scope,end:'2026-10-13'},['天猫']).total,{spu:1,sku:1},'平台延后上架的产品按平台日期统计');
 assert.deepEqual(model({...scope,end:'2026-11-02'},['天猫']).total,{spu:2,sku:3});
 const chart=context.kpmStatisticsChart('分类目',metrics.categories);
 for(const peak of [0,1,2,3,7,112,124]){
  const html=context.kpmStatisticsChart('分品牌',[{name:'其他',spu:0,sku:peak}]);
  const ticks=[...html.matchAll(/class="kpm-stat-tick"[^>]*><span>(\d+)<\/span>/g)].map(match=>Number(match[1]));
  assert.equal(ticks[0],0);
  assert.equal(ticks.at(-1),Math.max(1,peak));
  assert.equal(new Set(ticks).size,ticks.length);
  assert.doesNotMatch(html,/NaN|Infinity/);
 }
 assert.match(chart,/data-kpm-stat-category="环境类"[\s\S]*?data-kpm-stat-count="spu">0</);
}

export async function keyProductStatistics(page){
 verifyKeyProductStatisticsModel();
 await page.clock.setFixedTime(new Date('2026-12-11T04:00:00Z'));
 await page.reload();
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.locator('a[href="#matrix"]').click();
 const root=page.locator('#matrix'),stats=root.locator('.kpm-statistics');
 const numbers=()=>stats.locator('[data-kpm-stat-total]').evaluateAll(cells=>cells.map(cell=>Number(cell.textContent.replaceAll(',',''))));
 const displayedBrands=[...coreBrands,'其他'];
 const brandRows=stats.getByRole('region',{name:'分品牌'}).locator('[data-kpm-stat-brand]');
 const categoryRows=stats.getByRole('region',{name:'分类目'}).locator('[data-kpm-stat-category]');
 const price=stats.getByRole('region',{name:'产品价格带分布',exact:true});
 const efficiency=stats.locator('.kpm-spu-efficiency');
 await efficiency.getByRole('button',{name:'查看单品品效指标口径'}).hover();
 const tooltip=page.locator('#metric-tooltip');
 await tooltip.waitFor({state:'visible'});
 const rule=await tooltip.innerText();
 assert.match(rule,/^计算规则\s+单品品效 = GSV ÷ 销售 SPU 数$/);
 for(const [title,labels] of [
  ['产品统计',['SPU 总数','SKU 总数','分品牌','分类目']],
  ['产品销售表现',['单品品效','平均客单价','销售趋势','产品价格带分布']]
 ]){
  const group=stats.getByRole('region',{name:title,exact:true});
  assert.deepEqual(await group.locator('h3,.kpm-statistics-totals dt,.kpm-statistics-layout>section h4').allTextContents(),[title,...labels]);
 }
 assert.equal(await root.locator('.kpm-structure-heading + .matrixplot .kpm-grade-summary').count(),1);
 assert.equal(await root.locator('.kpm-structure-heading [data-kpm-guide-open]').count(),1);
 assert.equal(await efficiency.locator('.metric-help').count(),1);
 await page.keyboard.press('Escape');
 assert.equal(await price.locator('[data-kpm-price-band]').count(),6);
 assert.equal(await root.locator('.kpm-sidebar .kpm-price-distribution').count(),0);
 assert.equal(await root.locator('.kpm-sidebar .kpm-grade-summary table').count(),2);
 assert.deepEqual(await brandRows.evaluateAll(rows=>rows.map(row=>row.dataset.kpmStatBrand)),displayedBrands);
 assert.deepEqual(await brandRows.evaluateAll(rows=>rows.map(row=>row.getAttribute('aria-label').split('，')[0])),displayedBrands);
 const logos=brandRows.locator('img');
 assert.equal(await logos.count(),5);
 await logos.evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
 assert.deepEqual(await brandRows.locator('.kpm-stat-brand-text').allTextContents(),displayedBrands);
 assert.deepEqual(await categoryRows.evaluateAll(rows=>rows.map(row=>row.dataset.kpmStatCategory)),categories);
 for(const group of [brandRows.nth(2),categoryRows.nth(1),brandRows.first(),categoryRows.last()]){
  await group.locator('.kpm-stat-bars').hover();
  await tooltip.waitFor({state:'visible'});
  assert.equal(await tooltip.locator('h4').textContent(),(await group.getAttribute('aria-label')).split('，')[0]);
  assert.equal(await tooltip.locator('header p').textContent(),await root.locator('[data-product-date="matrix"] span').textContent(),'统计提示展示所选日期区间');
  assert.deepEqual(await tooltip.locator('dt').allTextContents(),['SPU 数','SKU 数']);
  assert.deepEqual(await tooltip.locator('dd strong').allTextContents(),await group.locator('[data-kpm-stat-count]').allTextContents());
  assert.deepEqual(await tooltip.locator('dt').evaluateAll(ns=>ns.map(n=>getComputedStyle(n,'::before').backgroundColor)),
   await group.locator('.kpm-stat-fill').evaluateAll(ns=>ns.map(n=>getComputedStyle(n).backgroundColor)));
  const box=await tooltip.boundingBox(),plot=await group.locator('.kpm-stat-bars').boundingBox();
  const [first,last]=await group.locator('.kpm-stat-column').evaluateAll(ns=>ns.map(n=>n.getBoundingClientRect().toJSON()));
  assert(box.width<=180&&box.height<=95,'数量提示紧凑展示');
  assert(Math.abs(box.x-last.right-10)<1||Math.abs(first.left-box.x-box.width-10)<1,'提示紧邻两柱外侧');
  assert(box.y>=plot.y-1&&box.y+box.height<=plot.y+plot.height+1,'提示保持在绘图区高度内');
  await page.keyboard.press('Escape');
  await tooltip.waitFor({state:'hidden'});
 }
 const reconcile=async(filtered=false)=>{
  const total=await numbers();
  assert(await stats.locator('.kpm-stat-chart').evaluateAll(charts=>charts.every(chart=>{
   const peak=Math.max(...Array.from(chart.querySelectorAll('[data-kpm-stat-count]'),n=>Number(n.textContent.replaceAll(',',''))));
   const top=chart.querySelector('.kpm-stat-tick:last-child');
   return Number(top.textContent.replaceAll(',',''))===Math.max(1,peak);
  })),'分品牌和分类目各自按当前最大值定标');
  const {count,expected,gaps,year,rates}=await page.evaluate(()=>{
   const {base,range}=dashboardKeyProductsSnapshot();
   const sold=new Set(base.filter(row=>row.facts.sales>0).map(row=>row.spuId));
   const amount=base.reduce((sum,row)=>sum+row.facts.gsvCents,0);
   const value=Math.round(amount/1000000/sold.size*10)/10;
   const netSales=base.reduce((sum,row)=>sum+row.facts.netSales,0);
   const target=1700;
   const price=Math.round(amount/netSales);
   const format=(n,digits=1)=>n.toLocaleString('zh-CN',{minimumFractionDigits:digits,maximumFractionDigits:digits});
   const signed=(n,digits)=>(n>0?'+':'')+format(n,digits);
   return {count:base.length,expected:sold.size?format(value)+'w':'—',
    rates:[sold.size?format(value*100/target)+'%':'—',netSales>0?format(price*100/18500)+'%':'—'],
    gaps:[sold.size?signed(value-target,1)+'w':'—',netSales>0?signed((price-18500)/100,2)+'元':'—'],
    year:range.end.slice(2,4)};
  });
  assert.equal(total[0],count);
  assert.equal(await efficiency.locator('[data-kpm-spu-efficiency]').textContent(),expected);
  if(!filtered){
   assert.deepEqual(await stats.locator('.kpm-stat-comparison>span:first-child,.kpm-gap-value').evaluateAll(nodes=>nodes.map(node=>node.firstChild.textContent.trim())),
    [year+'年目标','差额',year+'年目标','差额']);
   assert.equal(await stats.locator('.kpm-stat-comparison>span:last-child>.kpm-attainment-tag+.kpm-gap-value').count(),2);
   assert.equal(await efficiency.locator('[data-kpm-efficiency-target]').textContent(),'1,700w');
   assert.equal(await stats.locator('[data-kpm-price-target]').textContent(),'185元');
   assert.deepEqual(await stats.locator('[data-kpm-efficiency-gap],[data-kpm-price-gap]').allTextContents(),gaps,'差额使用与达成率相同的实际值和目标');
  }
  assert.deepEqual(await stats.locator('[data-kpm-attainment]').allTextContents(),filtered?[]:rates,'达成率使用所选周期实际值与年度目标');
  assert.equal(await stats.locator('.kpm-stat-comparison').count(),filtered?0:2);
  assert.equal(await stats.locator('.kpm-statistics-totals>div>.kpm-stat-trend').count(),4);
  {
   const cards=stats.locator('.kpm-statistics-totals>.kpm-actual-only');
   assert.equal(await cards.count(),filtered?4:2);
   assert(await cards.evaluateAll(nodes=>nodes.every(card=>{
    const title=card.querySelector('dt').getBoundingClientRect(),value=card.querySelector('dd').getBoundingClientRect();
    const trend=card.querySelector('.kpm-stat-trend').getBoundingClientRect();
    const right=card.getBoundingClientRect().right-parseFloat(getComputedStyle(card).paddingRight);
    return Math.abs(right-value.right)<2&&title.right<value.left&&Math.abs(title.top+title.bottom-value.top-value.bottom)<2
     &&Math.abs(right-trend.right)<2&&trend.top>=value.bottom
     &&!card.querySelector('.metric-help')?.dataset.metricRule?.includes('差额');
   })),'SPU、SKU 总数始终右对齐，筛选后销售指标也右对齐，公式不显示差额');
  }
  for(const rows of [brandRows,categoryRows])assert.deepEqual(await rows.evaluateAll(nodes=>nodes.reduce((sum,row)=>sum.map((amount,index)=>amount+Number(row.querySelectorAll('[data-kpm-stat-count]')[index].textContent.replaceAll(',',''))),[0,0])),total);
  return total;
 };
 assert.equal(await stats.locator('.kpm-structure-targets').count(),0);
 const trend=stats.getByRole('region',{name:'销售趋势',exact:true});
 assert.deepEqual(await trend.locator('.nsp-trend-metric span').allTextContents(),['GSV','利润率']);
 assert.equal(await trend.locator('.nsp-trend-plot path').count(),1);
 assert(await price.evaluate(p=>{
  const a=p.previousElementSibling.getBoundingClientRect(),b=p.getBoundingClientRect();
  return a.right<b.left&&Math.abs(a.top-b.top)<1&&Math.abs(a.width-b.width)<1;
 }),'销售趋势与价格带左右等宽');
 const company=await reconcile();assert(company[0]>0&&company[1]>company[0]);
 for(const scope of ['retail','interest']){
  await root.locator(`[data-kpm-scope="${scope}"]`).click();
  const scoped=await reconcile(true);
  assert(scoped[0]<=company[0]&&scoped[1]<=company[1]);
 }
 await root.locator('[data-kpm-scope="all"]').click();
 const filter=(key,value)=>root.locator(`[data-kpm-scope-filter="${key}"][data-kpm-scope-value="${value}"]`);
 await filter('season','冬季品').click();
 const season=await reconcile(true);assert(season[0]>0&&season[0]<company[0]);
 await filter('category','环境').click();
 const combined=await reconcile(true);assert(combined[0]>0&&combined[0]<=season[0]);
 for(const category of categories.filter(label=>label!=='环境类'))assert.deepEqual(await categoryRows.filter({hasText:category}).locator('[data-kpm-stat-count]').allTextContents(),['0','0']);
 await filter('season','all').click();await reconcile(true);
 await filter('category','all').click();assert.deepEqual(await reconcile(),company);
 for(const type of ['新品','老品']){
  await filter('productType',type).click();await reconcile(true);
  assert.match(await stats.locator('[data-kpm-price-actual]').textContent(),/元$/);
 }
 await filter('productType','all').click();assert.deepEqual(await reconcile(),company);
 await filter('projectType','自研').click();await reconcile(true);
 await filter('projectType','all').click();assert.deepEqual(await reconcile(),company);
 const brand=await brandRows.evaluateAll(rows=>rows.find(row=>parseInt(row.querySelector('[data-kpm-stat-count="spu"]').textContent,10)>0).dataset.kpmStatBrand);
 await root.locator('[data-kpm-filter="brand"]').selectOption(brand,{force:true});
 assert((await reconcile())[0]<=company[0]);assert.equal(await brandRows.count(),5);
 const otherBrands=stats.locator(`[data-kpm-stat-brand]:not([data-kpm-stat-brand="${brand}"])`);
 assert((await otherBrands.locator('[data-kpm-stat-count]').allTextContents()).every(text=>text==='0'));
 await root.locator('[data-kpm-filter="brand"]').selectOption('all',{force:true});
 const priceFilter=root.locator('[data-kpm-price-host="main"]');
 for(const key of ['300-500','all']){
  await priceFilter.locator('[data-kpm-price-trigger]').click();
  await priceFilter.locator('[data-kpm-price-preset="'+key+'"]').click();
  await reconcile();
 }
 await root.locator('[data-time-mode="month"]').click();
 await root.locator('[data-time-year]').selectOption('2025');await root.locator('[data-time-value]').selectOption('1');
 assert.match(await efficiency.locator('dt').textContent(),/^1月 单品品效/);
 assert((await reconcile())[0]<company[0],'历史期间按当期有业绩的产品重新统计');
 await root.locator('[data-time-year]').selectOption('2026');
 await root.locator('[data-time-value]').selectOption('12');
 await reconcile();
 const checkCard=async width=>{
  const metrics=stats.locator('.kpm-spu-efficiency,.kpm-price-average');
  assert(await metrics.evaluateAll(cards=>cards.every(card=>{
   const [target,comparison]=card.querySelectorAll('.kpm-stat-comparison>span');
   const [tag,gap]=[...comparison.children].map(node=>node.getBoundingClientRect());
   return target.getBoundingClientRect().bottom<=tag.top&&tag.right<gap.left&&tag.top<gap.bottom&&tag.bottom>gap.top;
  })),width+'px 目标独占首行，达成率在第二行差额左侧');
  assert(await metrics.evaluateAll(cards=>cards.every(card=>card.scrollHeight<=card.clientHeight+1&&[...card.children].every(node=>
   node.scrollWidth<=node.clientWidth+1&&(node.matches('.kpm-stat-comparison')||node.clientHeight<=parseFloat(getComputedStyle(node).lineHeight)+1)))),width+'px 品效和客单价数值及标题各占一行');
  assert.deepEqual(await stats.locator('[data-kpm-stat-total]+.unit').allTextContents(),['个','个']);
  assert(await stats.locator('.kpm-statistics-totals>div').evaluateAll(cards=>cards.every(card=>{
   const actual=card.querySelector('dd');
   const value=actual.getBoundingClientRect(),trend=card.querySelector('.kpm-stat-trend').getBoundingClientRect();
   const gap=trend.left-value.right;
   const baseline=node=>{
    const marker=document.createElement('span');
    marker.style.cssText='display:inline-block;width:0;height:0;vertical-align:baseline';
    node.append(marker);
    const y=marker.getBoundingClientRect().top;
    marker.remove();
    return y;
   };
   return getComputedStyle(actual).alignItems==='baseline'&&
    (trend.top>=value.bottom||(Math.abs(gap-12)<1&&
     Math.abs(baseline(actual.lastElementChild)-baseline(card.querySelector('.kpm-stat-trend')))<1));
  })),width+'px 主数值、单位与同行环比基线对齐，间距 12px');
 };
 await root.locator('[data-time-mode="quarter"]').click();
 await root.locator('[data-time-value]').selectOption('4');
 await reconcile();
 await root.locator('[data-time-mode="year"]').click();
 await reconcile();
 await page.setViewportSize({width:1450,height:918});
 await checkCard(1450);
 await root.locator('[data-time-mode="day"]').click();
 for(const [width,columns] of [[1920,2],[1710,2],[1440,2],[1280,2],[1100,2],[768,1],[390,1]]){
  await page.setViewportSize({width,height:918});
  await checkCard(width);
  const layout=await stats.evaluate(section=>({fit:section.scrollWidth<=section.clientWidth+1,
   order:section.getBoundingClientRect().bottom<=section.nextElementSibling.getBoundingClientRect().top,
   columns:getComputedStyle(section.querySelector('.kpm-statistics-layout')).gridTemplateColumns.split(' ').length,
   chartRows:new Set([...section.querySelectorAll('.kpm-statistics-layout>section')].map(chart=>chart.offsetTop)).size,
   cardRows:new Set([...section.querySelectorAll('.kpm-statistics-totals>div')].map(card=>card.offsetTop)).size,
   fullCharts:[...section.querySelectorAll('.kpm-stat-chart-body,.kpm-statistics-layout>section,.kpm-statistics-totals>div,[data-kpm-price-band],.kpm-price-bands .kpm-gsv-track')].every(host=>host.scrollWidth<=host.clientWidth+1&&host.scrollHeight<=host.clientHeight+1)}));
  assert.deepEqual(layout,{fit:true,order:true,columns,chartRows:columns===2?2:4,cardRows:width===390?3:2,fullCharts:true},`${width}px 产品统计布局`);
 }
}
