import {businessRuleContext} from './business-rules-context.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const shiftDate=(date,days)=>new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10);
const orderSkuKey=row=>JSON.stringify([row.purchaseOrderId||row.requisitionId,row.skuId]);

export function assertRefurbDueRange(order,range){
 const dueAt=shiftDate(order.orderedAt,33);
 assert.equal(order.dueAt,dueAt,'考核交付日在下单日后第 33 个自然日');
 assert(dueAt>=range.start&&dueAt<=range.cutoff,'按考核交付日归期，不计截止日后才到期的单');
}

export function verifyRefurbModel(){
 const context=businessRuleContext({shiftDate,aiFlowDayDiff:(start,end)=>(Date.parse(end)-Date.parse(start))/86400000});
 vm.runInContext(readFileSync(new URL('../../src/modules/inventory-period/02-refurb.js',import.meta.url),'utf8'),context);
 const order=(id,orderedAt,completedAt=null)=>({purchaseOrderId:id,skuId:'SKU-A',orderedAt,completedAt});
 const summary=(rows,start='2026-07-01',end='2026-10-20')=>context.ipRefurbSummary([{refurbOrders:rows}],end,start);
 const orderedAt='2026-07-01';
 const rows=[32,33,34,44,45,59,60,72].map((days,i)=>order('P'+i,orderedAt,shiftDate(orderedAt,days)));
 const pending=order('PENDING',orderedAt),future=order('FUTURE',orderedAt,'2026-10-21');
 const result=summary([...rows,rows[0],pending,future]);
 assert.equal(result.total,10,'已到考核交付日的有效单均计入分母，包括未交和逾期单');
 assert.equal(result.onTime,2,'在第 33 个自然日交齐仍达标，第 34 天交齐不达标');
 assert.equal(result.rate,20);
 assert.equal(result.completed,8,'天数分布只计入已在所选期间交齐的采购单');
 assert.deepEqual(Array.from(result.buckets,row=>row.count),[2,2,2,2],'实际交付的 33、45、60 天分档互斥');
 assert.equal(summary([pending,future]).rate,0,'应交非零、按期交付为零显示 0%');
 assert.equal(summary([]).rate,null,'无应交采购单显示空值');
 const excluded=[{name:'测试刷单专用'},{spuType:'配件'},{jstCategory:'其他杂类'}];
 const mixed=excluded.map((fields,i)=>({...rows[0],skuId:'EX-'+i,...fields}));
 const kept={...rows[2],name:'含配件套装',spuType:'整机',jstCategory:'清洁类'};
 const eligible=summary([rows[0],kept,...mixed]);
 assert.deepEqual([eligible.total,eligible.onTime,eligible.completed,eligible.rate],[2,1,2,50],'同一采购单只剔除命中的 SKU，名称含配件的整机仍计入');
 const removed=context.ipRefurbSummary(excluded.map((fields,i)=>({...fields,refurbOrders:[rows[i]],refurbCycleOrders:[rows[i]]})),'2026-10-20','2026-07-01');
 assert.deepEqual([removed.total,removed.onTime,removed.completed,removed.rate],[0,0,0,null],'按所属 SPU 同步过滤应交单和实际交齐单');
 const duplicate={...rows[0],requisitionId:'REQ'};
 const anotherOrder={...duplicate,purchaseOrderId:'OTHER'};
 assert.equal(summary([duplicate,duplicate,{...duplicate,skuId:'SKU-B'},anotherOrder]).total,3,'按采购单号及 SKU 去重，同请购拆分的采购单分别计数');
 assert.equal(summary([{...rows[1],purchaseOrderId:undefined,requisitionId:'LEGACY'}]).onTime,1,'兼容只有既有单号的历史样例');
 assert.equal(summary([{...rows[0],skuId:''},{...rows[0],orderedAt:'2026-02-30'},{...rows[0],orderedAt:null}]).total,0,'缺有效下单日或 SKU 无法归期');
 const missingDate=summary([rows[0],{...rows[1],orderedAt:null}]);
 assert.deepEqual([missingDate.total,missingDate.rate,missingDate.completed,missingDate.unknown],[1,100,1,1],'缺下单日的已交付记录仅提示周期缺失，不影响其余有效订单的闭环率');
 const invalidStatuses=['草稿中','审核驳回','已取消','已撤回','审核中'];
 for(const field of ['requisitionStatus','purchaseStatus']){
  const invalid=invalidStatuses.map((status,i)=>({...rows[i],purchaseOrderId:field+i,[field]:status}));
  const filtered=summary([rows[0],...invalid]);
  assert.deepEqual([filtered.total,filtered.completed,filtered.onTime],[1,1,1],field+' 不合格时剔除整单');
 }

 const octoberStart='2026-10-01',octoberEnd='2026-10-31';
 const due=(id,date,done)=>order(id,shiftDate(date,-33),done);
 const crossMonth=[
  due('SEP','2026-09-30','2026-10-01'),due('FIRST',octoberStart,'2026-09-25'),
  due('LAST',octoberEnd,'2026-11-01'),due('NOV','2026-11-01',octoberEnd)
 ];
 const october=context.ipRefurbPeriodOrders(crossMonth,octoberStart,octoberEnd);
 assert.deepEqual(Array.from(october,row=>row.purchaseOrderId).sort(),['FIRST','LAST'],'按到期日首尾闭区间归期，提前和延后交付均不改变分母所属期');
 const crossing=summary(crossMonth,octoberStart,octoberEnd);
 assert.deepEqual([crossing.total,crossing.onTime,crossing.completed,crossing.rate],[2,1,2,50]);
 const early=summary([crossMonth[1]],octoberStart,octoberEnd);
 assert.deepEqual([early.total,early.onTime,early.buckets[0].count],[1,1,0],'上月提前交齐计入本月分子，但不进入本月实际交付天数分布');
 assert.equal(summary([due('JAN','2027-01-01','2026-12-31')],'2027-01-01','2027-01-01').rate,100,'跨年提前交付按一月到期计数');

 const split=due('SPLIT','2026-10-15',null);
 const receipt=(date,quantity)=>({date,quantity});
 const byQuantity=(id,partial)=>({...split,purchaseOrderId:id,orderedQuantity:10,deliveries:partial});
 const partial=byQuantity('PART',[receipt('2026-10-15',8)]);
 const full=byQuantity('FULL',[receipt('2026-10-15',4),receipt('2026-10-10',6)]);
 const late=byQuantity('LATE',[receipt('2026-10-13',6),receipt('2026-10-16',4)]);
 const delivered=summary([partial,full,late],octoberStart,octoberEnd);
 assert.deepEqual([delivered.total,delivered.onTime,delivered.completed],[3,1,2],'累计交齐才算交付，最后一批迟到会失去按期资格');
}

