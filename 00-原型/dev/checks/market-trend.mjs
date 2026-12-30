import assert from 'node:assert/strict';

export async function marketTrend(page){
 await page.clock.setFixedTime(new Date('2026-12-29T04:00:00Z'));
 await page.setViewportSize({width:1440,height:960});
 await page.reload();
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.locator('a[href="#matrix"]').click();
 const market=page.locator('#matrix .pt-market-summary');
 const cells=market.locator('[data-market-point]'),cards=market.locator('[data-market-card]');
 const tip=market.locator('.kpt-tip'),sales=page.locator('#matrix .kpt-graph');
 const mode=name=>page.locator('#time-matrix [data-time-mode="'+name+'"]').click();
 const appearance=el=>el.evaluate(e=>{
  const {fontSize,padding,boxShadow,borderRadius,width}=getComputedStyle(e);
  return {fontSize,padding,boxShadow,borderRadius,width};
 });
 await sales.locator('[data-kpt-point]').last().hover();
 const ref=await appearance(sales.locator('.kpt-tip'));
 assert.equal(await cards.count(),5);
 await cells.last().hover();
 assert.deepEqual(await appearance(tip),ref);
 assert.match(await tip.innerText(),/2026年10月[\s\S]*18.6%[\s\S]*第 2 名[\s\S]*TOP 3/);
 assert.doesNotMatch(await tip.innerText(),/环比/);
 const rankRow=tip.locator('[data-series^=rank]');
 assert.equal(await tip.locator('div').count(),4);
 assert.equal(await rankRow.locator('b').innerText(),'年度目标 TOP 3');
 assert(await rankRow.evaluate(el=>{
  const [rank,goal]=el.children;
  return rank.getBoundingClientRect().right<goal.getBoundingClientRect().left&&parseFloat(getComputedStyle(rank).fontSize)>parseFloat(getComputedStyle(goal).fontSize);
 }));
 assert.deepEqual((await tip.locator('div b').allTextContents()).slice(-2),['1.9 亿元','64.4 万台']);
 await cells.first().hover();
 assert.equal(await rankRow.locator('b').innerText(),'');
 await cells.last().focus();
 await page.keyboard.press('Escape');
 assert(await tip.isHidden());
 await cards.nth(3).click();
 assert.match(await market.locator('.km-head').innerText(),/苏泊尔 · 洗地机/);
 assert.match(await cells.last().innerText(),/第 6 名/);
 await cells.last().hover();
 assert.equal(await rankRow.locator('span').evaluate(el=>getComputedStyle(el).color),'rgb(232, 46, 73)');
 for(const [key,n,caption] of [['month',12,'10月'],['quarter',8,'Q4'],['year',2,'2026年'],['day',12,'10月']]){
  await mode(key);
  assert.equal(await cells.count(),n);
  assert.equal(await sales.locator('[data-kpt-point]').count(),n);
  assert.equal(await cards.nth(3).getAttribute('aria-pressed'),'true');
  assert((await cells.last().innerText()).includes(caption));
  assert.equal(await market.locator('.pt-market-period').innerText(),'数据更新至 2026 年 10 月');
  await cells.last().focus();
  assert(await tip.isVisible());
  if(n<12)assert.match(await tip.innerText(),/截至 10\/31/);
 }
 await page.evaluate(()=>{
  window.brandShareRankRows=[
   {month:'2026-01',brandSales:10000000,marketSales:100000000,brandUnits:34000},
   {month:'2026-02',brandSales:180000000,marketSales:900000000,brandUnits:59000},
   {month:'2026-03',brandSales:100,marketSales:100,publishedAt:'2027-01-01'}
  ].flatMap(r=>[{...r,brand:'创维',category:'电风扇'},{...r,brand:'其他品牌',category:'电风扇',brandSales:r.marketSales-r.brandSales}]);
 });
 await mode('quarter');
 await cards.first().click();
 await cells.last().hover();
 assert.match(await tip.innerText(),/截至 02\/28[\s\S]*19.0%[\s\S]*第 2 名/);
 assert.deepEqual((await tip.locator('div b').allTextContents()).slice(-2),['1.9 亿元','9.3 万台']);
 await mode('year');
 await cells.last().hover();
 assert.deepEqual((await tip.locator('div b').allTextContents()).slice(-2),['1.9 亿元','9.3 万台']);
 await page.evaluate(()=>{window.brandShareRankRows=[{brand:'创维',category:'电风扇',year:2026,mode:'month',value:1,rank:3}]});
 await mode('month');
 assert.match(await market.locator('.km-empty').innerText(),/暂无市占率数据/);
 assert.match(await cells.last().innerText(),/第 3 名/);
 await cells.last().hover();
 assert.deepEqual((await tip.locator('div b').allTextContents()).slice(-2),['—','—']);
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>{delete window.brandShareRankRows});
 await mode('day');
 await cells.last().focus();
 await page.waitForFunction(()=>{
  const view=document.querySelector('#matrix .km-scroll').getBoundingClientRect();
  const tip=document.querySelector('#matrix .km-scroll .kpt-tip').getBoundingClientRect();
  return tip.width>0&&tip.left>=view.left-1&&tip.right<=view.right+1;
 });
 assert(await market.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 // 公共产品管理在各中心的全链视图复用同一套排名和趋势，受限岗位不展示公司级目标。
 await page.setViewportSize({width:1440,height:960});
 for(const entry of ['产品中心','研发中心','品质中心']){
  await page.goto(new URL(entry+'.html',page.url()).href);
  await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
  await market.waitFor({state:'visible'});
  assert.equal(await cards.count(),5,entry);
  assert.equal(await cells.count(),12,entry);
  await cells.last().hover();
  assert.match(await tip.innerText(),/2026年10月[\s\S]*18.6%[\s\S]*第 2 名/,entry);
 }
 await page.locator('[data-qc-board-switch]').click();
 await page.locator('[data-qc-board="pqe"]').click();
 await page.locator('#qc-board-pqe').waitFor({state:'visible'});
 assert(await market.isHidden(),'仅授权链群的个人岗位不应看到全公司市占率');
}
