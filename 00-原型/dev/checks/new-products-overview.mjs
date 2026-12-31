import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
export async function verifyNewProductUnsoldDrawer(page){
 const source=readFileSync(new URL('../../src/modules/new-products/01-unsold-model.js',import.meta.url),'utf8');
 const tieOrder=runInNewContext(source+`
  // 令已入榜样例库存相同，并将更晚的样例放在最小 SPU 编码上。
  const included=new Set(nspUnsoldSummary({category:'all',season:'all'}).rows.map(row=>row.spuCode));
  for(const row of nspUnsoldSamples)if(included.has(row.spuCode))row.stock=120;
  nspUnsoldProjects['DEMO-PROJECT-025'].actualProductionDate='2026-11-08';
  nspUnsoldSummary({category:'all',season:'all'}).rows.map(row=>row.spuCode);
 `,{pfIncludes:()=>true});
 assert.deepEqual(Array.from(tieOrder),['DEMO-NEW-026','DEMO-NEW-027','DEMO-NEW-025','DEMO-NEW-031'],'同库存按项目上线日期从早到晚，无日期排最后');
 const pickupDates=runInNewContext(source+`
  ['2026-11-01','2026-11-02','2026-11-04'].map(asOf=>
   nspUnsoldSummary({category:'all',season:'all',asOf}).rows.find(row=>row.spuCode==='DEMO-NEW-025')?.firstDeliveryDate??null);
 `,{pfIncludes:()=>true});
 assert.deepEqual(Array.from(pickupDates),[null,'2026-11-02','2026-11-02'],'首批分次交付从首次交付日计算，交付前不入榜');
 const card=page.locator('#newtop .nsp-kpis [data-nsp-achievement="unsold"]');
 const button=card.locator('[data-nsp-unsold]'),entry=card.locator('.num');
 assert.doesNotMatch(await card.innerText(),/库存快照/);
 assert.equal(await page.locator('#new .nsp-details [data-nsp-unsold]').count(),0);
 assert.equal(await button.innerText(),'查看明细');
 const drawer=page.locator('#dialog.drawer');
 assert.match(await entry.innerText(),/^4个$/);
 await button.click();
 assert.equal(await drawer.locator('#dialogtitle').innerText(),'已提货未销售');
 assert.equal(await drawer.locator('#dialogsub').innerText(),'数据截至 26/11/11');
 assert.equal(await drawer.locator('.nsp-unsold-notice strong').innerText(),'已完成部分/全部交付后，未检测到渠道首个订单的产品清单');
 assert.deepEqual((await drawer.locator('th').allTextContents()).map(text=>text.trim()),['SPU信息','首批请购单号','首批单状态','我司可售库存','项目上线日期','承接运营','产品经理']);
 assert.deepEqual(await drawer.locator('tbody td:nth-child(3)').allTextContents(),['交付完成','交付完成','交付完成','交付中']);
 assert.deepEqual(await drawer.locator('tbody td:nth-child(4)').allTextContents(),['360 件','240 件','120 件','60 件']);
 assert.deepEqual(await drawer.locator('tbody td:nth-child(5)').allTextContents(),['26/11/01','26/11/03','26/11/05','—']);
 await drawer.getByRole('button',{name:'查看项目上线日期指标口径'}).hover();
 assert.match(await page.locator('#metric-tooltip').innerText(),/取自 SPU 关联项目的实际量产日期/);
 assert.deepEqual(await drawer.locator('tbody td:nth-child(6)').allTextContents(),['周晓_兴趣电商','许晨_一类电商','李欣_线上渠道','张妍_线下渠道']);
 await drawer.getByRole('button',{name:'查看承接运营指标口径'}).hover();
 assert.equal(await page.locator('#metric-tooltip').innerText(),'取数口径：取自 SPU 关联项目的承接运营。');
 const pager=drawer.getByRole('navigation',{name:'列表分页'});
 assert.equal(await pager.locator('.list-page-total').innerText(),'共 4 条');
 await pager.getByRole('combobox',{name:'每页条数'}).selectOption('10');
 assert.equal(await pager.getAttribute('data-list-size'),'10');
 const search=drawer.getByRole('searchbox');
 await search.fill('DEMO-NEW-031');
 assert.equal(await pager.locator('.list-page-total').innerText(),'共 1 条');
 assert.equal(await drawer.locator('tbody tr').count(),1);
 assert.match(await drawer.locator('tbody').innerText(),/创维语音取暖器 H26/);
 assert.equal(await drawer.locator('tbody td:nth-child(3)').innerText(),'交付中');
 await drawer.locator('#close').click();
 assert.match(await entry.innerText(),/^4个$/);
 await page.locator('#nsp-season-tabs [data-nsp-season="冬季品"]').click();
 assert.match(await entry.innerText(),/^2个$/);
 await button.click();
 assert.match(await drawer.locator('tbody').innerText(),/DEMO-NEW-026/);
 await drawer.locator('#close').click();
 await page.locator('#nsp-season-tabs [data-nsp-season="all"]').click();
}

