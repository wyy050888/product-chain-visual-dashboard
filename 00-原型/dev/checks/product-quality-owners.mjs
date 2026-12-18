import assert from 'node:assert/strict';

export async function productQualityOwners(page){
 for(const file of ['产品中心.html','品质中心.html']){
  await page.goto(new URL(file,page.url()).href);
  await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
  for(const [selector,field,action] of [['#newtable','日期','[data-nsp-view]'],['#matrixtable','时长','[data-kpm-detail]']]){
   const grid=page.locator(selector).first();
   await grid.locator('tbody tr').first().waitFor({state:'attached'});
   const headers=await grid.locator('th').allTextContents();
   assert(!headers.includes('品质'),file+selector+'隐藏品质列');
   assert(headers.at(-2).endsWith(field));
   assert.equal(headers.at(-1),'操作');
   const valid=await grid.locator('tbody tr').evaluateAll((rows,{count,action})=>rows.length>0&&rows.every(row=>
    row.cells.length===count&&row.cells[count-1].querySelector(action)?.textContent.includes('查看')
   ),{count:headers.length,action});
   assert(valid,file+selector+'明细与表头对齐且末列可查看');
  }
 }
}
