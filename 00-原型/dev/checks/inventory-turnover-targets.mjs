import assert from 'node:assert/strict';

export async function inventoryTurnoverTargets(page){
 await page.clock.setFixedTime(new Date('2026-12-15T04:00:00Z'));
 await page.reload({waitUntil:'domcontentloaded'});
 const open=()=>page.locator('a[href="#inventory"]').click();
 await open();
 const root=page.locator('#inventory'),card=root.locator('[data-stock-card="turn"]');
 const target=card.locator('[data-ip-turn-target]');
 const mode=value=>root.locator('[data-ip-time-mode="'+value+'"]').click();
 const quarter=n=>root.locator('[data-ip-time-value]').selectOption(String(n));
 const chains=root.locator('[data-ip-chain]');
 assert.equal(await target.textContent(),'2.5 次');
 assert((await chains.count())>1);
 for(const button of await chains.all()){
  await button.click();
  assert.equal(await target.textContent(),'2.5 次');
 }
 await chains.first().click();
 await mode('month');assert.equal(await target.count(),0);
 await mode('year');assert.equal(await target.textContent(),'10 次');
 await mode('quarter');await quarter(4);
 for(const width of [1920,1440,1024,390]){
  await page.setViewportSize({width,height:1080});
  const [turn,stockout]=await root.locator('.stock-period-cards>article').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().width));
  assert(Math.abs(turn-stockout)<1,'周转和断货卡片等宽 '+width);
  assert(await target.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=15),'目标数字放大 '+width);
  assert(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.offsetHeight<=92),'周转卡片尺寸 '+width);
 }
 await page.setViewportSize({width:1920,height:1080});
 await page.locator('#lt-system-nav').click();
 await page.locator('#lt-system .lt-sidebar').getByRole('link',{name:'产品链目标',exact:true}).click();
 await page.getByRole('tab',{name:'库存',exact:true}).click();
 const pane=page.locator('#turnover-target-page');
 await page.locator('#turnover-target-year').selectOption('2026');
 for(const [scope,initial,value] of [['2026-Q4','2.5','3.25'],['2026','10','12'],['2026-Q1','2.5','0'],['2026-Q2','2.5','']]){
  const field=pane.locator('input[name="'+scope+'"]');
  assert.equal(await field.inputValue(),initial);
  await field.fill(value);
  await field.press('Enter');
  assert.equal(await field.locator('..').locator('.pt-sales-reading').innerText(),value?value+'次':'未设置');
  await page.waitForFunction(([scope,value])=>document.querySelector('#turnover-target-page input[name="'+scope+'"]').defaultValue===value,[scope,value]);
 }
 assert.equal(await pane.locator('[data-annual-op]').count(),0);
 await page.getByRole('tab',{name:'库存周转率判灯',exact:true}).click();
 await page.evaluate(()=>location.hash='#system-turnover-targets');
 await pane.waitFor({state:'visible'});
 assert.equal(await page.locator('.lt-sidebar [aria-current=page]').innerText(),'产品链目标');
 assert.equal(await page.locator('.sm-page-tabs:visible [aria-selected=true]').innerText(),'库存');
 assert.equal(await pane.locator('input[name="2026-Q4"]').inputValue(),'3.25');
 await page.goto(new URL('index.html',page.url()).href);
 await open();
 await page.waitForFunction(()=>document.querySelector('#inventory [data-ip-turn-target]')?.textContent==='3.25 次');
 await chains.nth(1).click();assert.equal(await target.textContent(),'3.25 次');
 await quarter(1);assert.equal(await target.textContent(),'0 次');
 await quarter(2);assert.equal(await target.textContent(),'—');
 await quarter(3);assert.equal(await target.textContent(),'2.5 次');
 await mode('year');assert.equal(await target.textContent(),'12 次');
}
