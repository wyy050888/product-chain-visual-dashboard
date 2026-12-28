import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

const categories=['个护类','环境类','清洁类','厨电类','健康类'];
const coreBrands=['苏泊尔','美的','创维','海尔','康佳'];

export function verifyKeyProductStatisticsModel(){
 const products=new Map([
  ['A',{spuId:'A',brand:'创维',category:'个护类',actualLaunch:'2026-10-08',platformStarts:{抖音:'2026-10-08'},skus:['A1','A2','A3']}],
  ['B',{spuId:'B',brand:'康佳',category:'健康类',actualLaunch:'2026-10-12',platformStarts:{天猫:'2026-10-15'},skus:['B1']}],
  ['C',{spuId:'C',brand:'创维',category:'环境类',actualLaunch:'2026-11-01',skus:['C1','C2']}],
  ['D',{spuId:'D',brand:'爱视健',category:'健康类',actualLaunch:'2026-10-01',skus:['D1']}]
 ]);
 const context=createContext({
  filterCatalog:{dashboardBrands:coreBrands,productCategories:categories,platforms:['抖音','天猫']},upIdentity:row=>products.get(row.spuId),
  upProduct:identity=>identity,ipStockCategory:identity=>identity.category,
  upSkuNetSalesSample:({netSales})=>[netSales>0?1:0,Math.max(0,netSales-1),0],
  upStockSkus:identity=>identity.skus.map(skuId=>({skuId})),esc:String,fmt:String,dashboardBrandLogo:()=>''
 });
 runInContext(readFileSync(new URL('../../src/modules/key-products/35-product-statistics.js',import.meta.url),'utf8'),context);
 Object.assign(context,{upWindow:p=>p,window:{},brcGradeRules:()=>[],ptRead:(_,fallback)=>fallback});
 for(const file of ['business-rules/00-condition-math','product-targets/00-performance-goals']){
  runInContext(readFileSync(new URL('../../src/modules/'+file+'.js',import.meta.url),'utf8'),context);
 }
 runInContext(readFileSync(new URL('../../src/modules/key-products/07-grade-model.js',import.meta.url),'utf8'),context);
 runInContext(readFileSync(new URL('../../src/modules/new-products/02-sales-overview.js',import.meta.url),'utf8'),context);
 for(const mode of ['day','month','quarter','year']){
  const plan=context.nspStructurePlan({mode,start:'2026-03-18',end:'2026-04-16'});
  assert.equal(plan.start,mode==='year'?'2026-01-01':'2026-04-01');
  assert.equal(plan.title,'上新产品结构达成');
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
 const priorOnly=context.kpmPreviousStatistics(rows.map(row=>({...row,previous:{sales:row.spuId==='D'?2:1,returned:1}})),'2026-10-11','all');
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
 // A 部分退货，仅一个 SKU 仍动销；B 全退，D 去退后为负。
 for(const row of rows){
  const returned={A:1,B:2,C:0,D:5}[row.spuId],sales=row.spuId==='B'?2:row.facts.sales;
  row.facts={sales,returned,netSales:sales-returned,gsvCents:row.spuId==='A'?1000000:0};
 }
 const net=model(scope,'all');
 assert.deepEqual(net.total,{spu:1,sku:1});
 assert.equal(net.efficiency.wanPerSpu,1);
 assert.equal(context.kpmHasSales({sales:3,returned:3}),false);
 assert.equal(context.kpmHasSales({sales:3,returned:4}),false);
 assert.equal(context.kpmHasSales({sales:3,returned:2}),true);
 const chart=context.kpmStatisticsChart('分类目',metrics.categories);
 for(const [spu,sku] of [[0,0],[1,2],[2,3],[7,112],[28,84],[1,1240]]){
  const rows=[{name:'其他',spu,sku}];
  const html=context.kpmStatisticsChart('分品牌',rows);
  for(const key of ['spu','sku']){
   const ticks=[...html.matchAll(/data-kpm-axis="(spu|sku)">(\d+)<\/span>/g)].filter(m=>m[1]===key).map(m=>Number(m[2]));
   assert.equal(ticks[0],0);
   assert(ticks.at(-1)>=rows[0][key]);
   assert.equal(ticks.at(-1),context.kpmDistributionScale(rows,key));
   assert.equal(new Set(ticks).size,ticks.length);
  }
  assert.doesNotMatch(html,/NaN|Infinity/);
 }
 assert.equal(context.kpmDistributionScale([{spu:1,sku:1240}],'spu'),1,'高 SKU 数不压缩 SPU 刻度');
 assert.match(chart,/data-kpm-stat-category="环境类"[\s\S]*?data-kpm-stat-count="spu">0</);
}

export async function keyProductStatistics(page){
 verifyKeyProductStatisticsModel();
 await page.clock.setFixedTime(new Date('2026-12-11T04:00:00Z'));
 await page.reload();
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.locator('a[href="#matrix"]').click();
 const root=page.locator('#matrix'),stats=root.locator('.kpm-statistics');
 const switchTo=async name=>{
  const tab=stats.locator('[data-kpt-tab="'+name+'"]');
  if(await tab.getAttribute('aria-pressed')!=='true')await tab.click();
 };
 const numbers=()=>stats.locator('.kpm-stat-chart li').evaluateAll(nodes=>nodes.reduce((sum,row)=>sum.map((amount,index)=>amount+Number(row.querySelectorAll('[data-kpm-stat-count]')[index].textContent.replaceAll(',',''))),[0,0]));
 const graph=stats.locator('.kpt-graph'),table=stats.locator('.kpt-row'),zones=graph.locator('[data-kpt-point]');
 const legend=stats.locator('[data-kpt-series]'),more=stats.locator('.kpt-more');
 assert.deepEqual(await legend.locator('span').allTextContents(),['GSV','利润率','新品 GSV 占比']);
 const checkSummary=async(index,date)=>{
  assert.equal(await stats.locator('.kpt-date').innerText(),date);
  const values=await stats.locator('#kpt-extra [data-kpt-point="'+index+'"]').allTextContents();
  assert.deepEqual(await legend.locator('b').allTextContents(),[values[0]+'w',...values.slice(1)]);
 };
 await checkSummary(11,'26/12/01 — 26/12/11');
 assert.equal(await stats.locator('select,[data-kpt-toggle]').count(),0);
 assert.deepEqual(await table.locator(':scope > span:first-child').allTextContents(),['2026 年','SPU 数','SKU 数','新品上市数','单品品效 (w)','平均单价 (元)','GSV (w)','利润率','新品 GSV 占比']);
 assert.equal(await stats.locator('.kpt-row:visible').count(),6);
 const launches=await page.evaluate(()=>dashboardNewProductsSnapshot().rows.flatMap(row=>row.members).filter(row=>row.actualLaunch.startsWith('2026-08')).length);
 assert(launches>0);
 assert.equal(await table.nth(3).locator('[data-kpt-point="7"]').textContent(),String(launches),'8 月上市的老品不计为新品');
 assert.equal(await zones.count(),12);
 const checkLatest=async(index,start)=>{
  assert.equal(await stats.locator('.kpt-zones [data-latest]').getAttribute('data-kpt-point'),String(index));
  assert.equal(await table.locator('[data-kpt-point="'+index+'"][data-latest]').count(),9);
  assert.equal(await stats.locator('[data-kpt-point][aria-pressed],button[data-kpt-point]:not(.kpm-spu-link)').count(),0);
  assert.equal(await stats.locator('[data-kpt-distribution]').getAttribute('data-start'),start);
 };
 await checkLatest(11,'2026-11-12');
 assert.equal(await graph.locator('rect').count(),12);
 assert.equal(await graph.locator('.kpt-margin circle').count(),12);
 assert.equal(await graph.locator('.kpt-share circle').count(),12);
 assert.equal(await graph.locator('.kpt-label').count(),0);
 assert.deepEqual(await table.evaluateAll(rows=>rows.slice(0,6).map(r=>getComputedStyle(r).borderTopWidth)),['0px','1px','0px','0px','1px','0px']);
 assert(await table.locator('[data-kpt-point]').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).fontWeight==='400')));
 assert.equal(await stats.locator('[data-kpt-mode]').count(),0);
 assert(await graph.locator('text[text-anchor=start]').evaluateAll(nodes=>nodes.length>1&&nodes.every(n=>n.textContent.endsWith('w'))));
 assert.equal(await stats.locator('[data-kpt-toggle]').count(),0);
 assert.equal(await stats.locator('[data-kpt-distribution] .kpm-statistics-totals').count(),0);
 const checkHeading=async()=>{
  assert(await stats.evaluate(section=>{
   const rect=selector=>section.querySelector(selector).getBoundingClientRect();
   const heading=rect('#kpm-sales-heading'),legend=rect('.kpt-pickers');
   return heading.top-rect('.kpm-statistics-totals').bottom>=32&&heading.bottom<legend.top&&
    Math.abs(heading.left-legend.left)<1&&legend.bottom<=rect('.kpt-graph').top;
  }),'趋势标题与卡片留足间距，图例单独一行左对齐，位于图表上方');
  const [trend,distribution]=await stats.locator('#kpm-sales-heading,#kpm-statistics-heading').evaluateAll(nodes=>nodes.map(node=>{
   const {fontSize,fontWeight,lineHeight}=getComputedStyle(node);
   return [fontSize,fontWeight,lineHeight];
  }));
  assert.deepEqual(trend,distribution,'趋势与分布的标题字号、字重、行高一致');
  assert(await stats.evaluate(section=>{
   const card=section.querySelector('.kpt-card'),heading=section.querySelector('#kpm-sales-heading');
   const style=getComputedStyle(card),inset=parseFloat(style.paddingLeft)+parseFloat(style.borderLeftWidth);
   return Math.abs(card.getBoundingClientRect().left-section.querySelector('#kpm-statistics-heading').getBoundingClientRect().left)<1
    &&Math.abs(heading.getBoundingClientRect().left-card.getBoundingClientRect().left-inset)<1;
  }),'卡片外沿与产品分布对齐，标题沿卡片内边距对齐');
 };
 await checkHeading();
 assert.equal(await graph.locator('rect.is-current').count(),1);
 assert.equal(await graph.locator('rect.is-current').getAttribute('data-kpt-mark'),'11');
 const november=zones.nth(10);
 await november.hover();
 await checkSummary(10,'26/11/01 — 26/11/30');
 assert.match(await graph.locator('.kpt-tip').innerText(),/11月/);
 assert(await november.evaluate(zone=>{
  const ctx=document.createElement('canvas').getContext('2d');
  ctx.fillStyle=getComputedStyle(zone).backgroundColor;
  ctx.fillRect(0,0,1,1);
  return ctx.getImageData(0,0,1,1).data[3]<40;
 }),'悬浮层不可遮挡当月柱线和数值');
 await checkLatest(11,'2026-11-12');
 await stats.locator('#kpm-sales-heading').hover();
 await checkSummary(11,'26/12/01 — 26/12/11');
 assert(await graph.locator('.kpt-tip').isHidden());
 assert.equal(await stats.locator('.kpt-hover').count(),0);
 await zones.first().focus();
 await checkSummary(0,'26/01/01 — 26/01/31');
 await page.keyboard.press('Escape');
 await checkSummary(11,'26/12/01 — 26/12/11');
 await zones.nth(2).hover();
 assert.match(await graph.locator('.kpt-tip').innerText(),/3月[\s\S]*GSV[\s\S]*利润率[\s\S]*新品 GSV 占比/);
 const totals=stats.locator('.kpm-statistics-totals'),before=await totals.innerText();
 for(const target of [zones.nth(2),zones.last(),table.first().locator('[data-kpt-point="2"]'),table.nth(2).locator('[data-kpt-point="3"]')]){
  await target.click();
  await checkLatest(11,'2026-11-12');
  assert.equal(await graph.locator('rect.is-current').getAttribute('data-kpt-mark'),'11');
  assert.equal(await totals.innerText(),before,'图表和表格点击不切换统计范围');
 }
 assert.equal(await stats.locator('[data-kpt-distribution] .kpm-statistics-heading').innerText(),'产品分布');
 assert.deepEqual(await stats.locator('[data-kpm-stat-total]').allTextContents(),(await numbers()).map(v=>v+'个'));
 await more.click();
 assert.equal(await stats.locator('.kpt-row:visible').count(),9);
 await table.last().locator('[data-kpt-point="2"]').click();
 await checkLatest(11,'2026-11-12');
 await more.click();
 await legend.last().click();
 assert.equal(await graph.locator('.kpt-share').count(),0);
 await legend.first().click();await legend.nth(1).click();
 assert.equal(await graph.locator('circle').count(),12,'至少保留一个系列');
 await legend.first().click();await legend.last().click();
 const displayedBrands=[...coreBrands,'其他'];
 const brandRows=stats.getByRole('region',{name:'分品牌'}).locator('[data-kpm-stat-brand]');
 const categoryRows=stats.getByRole('region',{name:'分类目'}).locator('[data-kpm-stat-category]');
 const price=stats.getByRole('region',{name:'产品价格带分布',exact:true});
 const efficiency=stats.locator('.kpm-spu-efficiency');
 await efficiency.getByRole('button',{name:'查看单品品效指标口径'}).hover();
 const tooltip=page.locator('#metric-tooltip');
 await tooltip.waitFor({state:'visible'});
 const rule=await tooltip.innerText();
 assert.match(rule,/^计算规则\s+单品品效 = GSV ÷ 动销 SPU 数$/);
 assert.deepEqual(await stats.locator('h3,h4').allTextContents(),['产品经营趋势','产品分布','动销产品分布','产品价格带分布']);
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
 await switchTo("分类目");
 assert.deepEqual(await categoryRows.evaluateAll(rows=>rows.map(row=>row.dataset.kpmStatCategory)),categories);
 for(const [name,group] of [['分品牌',brandRows.nth(2)],['分类目',categoryRows.nth(1)],['分品牌',brandRows.first()],['分类目',categoryRows.last()]]){
  await switchTo(name);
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
  assert(await stats.locator('.kpm-stat-chart').evaluate(chart=>['spu','sku'].every(key=>{
   const top=chart.querySelector('.kpm-stat-tick:last-child [data-kpm-axis="'+key+'"]');
   const maximum=Number(top.textContent.replaceAll(',',''));
   const groups=chart.querySelector('.kpm-stat-groups').getBoundingClientRect();
   const axis=top.getBoundingClientRect();
   if(key==='spu'?axis.right>groups.left+1:axis.left<groups.right-1)return false;
   return [...chart.querySelectorAll('[data-kpm-stat-series="'+key+'"].kpm-stat-fill')].every(bar=>{
    const value=Number(bar.nextElementSibling.textContent.replaceAll(',',''));
    return maximum>=value&&Math.abs(bar.getBoundingClientRect().height-bar.parentElement.clientHeight*value/maximum)<1;
   });
  })),'SPU 走左轴、SKU 走右轴，柱高按各自刻度换算');
  const {count,expected,gaps,year,rates}=await page.evaluate(()=>{
   const {base,range}=dashboardKeyProductsSnapshot();
   const sold=new Set(base.filter(row=>row.facts.netSales>0).map(row=>row.spuId));
   const amount=base.reduce((sum,row)=>sum+row.facts.gsvCents,0);
   const value=Math.round(amount/1000000/sold.size*100)/100;
   const netSales=base.reduce((sum,row)=>sum+row.facts.netSales,0);
   const target=1700;
   const price=Math.round(amount/netSales);
   const format=(n,digits=1)=>n.toLocaleString('zh-CN',{minimumFractionDigits:digits,maximumFractionDigits:digits});
   const signed=(n,digits)=>(n>0?'+':'')+format(n,digits);
   return {count:base.length,expected:sold.size?format(value,2)+'w':'—',
    rates:[sold.size?format(value*100/target)+'%':'—',netSales>0?format(price*100/18500)+'%':'—'],
    gaps:[sold.size?signed(value-target,2)+'w':'—',netSales>0?signed((price-18500)/100,2)+'元':'—'],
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
  const active=await stats.locator('[data-kpt-tab][aria-pressed=true]').textContent();
  await switchTo(active==='分品牌'?'分类目':'分品牌');
  assert.deepEqual(await numbers(),total,'分品牌、分类目使用相同动销口径');
  return total;
 };
 assert.equal(await stats.locator('.kpm-structure-targets').count(),0);
 assert(await stats.locator('.kpt-card').isVisible());
 assert(await price.evaluate(p=>{
  const a=p.previousElementSibling.getBoundingClientRect(),b=p.getBoundingClientRect();
  return a.right<b.left&&Math.abs(a.top-b.top)<1&&Math.abs(a.width-b.width)<1;
 }),'动销产品分布与价格带左右等宽');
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
 await switchTo("分类目");
 for(const category of categories.filter(label=>label!=='环境类'))assert.deepEqual(await categoryRows.filter({hasText:category}).locator('[data-kpm-stat-count]').allTextContents(),['0','0']);
 await filter('season','all').click();await reconcile(true);
 await filter('category','all').click();assert.deepEqual(await reconcile(),company);
 for(const type of ['新品','老品']){
  await filter('productType',type).click();await reconcile(true);
  assert.equal(await stats.locator('[data-kpt-toggle]').count(),0);
 }
 await filter('productType','all').click();assert.deepEqual(await reconcile(),company);
 await filter('projectType','自研').click();await reconcile(true);
 await filter('projectType','all').click();assert.deepEqual(await reconcile(),company);
 await switchTo('分品牌');
 const brand=await brandRows.evaluateAll(rows=>rows.find(row=>parseInt(row.querySelector('[data-kpm-stat-count="spu"]').textContent,10)>0).dataset.kpmStatBrand);
 await root.locator('[data-kpm-filter="brand"]').selectOption(brand,{force:true});
 assert((await reconcile())[0]<=company[0]);await switchTo('分品牌');assert.equal(await brandRows.count(),5);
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
 await checkLatest(11,'2025-01-01');
 assert.equal(await zones.count(),12);
 assert.match(await zones.first().getAttribute('aria-label'),/2024年2月/);
 assert.equal(await stats.locator('.kpm-statistics-totals').getAttribute('aria-label'),'2025年1月');
 assert((await reconcile())[0]<company[0],'历史期间按当期有业绩的产品重新统计');
 await root.locator('[data-time-year]').selectOption('2026');
 await root.locator('[data-time-value]').selectOption('12');
 await reconcile();
 const checkCard=async width=>{
  const metrics=stats.locator('.kpm-spu-efficiency,.kpm-price-average');
  assert.equal(await totals.locator('.kpm-stat-previous').count(),0);
  assert.equal(await totals.locator('.kpm-stat-trend:visible').count(),4);
  assert.equal(await metrics.locator('.kpm-gap-value:visible').count(),2,'差额无需悬浮即可查看');
  if(width>=1440)assert(await metrics.evaluateAll(cards=>cards.every(card=>{
   const box=selector=>card.querySelector(selector).getBoundingClientRect();
   const trend=box('.kpm-stat-trend'),target=box('.kpm-stat-comparison>span'),rate=box('.kpm-attainment-tag'),gap=box('.kpm-gap-value');
   return trend.right<rate.left&&target.bottom<=rate.top&&rate.right<gap.left&&Math.abs(target.right-gap.right)<1;
  })),width+'px 年目标在右上，达成率和差额在右下并排');
  assert(await metrics.evaluateAll(cards=>cards.every(card=>{
   const [target,rate]=[...card.querySelectorAll('.kpm-stat-comparison>span')].map(el=>el.getBoundingClientRect());
   return target.bottom<=rate.top||target.right<=rate.left;
  })),width+'px 年目标与达成率不重叠');
  assert(await metrics.evaluateAll(cards=>cards.every(card=>card.scrollHeight<=card.clientHeight+1&&[...card.children].every(node=>
   node.scrollWidth<=node.clientWidth+1&&(node.matches('.kpm-stat-comparison')||node.clientHeight<=parseFloat(getComputedStyle(node).lineHeight)+1)))),width+'px 品效和平均单价数值及标题各占一行');
  assert.equal(await stats.locator('.kpt-row:visible').count(),6);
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
    (trend.top>=value.bottom||(gap>=7&&
     Math.abs(baseline(actual.lastElementChild)-baseline(card.querySelector('.kpm-stat-trend')))<1));
  })),width+'px 主数值、单位与同行环比基线对齐，间距不小于 8px');
 };
 await root.locator('[data-time-mode="quarter"]').click();
 await root.locator('[data-time-value]').selectOption('4');
 assert.equal(await zones.count(),8);
 await checkLatest(7,'2026-10-01');
 await table.nth(1).locator('.kpm-spu-link').nth(4).click();
 assert((await page.locator('#toast').innerText()).includes('时间筛选：26/01/01 至 26/03/31'));
 await checkLatest(7,'2026-10-01');
 assert.match(await zones.first().getAttribute('aria-label'),/2025年Q1/);
 const checkPeriodTotals=async()=>{
  const totals=await reconcile();
  for(const [i,key] of ['spu','sku'].entries()){
   const label=key.toUpperCase()+' 数';
   assert.equal(await table.nth(i+1).locator(':scope > span:first-child').textContent(),label);
   const card=stats.locator('[data-kpm-stat-total="'+key+'"]');
   assert.equal(await card.locator('..').locator('dt').innerText(),label);
   assert.equal(parseInt((await card.textContent()).replaceAll(',','')),totals[i]);
   assert.equal(Number((await table.nth(i+1).locator('[data-latest]').textContent()).replaceAll(',','')),totals[i]);
  }
 };
 await table.first().locator('[data-latest]').click();
 await checkPeriodTotals();
 await root.locator('[data-time-mode="year"]').click();
 assert.equal(await zones.count(),2);
 await checkLatest(1,'2026-01-01');
 await table.nth(1).locator('.kpm-spu-link').last().click();
 assert((await page.locator('#toast').innerText()).includes('时间筛选：26/01/01 至 26/12/11'));
 assert.deepEqual(await table.first().locator('[data-kpt-point]').allTextContents(),['2025年','2026年']);
 await table.first().locator('[data-latest]').click();
 await checkPeriodTotals();
 await page.setViewportSize({width:1450,height:918});
 await checkCard(1450);
 await root.locator('[data-time-mode="day"]').click();
 for(const [width,columns] of [[1920,2],[1710,2],[1440,2],[1280,2],[1100,2],[768,1],[390,1]]){
  await page.setViewportSize({width,height:918});
  await checkCard(width);
  await checkHeading();
  if(width===390){
   await page.waitForFunction(()=>{
    const viewport=document.querySelector('#matrix .kpt-scroll');
    const selected=viewport.querySelector('.kpt-zones [data-latest]');
    if(!selected)return false;
    const box=viewport.getBoundingClientRect(),column=selected.getBoundingClientRect();
    return column.left>=box.left-1&&column.right<=box.right+1;
   },null,{timeout:3000});
  }
  assert.deepEqual(await table.locator('span,button').evaluateAll(nodes=>[...new Set(nodes.map(node=>getComputedStyle(node).fontSize))]),['14px']);
  const layout=await stats.evaluate(section=>({fit:section.scrollWidth<=section.clientWidth+1,
   order:section.getBoundingClientRect().bottom<=section.nextElementSibling.getBoundingClientRect().top,
   columns:getComputedStyle(section.querySelector('.kpm-statistics-layout')).gridTemplateColumns.split(' ').length,
   chartRows:new Set([...section.querySelectorAll('.kpm-statistics-layout>section')].map(chart=>chart.offsetTop)).size,
   cardRows:new Set([...section.querySelectorAll('.kpm-statistics-totals>div')].map(card=>card.offsetTop)).size,
   fullCharts:[...section.querySelectorAll('.kpm-stat-chart-body,.kpm-statistics-layout>section,.kpm-statistics-totals>div,[data-kpm-price-band],.kpm-price-bands .kpm-gsv-track')].every(host=>host.scrollWidth<=host.clientWidth+1&&host.scrollHeight<=host.clientHeight+1)}));
  assert.deepEqual(layout,{fit:true,order:true,columns,chartRows:columns===2?1:2,cardRows:width<=768?2:1,fullCharts:true},`${width}px 产品统计布局`);
  for(const tab of ['分品牌','分类目']){
   await switchTo(tab);
   assert(await stats.locator('.kpm-stat-chart').evaluate(chart=>{
    const rect=selector=>chart.querySelector(selector).getBoundingClientRect();
    const axis=rect('.kpm-stat-axis'),bars=rect('.kpm-stat-bars'),labels=rect('.kpm-stat-name');
    const bottom=chart.getBoundingClientRect().bottom-labels.bottom;
    return Math.abs(axis.top-bars.top)<1&&Math.abs(axis.bottom-bars.bottom)<1&&bars.height>=192&&
     Math.abs(bottom-parseFloat(getComputedStyle(chart).paddingBottom)-1)<1;
   }),width+'px '+tab+'双轴与柱体对齐，标签下只留卡片内边距');
  }
 }
}
