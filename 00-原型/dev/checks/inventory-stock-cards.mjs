import {businessRuleContext} from './business-rules-context.mjs';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
export async function verifyInventoryCards(page){
 // 已提供的底层货值优先采用；不同组成的财务单价可以不同。
 const ctx=businessRuleContext({splitTarget:()=>[0,0,0,0],upIdentity:()=>({sourceRow:1}),upSummary:()=>({sales:100,returned:10}),shiftDate:()=> '2026-09-26',pfIdentity:()=>({attribute:'冬季品'}),fmt:String,upMoney:String,window:{}});
 vm.runInContext(readFileSync(new URL('../../src/data/filter-catalog.js',import.meta.url),'utf8'),ctx);
 vm.runInContext(readFileSync(new URL('../../src/modules/unified-product/03-stock-balances.js',import.meta.url),'utf8'),ctx);
 const source={factoryAvailable:3,transit:2,purchaseOpen:5,warehouseValueCents:1100,factoryAvailableValueCents:900,transitValueCents:800,factoryInspection:1,factoryDefective:2,factoryUnrefurbished:4,goodsValueCents:7777};
 const fact=ctx.upStockBalanceFacts({inventoryBalance:source},{warehouse:10,factory:10,undelivered:7,financePriceCents:100});
 assert.equal(fact.totalUnits,24);assert.equal(fact.goodsValueCents,3700);
 assert.equal(fact.sellableUnits,15);assert.equal(fact.sellableValueCents,2800);assert.equal(fact.warehouseValueCents,1100);
 assert.equal(ctx.upStockBalanceFacts({inventoryBalance:{...source,sellableValueCents:0}},{warehouse:10,factory:10,undelivered:7,financePriceCents:100}).sellableValueCents,0,'真实零货值不被默认值覆盖');
 const stockInput={warehouse:10,factory:10,undelivered:7,financePriceCents:100};
 const refurbSource={...source,refurbPurchaseUnits:6,refurbDeliveredUnits:5,factoryRefurbGoodUnits:3,unrefurbishedUnits:4,unrefurbishedValueCents:400};
 const deficit=ctx.upStockBalanceFacts({inventoryBalance:refurbSource},stockInput);
 assert.equal(deficit.unrefurbishedUnits,-2,'翻新采购减交付和工厂良品，负数按原值参与库存统计');
 assert.equal(deficit.totalUnits,18);
 assert.equal(deficit.unrefurbishedValueCents,-200);
 assert.equal(deficit.goodsValueCents,3100);
 const zero=ctx.upStockBalanceFacts({inventoryBalance:{...refurbSource,refurbDeliveredUnits:3}},stockInput);
 assert.equal(zero.unrefurbishedUnits,0,'计得零件时优先采用计算结果');
 const historical=ctx.upStockBalanceFacts({inventoryBalance:{...refurbSource,refurbDeliveredUnits:undefined}},stockInput);
 assert.equal(historical.unrefurbishedUnits,4,'字段缺失时继续使用历史余额');
 const allocation=readFileSync(new URL('../../src/modules/sales-target/01.js',import.meta.url),'utf8').split('\n').find(line=>line.startsWith('function splitTarget('));
 ctx.targetSum=values=>values.reduce((a,b)=>a+b,0);vm.runInContext(allocation,ctx);
 vm.runInContext(readFileSync(new URL('../../src/modules/ui-controls/00-stock-quantity.js',import.meta.url),'utf8'),ctx);
 assert.equal(ctx.stockQuantity(0),'0件');assert.equal(ctx.stockQuantity(null),'—');assert.equal(ctx.stockQuantity(NaN),'—');
 vm.runInContext(readFileSync(new URL('../../src/modules/unified-product/06-stock-model.js',import.meta.url),'utf8'),ctx);
 const sku=ctx.upStockModel({product:{spuCode:'demo'},stockEnd:'2026-10-10',stock:{...fact,warehouse:10,factory:10,undelivered:7}},{end:'2026-10-10'});
 assert.equal(sku.rows.reduce((n,r)=>n+r.goodsValueCents,0),3700,'SKU合计等于五项总货值');
 assert.equal(sku.totalUnits,fact.totalUnits);
 assert(sku.rows.every(row=>row.totalUnits===row.sellableUnits+row.unproducedOrders+row.unrefurbishedUnits));
 assert.equal(sku.rows.reduce((n,r)=>n+r.warehouseValueCents,0),1100,'SKU保留底层我司可售货值');
 assert.equal(sku.rows.reduce((n,r)=>n+r.factoryAvailable,0),3,'SKU工厂可售与卡片一致');
 assert.equal(sku.rows.reduce((n,r)=>n+r.sellableUnits,0),15,'SKU可售库存与SPU一致');
 assert.equal(sku.rows.reduce((n,r)=>n+r.sellableValueCents,0),2800,'SKU可售货值保留底层值');
 assert.equal(sku.transit,2,'SKU在途汇总保留推导值');
 assert(sku.rows.every(r=>r.sellableUnits===r.warehouse+r.factoryAvailable+r.transit),'SKU可售组成不含工厂非良品及未交订单');
 const deficitSku=ctx.upStockModel({product:{spuCode:'demo'},stockEnd:'2026-10-10',stock:{...stockInput,...deficit}},{end:'2026-10-10'});
 assert.equal(deficitSku.rows.reduce((n,r)=>n+r.unrefurbishedUnits,0),-2);
 assert.equal(deficitSku.totalUnits,18);
 assert.equal(deficitSku.goodsValueCents,3100);


 const root=page.locator('#inventory'),cards=root.locator('.stock-overview-cards'),data=await page.evaluate(()=>inventoryControlAudit()),b=data.balance;
 assert.deepEqual(await cards.locator('h4').allTextContents(),['总库存','我司可售库存','工厂可售库存','在途库存','库存周转率','爆款断货天数','新机交付及时率','翻新闭环率','未翻新件数']);
 assert.deepEqual(await cards.locator('.stock-period-cards h4').allTextContents(),['库存周转率','爆款断货天数']);
 assert.deepEqual(await cards.locator('.stock-refurb-card h4').allTextContents(),['新机交付及时率','翻新闭环率','未翻新件数']);
 assert.equal(await cards.getByText('工厂总库存',{exact:true}).count(),0);
 assert.equal(b.sellableUnits,b.warehouse+b.factoryAvailable+b.transit);
 assert.equal(b.totalUnits,b.sellableUnits+b.unproducedOrders+b.unrefurbishedUnits,'完整库存组成互斥且守恒');
 assert.equal(b.goodsValueCents,b.warehouseValueCents+b.transitValueCents+b.factoryAvailableValueCents+b.unproducedValueCents+b.unrefurbishedValueCents);
 assert.equal(b.seasons.reduce((n,r)=>n+r.units,0),b.sellableUnits);assert.equal(b.seasons.reduce((n,r)=>n+r.valueCents,0),b.sellableValueCents);
 assert.equal(data.overview.staleUnits,data.stockTotal.staleUnits);
 assert.equal(data.overview.staleValueCents,data.stockTotal.staleValueCents);
 assert.equal(data.overview.seasons.reduce((n,r)=>n+r.units,0),data.overview.staleUnits);
 assert.equal(data.overview.seasons.reduce((n,r)=>n+r.valueCents,0),data.overview.staleValueCents);
 assert.equal(data.overview.turn,data.stockTotal.turn,'总览与分类表共用所选期间成本及平均库存');
 assert.equal(Number(await cards.locator('[data-stock-turn]').getAttribute('data-stock-turn')),data.overview.turn);
 assert.equal(await cards.locator('[data-stock-card="stale"]').count(),0,'移除顶部呆滞库存卡，数据保留在分布与趋势中');
 assert.equal(Number(await cards.locator('[data-stock-delivery]').getAttribute('data-stock-delivery')),data.stockTotal.delivery,'交付卡与类目品牌表共用期间分子分母');
 for(const key of ['totalUnits','warehouse','goodsValueCents','warehouseValueCents','sellableUnits','sellableValueCents','transit','factory','factoryAvailable'])assert.equal(b[key],data.stockRecords.reduce((n,r)=>n+(r[key]||0),0),'库存卡与当前筛选下的台账同源 '+key);
 const shown=key=>cards.locator('[data-stock-quantity="'+key+'"]').innerText();
 for(const key of ['totalUnits','warehouse','factoryAvailable','transit'])assert.equal(await shown(key),b[key].toLocaleString('en-US')+'件');
 assert.equal(await cards.locator('[data-stock-card="warehouse"] .stock-summary-label').innerText(),'货值');
 assert.equal(await cards.locator('.stock-card-foot .metric-help,[data-stock-card="warehouse"] .stock-card-head>span .metric-help').count(),0,'红框指标不再提供问号');
 assert.equal(await cards.locator('[data-stock-card="sellable"]').count(),0,'移除概览可售库存卡，底层模型保留');
 assert((await cards.locator('[data-stock-rule]').evaluateAll(es=>es.map(e=>e.dataset.metricRule))).every(text=>!text.includes('。')&&!text.includes('工厂各状态互斥')));
 for(const key of ['goodsValueCents','warehouseValueCents','factoryAvailableValueCents','transitValueCents']){
  const amount=cards.locator('[data-stock-value="'+key+'"]');
  assert.equal(Number(await amount.getAttribute('data-stock-raw')),b[key],'卡片货值同源 '+key);
  assert.match(await amount.textContent(),/^\d+\.\d{2}(万元|元)$/);
 }
 assert.equal(await cards.locator('[data-stock-card="transit"] .stock-summary-label').innerText(),'货值');
 assert.equal(await cards.locator('[data-stock-card="transit"] .stock-card-head>span .metric-help').count(),0);
 const tip=page.locator('#metric-tooltip'),settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const distribution=root.locator('.ip-stale-distribution');
 assert.equal(await cards.locator('[data-stock-card="staleDistribution"]').count(),0,'旧小卡已拆为两个完整图表');
 await distribution.locator('[data-ip-stale-metric="units"]').click();
 for(const row of data.overview.seasons)assert.equal(await distribution.locator('[data-stock-stale-season="'+row.label+'"]').innerText(),row.units.toLocaleString('en-US')+'件');
 await distribution.locator('[data-ip-stale-metric="valueCents"]').click();
 for(const [key,text] of [['total','未产订单'],['warehouse','聚水潭实体仓＋京东现货库存'],['factoryAvailable','已翻新良品库存'],['transit','聚水潭采购调拨在途＋京东在途']]){
  const help=cards.locator('[data-stock-rule="'+key+'"]').first();await help.evaluate(e=>e.scrollIntoView({behavior:'instant',block:'center'}));await settle();await help.focus();await page.keyboard.press('Enter');await tip.waitFor({state:'visible'});assert.match(await tip.innerText(),new RegExp(text));await page.keyboard.press('Escape');
 }
 for(const width of [1920,1440,1024,390]){
  await page.setViewportSize({width,height:1080});assert(await cards.locator('..').evaluate(e=>{const b=e.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth+1&&e.scrollWidth<=e.clientWidth+1}),'卡片区完整适配窗口 '+width);
  const positions=await cards.locator(':scope > *').evaluateAll(es=>es.map(e=>({top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom})));
  const columns=width>1100?3:width>600?2:1;assert.equal(new Set(positions.map(r=>Math.round(r.top))).size,6/columns,'桌面三列两行，窄屏按两列/单列换行 '+width);
  for(let i=0;i<6;i+=columns)assert(positions.slice(i,i+columns).every(r=>Math.abs(r.top-positions[i].top)<1&&Math.abs(r.bottom-positions[i].bottom)<1),'同排卡片等高 '+width);
  if(columns===3)assert(positions.every(r=>Math.abs(r.bottom-r.top-92)<1),'桌面两排统一为92px '+width);
  assert.equal(await cards.locator('.stock-season-aside').count(),0,'两卡不再使用标题旁微型图例');
  assert.equal(await cards.locator('[data-stock-card="turn"] .stock-card-foot,[data-stock-card="refurb"] .stock-card-foot').count(),0,'移除指定两卡底部内容');
  for(const card of await cards.locator('.stock-balance-card').all()){
   assert(await card.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'卡片内容不溢出 '+width);
   assert(await card.evaluate(e=>e.getBoundingClientRect().height<112),'卡片高度随精简内容收紧 '+width);
   assert(await card.evaluate(e=>{const value=e.querySelector('.stock-summary-body,.stock-refurb-main'),gap=e.getBoundingClientRect().bottom-value.getBoundingClientRect().bottom;return gap>=0&&gap<=20}),'卡片底部留白收紧 '+width);
  }
 }
 await page.setViewportSize({width:1920,height:1080});
 await verifyStockout(page);
 console.log('通过：库存卡片分组、组成/货值守恒、独立呆滞分布图、问号口径、响应式布局');
}

