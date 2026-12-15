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
 for(const mode of ['day','month','quarter','year']){
  const plan=context.kpmStructurePlan({mode,start:'2026-03-18',end:'2026-04-16'});
  assert.equal(plan.start,mode==='year'?'2026-01-01':'2026-04-01');
  assert.equal(plan.title,mode==='year'?'26年上新产品结构达成':'Q2上新产品结构达成');
  assert.deepEqual(Object.values(plan.targets),mode==='year'?[16,32,48,32]:[4,8,12,8]);
 }
 const rows=['A','B','A','C','D'].map(spuId=>({spuId,productType:'新品',level:spuId==='B'?null:'S',facts:{sales:0}}));
 const scope={start:'2026-10-01',end:'2026-10-31'};
 const model=(period,platform)=>JSON.parse(JSON.stringify(context.kpmProductStatistics(rows,period,platform,period)));
 const metrics=model(scope,'all');
 assert.deepEqual(metrics.total,{spu:3,sku:4});
 assert.equal(metrics.efficiency.wanPerSpu,null);
 assert.equal(metrics.averageCents,null);
 assert.deepEqual(metrics.levels,{S:2,A:0,B:0,C:0},'不重复统计 SPU，排除未分级');
 rows.at(-1).productType='老品';
 assert.equal(model(scope,'all').levels.S,1,'当期上架的老品不计入上新结构');
 assert.deepEqual(model(scope,'all').total,metrics.total,'其他统计保留老品');
 rows.at(-1).productType='新品';
 assert.equal(model({...scope,start:'2026-10-08'},'all').levels.S,1,'只计当期上新，含首日');
 assert.equal(model({...scope,start:'2026-10-09'},'all').levels.S,0);
 context.brcGradeFactor=()=>3;
 const comparison=n=>context.kpmEfficiencyComparison(n,{mode:'quarter'}).gap;
 assert.deepEqual([1238.8,420,425,null].map(comparison),[813.8,-5,0,null]);
 for(const row of rows){
  const sales={A:2,B:0,C:6,D:4}[row.spuId];
  row.facts={sales,netSales:sales,gsvCents:sales*1000000};
 }
 assert.equal(model(scope,'all').averageCents,1000000);
 assert.deepEqual(model(scope,'all').efficiency,{soldSpus:2,gsvCents:6000000,wanPerSpu:3},'排除未上架产品，零销量不计分母，重复 SPU 只计一次');
 assert.equal(model(scope,['天猫']).efficiency.wanPerSpu,4);
 assert.deepEqual(metrics.brands.map(row=>[row.name,row.spu,row.sku]),[['苏泊尔',0,0],['美的',0,0],['创维',1,2],['海尔',0,0],['康佳',1,1],['其他',1,1]]);
 assert.deepEqual(metrics.categories.map(row=>[row.name,row.spu,row.sku]),[['个护类',1,2],['环境类',0,0],['清洁类',0,0],['厨电类',0,0],['健康类',2,2]]);
 assert.deepEqual(model(scope,['抖音']).total,{spu:2,sku:3});
 assert.deepEqual(model({...scope,end:'2026-10-13'},['天猫']).total,{spu:1,sku:1},'平台延后上架的产品按平台日期统计');
 assert.deepEqual(model({...scope,end:'2026-11-02'},['天猫']).total,{spu:3,sku:4});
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
 const root=page.locator('#matrix'),stats=root.getByRole('region',{name:'产品统计',exact:true});
 const numbers=()=>stats.locator('[data-kpm-stat-total]').evaluateAll(cells=>cells.map(cell=>Number(cell.textContent.replaceAll(',',''))));
 const displayedBrands=[...coreBrands,'其他'];
 const brandRows=stats.getByRole('region',{name:'分品牌'}).locator('[data-kpm-stat-brand]');
 const categoryRows=stats.getByRole('region',{name:'分类目'}).locator('[data-kpm-stat-category]');
 const price=stats.getByRole('region',{name:'产品价格带分布',exact:true});
 const efficiency=stats.locator('.kpm-spu-efficiency');
 assert.match(await efficiency.locator('dt').textContent(),/近30日 单品品效/);
 await efficiency.getByRole('button',{name:'查看单品品效指标口径'}).hover();
 const tooltip=page.locator('#metric-tooltip');
 await tooltip.waitFor({state:'visible'});
 const rule=await tooltip.innerText();
 assert.match(rule,/单品品效 = GSV ÷ 销售 SPU 数\s+差额 = 实际品效 − 目标品效（万元）/);
 assert.deepEqual(await stats.locator('.kpm-statistics-totals dt').allTextContents(),['SPU 总数','SKU 总数','近30日 单品品效','近30日 平均客单价']);
 assert.deepEqual(await stats.locator('.kpm-statistics-layout>section h4').allTextContents(),['分品牌','分类目','产品价格带分布','Q4上新产品结构达成']);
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
 const reconcile=async()=>{
  const total=await numbers();
  assert(await stats.locator('.kpm-stat-chart').evaluateAll(charts=>charts.every(chart=>{
   const peak=Math.max(...Array.from(chart.querySelectorAll('[data-kpm-stat-count]'),n=>Number(n.textContent.replaceAll(',',''))));
   const top=chart.querySelector('.kpm-stat-tick:last-child');
   return Number(top.textContent.replaceAll(',',''))===Math.max(1,peak);
  })),'分品牌和分类目各自按当前最大值定标');
  const {count,expected,comparison}=await page.evaluate(()=>{
   const {base,period}=dashboardKeyProductsSnapshot();
   const sold=new Set(base.filter(row=>row.facts.sales>0).map(row=>row.spuId));
   const amount=base.reduce((sum,row)=>sum+row.facts.gsvCents,0);
   const value=amount/1000000/sold.size;
   const target=period.mode==='year'?1700:period.mode==='quarter'?425:1700/12;
   const delta=(Math.round(value*10)-Math.round(target*10))/10;
   const format=n=>n.toLocaleString('zh-CN',{minimumFractionDigits:1,maximumFractionDigits:1});
   return {count:base.length,expected:sold.size?format(value)+'w':'—',
    comparison:[target.toLocaleString('zh-CN',{maximumFractionDigits:1})+'w',sold.size?(delta>0?'+':'')+format(delta)+'w':'—']};
  });
  assert.equal(total[0],count);
  assert.equal(await efficiency.locator('[data-kpm-spu-efficiency]').textContent(),expected);
  assert.deepEqual(await efficiency.locator('.kpm-stat-comparison b').allTextContents(),comparison);
  const actuals=await page.evaluate(()=>{
   const {base,range,period}=dashboardKeyProductsSnapshot();
   if(!['quarter','year'].includes(period.mode))return null;
   const launches=base.filter(row=>row.productType==='新品'&&row.actualLaunch>=range.start&&row.actualLaunch<=range.end);
   return ['S','A','B','C'].map(level=>launches.filter(row=>row.level===level).length);
  });
  const targets=await stats.locator('[data-kpm-target-level]').evaluateAll(nodes=>nodes.map(n=>[...n.cells].slice(1).map(v=>Number(v.textContent))));
  if(actuals)assert.deepEqual(targets.map(row=>row[0]),[...actuals,actuals.reduce((a,b)=>a+b,0)]);
  assert(targets.every(([actual,target,gap])=>Number.isInteger(target)&&target>0&&gap===actual-target));
  assert.equal(targets[4][1],targets.slice(0,4).reduce((sum,row)=>sum+row[1],0));
  for(const rows of [brandRows,categoryRows])assert.deepEqual(await rows.evaluateAll(nodes=>nodes.reduce((sum,row)=>sum.map((amount,index)=>amount+Number(row.querySelectorAll('[data-kpm-stat-count]')[index].textContent.replaceAll(',',''))),[0,0])),total);
  return total;
 };
 const structureTable=stats.locator('.kpm-structure-targets table');
 assert.equal(await stats.locator('.kpm-structure-targets h4 + small').textContent(),'仅包含新品');
 assert(await stats.locator('.kpm-structure-targets header').evaluate(header=>{
  const [title,note]=header.children;
  const gap=note.getBoundingClientRect().left-title.getBoundingClientRect().right;
  return gap>=0&&gap<=12&&parseFloat(getComputedStyle(note).fontSize)<parseFloat(getComputedStyle(title).fontSize);
 }),'灰色小字紧邻上新产品结构标题');
 assert.deepEqual(await structureTable.locator('thead th').allTextContents(),['等级','实际','目标','差额']);
 assert.deepEqual(await structureTable.locator('th[scope="row"]').allTextContents(),['S级','A级','B级','C级','合计']);
 const structureValues=()=>stats.locator('[data-kpm-target-level]').allTextContents();
 const dayStructure=await structureValues();
 const company=await reconcile();assert(company[0]>0&&company[1]>company[0]);
 for(const scope of ['retail','interest']){
  await root.locator(`[data-kpm-scope="${scope}"]`).click();
  const scoped=await reconcile();
  assert(scoped[0]<=company[0]&&scoped[1]<=company[1]);
 }
 await root.locator('[data-kpm-scope="all"]').click();
 const filter=(key,value)=>root.locator(`[data-kpm-scope-filter="${key}"][data-kpm-scope-value="${value}"]`);
 await filter('season','冬季品').click();
 const season=await reconcile();assert(season[0]>0&&season[0]<company[0]);
 await filter('category','环境').click();
 const combined=await reconcile();assert(combined[0]>0&&combined[0]<=season[0]);
 for(const category of categories.filter(label=>label!=='环境类'))assert.deepEqual(await categoryRows.filter({hasText:category}).locator('[data-kpm-stat-count]').allTextContents(),['0','0']);
 await filter('category','all').click();await filter('season','all').click();assert.deepEqual(await reconcile(),company);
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
 const structureTitle=stats.locator('.kpm-structure-targets h4');
 assert.equal(await structureTitle.locator('.metric-help,[data-metric-rule]').count(),0);
 assert.equal(await structureTitle.textContent(),'Q1上新产品结构达成');
 assert((await reconcile())[0]<company[0],'历史期间按当期已上架产品重新统计');
 await root.locator('[data-time-year]').selectOption('2026');
 await root.locator('[data-time-value]').selectOption('12');
 assert.equal(await structureTitle.textContent(),'Q4上新产品结构达成');
 assert.deepEqual(await structureValues(),dayStructure,'日、月截止日相同，季度实际、目标和差额一致');
 const checkCard=async width=>{
  assert(await efficiency.evaluate(card=>card.scrollHeight<=card.clientHeight+1&&[...card.children].every(node=>
   node.scrollWidth<=node.clientWidth+1&&(node.matches('.kpm-stat-comparison')||node.clientHeight<=parseFloat(getComputedStyle(node).lineHeight)+1))),width+'px 品效数值及标题各占一行');
 };
 await root.locator('[data-time-mode="quarter"]').click();
 await root.locator('[data-time-value]').selectOption('4');
 await reconcile();
 assert.equal(await structureTitle.textContent(),'Q4上新产品结构达成');
 assert.deepEqual(await structureValues(),dayStructure,'日、月按季度累计 GSV 分级，和季视图一致');
 const displayedTargets=()=>structureTable.locator('tr>td:nth-child(3)').allTextContents();
 assert.deepEqual(await displayedTargets(),['4','8','12','8','32']);
 await root.locator('[data-time-mode="year"]').click();
 await reconcile();
 assert.equal(await structureTitle.textContent(),'26年上新产品结构达成');
 assert.deepEqual(await displayedTargets(),['16','32','48','32','128']);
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
   fullCharts:[...section.querySelectorAll('.kpm-stat-chart-body,.kpm-statistics-layout>section,.kpm-statistics-totals>div,.kpm-target-row,[data-kpm-price-band],.kpm-price-bands .kpm-gsv-track')].every(host=>host.scrollWidth<=host.clientWidth+1&&host.scrollHeight<=host.clientHeight+1)}));
  assert.deepEqual(layout,{fit:true,order:true,columns,chartRows:4/columns,cardRows:width>=1100?1:width===768?2:3,fullCharts:true},`${width}px 产品统计布局`);
 }
}
