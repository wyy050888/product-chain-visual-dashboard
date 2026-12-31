import assert from 'node:assert/strict';

export async function qualitySharedTips(page){
 await page.clock.setFixedTime(new Date('2026-12-29T04:00:00Z'));
 const source=new URL('品质中心.html',page.url()).href;
 const tip=page.locator('#metric-tooltip');
 const read=async (loc,verify)=>{
  await page.mouse.move(0,0);
  await loc.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await loc.hover();
  await tip.waitFor({state:'visible'});
  const result=await tip.innerText();
  if(verify)await verify();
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
  assert.equal(await page.locator('#newtop [data-nsp-operating="scale"] .metric-help').count(),0);
  for(const title of names.slice(0,3)){
   const help=page.locator('#new '+selector(title)).first();
   refs[mode][title]=await read(help);
  }
  assert.match(refs[mode][names[1]],/完成日 ≤ 计划日 \+ \d+ 天/);
  const period=mode==='year'?'本年':'本季';
  assert.ok(refs[mode][names[2]].includes(period+'末在池新品，按产品简称去重。'));
  assert.ok(refs[mode][names[2]].includes('按'+period+' GSV，先取全平台合计最高的 SPU'));
 }
 await page.goto(source);
 await page.locator('.jumpnav a[href="#qc-management"]').click();
 await page.locator('[data-qc-people-view="metrics"]').click();
 const all=page.locator('#qc-department-summary'),pqm=page.locator('#qc-role-pqm-summary');
 const qualityTitle='新品品质成功率';
 const readQuality=panel=>read(panel.locator(selector(qualityTitle)),async ()=>{
  assert.equal(await tip.locator('h4').innerText(),qualityTitle);
  assert.equal(await tip.locator('.nsp-tip-formula').innerText(),'达标新品数 ÷ 应复盘新品数 × 100%');
  assert.deepEqual(await tip.locator('.nsp-tip-definitions dt').allTextContents(),['应复盘新品数','首批总退货率','达标新品数']);
  assert.equal(await tip.locator('ol').count(),0);
  assert.ok(await tip.locator('.nsp-tip-definitions dd').evaluateAll(nodes=>nodes.every(n=>n.offsetHeight<=parseFloat(getComputedStyle(n).lineHeight)+1)),'新品品质成功率的说明应各占一行');
 });
 const topTitle='销售量Top50 老品退货率目标达成率';
 const readTop=async panel=>{
  assert.equal(await panel.locator('.oldbody .metric-help').count(),1);
  return read(panel.locator('.lead h5 '+selector(topTitle)),async ()=>{
   assert.equal(await tip.locator('h4').innerText(),topTitle);
   assert.equal(await tip.locator('.nsp-tip-formula').innerText(),'达标 SPU 数 ÷ 入选 SPU 数 × 100%');
   assert.deepEqual(await tip.locator('.nsp-tip-definitions dt').allTextContents(),['入选老品','统计范围','等级判定','分级达成率','达标条件']);
   const definitions=await tip.locator('.nsp-tip-definitions dd').allTextContents();
   assert.match(definitions[0],/非新品.*去退后销量.*50/);
   assert.match(definitions[2],/月、季、年首日.*统计截止日.*累计 GSV/);
   assert.equal(await tip.locator('ol').count(),0);
   assert.ok(await tip.locator('.nsp-tip-definitions dd').evaluateAll(nodes=>nodes.every(n=>n.offsetHeight<=parseFloat(getComputedStyle(n).lineHeight)+1)),'老品 Top50 的说明应各占一行');
  });
 };
 for(const mode of ['quarter','month','year']){
  await page.locator('[data-qc-period-mode="'+mode+'"]').click();
  refs[mode][topTitle]=await readTop(page.locator('#qc-role-pqe-summary'));
  refs[mode][qualityTitle]=await readQuality(pqm);
  for(const panel of [all,pqm]){
   assert.equal(await panel.locator('.overview .qc-focus-title .metric-help').count(),0);
   const tags=mode==='month'?(panel===all?['12月','Q4']:['12月']):Array(2).fill(mode==='quarter'?'Q4':'26年');
   assert.deepEqual(await panel.locator('.overview .qc-focus-title > small').allTextContents(),tags);
   for(const title of names){
    if(title===names[3]){
     if(mode!=='month'&&panel===all){
      refs[mode][title]=await read(panel.locator(selector(title)));
      assert.match(refs[mode][title],/新品 GSV × 实际利润率.*目标利润率/);
     }
     continue;
    }
    assert.equal(await read(panel.locator(selector(title))),refs[mode][title],mode+' '+title);
   }
  }
  assert.equal(await pqm.locator('.rates h5 .metric-help').count(),4);
  assert.equal(await all.locator('.rates h5 .metric-help').count(),3);
  if(mode==='month'){
   assert.deepEqual(await pqm.locator('.periodTag').allTextContents(),['Q4','Q4','12月','Q4']);
  }
  for(const width of [1372,1440,1920]){
   await page.setViewportSize({width,height:1080});
   for(const panel of [all,pqm]){
    const headings=await panel.locator('.deck h5').evaluateAll(nodes=>nodes.map(n=>
     [getComputedStyle(n).fontSize,getComputedStyle(n).fontWeight,Math.round(n.getBoundingClientRect().top)]));
    const expectedSize=mode==='month'&&panel===pqm&&width<=1650?'13px':'14px';
    assert.ok(headings.length>0&&headings.every(([size,weight,top])=>size===expectedSize&&weight==='600'&&top===headings[0][2]),JSON.stringify(headings));
   }
   const vendors=await all.locator('.vendor h5').evaluateAll(nodes=>nodes.map(n=>[
    getComputedStyle(n).fontSize,getComputedStyle(n).fontWeight,n.querySelector('path').getAttribute('d')]));
   assert.deepEqual(vendors.map(v=>v.slice(0,2)),[['14px','600'],['14px','600']]);
   assert.notEqual(vendors[0][2],vendors[1][2]);
   const centers=await all.locator('.fixTop>div:first-child>label,.vendor h5').evaluateAll(nodes=>nodes.map(node=>{
    const rect=node.getBoundingClientRect();
    return rect.top+rect.height/2;
   }));
   assert.equal(centers.length,3);
   assert.ok(Math.max(...centers)-Math.min(...centers)<1,mode+' '+width+' 验厂与整改标题未对齐 '+centers);
   const helpArrows=await page.locator('.qc-focus .fix .metric-help:visible').evaluateAll(nodes=>
    nodes.filter(n=>getComputedStyle(n,'::after').content.includes('>')).map(n=>n.outerHTML));
   assert.deepEqual(helpArrows,[]);
   const drill=pqm.locator('.fixTop [data-qc-ledger-cycle]');
   assert.ok(await drill.evaluate(n=>getComputedStyle(n,'::after').content.includes('>')));
   const sizes=await drill.evaluate(n=>[n.closest('strong'),n.querySelector('[data-drill-value]')].map(el=>getComputedStyle(el).fontSize));
   assert.equal(sizes[0],sizes[1]);
   const rowStyle=cell=>cell.evaluate(n=>[getComputedStyle(n).fontSize,getComputedStyle(n).fontWeight]);
   assert.deepEqual(await rowStyle(all.locator('.suppliers tbody td').first()),await rowStyle(all.locator('.fix tbody td').first()));
   const issues=await page.locator('.qc-focus :is(h5,.split,.qnote,.supportValues,td,th):visible').evaluateAll(nodes=>
    nodes.filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.innerText));
   assert.deepEqual(issues,[],mode+' '+width+' 指标溢出 '+issues.join('、'));
  }
 }
 await page.locator('[data-qc-metric="pqm"]').click();
 const person=page.locator('[data-qc-role-person]:visible .qc-person-groups:visible').first();
 assert.equal(await readQuality(person),refs.year[qualityTitle]);
 for(const title of names.slice(0,3))assert.equal(await read(person.locator(selector(title))),refs.year[title]);
 await page.locator('[data-qc-metric="pqe"]').click();
 for(const card of await page.locator('#qc-metric-pqe .qc-person-groups:visible').all()){
  assert.equal(await readTop(card),refs.year[topTitle]);
 }
 await page.locator('[data-qc-metric="lab"]').click();
 const help=page.locator('#qc-role-lab-summary').getByRole('button',{name:'查看新品测试指标口径',exact:true});
 await help.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 await help.hover();
 await tip.waitFor({state:'visible'});
 const tasks=tip.locator('.ip-overview-rule-steps p').first();
 assert.ok(await tasks.evaluate(p=>p.offsetHeight===p.innerText.split('\n').length*parseFloat(getComputedStyle(p).lineHeight)),
  '新品测试的总任务数、已测试数各占一行');
 await page.keyboard.press('Escape');
 await page.goto(new URL('产品中心.html',page.url()).href);
 await page.locator('a[href="#dp-management"]').click();
 for(const title of names.slice(1)){
  const help=page.locator('#pc-people-metrics '+selector(title)).first();
  const mode=await help.evaluate(n=>n.closest('[data-period-mode]').dataset.periodMode);
  assert.equal(await read(help),refs[mode][title],title);
 }
}
