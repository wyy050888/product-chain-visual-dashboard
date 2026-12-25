import assert from 'node:assert/strict';

export async function operationsSwitch(page){
 const entry=new URL('采购部.html',page.url());
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 async function switchBoard(label){
  await page.locator('#chain-menu-trigger').hover();
  await page.locator('#chain-menu button').getByText(label,{exact:true}).click();
 }
 async function checkSharedSections(){
  for(const id of ['new','projects','lifecycle','matrix']){
   const section=page.locator('#pb-'+id+' .pb-content > #'+id);
   await section.waitFor({state:'visible'});
   assert(await section.locator('tbody tr').count()>0,id+' 应有明细内容');
   assert(await section.locator('button[aria-pressed]').count()>0,id+' 应有筛选控件');
  }
 }
 await page.goto(entry.href);
 await checkSharedSections();
 await switchBoard('供应链中心');
 await page.locator('[data-ps-dept="management"]').click();
 const stagnant=page.locator('#ps-stagnant-panel');
 await stagnant.locator('tbody tr').first().waitFor({state:'visible'});
 assert.match(await stagnant.locator('#ps-stagnant-help').getAttribute('data-metric-rule'),/库龄≥91天/);
 const checkAgeBands=async root=>{
  const labels=await root.locator('tbody td:nth-child(5) strong').allTextContents();
  assert(labels.length&&labels.every(label=>['91–120天','121–150天','151–360天','361天及以上'].includes(label.replace(/\s/g,''))),JSON.stringify(labels));
 };
 await checkAgeBands(stagnant);
 await stagnant.locator('[data-ps-stagnant-all]').click();
 await checkAgeBands(page.locator('#ps-stagnant-list'));
 await page.keyboard.press('Escape');
 for(const department of ['management','fulfillment','management','fulfillment']){
  await page.locator('[data-ps-dept="'+department+'"]').click();
  const panel=page.locator('#ps-personnel-panel');
  if(department==='management'){
   const metrics=page.locator('[data-ps-department-management-tab="metrics"]');
   if(await metrics.isVisible())await metrics.click();
   await panel.locator('button[data-rp-sort]:visible').first().click();
   continue;
  }
  const sort=panel.locator('button[data-rp-sort][aria-label^="采购单数"]:visible').first();
  const before=await sort.getAttribute('aria-label');
  await sort.click();
  assert.notEqual(await sort.getAttribute('aria-label'),before);
  await sort.click();
  assert.equal(await sort.getAttribute('aria-label'),before);
 }
 await switchBoard('采购部');
 await checkSharedSections();
 await page.goto(new URL('index.html',entry).href);
 await page.goto(entry.href+'#plan-shipping');
 await page.locator('#plan-shipping').waitFor({state:'visible'});
 await switchBoard('采购部');
 await checkSharedSections();
 assert.deepEqual(errors,[]);
}