export async function verifyInventoryRefurb(page){
 verifyRefurbModel();
 const card=page.locator('#inventory [data-stock-card="refurb"]'),data=await page.evaluate(()=>inventoryControlAudit().overview.refurb);
 assert.equal(data.buckets.reduce((n,row)=>n+row.count,0),data.completed);
 assert.equal(data.rate,data.total?data.onTime/data.total*100:null);
 assert(data.onTime>0&&data.onTime<data.total,'样例同时包含按期交齐和未按期交齐的应交单');
 assert.equal(Number(await card.locator('[data-stock-refurb-rate]').getAttribute('data-stock-refurb-rate')),data.rate);
 assert.equal(await card.locator('[data-refurb-bucket]').count(),0,'卡片不常驻展示四档分布');
 assert.equal(await card.locator('.stock-card-foot').count(),0,'不展示已完成和未完成底栏');
 const rate=card.locator('.ip-refurb-rate'),tip=page.locator('#metric-tooltip');
 assert.equal(await rate.getAttribute('data-ip-refurb-distribution'),null);assert.equal(await rate.evaluate(node=>node.tagName),'BUTTON');
 await rate.hover();assert(await tip.isHidden(),'分布使用独立浮层');await verifyRefurbDistribution(page,rate,data);
 const help=card.locator('[data-ip-overview-help="refurb"]');
 await help.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await help.hover();await tip.waitFor({state:'visible'});
 assert(await tip.getByRole('heading',{name:'翻新闭环率统计口径'}).isVisible());
 assert.match((await tip.innerText()).replace(/\s/g,''),/已交付SKU采购单数÷应交付SKU采购单数×100%/);
 assert.match(await tip.innerText(),/刷单.*配件.*聚水潭分类.*其他杂类/);
 assert(!(await tip.innerText()).includes('数据截止'));assert(!(await tip.innerText()).includes('汇总方式'));
 assert(await tip.evaluate(e=>{const box=e.getBoundingClientRect();return box.left>=0&&box.right<=innerWidth&&box.top>=0&&box.bottom<=innerHeight}));
 await page.keyboard.press('Escape');
 // 类目、品牌及其下钻同用该行的统计，而非全局卡片分布。
 const all=await page.evaluate(()=>inventoryControlAudit());
 const selectedOrders=all.stockRecords.flatMap(row=>row.refurbOrders);
 assert(selectedOrders.some(row=>row.orderedAt<all.overview.range.start),'取到前期下单、本期应交的样例');
 for(const row of selectedOrders)assertRefurbDueRange(row,all.overview.range);
 assert.equal(data.total,new Set(selectedOrders.map(orderSkuKey)).size,'分母与考核期内应交采购单及 SKU 数对账');
 assert.equal(data.onTime,new Set(selectedOrders.filter(row=>row.completedAt&&row.completedAt>=row.orderedAt&&row.completedAt<=row.dueAt).map(orderSkuKey)).size,'分子与到期日前已交齐的样例对账');
 const cycleOrders=all.stockRecords.flatMap(row=>row.refurbCycleOrders);
 assert(cycleOrders.every(row=>row.completedAt>=all.overview.range.start&&row.completedAt<=all.overview.range.cutoff),'天数分布按实际交齐日归期');
 assert.equal(data.completed,new Set(cycleOrders.map(orderSkuKey)).size,'四档合计与本期实际交齐样例数对账');
 assert((await card.innerText()).includes('未翻新件数'));assert(!(await card.innerText()).includes('未完成请购单数'));assert(!(await card.innerText()).includes('SKU'));
 const stock=all.stockRecords.reduce((sum,row)=>sum+row.unrefurbishedUnits,0);
 assert.equal(all.overview.unrefurbishedUnits,stock);
 assert.equal(await card.locator('[data-stock-refurb-pending]').innerText(),stock.toLocaleString('en-US')+'件');
 assert.equal(await card.locator('.stock-card-share').count(),0);
 const pendingHelp=card.locator('[data-stock-rule="unrefurbishedUnits"]');
 await pendingHelp.focus();await page.keyboard.press('Enter');await tip.waitFor({state:'visible'});
 assert.equal(await tip.innerText(),'未翻新＝翻新采购总量－翻新采购交付量－工厂翻新良品库存');await page.keyboard.press('Escape');
 assert(selectedOrders.every(row=>row.spuId),'每张采购单明确归属SPU');

 for(const [dimension,groups] of [['category',all.category],['brand',all.brand]]){
  assert.equal(groups.reduce((n,row)=>n+row.refurb.total,0),all.overview.refurb.total);
  assert.equal(groups.reduce((n,row)=>n+row.refurb.onTime,0),all.overview.refurb.onTime);
  const panel=page.locator('#inventory [data-ip-dimension="'+dimension+'"].ip-group-panel');
  assert.equal(await panel.locator('[data-rp-sort="refurbRate"]').innerText(),'翻新闭环率');
  assert.equal(await panel.locator('[data-rp-sort="refurbDelay"]').count(),0);
  const cell=panel.locator('tbody [data-ip-metric="refurbRate"]').first(),value=cell.locator('.ip-refurb-rate');
  assert.equal(await value.getAttribute('data-metric-rule'),null);
  await value.hover();assert(await tip.isHidden(),'两表使用独立浮层');const index=await cell.locator('..').getAttribute('data-ip-row');await verifyRefurbDistribution(page,value,groups.find(row=>String(row.index)===index).refurb);
 }
 for(const width of [390,320]){await page.setViewportSize({width,height:800});await verifyRefurbDistribution(page,card.locator('.ip-refurb-rate'),(await page.evaluate(()=>inventoryControlAudit())).overview.refurb)}
 await page.setViewportSize({width:1920,height:1080});
 await page.locator('#inventory .ip-group-scroll').evaluateAll(es=>es.forEach(e=>e.scrollLeft=0));
 console.log('通过：按考核日归期、采购单与 SKU 去重、单据状态和累计交齐、四档实际交付天数、卡片与两表悬浮分布。');
}

