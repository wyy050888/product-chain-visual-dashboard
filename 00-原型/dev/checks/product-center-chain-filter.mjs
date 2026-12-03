import assert from 'node:assert/strict';
import {setProductCenterRole} from './product-center-role-fixture.mjs';

export async function productCenterChainFilter(page){
 await page.goto(new URL('产品中心.html',page.url()).href);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 const tabs=page.locator('#pp-category-tabs [data-pp-category-tab]');
 const options=()=>tabs.evaluateAll(nodes=>nodes.map(n=>n.dataset.ppCategoryTab));
 const multiple=await options();assert(multiple.includes('all')&&multiple.length>2);
 await setProductCenterRole(page,'owner');
 assert.deepEqual(await options(),['环境']);
 await tabs.click();assert.equal(await tabs.getAttribute('aria-pressed'),'true');
 assert(await page.evaluate(()=>projectPanoramaAudit().scope.every(p=>p.category==='环境')));
 await setProductCenterRole(page,'manager');assert.deepEqual(await options(),multiple);
}
