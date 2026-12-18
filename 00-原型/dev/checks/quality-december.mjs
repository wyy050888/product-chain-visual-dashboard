import assert from 'node:assert/strict';

export async function qualityDecember(page){
 await page.clock.setFixedTime(new Date('2026-12-04T04:00:00Z'));
 await page.goto(new URL('品质中心.html#qc-board-lab',page.url()).href);
 const lab=page.locator('#qc-board-lab');
 const statusHeaders={
  competitors:['竞品是否留样','测试状态'],
  samples:['测试结果','产品测试状态','竞品测试状态','对比结果'],
  orders:['测试结论','改善效果确认'],
  faults:['NGOK异常','改善效果确认']
 };
 for(const [key,statuses] of Object.entries(statusHeaders)){
  const section=lab.locator('#qc-lab-'+key);
  await section.locator('[data-period-month-value]').selectOption('12');
  assert.equal(await section.locator('[data-period-start]').getAttribute('data-period-start'),'2026-12-01');
  const chartCounts=await section.locator('.qc-cost-summary dd').allTextContents();
  assert(chartCounts.some(value=>parseFloat(value)>0),`${key} 十二月应有统计`);
  const table=section.locator('[data-lb-results] table');
  const rows=await table.locator('tbody').textContent();
  assert.match(rows,key==='orders'?/12月|26\/12\//:/26\/12\//);
  const headers=await table.locator('thead th').allTextContents();
  for(const header of statuses){
   const column=headers.indexOf(header)+1;
   assert(column>0,header);
   const cells=table.locator(`tbody td:nth-child(${column})`);
   const values=(await cells.allTextContents()).map(value=>value.trim()).filter(value=>value&&!['-','--','—'].includes(value));
   if(header==='测试状态')assert(values.includes('未完成'));
   assert.deepEqual(await cells.locator('.tag').allTextContents(),values,header);
  }
 }

 await page.locator('[data-qc-board-switch]').click();
 await page.locator('[data-qc-board="director"]').click();
 const director=page.locator('#qc-board-director');
 const staff=director.locator('#qc-management');
 await staff.locator('[data-qc-people-view="metrics"]').click();
 await staff.locator('[data-qc-period-mode="month"]').click();
 await staff.locator('[data-qc-period-value]').selectOption('12');
 for(const [role,select] of [
  ['pqm','[data-qc-ledger-person]'],['pqe','[data-qc-minutes-person] b'],['lab','.qc-metric-progress'],['sqe','tbody td'],['system','tbody td']
 ]){
  await staff.locator(`[data-qc-metric="${role}"]`).click();
  const metrics=staff.locator('#qc-metric-'+role);
  assert.match(await metrics.getAttribute('data-period'),/2026-12-01/);
  const values=await metrics.locator(select).allTextContents();
  assert(values.some(value=>/^\s*[1-9]\d*/.test(value)),`${role} 十二月应有业务指标`);
  if(role==='sqe')assert.match(await metrics.locator('.qc-sqe-summary').textContent(),/[1-9]\d*\s*家/);
 }

 const corrections=director.locator('#qc-cost-benefit');
 await corrections.locator('[data-qc-cost-mode="month"]').click();
 await corrections.locator('[data-qc-cost-value]').selectOption('12');
 const decemberCount=Number(await corrections.locator('[data-qc-cost-status=""] span').innerText());
 assert(decemberCount>0,'12 月有可核算的整改项目');
 assert.equal(await corrections.locator('.qc-cost-list-heading h3').innerText(),`整改收益明细（${decemberCount}个）`);
 assert(await corrections.locator('.qc-cost-table tbody [data-qc-product]').count()>0);
}
