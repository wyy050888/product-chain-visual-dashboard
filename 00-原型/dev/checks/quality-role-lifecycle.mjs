import assert from 'node:assert/strict';

async function checkSingleChainTab(life){
 const chainTab=life.locator('#lt-chain-tabs button:visible');
 await chainTab.first().waitFor({state:'visible'});
 assert.deepEqual(await chainTab.allTextContents(),['环境']);
 assert(await chainTab.evaluate(button=>{
  const style=getComputedStyle(button);
  return ['borderTopLeftRadius','borderTopRightRadius','borderBottomLeftRadius','borderBottomRightRadius'].every(key=>parseFloat(style[key])>0)
   &&button.getBoundingClientRect().left>=button.parentElement.getBoundingClientRect().left&&parseFloat(style.marginLeft)===0;
 }),'唯一可见链群应显示完整的圆角边框');
}

export async function qualityLifecycleTabs(page){
 await page.goto(new URL('品质中心.html',page.url()).href);
 for(const role of ['pqm','pqe']){
  await page.locator('[data-qc-board-switch]').click();
  await page.locator('[data-qc-board="'+role+'"]').click();
  await checkSingleChainTab(page.locator('#quality-department #lifecycle'));
 }
}

export async function checkQualityRoleLifecycle(page){
 const life=page.locator('#quality-department #lifecycle');
 await checkSingleChainTab(life);
 const cards=life.locator('#lifecards [data-life]:visible');
 assert.equal(await cards.count(),8);
 for(let stage=0;stage<8;stage++){
  await life.locator('[data-life="'+stage+'"] h3').click();
  const chains=life.locator('#lifetable [data-pc-life-chain]');
  assert.deepEqual(await chains.allTextContents(),['环境']);
  if(await chains.getAttribute('aria-expanded')!=='true')await chains.click();
  const brands=life.locator('[data-pc-life-brand-row]');
  assert(await brands.count()>0);
  assert(await brands.evaluateAll(rows=>rows.every(row=>row.dataset.chain==='2')));
  if(stage===5){
   const completes=brands.locator('[data-life-brand][data-life-completed="year"]');
   const target=completes.filter({hasText:/[1-9]/}).first(),button=await target.count()?target:completes.first();
   const brand=await button.getAttribute('data-life-brand');
   await button.click();
   assert(await page.locator('#qc-life-results').isVisible());
   for(const row of await page.locator('#qc-life-results tbody tr').all()){
    const cells=await row.locator('td').allTextContents();
    if(cells.length===5)assert.deepEqual(cells.slice(2,4),['环境',brand]);
   }
   await page.locator('#close').click();
  }
 }
}
