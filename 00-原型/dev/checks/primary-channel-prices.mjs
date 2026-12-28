import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {clearKeyProductFilters} from './key-products-default-filters.mjs';

function checkChannelPrices(){
 const read=f=>readFileSync(new URL('../../src/modules/unified-product/'+f+'.js',import.meta.url),'utf8');
 const models=read('01-aggregates');
 const members=['A','B'].map(spuId=>({spuId}));
 const env=vm.createContext({
  upProduct:()=>({guidePriceCents:900}),upIdentity:p=>p,
  upChannels:platforms=>platforms,
  upSummary:(_,start,end,platform)=>({platform,start,end,gsvCents:platform==='抖音'?999:100}),
  upStockSkus:p=>[1,2].map(i=>({skuId:p.spuId+i})),
  productSupplySamples:{A:123,B:456},
  productChannelPriceSamples:{A:{抖音:[{from:'2026-07-01',skus:[[31000,21000],[52000,41000]]}]},B:{抖音:[{from:'2026-01-01',skus:[[28000,15100],[30000,19600]]}]}},
  upSkuOperatingRows(p,start,end,platform){
   assert.equal(start,'2026-01-01');assert.equal(end,'2026-12-25');assert.equal(platform,'抖音');
   return env.upStockSkus(p).map(({skuId})=>({skuId,sales:{A1:2,A2:8,B1:19,B2:7}[skuId]}));
  }
 });
 vm.runInContext(models.slice(models.indexOf('function upMainSalesChannel'),models.indexOf('function upMonthFacts'))+read('01-channel-prices'),env);
 const facts=['抖音','天猫'].map(platform=>({platform,start:'2026-01-01',gsvCents:999}));
 const get=()=>env.upPrimaryPrices(facts,members,'2026-12-25');
 // 最高指导价在 A2，原始销量最高的 B1 必须同时提供两种价格。
 assert.deepEqual({...get()},{channel:'抖音',priceCents:28000,supplySkuId:'B1',supplyCents:15100});
 const single=()=>env.upSpuChannelPrice(members[1],{start:facts[0].start,end:'2026-12-25'},['天猫','抖音']);
 assert.deepEqual({...single()},{primaryChannel:'抖音',guidePriceCents:28000,priceCents:28000});
 assert.equal(env.upChannelPrices(members[0],'抖音','2026-06-30')[1].guide,900);
 assert.equal(env.upChannelPrices(members[0],'抖音','2026-07-01')[1].guide,52000);
 const leading=env.productChannelPriceSamples.B.抖音[0].skus[0];
 leading[0]=null;assert.equal(get().priceCents,null);assert.equal(get().supplyCents,15100);
 assert.equal(single().guidePriceCents,null);
 leading[0]=28000;
 env.productChannelPriceSamples.B.抖音[0].skus[0][1]=null;assert.equal(get().supplyCents,null);
 assert.equal(get().priceCents,28000);
 assert.equal(env.upPrimaryPrices([{platform:'抖音',gsvCents:0},{platform:'天猫',gsvCents:-1}],members,'2026-12-25'),null);
}

export async function primaryChannelPrices(page){
 checkChannelPrices();
 await page.clock.setFixedTime(new Date('2026-11-15T04:00:00Z'));
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.locator('a[href="#new"]').click();
 const fmt=c=>Number.isFinite(c)?(c/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})+'元':'—';
 for(const [mode,label] of [['quarter','季度'],['year','年度']]){
  if(mode==='year')await page.locator('#time-new [data-time-mode="year"]').click();
  await page.getByRole('button',{name:'查看'+label+'考核',exact:true}).click();
  const data=await page.evaluate(()=>dashboardNewProductAssessmentSnapshot());
  assert.equal(data.period.mode,mode);
  const table=page.locator('[data-nsp-assessment-table] tbody tr');
  const rows=await table.evaluateAll(nodes=>nodes.map(tr=>[tr.querySelector('[data-nsp-assess-product]')?.dataset.nspAssessProduct,tr.cells[7].innerText,tr.cells[9].innerText]));
  assert(rows.length);
  for(const [id,guide,supply] of rows){
   const item=data.rows.find(p=>p.spuId===id);
   assert(item);
   const first=item.platformFacts.filter(p=>p.gsvCents>0).sort((a,b)=>b.gsvCents-a.gsvCents)[0];
   if(first)assert.equal(first.start,data.assessment.start);
   assert.equal(item.primarySales?.channel,first?.platform);
   assert.equal(item.priceCents,item.guidePriceCents);
   assert.equal(guide,fmt(item.guidePriceCents));
   assert.equal(supply,fmt(item.primarySales?.supplyCents));
  }
  await page.locator('#close').click();
 }
 await page.locator('a[href="#matrix"]').click();
 await page.locator('#matrix [data-time-mode="year"]').click();
 await clearKeyProductFilters(page);
 const {visible:rows,grade:initialGrade,change}=await page.evaluate(()=>dashboardKeyProductsSnapshot());
 assert.equal(initialGrade,'all');
 assert.equal(change,'all');
 assert(rows.length&&rows.every(r=>r.priceCents===r.guidePriceCents));
 const target=rows[0];
 await page.locator('#matrixtable [data-kpm-detail="'+target.spuId+'"]').click();
 const price=page.locator('.up-detail [data-up-guide-price]');
 assert.equal(await price.innerText(),target.guidePriceCents==null?'—':(target.guidePriceCents/100).toFixed(2));
 await page.locator('#close').click();
 // 当前等级表直接筛选产品明细，核对价格与等级取交集，取消等级后保留价格。
 const selected=rows.find(row=>row.priceCents>0&&['S','A','B','C'].includes(row.level));
 assert(selected,'年度样例需有带指导价的已分级商品');
 const band=page.locator('#matrix [data-kpm-price-host="main"]');
 const amount=String(selected.priceCents/100);
 await band.locator('[data-kpm-price-trigger]').click();
 await band.locator('[data-kpm-price-min]').fill(amount);
 await band.locator('[data-kpm-price-max]').fill(amount);
 await page.keyboard.press('Escape');
 const grade=page.locator('#matrix [data-kpm-summary-select="grade"][value="'+selected.level+'"]');
 const ids=products=>products.map(row=>row.spuId).sort();
 const visible=async()=>ids(await page.evaluate(()=>dashboardKeyProductsSnapshot().visible));
 const samePrice=rows.filter(row=>row.guidePriceCents===selected.priceCents);
 assert.deepEqual(await visible(),ids(samePrice));
 await grade.click();
 assert.equal(await grade.getAttribute('aria-pressed'),'true');
 assert.deepEqual(await visible(),ids(samePrice.filter(row=>row.level===selected.level)));
 await grade.click();
 assert.equal(await grade.getAttribute('aria-pressed'),'false');
 assert.deepEqual(await visible(),ids(samePrice));
 console.log('通过：新品季度和年度考核、价格来源、跨 SPU 的 SKU 选择、产品管理与详情');
}