export async function verifyNewProductOperatingTotals(page,rows){
 const sales=page.locator('#newtop [data-nsp-operating="sales"]'),margin=page.locator('#newtop [data-nsp-operating="margin"]');
 const gsv=rows.reduce((sum,row)=>sum+row.current.gsvCents,0);
 const profit=rows.reduce((sum,row)=>sum+row.current.profitCents,0);
 const average=page.locator('#newtop [data-nsp-operating="averagePrice"]');
 const net=rows.reduce((sum,row)=>sum+row.current.sales-row.current.returned,0);
 const sold=new Set(rows.filter(row=>row.current.sales>row.current.returned).map(row=>row.seriesId)).size;
 assert.equal(await page.locator('#newtop [data-nsp-operating="sold"] strong').innerText(),sold+'个');
 assert.equal(await page.locator('#newtop [data-nsp-operating="efficiency"]').getAttribute('data-value'),sold?String(gsv/1e6/sold):'','动销以简称合计净销量为准');
 assert.equal(await average.getAttribute('data-value'),net>0?String(Math.round(gsv/net)):'');
 assert.equal(await average.locator('[data-metric-rule]').getAttribute('data-nsp-kpi'),'新品平均单价');

 assert.equal(await sales.getAttribute('data-value'),rows.length?String(gsv):'');
 assert.equal(await margin.getAttribute('data-value'),gsv>0?String(profit/gsv*100):'');
 assert.deepEqual(await page.locator('#newtop .nsp-kpis .newmetric > span:first-child').evaluateAll(nodes=>nodes.map(n=>n.firstChild.textContent)),[
  '新品GSV','新品GSV达成率','新品利润率','新品规模达成率','新品GSV占比',
  '新品销售成功率',await page.locator('#newtop [data-nsp-achievement="sa"] .nsp-success-target').count()?'新品SA目标达成率':'SA新品数',
  '新品成本达成率','新品退货目标达成率','新品上线及时率',
  '新品上市数','动销新品数','新品品效','新品平均单价','已提货未销售'
 ],'切换统计周期后三组指标顺序不变');
}
export async function verifyNewProductOverview(page){
 const s=await page.evaluate(()=>window.dashboardNewProductsSnapshot()),scope=s.filtered,pool=scope.filter(p=>p.inNewPool),root=page.locator('#newtop');
 const mode=s.success.annual?'year':'quarter';
 const included=s.successScope.filter(p=>p.successAssessment.included),success=included.filter(p=>p.salesSuccess).length;
 assert.equal(s.success.total,included.length);assert.equal(s.success.success,success);
 assert.match(await root.locator(`[data-nsp-assessment-mode="${mode}"] small`).innerText(),new RegExp(`成功 ${success}个 / 纳入统计 ${included.length}个`));
 await verifyNewProductOperatingTotals(page,pool);
 const bands=[['under100',0,10000],['100-200',10000,20000],['200-300',20000,30000],['300-500',30000,50000],['500-1000',50000,100000],['over1000',100000,Infinity]];
 assert.deepEqual(await root.locator('.nsp-price-distribution .nsp-distribution-head span').allTextContents(),['价格带','GSV','GSV占比','新品数','利润率']);
 assert.deepEqual(await root.locator('.nsp-channels .nsp-distribution-head span').allTextContents(),['平台','GSV','GSV占比','利润率']);
 assert.equal(await root.locator('.nsp-channels h4').innerText(),'各平台新品销售表现');
 assert.equal(await root.locator('[data-nsp-price]').count(),bands.length);
 const totalGsv=s.priceDistribution.reduce((sum,p)=>sum+p.current.gsvCents,0);
 for(const [key,min,max] of bands){
  const products=s.priceDistribution.filter(p=>Number.isFinite(p.priceCents)&&p.priceCents>=min&&p.priceCents<max);
  const button=root.locator(`[data-nsp-price="${key}"]`),count=products.length;
  const gsv=products.reduce((sum,p)=>sum+p.current.gsvCents,0);
  assert.equal(Number(await button.getAttribute('data-price-count')),count,'价格分布保留其他筛选，忽略价格自身：'+key);
  assert.equal(await button.locator('[data-nsp-price-gsv]').innerText(),count?(gsv/1000000).toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1})+'万':'—');
  assert.equal(await button.locator('.nsp-gsv-track + [data-nsp-price-share]').innerText(),count&&totalGsv>0?(gsv/totalGsv*100).toFixed(1)+'%':'—');
  const margin=await button.locator('[data-nsp-price-margin]').innerText();
  if(gsv>0&&products.every(p=>Number.isFinite(p.current.profitCents))){
   const profit=products.reduce((sum,p)=>sum+p.current.profitCents,0);
   assert(Math.abs(parseFloat(margin)-profit/gsv*100)<=.051,'新品价格带利润率按GSV加权：'+key);
  }else assert.equal(margin,'—');
  assert.equal(await button.locator('strong').textContent(),count?count.toLocaleString('en-US')+'个':'—');
  if(!count){
   assert.equal(await button.locator('.nsp-price-empty').innerText(),'暂无产品');
  }
 }
 assert.equal(await root.locator('[data-nsp-status]').count(),0,'销售状态分布已替换为价格带分布');
 assert.equal(await root.locator('[data-nsp-achievement]').count(),3);
 const expectedChannels=await page.evaluate(()=>window.FilterCatalog.platforms);
 assert.deepEqual(await root.locator('[data-nsp-channel] img').evaluateAll(ns=>ns.map(n=>n.alt)),expectedChannels,'六平台完整且顺序固定');
 const platformFacts=pool.flatMap(p=>p.platformFacts).filter(f=>Number.isFinite(f.gsvCents));
 const platformGsv=expectedChannels.map(channel=>platformFacts.filter(f=>f.platform===channel).map(f=>f.gsvCents));
 const totalPlatformGsv=platformGsv.flat().reduce((sum,gsv)=>sum+gsv,0);
 const shares=platformGsv.map(facts=>facts.length&&totalPlatformGsv>0?(facts.reduce((sum,gsv)=>sum+gsv,0)/totalPlatformGsv*100).toFixed(1)+'%':'—');
 assert.deepEqual(await root.locator('.nsp-gsv-track + [data-nsp-channel-share]').allTextContents(),shares,'平台GSV占比独立成列');
 const margins=expectedChannels.map(channel=>{
  const facts=platformFacts.filter(f=>f.platform===channel);
  const gsv=facts.reduce((sum,f)=>sum+f.gsvCents,0);
  if(gsv<=0||facts.some(f=>!Number.isFinite(f.profitCents)))return '—';
  return (facts.reduce((sum,f)=>sum+f.profitCents,0)/gsv*100).toLocaleString('zh-CN',{minimumFractionDigits:1,maximumFractionDigits:1})+'%';
 });
 assert.deepEqual(await root.locator('[data-nsp-channel-margin]').allTextContents(),margins,'各平台按汇总利润除以汇总 GSV 计算利润率');
 const amounts=platformGsv.map(facts=>facts.length?(facts.reduce((sum,v)=>sum+v,0)/1000000).toLocaleString('zh-CN',{minimumFractionDigits:1,maximumFractionDigits:1})+'万':'—');
 assert.deepEqual(await root.locator('[data-nsp-channel-gsv]').allTextContents(),amounts,'平台 GSV 按筛选后产品汇总');
 const overviewSpacing=await root.evaluate(el=>{
  const charts=[...el.querySelectorAll('.nsp-charts > *')],cards=[...el.querySelectorAll('.newmetric')];
  return charts.every(chart=>chart.getBoundingClientRect().height>=247)
   &&cards.every(card=>{const style=getComputedStyle(card);return parseFloat(style.paddingTop)>=12&&parseFloat(style.paddingBottom)>=12})
   &&[...el.querySelectorAll('[data-nsp-price]')].every(row=>row.getBoundingClientRect().height>=28);
 });
 assert(overviewSpacing,'概览、指标卡与价格行均保留阅读空间');
 const expected=pool.filter(p=>!p.successQuarters.length).map(p=>p.spuId).sort();
 assert.equal(await page.locator('#nsp-details-title').textContent(),'未成功新品明细（'+expected.length+'个）');
 assert.deepEqual(s.visible.map(p=>p.spuId).sort(),expected,'概览保留在池新品，明细仅展示未取得季度成功的产品');
}
