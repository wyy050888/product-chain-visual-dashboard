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
 const rows=['A','B','A','C','D'].map(spuId=>({spuId,facts:{sales:0}}));
 const scope={start:'2026-10-01',end:'2026-10-31'};
 const model=(period,platform)=>JSON.parse(JSON.stringify(context.kpmProductStatistics(rows,period,platform)));
 const metrics=model(scope,'all');
 assert.deepEqual(metrics.total,{spu:2,sku:3});
 assert.deepEqual(metrics.brands.map(row=>[row.name,row.spu,row.sku]),[['苏泊尔',0,0],['美的',0,0],['创维',1,2],['海尔',0,0],['康佳',1,1]]);
 assert.deepEqual(metrics.categories.map(row=>[row.name,row.spu,row.sku]),[['个护类',1,2],['环境类',0,0],['清洁类',0,0],['厨电类',0,0],['健康类',1,1]]);
 assert.deepEqual(model(scope,['抖音']).total,{spu:1,sku:2});
 assert.deepEqual(model({...scope,end:'2026-10-13'},['天猫']).total,{spu:0,sku:0},'平台延后上架的产品按平台日期统计');
 assert.deepEqual(model({...scope,end:'2026-11-02'},['天猫']).total,{spu:2,sku:3});
 const chart=context.kpmStatisticsChart('分类目',metrics.categories,1);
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
 const brandRows=stats.getByRole('region',{name:'分品牌'}).locator('[data-kpm-stat-brand]');
 const categoryRows=stats.getByRole('region',{name:'分类目'}).locator('[data-kpm-stat-category]');
 const price=stats.getByRole('region',{name:'产品价格带分布',exact:true});
 assert.equal(await price.locator('[data-kpm-price-band]').count(),6);
 assert.equal(await root.locator('.kpm-sidebar .kpm-price-distribution').count(),0);
 assert.equal(await root.locator('.kpm-sidebar .kpm-grade-summary table').count(),2);
 assert.deepEqual(await brandRows.evaluateAll(rows=>rows.map(row=>row.dataset.kpmStatBrand)),coreBrands);
 assert.deepEqual(await brandRows.evaluateAll(rows=>rows.map(row=>row.getAttribute('aria-label').split('，')[0])),coreBrands);
 const logos=brandRows.locator('img');
 assert.equal(await logos.count(),5);
 await logos.evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
 assert.deepEqual(await brandRows.locator('.kpm-stat-brand-text').allTextContents(),coreBrands);
 assert.deepEqual(await categoryRows.evaluateAll(rows=>rows.map(row=>row.dataset.kpmStatCategory)),categories);
 const reconcile=async()=>{
  const total=await numbers();
  for(const rows of [brandRows,categoryRows])assert.deepEqual(await rows.evaluateAll(nodes=>nodes.reduce((sum,row)=>sum.map((amount,index)=>amount+Number(row.querySelectorAll('[data-kpm-stat-count]')[index].textContent.replaceAll(',',''))),[0,0])),total);
  return total;
 };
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
 await root.locator('[data-time-mode="month"]').click();
 await root.locator('[data-time-year]').selectOption('2025');await root.locator('[data-time-value]').selectOption('1');
 assert((await reconcile())[0]<company[0],'历史期间按当期已上架产品重新统计');
 await root.locator('[data-time-year]').selectOption('2026');await root.locator('[data-time-mode="day"]').click();
 for(const [width,columns] of [[1920,4],[1710,4],[1280,3],[1100,2],[768,1],[390,1]]){
  await page.setViewportSize({width,height:918});
  const layout=await stats.evaluate(section=>({fit:section.scrollWidth<=section.clientWidth+1,
   order:section.getBoundingClientRect().bottom<=section.nextElementSibling.getBoundingClientRect().top,
   columns:getComputedStyle(section.querySelector('.kpm-statistics-layout')).gridTemplateColumns.split(' ').length,
   sameRow:new Set([...section.querySelectorAll('.kpm-statistics-layout>section')].map(chart=>chart.offsetTop)).size===1,
   fullCharts:[...section.querySelectorAll('.kpm-stat-chart-body,.kpm-price-distribution,[data-kpm-price-band]')].every(host=>host.scrollWidth<=host.clientWidth+1&&host.scrollHeight<=host.clientHeight+1)}));
  assert.deepEqual(layout,{fit:true,order:true,columns,sameRow:width>=1280,fullCharts:true},`${width}px 产品统计布局`);
 }
}
