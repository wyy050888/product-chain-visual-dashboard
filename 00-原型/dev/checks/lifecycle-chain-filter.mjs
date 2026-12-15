import assert from 'node:assert/strict';
const targetMonths=period=>period.mode==='year'?Array.from({length:12},(_,i)=>i+1):period.mode==='quarter'?[period.value*3-2,period.value*3-1,period.value*3]:[period.value];
function expectedTarget(year,category,plan,period){
 return targetMonths(period).reduce((total,month)=>{
  const quarter=Math.floor((month-1)/3);
  const parts=(category===3?year.mergedParts?.[plan]?.[quarter]:null)??[year.values[category][plan][quarter]];
  return total+parts.reduce((sum,value)=>sum+Math.floor(value/3)+((month-1)%3<value%3?1:0),0);
 },0);
}
export async function lifecycleChainFilter(page){
 await page.clock.setFixedTime(new Date('2026-10-26T04:00:00Z'));await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready',null,{timeout:60000});
 await page.locator('a[href="#lifecycle"]').click();
 const state=()=>page.evaluate(()=>dashboardLifecycleSnapshot()),audit=()=>page.evaluate(()=>lifecycleTargetsAudit()),tab=key=>page.locator('#lt-chain-tabs [data-lt-chain="'+key+'"]');
 const names=await page.evaluate(()=>dashboardSalesReviewSnapshot().chains.map(row=>row.name));
 const categories=await page.evaluate(()=>window.FilterCatalog.chains);
 assert.deepEqual(await page.locator('#lt-chain-tabs button').allTextContents(),['全部',...names],'复用销售四链群，个护健康只展示一个Tab');
 assert.equal((await state()).chainFilter,'all');
 const other=await page.evaluate(()=>JSON.stringify({sales:dashboardSalesReviewSnapshot(),projects:projectPanoramaAudit().state}));
 for(const mode of ['month','quarter','year']){
  await page.locator('#time-lifecycle [data-time-mode="'+mode+'"]').click();await tab('all').click();
  const baseline=[];
  for(let stage=0;stage<8;stage++){await page.locator('#lifecards [data-life="'+stage+'"] h3').click();baseline.push(await state())}
  const {dashboard:allTargets,saved}=await audit();
  for(const chain of [0,1,2,3]){
   await tab(chain).click();
   assert.equal((await state()).chainFilter,String(chain));
   const cards=await page.locator('#lifecards .lifecard').evaluateAll(nodes=>nodes.sort((a,b)=>Number(a.dataset.life)-Number(b.dataset.life)).map(card=>({target:card.querySelector('[data-lt-card-target]').textContent,actual:card.querySelector('[data-lt-card-actual]').textContent})));
   for(let stage=0;stage<8;stage++){
    if(stage===5){
     const {records}=await page.evaluate(()=>lifecycleProjectCompletionAudit(5));
     const values=['普通','专项'].map(kind=>records.filter(row=>row.category===names[chain]&&row.correctionType?.endsWith(kind+'整改')).length);
     const quality=page.locator('#lifecards [data-life="5"]');
     assert.deepEqual((await quality.locator('.lt-card-split strong').allTextContents()).map(Number),values);
     const category=categories.indexOf(names[chain]);
     const targets=[5,6].map(plan=>expectedTarget(saved.years[2026],category,plan,baseline[stage].period));
     assert.equal(cards[stage].target,targets.map(target=>target.toLocaleString('zh-CN')).join(' / '));
     continue;
    }
    const fact=baseline[stage].chains[chain];assert.equal(+cards[stage].actual.replaceAll(',',''),fact.actual,'八类规划实际数沿用所选链群');
    assert.equal(cards[stage].target,fact.targetMeta.state==='complete'?fact.target.toLocaleString('zh-CN'):'—');
   }
   assert.equal(await page.locator('#lifetable tbody tr').count(),1,'单链群不重复展示汇总行');
   assert.equal(await page.locator('#lifetable tbody tr td').first().innerText(),names[chain]);
   const link=page.locator('#lifetable [data-life-completed="period"]').first();
   assert.equal(await link.getAttribute('data-life-row'),String(chain),'下钻保留原始链群索引');await link.click();assert((await page.locator('#toast').innerText()).includes('链群 = '+names[chain]));
   const stageBefore=(await state()).stage;await page.locator('#lifecards [data-life="0"] [data-lt-card-actual]').click();assert.equal((await state()).stage,stageBefore);assert((await page.locator('#toast').innerText()).includes('链群 = '+names[chain]));
   assert.deepEqual((await audit()).dashboard,allTargets,'公司目标与事实不受展示筛选影响');
  }
  await page.locator('#lifecards [data-life="0"]').click();
  const snapshot=await state(),merged=expectedTarget(saved.years[2026],3,0,snapshot.period);
  assert.equal(snapshot.summary.target,merged,'个护与健康两类目标合并计算');
  await tab('all').click();assert.equal(await page.locator('#lifetable tbody tr').count(),5);
 }
 assert.equal(await page.evaluate(()=>JSON.stringify({sales:dashboardSalesReviewSnapshot(),projects:projectPanoramaAudit().state})),other);
 await tab('all').focus();await tab('all').press('End');assert.equal((await state()).chainFilter,'3');await tab(3).press('Home');assert.equal((await state()).chainFilter,'all');
 for(const width of [1920,1440,1280,1024,600,390,320]){
  await page.setViewportSize({width,height:1080});await tab(3).click();
  assert(await page.locator('#lifecycle').evaluate(el=>el.scrollWidth<=el.clientWidth+2),'模块不撑开页面 '+width);
  assert(await page.locator('#lt-chain-tabs').isVisible());
  const layout=await page.locator('#lifecycle').evaluate(el=>{
   window.scrollTo({top:scrollY+el.getBoundingClientRect().top-150,behavior:'instant'});
   const tabs=el.querySelector('#lt-chain-tabs'),cards=el.querySelector('#lifecards');
   const rect=tabs.getBoundingClientRect(),grid=cards.getBoundingClientRect();
   return el.querySelector('.sectionhead #lt-open-targets')!==null&&tabs.nextElementSibling===cards
    &&tabs.querySelector('.kpm-scope-label')?.textContent==='链群'&&rect.bottom<=grid.top&&Math.abs(rect.left-grid.left)<1;
  });
  assert(layout,'链群筛选独立成行，与下方规划卡片左对齐 '+width);
  const cardsFit=await page.locator('#lifecards .lifecard').evaluateAll(cards=>cards.every(card=>
   card.scrollWidth<=card.clientWidth+2&&card.querySelector('.lt-card-completion').getBoundingClientRect().bottom<=card.querySelector('.lt-card-counts').getBoundingClientRect().top));
  assert(cardsFit,'完成、目标和偏差在卡片内不重叠 '+width);
 }
 await page.setViewportSize({width:1920,height:1080});await tab('all').click();
 console.log('通过：四链群、八规划、月季年与合并目标、原索引下钻、键盘及全公司口径隔离、七种宽度');
}
