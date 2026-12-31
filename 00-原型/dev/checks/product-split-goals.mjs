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
 const checkSa=async targets=>{
  const counts=await dept.locator('.pc-dash-structure tbody tr').evaluateAll(rows=>[1,2,3].map(i=>
   rows.slice(0,2).reduce((sum,row)=>sum+parseInt(row.cells[i].textContent),0)));
  const rates=counts.map((n,i)=>(100*n/targets[i]).toFixed(1)+'%');
  const row=dept.locator('tr[data-pc-metric=saRate]');
  assert.deepEqual((await row.locator('td').allTextContents()).slice(1,5),[...rates,'100%']);
  const foot=dept.locator('.pc-dash-foot[data-pc-metric=sa]'),gap=counts[2]-targets[2];
  assert.equal(await foot.locator('b').textContent(),counts[2]+'个');
  assert.deepEqual(await foot.locator('small').allTextContents(),['目标 '+targets[2]+'个','差额 '+(gap>0?'+':'')+gap+'个']);
 };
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
 assert.deepEqual(await sales(dept,'sales'),['目标 10,800万','目标 7,200万']);
 assert.deepEqual(await sales(dept,'margin'),['目标 16%','目标 13.5%']);
 await checkSa([8,4,12]);
 assert.deepEqual(await dept.locator('.pc-dash-structure em').allTextContents(),['3','1','5','3','6','6','5','3','19','13']);
 assert.deepEqual(await dept.locator('.pc-dash-structure thead tr:last-child th').allTextContents(),['自研','自选','合计','目标','差额','合计','目标','差额']);
 assert.deepEqual(await reports(dept),['自研目标 16份','自选目标 0份','自研目标 20份','自选目标 8份','自研目标 24份','自选目标 12份']);
 for(const width of [1920,1366,1280,390]){
  await page.setViewportSize({width,height:950});
  const overflow=await dept.locator('.pc-dash-core section,.pc-dash-table td,.pc-dash-support section,.pc-dash-split').evaluateAll(nodes=>
   nodes.filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>[el.className,el.scrollWidth,el.clientWidth]));
  assert.deepEqual(overflow,[],'目标显示宽度 '+width+' '+JSON.stringify(overflow));
 }
 await page.setViewportSize({width:1920,height:1080});
 await mode('year');
 await checkSa([32,16,48]);
 assert.deepEqual((await reports(dept)).slice(0,2),['自研目标 48份','自选目标 0份']);
 await mode('quarter');await chain('环境');
 for(const card of [dept,person]){
  assert.deepEqual(await sales(card,'sales'),['目标 2,700万','目标 1,800万']);
  assert.deepEqual(await sales(card,'margin'),['目标 17%','目标 14.5%']);
  assert.deepEqual(await goals(card,'listed'),['18','36']);
  assert.deepEqual(await card.locator('tr[data-pc-metric=saRate] td:not(:first-child)').allTextContents(),Array(5).fill('—'));
  const levels=await card.locator('.pc-dash-structure tbody .pc-dash-actual:not(.pc-dash-divider)').allTextContents();
  assert.deepEqual(await card.locator('.pc-dash-structure .pc-dash-divider+.pc-dash-goal,.pc-dash-structure .pc-dash-gap').allTextContents(),Array(10).fill('—'));
  assert.deepEqual(await card.locator('.pc-dash-foot[data-pc-metric=sa] small').allTextContents(),['S级 '+levels[0]+'个','A级 '+levels[1]+'个']);
  assert.equal(await card.locator('.pc-dash-structure em').count(),0);
  assert.deepEqual((await reports(card)).slice(0,2),['自研目标 4份','自选目标 0份']);
 }
 await mode('month');
 assert.deepEqual(await goals(dept,'listed'),['6','12']);
 assert.deepEqual(await sales(dept,'sales'),[]);
 assert.deepEqual((await reports(dept)).slice(0,2),['自研目标 1份','自选目标 0份']);
}
