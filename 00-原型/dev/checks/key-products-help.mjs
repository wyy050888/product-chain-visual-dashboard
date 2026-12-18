import assert from 'node:assert/strict';
export async function verifyGradeHelp(page){
 const root=page.locator('#matrix'),help=root.locator('.kpm-distribution h3>[data-kpm-grade-help]'),tip=page.locator('#metric-tooltip');
 assert.equal(await root.locator('.sectionhead h2>.metric-help').count(),0);
 assert.equal(await help.evaluate(node=>node.parentElement.textContent),'产品等级分布');
 const open=async()=>{await help.evaluate(e=>e.scrollIntoView({behavior:'instant',block:'center'}));await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await help.focus();await page.keyboard.press('Enter');await tip.waitFor({state:'visible'})};
 await open();
 assert(await tip.evaluate(e=>e.classList.contains('metric-tooltip-kpm-grade')));
 assert.equal(await tip.locator('h4').innerText(),'规模等级与经营标签');
 const checkTable=async factor=>{
  const [grades,labels]=await tip.locator('tbody').evaluateAll(bodies=>bodies.map(body=>[...body.rows].map(row=>[...row.cells].map(c=>c.textContent))));
  assert.deepEqual(grades,[
   ['＞'+600*factor,'S级'],['＞'+300*factor+' 且 ≤'+600*factor,'A级'],
   ['≥'+60*factor+' 且 ≤'+300*factor,'B级'],['＜'+60*factor,'C级']
  ]);
  assert.deepEqual(labels,[
   ['S级','＞12%','高销高利'],['A级','＜12%','高销低利'],
   ['B级','＞15%','低销高利'],['C级','＜12%','低销低利']
  ]);
 };
 await checkTable(1);
 assert.match(await tip.innerText(),/利润率不满足条件时，保留等级，不显示经营标签/);
 assert.doesNotMatch(await tip.innerText(),/出池|所选期间/);
 await page.keyboard.press('Escape');assert(await tip.isHidden());
 await help.hover();await tip.waitFor({state:'visible'});assert.equal(await tip.locator('tbody tr').count(),8,'分级与经营标签各展示四条规则');await page.mouse.move(0,0);await tip.waitFor({state:'hidden'});
 for(const [width,height] of [[1920,1080],[1440,1080],[390,844],[320,400]]){
  await page.setViewportSize({width,height});await open();
  const b=await tip.boundingBox();assert(b.x>=8&&b.x+b.width<=width-7&&b.y>=8&&b.y+b.height<=height-7,'浮层保持视口内 '+width+'/'+height);
  assert(await tip.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'规则表无横向溢出');
  await page.keyboard.press('Escape');
 }
 await page.setViewportSize({width:1920,height:1080});
 await root.locator('[data-kpm-scope="interest"]').click();
 for(const [mode,label,factor] of [['month','月度门槛',1],['quarter','季度门槛',3],['year','年度门槛',12],['day','月度门槛',1]]){
  await root.locator('[data-time-mode="'+mode+'"]').click();await open();
  assert((await tip.locator('.metric-rule-badge').innerText()).endsWith(label));
  await checkTable(factor);
  if(mode!=='day')await page.keyboard.press('Escape');
 }
 await root.locator('.sectionhead').click({position:{x:5,y:5}});assert(await tip.isHidden(),'点击外部关闭');
 const other=page.locator('#riskrail .card-metric-help').first();await other.evaluate(e=>e.scrollIntoView({behavior:'instant',block:'center'}));await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await other.focus();await tip.waitFor({state:'visible'});assert.equal(await tip.evaluate(e=>e.classList.contains('metric-tooltip-kpm-grade')),false,'共享其他提示不残留分级卡样式');await page.keyboard.press('Escape');
 await root.locator('[data-kpm-scope="all"]').click();
 console.log('通过：SABC规则说明卡、新老品统一分级、周期阈值、键盘与短屏边界');
}