async function verifyStockout(page){
 const products=['valid','C','clearance','delisted','noSales','belowOne','exactlyOne','aboveOne'].map(spuId=>({spuId,name:spuId}));
 const ctx=vm.createContext({
  dashboardToday:()=> '2026-11-12',shiftDate:(date,days)=>new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10),upIdentity:row=>row,upProduct:row=>({...row,state:row.spuId==='delisted'?'下市':'在售'}),
  ipSnapshotDate:()=>true,
  stockQuantity:String,
  upSummary:({spuId},start,end,platform)=>{
   assert.equal((Date.parse(end)-Date.parse(start))/86400000,14);
   assert.equal(platform,'all');
   return {sales:35,returned:spuId==='noSales'?35:5};
  },
  kpmGradeAssessment:(row,end,platform,mode)=>{
   assert(end<'2026-11-12','分级截止断货发生日');
   assert.equal(platform,'all');
   assert.equal(mode,'recent30');
   return {level:row.spuId==='C'?'C':'A'};
  },
  targetSum:values=>values.reduce((sum,value)=>sum+value,0)
 });
 vm.runInContext(readFileSync(new URL('../../src/modules/unified-product/06-stock-model.js',import.meta.url),'utf8'),ctx);
 vm.runInContext(readFileSync(new URL('../../src/modules/inventory-period/02-stockout.js',import.meta.url),'utf8'),ctx);
 const stock={belowOne:1,exactlyOne:2,aboveOne:3};
 const snapshots=products.map(({spuId})=>({spuId,skuId:spuId+'-1',date:'2026-11-05',warehouse:stock[spuId]??0,salesState:spuId==='delisted'?'下市':'在售',clearance:spuId==='clearance'}));
 snapshots.push({...snapshots[0],skuId:'valid-2'},{...snapshots[0],skuId:'valid-3'},{...snapshots[1],skuId:'C-2'});
 snapshots.push(snapshots[0],{...snapshots[0],date:'2026-11-11'},{...snapshots[0],date:'2026-11-12'},{...snapshots[0],date:'2026-10-31'});
 const model=ctx.ipStockoutModel(products,{start:'2026-11-01',cutoff:'2026-11-12'},snapshots);
 assert.equal(model.count,3,'同一 SPU 同日只计一次，不同 SPU 分别累计');
 const first={...snapshots[0],warehouse:1},second={...first,skuId:'valid-2'};
 const days=rows=>ctx.ipStockoutModel(products,{start:first.date,cutoff:first.date},rows).count;
 assert.equal(days([first,first]),1,'同一规格重复快照不能重复叠加库存');
 assert.equal(days([first,second]),0,'两款规格合计库存刚好可售一天，不算断货');
 assert.equal(days([snapshots[0],{...second,warehouse:5}]),0,'单个规格售罄但整款仍有足够库存');
 assert.equal(model.end,'2026-11-11');
 assert.equal(ctx.ipStockoutModel(products,{start:'2026-10-01',cutoff:'2026-10-31'},snapshots,'2026-11-01').count,1);
 assert.equal(ctx.ipStockoutModel(products,{start:'2026-11-01',cutoff:'2026-11-01'},snapshots,'2026-11-01').count,0);
 assert.equal(JSON.stringify(ctx.ipStockoutDateRanges(['2026-11-02','2026-11-01','2026-10-31','2026-10-28'])),JSON.stringify([['2026-10-31','2026-11-02'],['2026-10-28','2026-10-28']]));
 assert.deepEqual(Array.from(model.rows,row=>[row.spuId,...row.dates]),[['valid','2026-11-11','2026-11-05'],['belowOne','2026-11-05']]);

 const cards=page.locator('#inventorymetrics'),time=page.locator('#inventory [data-ip-period-host="overview"]');
 const audit=()=>page.evaluate(()=>inventoryControlAudit().overview);
 const initial=await audit(),tip=page.locator('#metric-tooltip');
 assert.equal(initial.delivery,(initial.deliveryOn+initial.importedStock)/initial.deliveryDue*100);
 await cards.locator('[data-ip-overview-help="stockout"]').hover();
 await tip.getByRole('heading',{name:'计算规则',exact:true}).waitFor();
 assert.equal(await tip.locator('.ip-overview-rule-summary strong').innerText(),'爆款断货天数');
 assert.match(await tip.locator('.ip-overview-rule-summary').innerText(),/各 SPU 断货天数之和/);
 assert.match(await tip.innerText(),/T−1（含）的近 30 天/);
 assert.deepEqual(await tip.locator('li h5').allTextContents(),['判断日期','SPU 分级','SPU 筛选','SPU 断货判定','天数累计']);
 await page.keyboard.press('Escape');
 await cards.locator('[data-ip-stockout-open]').click();
 const drawer=page.locator('.ip-stockout-drawer'),drawerTime=drawer.locator('[data-ip-stockout-period]');
 assert.deepEqual(await drawer.locator('th').allTextContents(),['产品名称','断货天数','断货日期']);
 const rows=await drawer.locator('tbody tr').evaluateAll(nodes=>nodes.map(row=>{
  const dates=[];
  for(const span of row.querySelectorAll('.ip-stockout-dates>span')){
   const times=span.querySelectorAll('time');
   for(let d=Date.parse(times[times.length-1].dateTime);d>=Date.parse(times[0].dateTime);d-=86400000)dates.push(new Date(d).toISOString().slice(0,10));
  }
  return [row.querySelector('strong').textContent,row.querySelector('small').textContent,row.cells[1].textContent,...dates];
 }));
 assert.deepEqual(rows,initial.stockout.rows.map(row=>[row.name,'SPU码：'+row.spuCode,row.count+' 天',...row.dates]),'抽屉按SPU展示断货天数和日期区间');
 const search=drawer.getByRole('searchbox');
 await search.fill(initial.stockout.rows[0].spuCode);
 assert.equal(await drawer.locator('tbody tr').count(),1,'抽屉按SPU编码搜索');
 await search.clear();
 await drawerTime.locator('[data-ip-time-mode="month"]').click();
 await drawerTime.locator('[data-ip-time-value]').selectOption('11');
 let current=await audit();
 assert.equal(current.metricPeriod.value,11);
 assert.equal(await time.locator('[data-ip-time-value]').inputValue(),'11','抽屉修改时间同步外部筛选');
 const shortDate=date=>date.slice(2).replaceAll('-','/');
 assert.equal(await page.locator('#dialogsub').innerText(),`${shortDate(current.stockout.start)} — ${shortDate(current.stockout.end)}`);
 await drawerTime.locator('[data-ip-time-value]').selectOption('9');
 current=await audit();
 assert.equal(current.stockout.count,0);
 assert.equal(await cards.locator('[data-ip-stockout-open]').count(),0);
 assert.match(await drawer.innerText(),/暂无断货 SPU/);
 await page.locator('#close').click();
 await time.locator('[data-ip-time-mode="'+initial.metricPeriod.mode+'"]').click();
 await time.locator('[data-ip-time-value]').selectOption(String(initial.metricPeriod.value));
}
