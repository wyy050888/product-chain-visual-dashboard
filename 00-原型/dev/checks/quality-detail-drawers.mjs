import assert from 'node:assert/strict';

export async function checkQualityDetails(page,card,expected){
 const drawer=page.locator('#dialogbody .qc-quality-detail');
 const focus=await card.locator('.qc-focus').count()>0;
 const buttons=card.locator('[data-qc-quality-detail]:not([data-type="自选"],[data-type="自研"])');
 assert.equal(await buttons.count(),expected.length);
 for(const [i,[detail,cycle,kind]] of expected.entries()){
  const link=buttons.nth(i);
  const rate=await link.locator('[data-drill-value]').textContent();
  const counts=focus&&detail!=='closure'?(await card.locator('[data-pc-metric="'+detail+'"] .qnote em').innerText()).match(/\d+/g).reverse():await card.locator('.qc-product-counts').nth(i).locator('b').allTextContents();
  if(detail==='closure'){
   const [next]=await Promise.all([page.waitForEvent('popup',{timeout:12000}),link.click()]);
   try{
    const cost=next.locator('#qc-cost-benefit'),heading=cost.locator('.qc-cost-list-heading h3');
    await heading.waitFor({timeout:12000});
    assert(await drawer.isHidden());
    const readDetails=()=>cost.evaluate(section=>({
     title:section.querySelector('.qc-cost-list-heading h3').innerText,
     effects:[...section.querySelectorAll('[data-qc-cost-status]')].map(tab=>tab.innerText),
     totals:section.querySelector('.qc-cost-summary').innerText,
     rows:[...section.querySelectorAll('.qc-cost-table tbody tr')].map(row=>[row.querySelector('[data-qc-product]')?.dataset.qcProduct,row.innerText])
    }));
    const period=page.locator('[data-qc-period-picker]');
    assert.equal(await cost.locator('.qc-cost-time [data-qc-cost-mode][aria-pressed=true]').getAttribute('data-qc-cost-mode'),
     await period.locator('[data-qc-period-mode][aria-pressed=true]').getAttribute('data-qc-period-mode'));
    assert.equal(await cost.locator('.qc-cost-time [data-qc-cost-value]').inputValue(),await period.locator('[data-qc-period-value]').inputValue());
    assert.equal(await cost.locator('[data-qc-cost-type].active').getAttribute('data-qc-cost-type'),cycle+kind);
    const chain=await link.getAttribute('data-chain');
    assert.equal(await cost.locator('[data-qc-cost-category].active').getAttribute('data-qc-cost-category'),chain==='厨电'?'厨房':chain||'all');
    const owner=await link.getAttribute('data-owner');
    assert.equal(await cost.locator('[data-qc-cost-owner]').inputValue(),owner);
    assert.equal(await cost.locator('[data-qc-cost-start-value],#qc-cost-start-panel').count(),0);
    assert.equal(await cost.getByRole('columnheader',{name:/立项日期/}).count(),0);
    assert.equal(await cost.getByRole('columnheader',{name:/整改投入日期/}).count(),1);
    assert.deepEqual(await cost.locator('[data-qc-cost-status]').evaluateAll(tabs=>tabs.map(t=>t.dataset.qcCostStatus)),['','整改有效','整改无效']);
    assert((await cost.locator('.qc-cost-table tbody td:nth-last-child(2)').allTextContents()).every(t=>t&&(!owner||t===owner)));
    assert.equal(await cost.locator('.qc-cost-table').getByText(/整改中/).count(),0);
    const products=cost.locator('.qc-cost-product');
    assert.equal(await products.locator(':scope > img').count(),await products.count(),'每条整改记录均有产品图');
    await products.locator(':scope > img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
    await next.waitForFunction(()=>{
     const section=document.querySelector('#qc-cost-benefit');
     const top=section.getBoundingClientRect().top;
     const nav=document.querySelector('.qc-navigation-toolbar').getBoundingClientRect();
     const summary=section.querySelector('.qc-cost-summary').getBoundingClientRect();
     return top>=nav.bottom-1&&top<=nav.bottom+32&&summary.top>top&&summary.bottom<innerHeight;
    },null,{timeout:4500});
    const linked=await readDetails();
    await next.goto(new URL('品质中心.html',page.url()).href);
    const mode=await period.locator('[data-qc-period-mode][aria-pressed=true]').getAttribute('data-qc-period-mode');
    await cost.locator('[data-qc-cost-mode="'+mode+'"]').click();
    await cost.locator('[data-qc-cost-value]').selectOption(await period.locator('[data-qc-period-value]').inputValue());
    await cost.locator('[data-qc-cost-type="'+cycle+kind+'"]').click();
    await cost.locator('[data-qc-cost-category="'+(chain==='厨电'?'厨房':chain||'all')+'"]').click();
    await cost.locator('[data-qc-cost-owner]').fill(owner);
    assert.deepEqual(await readDetails(),linked,'闭环率跳转与相同条件手动筛选的收益明细应完全一致');
    if(owner&&kind==='普通整改'){
     const before=Number(await cost.locator('[data-qc-cost-status=""] span').innerText());
     await cost.locator('[data-qc-cost-owner]').fill('');
     assert(Number(await cost.locator('[data-qc-cost-status=""] span').innerText())>=before);
     assert.equal(await cost.locator('[data-qc-cost-owner]').inputValue(),'');
     assert.equal(await cost.locator('[data-qc-cost-type].active').getAttribute('data-qc-cost-type'),cycle+kind);
    }
   }finally{await next.close()}
   continue;
  }
  await link.click();
  await drawer.waitFor();
  assert.equal(await drawer.getAttribute('data-detail'),detail);
  const status=drawer.locator('.qcd-filters > :first-child');
  assert.equal(await status.getAttribute('aria-label'),'考核结果');
  assert.equal(await status.locator('[data-qcd-state]').count(),detail==='first'?4:3);
  assert.equal(await drawer.locator('.qcd-summary strong b').innerText(),rate);
  assert.equal(await drawer.locator('.qcd-summary [data-qcd-state]').count(),0);
  assert.deepEqual((await drawer.locator('[data-qcd-state] span').allTextContents()).slice(0,2),counts);
  const search=drawer.locator('input[type=search]');
  const size=Math.min(20,Number(counts[0]));
  const selected=key=>drawer.locator(`[data-qcd-filter="${key}"][aria-pressed=true]`);
  assert.equal(await drawer.locator('.qcd-filters select,.qcd-summary select').count(),0);
  assert.equal(await search.inputValue(),await link.getAttribute('data-owner'));
  assert.equal(await selected('chain').getAttribute('value'),await link.getAttribute('data-chain'));
  for(const group of await drawer.locator('.qcd-filters [role=group]').all()){
   assert.equal(await group.locator('[aria-pressed=true] span').innerText(),counts[0]);
  }
  assert.equal(await drawer.locator('.pp-product>img').count(),size);
  if(!await search.inputValue()){
   const owners=drawer.locator('tbody tr td:nth-child(2)');
   const name=await owners.first().innerText();
   await search.fill(name);
   assert((await owners.allTextContents()).every(value=>value===name));
   assert.equal(await selected('chain').locator('span').innerText(),String(await owners.count()));
   await search.fill('');
   assert.equal(await owners.count(),size);
  }
  {
   const first=detail==='first';
   assert.deepEqual(await drawer.locator('th:not([aria-sort])').allTextContents(),['产品信息','品质','考核结果','操作']);
   assert.equal(await drawer.locator('th:not([aria-sort]) button').count(),0);
   assert((await drawer.locator('thead').innerText()).includes(first?'首批总退货率':'目标总退'));
   assert.equal(await selected('quarter').count(),first?0:1);
   if(first){
    const deltas=await drawer.locator('tbody tr').evaluateAll(rows=>rows.map(row=>{
     const date=i=>Date.parse('20'+row.cells[i].textContent.replaceAll('/','-'));
     return (date(3)-date(2))/86400000;
    }));
    assert(deltas.every(n=>n===15));
   }else{
    assert.match(await drawer.locator('thead').innerText(),/产品简称.*主销渠道.*总退.*目标总退/s);
    assert.equal(await drawer.locator('[data-qcd-state=待复盘]').count(),0);
   }
   assert.match(await drawer.locator('tbody tr').first().locator('td').nth(-3).innerText(),/^[+-]?[\d.]+%$/);
   await drawer.locator('[data-qcd-state=未达标]').click();
   const name=await drawer.locator('.pp-product b').first().textContent();
   await drawer.locator('input[type=search]').fill(name);
   await drawer.locator('[data-qcd-view]').first().click();
   assert.equal(await page.locator('#dialogbody .up-detail h2').first().textContent(),name);
   await page.locator('#close').click();
   assert.equal(await drawer.locator('input[type=search]').inputValue(),name);
   assert.equal(await drawer.locator('[data-qcd-state=未达标]').getAttribute('aria-pressed'),'true');
  }
  await page.locator('#close').click();
 }
}