export async function verifyRefurbDistribution(page,trigger,model){
 const panel=page.locator('#ip-refurb-distribution');assert.deepEqual(JSON.parse(await trigger.getAttribute('data-ip-refurb-summary')),model);
 await trigger.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await trigger.hover();await panel.waitFor({state:'visible'});assert.equal(await trigger.getAttribute('aria-expanded'),'true');assert.equal(await panel.locator('button').count(),0,'浮层不保留关闭按钮');
 assert.deepEqual(await panel.locator('[data-refurb-bucket]').evaluateAll(nodes=>nodes.map(node=>({key:node.dataset.refurbBucket,label:node.querySelector('span').textContent,count:Number(node.querySelector('b').textContent.replaceAll(',',''))}))),model.buckets);
 const summary=await panel.locator('.stock-refurb-tip-summary').allInnerTexts();
 assert(summary.includes('按期交付 '+model.onTime.toLocaleString('en-US')+' 单 / 本期应交付 '+model.total.toLocaleString('en-US')+' 单'));
 assert(summary.includes('本期完成交付并可计算天数 '+model.completed.toLocaleString('en-US')+' 单'));
 assert(await panel.evaluate(node=>{const box=node.getBoundingClientRect();return box.left>=0&&box.right<=innerWidth&&box.top>=0&&box.bottom<=innerHeight}));
 await panel.hover();await page.waitForTimeout(350);assert(await panel.isVisible(),'移入浮层继续阅读');await page.mouse.move(0,0);await panel.waitFor({state:'hidden'});assert.equal(await trigger.getAttribute('aria-expanded'),'false');
 await trigger.focus();await panel.waitFor({state:'visible'});await page.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
 await trigger.press('Space');await panel.waitFor({state:'visible'});await page.keyboard.press('Escape');await panel.waitFor({state:'hidden'});await trigger.evaluate(e=>e.blur());
}

