import assert from 'node:assert/strict';

export async function targetCellEditing(page){
 await page.clock.setFixedTime(new Date('2026-12-29T04:00:00Z'));
 await page.goto(new URL('index.html#system-product-business',page.url()).href);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 const test=async(selector,unit)=>{
  const field=page.locator(selector).first();
  await field.waitFor({state:'visible',timeout:8000});
  const cell=field.locator('..'),text=cell.locator('.pt-sales-reading'),suffix=cell.locator('.pt-sales-unit');
  const initial=await field.inputValue();
  assert.equal(await text.innerText(),initial?initial+unit:'未设置',selector);
  assert(await suffix.isHidden());
  await field.click();
  assert.equal(await suffix.innerText(),unit,selector);
  assert(await text.isHidden());
  assert(await field.evaluate(el=>{
   const box=el.getBoundingClientRect(),unit=el.parentElement.querySelector('.pt-sales-unit').getBoundingClientRect();
   return unit.width>0&&unit.right<=box.right+1&&parseFloat(getComputedStyle(el).paddingRight)>=unit.width;
  }),selector+' 单位在框内');
  await field.fill(initial==='2'?'3':'2');
  await field.press('Escape');
  assert.equal(await field.inputValue(),initial,selector);
  assert(await text.isVisible());
  assert(await suffix.isHidden());
 };
 for(const [route,selector,unit] of [
  ['product-business','#pt-business-table [data-field="efficiency"]','w'],
  ['product-business','#pt-business-table [data-field="price"]','元'],
  ['product-people','#pt-people-table [data-pt-row]','份'],
  ['product-market','#pt-market-table [data-rank]','名'],
  ['research-targets','#rd-goals [data-goal-key="saving"] input','w'],
  ['research-grants','#rd-goals input','件'],
  ['supplier-targets','#st-table [data-st-value]','家'],
  ['selection-targets','#selection-target-page tbody input','个'],
  ['fee-targets','#fee-target-page tbody input','%'],
  ['turnover-targets','#turnover-target-page tbody input','次']
 ]){
  await page.evaluate(id=>location.hash='#system-'+id,route);
  await test(selector,unit);
 }
 await page.evaluate(()=>location.hash='#system-business-rules');
 await page.locator('[data-brc-new-tab="structure-plan"]').click();
 await test('#structure-goals input','个');
 await page.locator('[data-brc-new-tab="new-sales-goals"]').click();
 await test('#new-sales-goals [data-key="margin"]','%');
 await page.locator('[data-brc-new-tab="success"]').click();
 // 规则表单始终显示原生输入框，条件行也要能直接点击数值。
 const checkField=async(field,unit)=>{
  assert(await field.evaluate(el=>!el.closest('.pt-sales-cell')&&getComputedStyle(el).opacity==='1'&&el.getBoundingClientRect().width>=60));
  assert.equal(await field.locator('..').locator('.brc-unit').innerText(),unit);
  await field.click();
  assert(await field.evaluate(el=>el===document.activeElement));
 };
 await checkField(page.locator('[data-brcs-target]'),'%');
 await page.locator('[data-brc-new-tab="identify"]').click();
 await checkField(page.locator('[data-brc-field="new.exitDays"]'),'天');
 await page.locator('[data-brc-tab="products"]').click();
 const limits=page.locator('.brc-condition-value input[data-brc-bound]:visible');
 assert.equal(await limits.count(),8);
 for(const field of await limits.all())await checkField(field,'%');
 const green=page.locator('[data-brc-field="lights.return.green"]');
 await green.click();
 await page.keyboard.press('ControlOrMeta+A');
 await page.keyboard.type('0.8');
 await page.locator('[data-brc-save]').click();
 await page.waitForFunction(()=>document.querySelector('[data-brc-save]')?.disabled);
 assert.equal(await green.inputValue(),'0.8');
 assert.equal(await page.locator('[data-brc-field="lights.return"]').inputValue(),'0.8');
}
