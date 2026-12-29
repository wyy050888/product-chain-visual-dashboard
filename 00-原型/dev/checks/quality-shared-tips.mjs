import assert from 'node:assert/strict';

export async function qualitySharedTips(page){
 await page.clock.setFixedTime(new Date('2026-12-29T04:00:00Z'));
 const source=new URL('品质中心.html',page.url()).href;
 const tip=page.locator('#metric-tooltip');
 const read=async loc=>{
  await page.mouse.move(0,0);
  await loc.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await loc.hover();
  await tip.waitFor({state:'visible'});
  const result=await tip.innerText();
  await page.keyboard.press('Escape');
  return result;
 };
 const names=['新品销售成功率','新品上线及时率','新品退货目标达成率','新品规模达成率'];
 const selector=title=>title===names[0]?'[data-nsp-assessment-help]':'[data-nsp-kpi="'+title+'"]';
 const refs={};
 await page.locator('a[href="#new"]').click();
 for(const mode of ['quarter','month','year']){
  await page.locator('#time-new [data-time-mode="'+mode+'"]').click();
  refs[mode]={};
  for(const title of names){
   const help=page.locator('#new '+selector(title)).first();
   refs[mode][title]=await read(help);
  }
  assert.match(refs[mode][names[1]],/完成日 ≤ 计划日 \+ \d+ 天/);
 }
 await page.goto(source);
 await page.locator('.jumpnav a[href="#qc-management"]').click();
 await page.locator('[data-qc-people-view="metrics"]').click();
 const all=page.locator('#qc-department-summary'),pqm=page.locator('#qc-role-pqm-summary');
 for(const mode of ['quarter','month','year']){
  await page.locator('[data-qc-period-mode="'+mode+'"]').click();
  for(const panel of [all,pqm]){
   assert.equal(await panel.locator('.overview .qc-focus-title .metric-help').count(),0);
   for(const title of names){
    if(title===names[3]&&(mode==='month'||panel===pqm))continue;
    assert.equal(await read(panel.locator(selector(title))),refs[mode][title],mode+' '+title);
   }
  }
  assert.equal(await pqm.locator('.rates h5 .metric-help').count(),4);
  assert.equal(await all.locator('.rates h5 .metric-help').count(),3);
  if(mode==='month'){
   assert.deepEqual(await pqm.locator('.periodTag').allTextContents(),['Q4','Q4','12月','Q4']);
   assert.equal(await all.locator('.overview .qc-focus-title small').last().innerText(),'Q4');
  }
  for(const width of [1372,1440,1920]){
   await page.setViewportSize({width,height:1080});
   const issues=await page.locator('.qc-focus :is(h5,.split,.qnote,.supportValues,td,th):visible').evaluateAll(nodes=>
    nodes.filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.innerText));
   assert.deepEqual(issues,[],mode+' '+width+' 指标溢出 '+issues.join('、'));
  }
 }
 await page.locator('[data-qc-metric="pqm"]').click();
 const person=page.locator('[data-qc-role-person]:visible .qc-person-groups:visible').first();
 for(const title of names.slice(0,3))assert.equal(await read(person.locator(selector(title))),refs.year[title]);
 await page.goto(new URL('产品中心.html',page.url()).href);
 await page.locator('a[href="#dp-management"]').click();
 for(const title of names.slice(1)){
  const help=page.locator('#pc-people-metrics '+selector(title)).first();
  const mode=await help.evaluate(n=>n.closest('[data-period-mode]').dataset.periodMode);
  assert.equal(await read(help),refs[mode][title],title);
 }
}
