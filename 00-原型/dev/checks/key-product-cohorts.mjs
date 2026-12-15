import assert from 'node:assert/strict';
import {businessRuleContext} from './business-rules-context.mjs';

export async function keyProductCohorts(page){
 const ctx=businessRuleContext({window:{}});
 await page.clock.setFixedTime(new Date('2026-11-12T04:00:00Z'));
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('a[href="#matrix"]').click();
 const root=page.locator('#matrix'),snap=()=>page.evaluate(()=>dashboardKeyProductsSnapshot());
 const {rows:newProducts}=await page.evaluate(()=>dashboardNewProductsSnapshot());
 const exited=newProducts.find(p=>!p.inNewPool);
 assert(exited&&newProducts.some(p=>p.inNewPool),'样例同时有在池和已出池新品');
 const initial=await snap();
 assert.equal(initial.change,'all');
 assert.equal(initial.visible.length,initial.rows.length);
 for(const type of ['新品','老品','all']){
  await root.locator('[data-kpm-scope-filter="productType"][data-kpm-scope-value="'+type+'"]').click();
  const {base,visible,size,structure}=await snap();
  const expected=initial.visible.filter(p=>type==='all'||p.productType===type);
  assert.deepEqual(visible.map(p=>p.spuId),expected.map(p=>p.spuId));
  assert.equal(base.length,structure.reduce((sum,row)=>sum+row.count,0));
  assert.equal(Number(await root.locator('[data-kpm-stat-total=spu]').innerText()),base.length);
  assert.equal(await root.locator('#matrixtable .new-product-badge').count(),expected.slice(0,size).filter(p=>p.productType==='新品').length);
 }
 await root.locator('[data-kpm-expand]').click();
 const zoom=()=>page.evaluate(()=>dashboardKeyProductZoomSnapshot());
 for(const type of ['新品','老品']){
  await root.locator('[data-kpm-zoom-scope-filter="productType"][data-kpm-scope-value="'+type+'"]').click();
  assert.deepEqual((await zoom()).rows.map(p=>p.spuId),initial.base.filter(p=>p.productType===type).map(p=>p.spuId));
  assert.equal((await snap()).filters.productType,'all');
 }
 await root.locator('[data-kpm-zoom-reset]').click();
 assert.equal((await zoom()).rows.length,initial.rows.length);
 await page.keyboard.press('Escape');
 const start=exited.poolExitDate.slice(0,7)+'-01';
 const dayBefore=new Date(Date.parse(exited.poolExitDate)-86400000).toISOString().slice(0,10);
 const verify=async end=>{
  const data=await snap();
  assert.equal(data.range.end,end);
  const newIds=new Set(newProducts.flatMap(p=>p.members.map(m=>m.spuId)));
  for(const row of data.rows){
   assert(row.actualLaunch<=end);
   if(row.productType==='新品')assert(newIds.has(row.spuId));
   assert.equal(row.level, row.assessment.current.sales>0?ctx.brcProductGrade(row.facts.gsvCents/1000000,row.facts.profitRate,data.period.mode):null);
  }
  assert.equal(data.structure.reduce((total,grade)=>total+grade.count,0),data.base.length);
  const bands=await root.locator('[data-kpm-price-band]').evaluateAll(nodes=>nodes.reduce((sum,n)=>sum+Number(n.dataset.priceCount),0));
  assert.equal(bands,data.base.filter(p=>Number.isFinite(p.priceCents)).length);
  const points=await root.locator('#matrixchart [data-kpm-point]').evaluateAll(nodes=>nodes.map(n=>n.dataset.kpmPoint).sort());
  assert.deepEqual(points,data.base.filter(p=>p.assessment.current.sales>0&&Number.isFinite(p.assessment.current.profitRate)).map(p=>p.spuId).sort());
  const detailIds=await root.locator('#matrixtable [data-kpm-detail]').evaluateAll(nodes=>nodes.map(n=>n.dataset.kpmDetail));
  assert.deepEqual(detailIds,data.visible.slice(0,data.size).map(p=>p.spuId));
  return data.rows.find(p=>p.spuId===exited.spuId);
 };
 await verify('2026-11-12');
 for(const end of [dayBefore,exited.poolExitDate]){
  await root.locator('[data-product-date=matrix]').click();
  await page.locator('[data-range-date="'+start+'"]:not(:disabled)').click();
  await page.locator('[data-range-date="'+end+'"]:not(:disabled)').click();
  const row=await verify(end);
  assert.equal(row.productType,end===dayBefore?'新品':'老品');
  const previous=row.assessment.previous;
  assert.equal(previous.level,previous.sales>0?ctx.brcProductGrade(previous.gsvCents/1000000,previous.profitRate,previous.mode):null);
 }
 await root.locator('[data-kpm-scope-filter="productType"][data-kpm-scope-value="新品"]').click();
 const first=(await snap()).visible[0];
 await root.locator('#matrixtable [data-kpm-detail]').first().click();
 const hero=page.locator('.up-detail .up-hero');
 assert.equal(await hero.locator('.new-product-badge').count(),1);
 assert.equal(await hero.locator('[data-up-product-grade]').innerText(),first.level||'—');
}
