import assert from 'node:assert/strict';
import {verifyStockCoverage} from './stock-coverage.mjs';

export async function stockBatchSamples(page){
 verifyStockCoverage();
 // 回拨测试日期前清除本测试上下文中较晚的月末样例。
 await page.evaluate(()=>localStorage.removeItem('dashboard.inventory-snapshots.v1'));
 await page.clock.setFixedTime(new Date('2026-10-27T04:00:00Z'));await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready',null,{timeout:60000});
 const data=await page.evaluate(()=>{
  const inventory=inventoryControlAudit();
  const latest=inventoryStaleAnalysisAudit().snapshots.find(item=>item.date===inventory.snapshot&&item.scope==='five-parts');
  return {inventory,warning:stagnantRankingSnapshot().rows,batches:latest.rows,date:latest.date};
 });
 const samples={'SPU-SOURCE-026':'2026-03-18','SPU-SOURCE-019':'2026-05-12','SPU-SOURCE-027':'2026-04-06','SPU-SOURCE-017':'2026-06-09'};
 for(const [id,date]of Object.entries(samples)){
  const source=data.inventory.records.find(row=>row.spuId===id),stock=data.inventory.stockRecords.find(row=>row.spuId===id);
  assert.equal(source.staleOldestReceivedDate,date);assert.equal(source.staleBatchSampleSource,'冬季批次演示');
  assert(stock.staleOldestSellableUnits>0&&stock.staleOldestSellableUnits<=stock.staleUnits&&stock.staleOldestSellableUnits<=stock.warehouse);
  const days=(Date.parse('2026-10-27')-Date.parse(date))/86400000;assert.equal(stock.staleMaxAgeDays,days);
  const rows=data.warning.filter(row=>row.spuId===id);assert.equal(rows.length,4,'四个SKU均有预警批次');assert(rows.every(row=>row.warningUnits>0));
  const sourceBatches=data.batches.find(row=>row.spuId===id).batches;
  const warning=sourceBatches.filter(batch=>{const age=(Date.parse(data.date)-Date.parse(batch.receivedDate))/86400000;return age>60&&age<=90});
  assert.equal(rows.reduce((sum,r)=>sum+r.warningUnits,0),warning.reduce((sum,b)=>sum+b.units,0));
  assert.equal(rows.reduce((sum,r)=>sum+r.warningValueCents,0),warning.reduce((sum,b)=>sum+b.valueCents,0));
 }
 const card=page.locator('#riskrail [data-rp-board="4"]');
 assert.deepEqual(await card.locator('[data-rp-card-season]').evaluate(node=>[...node.selectedOptions].map(option=>option.value)),['冬季品']);
 assert.equal(await card.locator('[data-rp-field="age"]').count(),0);
 await card.locator('[data-risk]').click();
 assert.equal(await page.locator('.rp-list-table [data-rp-sort="age"]').count(),0);
 await page.locator('#close').click();console.log('通过：冬季SPU批次按件数、金额对平，预警卡片和完整榜单无库龄列');
}
