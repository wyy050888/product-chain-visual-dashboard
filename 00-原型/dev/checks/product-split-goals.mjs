import assert from 'node:assert/strict';

export async function productSplitGoals(page){
 await page.clock.setFixedTime(new Date('2026-12-29T04:00:00Z'));
 await page.goto(new URL('产品中心.html#dp-management',page.url()).href);
 const panel=page.locator('#dp-management'),dept=panel.locator('.pc-department-summary');
 const person=panel.getByRole('article',{name:'张晓阳',exact:true});
 const chain=label=>panel.getByRole('group',{name:'链群筛选'}).getByRole('button',{name:label,exact:true}).click();
 const mode=value=>panel.locator('[data-pc-people-mode="'+value+'"]').click();
 const goals=(card,key)=>card.locator('[data-pc-metric="'+key+'"] .pc-dash-pair em').allTextContents();
 const sales=(card,key)=>card.locator('[data-pc-metric="'+key+'"] .pc-dash-split>span>small').allTextContents();
 const reports=card=>card.locator('.pc-planning-type-goals span').allTextContents();
 await dept.waitFor();
 await page.evaluate(()=>{
  const data={};
  for(const chain of ['环境','清洁','厨电','个护&健康']){
   data[chain+'/自研']=[4,5,6].map(q=>[null,null,null,q,q*3]);
   data[chain+'/自选']=[0,2,3].map(q=>[null,null,null,q,q*5]);
  }
  localStorage.setItem('product-chain-targets-v1/chain-tasks/2026',JSON.stringify(data));
 });
 await page.reload();await dept.waitFor();
 assert.deepEqual(await sales(dept,'sales'),['目标 10800w','目标 7200w']);
 assert.deepEqual(await sales(dept,'margin'),['目标 16.0%','目标 13.5%']);
 assert.deepEqual(await goals(dept,'sa'),['8','4','12']);
 assert.deepEqual(await dept.locator('.pc-dash-structure em').allTextContents(),['3','1','5','3','6','6','5','3','19','13']);
 assert.equal(await dept.locator('.pc-dash-hits em').count(),0);
 assert.deepEqual(await reports(dept),['自研目标 16份','自选目标 0份','自研目标 20份','自选目标 8份','自研目标 24份','自选目标 12份']);
 for(const width of [1920,1366,1280,390]){
  await page.setViewportSize({width,height:950});
  const overflow=await dept.locator('.pc-dash-core section,.pc-dash-breakdown,.pc-dash-support section,.pc-dash-split').evaluateAll(nodes=>
   nodes.filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>[el.className,el.scrollWidth,el.clientWidth]));
  assert.deepEqual(overflow,[],'目标显示宽度 '+width+' '+JSON.stringify(overflow));
 }
 await page.setViewportSize({width:1920,height:1080});
 await mode('year');
 assert.deepEqual(await goals(dept,'sa'),['32','16','48']);
 assert.deepEqual((await reports(dept)).slice(0,2),['自研目标 48份','自选目标 0份']);
 await mode('quarter');await chain('环境');
 for(const card of [dept,person]){
  assert.deepEqual(await sales(card,'sales'),['目标 2700w','目标 1800w']);
  assert.deepEqual(await sales(card,'margin'),['目标 17.0%','目标 14.5%']);
  assert.deepEqual(await goals(card,'listed'),['18','36']);
  assert.deepEqual(await goals(card,'sa'),[]);
  assert.equal(await card.locator('.pc-dash-structure em').count(),0);
  assert.deepEqual((await reports(card)).slice(0,2),['自研目标 4份','自选目标 0份']);
 }
 await mode('month');
 assert.deepEqual(await goals(dept,'listed'),['6','12']);
 assert.deepEqual(await sales(dept,'sales'),[]);
 assert.deepEqual((await reports(dept)).slice(0,2),['自研目标 1份','自选目标 0份']);
}
