import assert from 'node:assert/strict';
import {verifyResourceReportedMetrics} from './supplier-resource-metrics.mjs';

export async function supplierQuarterNavigation(page){
 verifyResourceReportedMetrics();
 await page.clock.setFixedTime(new Date('2026-10-29T04:00:00Z'));
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.locator('a[href="#suppliers"]').click();
 const root=page.locator('#suppliergrid'),machine=root.locator('[data-summary-tier=machine]');
 const metrics=kind=>root.locator('[data-tier-summary='+kind+'] .scp-total-data').allTextContents();
 const material=await metrics('material'),annual=await metrics('machine');
 assert.equal(annual.length,5);
 assert.equal(await root.locator('.sp-product-grades .scp-partner-group').count(),3);
 assert.equal(await root.locator('.sp-grades [data-partner-grade]').count(),12);
 assert.deepEqual(await root.locator('.scp-project-table th').allTextContents(),['产品名称','采购链主','寻源目标','意向储备','准入储备','确认合作']);
 for(const type of ['自研','自选','all']){
  const tab=root.locator('[data-scp-project-type="'+type+'"]');
  const expected=Number(await tab.locator('b').textContent());
  await tab.click();
  assert.equal(await tab.getAttribute('aria-pressed'),'true');
  const rows=root.locator('.scp-project-table tbody tr');
  assert.equal(await rows.count(),expected);
  if(type!=='all')assert((await rows.allTextContents()).every(text=>text.includes(type)));
 }
 for(const mode of ['quarter','month','year']){
  await machine.locator('[data-supplier-total-mode='+mode+']').click();
  assert.deepEqual(await metrics('material'),material,'一级周期不得改变二级汇总');
  if(mode==='year')assert.deepEqual(await metrics('machine'),annual);
  else{
   await machine.locator('select[data-supplier-total-value]').selectOption('1');
   assert.notDeepEqual(await metrics('machine'),annual);
  }
 }
 await root.locator('[data-partner-scope=total]').first().click();
 assert.equal(await page.locator('#dialogbody tbody tr').count(),parseInt(await root.locator('[data-partner-scope=total] b').first().textContent()));
 await page.keyboard.press('Escape');
 const grade=root.locator('.sp-grades [data-partner-grade]:enabled').first();
 const count=await grade.locator('b').textContent();
 await grade.click();
 const detail=page.locator('#dialogbody .scp-partner-detail');
 assert.equal(await detail.locator('[data-partner-spu]').count(),parseInt(count));
 assert.equal(await detail.locator('thead th').count(),7);
 await detail.locator('[data-partner-level]').selectOption('all');
 await detail.locator('[data-rp-sort="sales"]').click();
 const sales=await detail.locator('tbody tr td:nth-child(3)').allTextContents();
 assert(sales.length>0);
 const units=sales.map(text=>Number(text.replaceAll(',','')));
 assert.deepEqual(units,[...units].sort((a,b)=>b-a));
 await detail.locator('[data-supplier-total-mode=month]').click();
 await detail.locator('[data-supplier-total-value]').selectOption('1');
 assert.deepEqual(await metrics('machine'),annual);
 await page.keyboard.press('Escape');
 for(const key of ['material','machine']){
  await page.locator('[data-tier-link='+key+']').click();
  await page.locator('[data-tier-link='+key+'][aria-current=location]').waitFor();
 }
 for(const width of [1920,1280,1024,760,390]){
  await page.setViewportSize({width,height:1080});
  assert(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'供应商管理不横向溢出 '+width);
 }
}