export async function refurbDelayRemoval(page){
 const context=businessRuleContext({window:{},periodFor:()=>({mode:'quarter'}),fmt:String,formatStockValue:String,numberSignal:value=>value,esc:String,bindRender:(_key,render)=>render});
 for(const file of ['02-rules.js','03-view.js'])vm.runInContext(readFileSync(new URL('../../src/modules/inventory-period/'+file,import.meta.url),'utf8'),context);
 assert.equal(vm.runInContext("brcDefinitions.some(rule=>rule.key.startsWith('lights.refurb.'))||brcBands.some(band=>band.id==='refurb')",context),false,'删除延期条件和阈值');
 assert.equal(vm.runInContext("'refurb' in ipMetricRules||'refurb' in ipThresholds",context),false,'删除旧提示和阈值投影');
 const legacy=context.ipSummaryCards({num:100,amountCents:20000,turn:3,staleCents:1000,delivery:99});
 assert.equal((legacy.match(/<strong>/g)||[]).length,5,'旧部门汇总仅保留五项且正常渲染');
 assert(!legacy.includes('翻新延期'));
 await page.getByRole('button',{name:'配置全局规则',exact:true}).click();
 await page.locator('[data-brc-tab="stock"]').click();
 const stock=await page.evaluate(()=>window.businessRuleConfigSnapshot());
 assert(!stock.items.some(item=>item.key.startsWith('lights.refurb.')));
 const tabs=page.locator('[data-brc-section-tab]');
 const titles=await tabs.allTextContents();
 assert(titles.some(title=>title.includes('库存周转率'))&&titles.some(title=>title.includes('交付及时率')));
 assert(titles.every(title=>!title.includes('翻新')),'库存配置仅保留周转率和交付判灯');
 await page.goto(page.url().split('#')[0]);
 await page.locator('a[href="#inventory"]').click();
 await verifyInventoryRefurb(page);
}
