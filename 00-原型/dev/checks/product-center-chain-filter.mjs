import assert from 'node:assert/strict';
import {setProductCenterRole} from './product-center-role-fixture.mjs';

const categories={
 环境:['创维 · 电风扇','创维 · 电暖器'],
 清洁:['苏泊尔 · 吸尘器','苏泊尔 · 洗地机','苏泊尔 · 除螨仪']
};
async function checkMarket(page,chain){
 const cards=await page.locator('#pc-people-metrics article.pc-department-summary,#pc-people-metrics [data-pc-metric-person]').evaluateAll(nodes=>nodes.map(card=>({
  person:card.dataset.pcMetricPerson,
  chains:[...card.querySelectorAll('.pc-metric-chains span')].map(el=>el.textContent),
  sections:card.querySelectorAll('.pt-market-summary').length,
  labels:[...card.querySelectorAll('.pt-market-summary dt')].map(el=>el.textContent),
  widths:[...card.querySelectorAll('.pt-market-summary dl>div')].map(el=>el.getBoundingClientRect().width)
 })));
 assert(cards.length>1);
 for(const {person,chains,sections,labels,widths} of cards){
  const scope=person?chains:chain?[chain]:Object.keys(categories);
  if(chain&&person)assert.deepEqual(chains,[chain]);
  const expected=Object.entries(categories).flatMap(([name,list])=>scope.includes(name)?list:[]);
  assert.deepEqual(labels,expected,person||chain||'部门汇总');
  assert.equal(sections,expected.length?1:0);
  if(widths.length)assert(Math.max(...widths)-Math.min(...widths)<1);
 }
}

export async function productCenterChainFilter(page){
 await page.clock.setFixedTime(new Date('2026-12-29T04:00:00Z'));
 await page.goto(new URL('产品中心.html',page.url()).href);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 const openMetrics=async()=>{
  await page.locator('.jumpnav a[href="#dp-management"]').first().click();
  await page.locator('[data-pc-people-view=metrics]').first().click();
 };
 await openMetrics();
 for(const mode of ['month','quarter','year']){
  await page.locator('[data-pc-people-mode="'+mode+'"]').click();
  for(const chain of ['','环境','清洁','厨电','个护&健康']){
   await page.locator('[data-pc-metric-chain="'+chain+'"]').click();
   await checkMarket(page,chain);
  }
 }
 await page.locator('[data-pc-metric-chain=""]').click();
 const tabs=page.locator('#pp-category-tabs [data-pp-category-tab]');
 const options=()=>tabs.evaluateAll(nodes=>nodes.map(n=>n.dataset.ppCategoryTab));
 const multiple=await options();assert(multiple.includes('all')&&multiple.length>2);
 await setProductCenterRole(page,'owner');
 await openMetrics();
 await checkMarket(page,'环境');
 assert.deepEqual(await options(),['环境']);
 await tabs.click();assert.equal(await tabs.getAttribute('aria-pressed'),'true');
 assert(await page.evaluate(()=>projectPanoramaAudit().scope.every(p=>p.category==='环境')));
 await setProductCenterRole(page,'manager');assert.deepEqual(await options(),multiple);
}
