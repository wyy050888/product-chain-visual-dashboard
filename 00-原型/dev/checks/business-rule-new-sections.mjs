import assert from 'node:assert/strict';
// 本地只保存仍开放的新品规则；SABC等级及经营标签使用统一的只读配置来源。
export async function businessRuleNewSections(page){
 const keys=['dashboard-business-rules-v3','dashboard-business-rules-v2','dashboard-business-rules-v1'];
 const previous=await page.evaluate(keys=>keys.map(key=>[key,localStorage.getItem(key)]),keys);
 const snap=()=>page.evaluate(()=>businessRuleConfigSnapshot()),runtime=()=>page.evaluate(()=>businessRuleRuntimeSnapshot());
 const save=async()=>{await page.locator('[data-brc-save]').click();await page.waitForFunction(()=>document.querySelector('[data-brc-save]').disabled);assert.equal(await page.locator('#brc-error').innerText(),'')};
 try{
  await page.evaluate(keys=>keys.forEach(key=>localStorage.removeItem(key)),keys);await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
  const initial=await snap(),baseRuntime=await runtime(),grades=Object.fromEntries(Object.entries(initial.values).filter(([key])=>key.startsWith('grades.')));
  await page.evaluate(()=>{const source=businessRuleConfigSnapshot(),values={...source.values,'grades.S.salesAbove':900,'grades.S.profitAbove':99,'new.exitDays':45},conditions={...source.conditions,'new.deliveryRate':{op:'eq',a:100},'grades.S.salesAbove':{op:'gt',a:900},'grades.S.profitAbove':{op:'gt',a:99}};localStorage.setItem('dashboard-business-rules-v3',JSON.stringify({version:3,revision:9,gradeRuleRevision:1,returnRuleRevision:1,deliveryRuleRevision:1,shopReturnRuleRevision:1,values,conditions}))});
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');await page.evaluate(()=>location.hash='#system-business-rules');await page.locator('#business-rule-page').waitFor();
  assert.deepEqual(await page.locator('[data-brc-new-tab]').allTextContents(),['新品判定','上新产品结构目标','新品销售目标','新品销售成功率','新品上线及时率','新品成本达成率','新品退货目标达成率']);
  const loaded=await snap();assert.equal(loaded.values['new.exitDays'],45,'非SABC自定义规则保留');assert(loaded.items.every(item=>!item.key.startsWith('grades.')));
  assert(loaded.definitions.filter(item=>item.key.startsWith('grades.')).every(item=>item.configurable===false&&item.source==='数智罗盘SABC规则配置'));
  assert.deepEqual(Object.fromEntries(Object.entries(loaded.values).filter(([key])=>key.startsWith('grades.'))),grades,'旧的本地等级及利润条件不覆盖共享来源');
  let actual=await runtime();assert.equal(actual.grade650,baseRuntime.grade650);assert.equal(actual.aiGrade650,baseRuntime.aiGrade650);assert.equal(actual.gradeHelp,baseRuntime.gradeHelp);
  for(const group of ['new','products','shops','stock']){await page.locator(`[data-brc-tab="${group}"]`).click();assert.equal(await page.locator('#brc-cards [data-brc-field^="grades."],#brc-cards [data-brc-op^="grades."]').count(),0);assert.equal(await page.getByRole('tab',{name:'SABC规则',exact:true}).count(),0)}
  await page.locator('[data-brc-tab="new"]').click();await page.locator('[data-brc-new-tab="identify"]').click();await page.locator('[data-brc-field="new.exitDays"]').fill('46');await page.locator('[data-brc-new-tab="delivery"]').click();assert.equal((await snap()).draft['new.exitDays'],46,'保留其他新品页签未保存内容');
  const deliveryRate=page.locator('[data-brc-field="new.deliveryRate"]');
  assert.equal(await deliveryRate.inputValue(),'100');
  assert.equal(await page.locator('[data-rate-op]').count(),0);
  assert.equal((await snap()).conditions['new.deliveryRate'].op,'gte');
  await deliveryRate.fill('95');
  await page.locator('[data-brc-field="new.deliveryDays"]').fill('20');await save();
  assert.equal((await snap()).values['new.deliveryRate'],95);
  assert.deepEqual((await snap()).conditions['new.deliveryRate'],{op:'gte',a:95});
  const persisted=await page.evaluate(()=>JSON.parse(localStorage.getItem('dashboard-business-rules-v3')));assert(Object.keys(persisted.values).every(key=>!key.startsWith('grades.')));assert(Object.keys(persisted.conditions).every(key=>!key.startsWith('grades.')));assert.equal(persisted.values['new.deliveryDays'],20);assert.equal(persisted.values['new.exitDays'],46);
  actual=await runtime();assert.equal(actual.grade650,baseRuntime.grade650);assert.equal(actual.aiGrade650,baseRuntime.aiGrade650);assert.equal(actual.aiPrompt,baseRuntime.aiPrompt);
  await page.locator('[data-brc-field="new.deliveryDays"]').fill('21');
  await page.evaluate(()=>location.hash='#new');
  assert.equal(await page.locator('[data-nsp-delivery-mode] .nsp-success-target').innerText(),'目标 95%');
  const returns=page.locator('#newtop [data-nsp-achievement="returns"]');
  assert.equal(await returns.locator('.nsp-success-target').innerText(),'目标 100%');
  const returnCounts=await returns.locator('small').innerText();
  const [passed,total]=returnCounts.match(/\d+/g).map(Number);
  assert.equal(await returns.locator('strong.target-missed').count(),Number(total>0&&passed<total));
  assert.equal((await snap()).values['new.deliveryDays'],20,'未保存的21天不影响已生效目标');
  await page.mouse.move(0,0);await page.evaluate(()=>location.hash='#system-business-rules');
  await page.locator('[data-brc-new-tab="delivery"]').click();await page.locator('[data-brc-cancel]').click();
  assert.equal((await snap()).values['new.deliveryDays'],20,'取消后仍保留已保存值');
  assert.deepEqual(Object.fromEntries(Object.entries((await snap()).values).filter(([key])=>key.startsWith('grades.'))),grades,'取消更改不修改外部SABC条件');
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');assert.equal((await runtime()).grade650,baseRuntime.grade650);
  await page.evaluate(()=>location.hash='#system-business-rules');
  await page.locator('[data-brc-new-tab="success"]').click();
  assert.equal(await page.locator('[data-rate-op]').count(),0);
  await page.locator('[data-brcs-target]').fill('55');
  await page.locator('[data-brcs-target-save]').click();
  await page.locator('[data-brc-new-tab="cost"]').click();
  assert.equal(await page.locator('[data-rate-op]').count(),0);
  await page.locator('[data-brc-field="new.costRate"]').fill('97');
  await page.locator('[data-brc-new-tab="return-achievement"]').click();
  const rate=page.locator('[data-brc-field="new.returnAchievementRate"]');
  assert.equal(await rate.inputValue(),'100');
  assert.equal(await rate.locator('..').locator('.brc-unit').innerText(),'%');
  await rate.fill('25.5');
  await save();
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
  await page.evaluate(()=>location.hash='#new');
  const labels=await page.locator('#new .nsp-success-target').allTextContents();
  assert(labels.includes('目标 55%'),labels.join(','));
  assert(labels.includes('目标 97%'),labels.join(','));
  assert.equal(await returns.locator('.nsp-success-target').innerText(),'目标 25.5%');
  assert.equal(await returns.locator('small').innerText(),returnCounts);
  assert.equal(await returns.locator('strong.target-missed').count(),Number(total>0&&passed/total<.255));
  const open=async hash=>page.evaluate(value=>location.hash=value,hash);
  await open('#system-business-rules');
  await page.locator('[data-brc-new-tab="structure-plan"]').click();
  assert.equal(await page.locator('#structure-goals [data-goal-operator]').count(),0);
  await open('#system-research-targets');
  const freeze=page.locator('[data-goal-role="id"][data-goal-key="freeze"]');
  const saved=await page.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.startsWith('product-chain-targets-v1/performance/')));
  try{
   assert.equal(await freeze.locator('select').count(),0);
   const first=freeze.locator('input').first();
   await first.fill('5');await first.blur();
   assert.equal(await freeze.locator('[data-goal-sum]').innerText(),'11');
   await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
   await open('#system-research-targets');
   assert.equal(await freeze.locator('select').count(),0);
   assert.equal(await first.inputValue(),'5');
   await open('#system-research-grants');
   await page.locator('[data-goal-role="grants"]').first().waitFor();
   assert.equal(await page.locator('#rd-grants-tab').innerText(),'专利申报目标');
   assert.equal(await page.locator('#rd-goals thead th').first().innerText(),'专利申报目标');
   assert.equal(await page.locator('[data-goal-role="grants"] select').count(),0);
  }finally{
   await page.evaluate(values=>{
    for(const k of Object.keys(localStorage))if(k.startsWith('product-chain-targets-v1/performance/'))localStorage.removeItem(k);
    for(const [k,v] of values)localStorage.setItem(k,v);
   },saved);
  }
  for(const width of [1920,390]){await page.setViewportSize({width,height:1080});await page.evaluate(()=>location.hash='#system-business-rules');assert(await page.locator('#business-rule-page').evaluate(el=>el.scrollWidth<=el.clientWidth+1))}
 }finally{
  await page.evaluate(previous=>previous.forEach(([key,value])=>value===null?localStorage.removeItem(key):localStorage.setItem(key,value)),previous);await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 }
 console.log('通过：新品规则页签、退货达成率目标及判色、SABC与标签只读来源、本地旧覆盖值失效、其他规则保存/恢复及AI一致。');
}
