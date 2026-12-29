import assert from 'node:assert/strict';
import path from 'node:path';

export async function qualityDepartmentSummary(page){
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.clock.setFixedTime(new Date('2026-12-29T04:00:00Z'));
 await page.goto(new URL('品质中心.html',page.url()).href);
 await page.locator('.jumpnav a[href="#qc-management"]').click();
 await page.locator('[data-qc-people-view="metrics"]').click();
 assert.deepEqual(errors,[]);
 const dept=page.locator('#qc-department-summary'),pqe=page.locator('#qc-role-pqe-summary');
 const snap=async (loc,key)=>{
  if(process.env.QC_LAYOUT_DIR){
   await loc.evaluate(node=>{
    node.scrollIntoView({block:'center',behavior:'instant'});
    const gap=node.getBoundingClientRect().top-270;
    if(gap<0)window.scrollBy({top:gap,behavior:'instant'});
   });
   await loc.screenshot({path:path.join(process.env.QC_LAYOUT_DIR,key+'.png')});
  }
 };
 assert.equal(await page.locator('[data-qc-metric-all]').getAttribute('aria-selected'),'true');
 const choose=name=>page.locator('.qc-overview-chains').getByRole('button',{name,exact:true}).click();
 assert.equal(await page.locator('[data-qc-overview-chain=""]').getAttribute('aria-pressed'),'true');
 for(const size of [1920,1440]){
  await page.setViewportSize({width:size,height:1080});
  await snap(dept,'dept'+size);
  await snap(page.locator('#qc-role-pqm-summary'),'pqm'+size);
  await snap(pqe,'pqe'+size);
  assert(await dept.locator('.qc-dept-fixes .qc-money-unit').evaluateAll(nodes=>nodes.length===2&&
   nodes.every(n=>n.parentElement.getBoundingClientRect().height<=31)),'整改金额和单位同行');
  assert.deepEqual(await page.locator('#qc-management :is(.qc-focus .deck section,.qc-dept-part,.qc-pqm-corrections,.qc-quality-types,.qc-focus .fixTop,.qc-focus .supportValues):visible').evaluateAll(nodes=>
   nodes.filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.innerText)),[],'指标内容不应截断或横向滚动');
 }
 await page.setViewportSize({width:1920,height:1080});
 assert.equal(await dept.locator('.deck [data-pc-metric]').count(),6);
 assert.equal(await dept.locator('.qc-dept-part').count(),12);
 assert.equal(await dept.locator('.qc-audit-stats-value').count(),4);
 assert.match(await dept.innerText(),/降本增效/);
 assert.match(await dept.innerText(),/39 份/);
 const kpi=(key,scope=dept)=>scope.locator('[data-pc-metric="'+key+'"]');
 const scale=await kpi('scale').locator('strong').textContent();
 const checkGoals=async (scope,values)=>{
  const text=(await kpi('sales',scope).innerText()).replaceAll(',','');
  for(const v of values)assert(text.includes(v),text+' 缺少 '+v);
 };
 await checkGoals(dept,['18000','10800','7200']);
 const pqm=page.locator('#qc-role-pqm-summary');
 assert.equal(await pqm.locator('.rates :is([data-pc-metric="first"],[data-pc-metric="returns"]) .split>span').count(),4);
 await kpi('returns').locator('[data-type=自研]').click();
 const drawer=page.locator('#dialogbody .qc-quality-detail');
 assert.equal(await drawer.locator('[data-qcd-filter=type][aria-pressed=true]').getAttribute('value'),'自研');
 assert.equal(await drawer.locator('[data-qcd-state="全部"] span').innerText(),'12');
 await page.keyboard.press('Escape');
 await drawer.waitFor({state:'hidden'});
 for(const [name,goals] of [['环境',['4500','2700','1800']],['厨电',['4500','2700','1800']],['个护&健康',['2700','1620','1080']]]){
  await choose(name);
  await checkGoals(dept,goals);
  await checkGoals(pqm,goals);
  assert.doesNotMatch(await dept.locator('.qc-dept-fixes').innerText(),/上限|目标 \d+个/);
 }
 await choose('清洁');
 await checkGoals(dept,['6300','3780','2520']);
 await checkGoals(page.locator('#qc-role-pqm-summary'),['6300','3780','2520']);
 assert.doesNotMatch(await dept.innerText(),/管理文件|降本增效/);
 // 用本次测试的独立存储模拟另一页保存，清空自研目标不影响整体与自选。
 const revenue=async value=>page.evaluate(value=>{
  const key='product-chain-targets-v1/new-revenue/2026/自研/清洁';
  if(value) localStorage.setItem(key,JSON.stringify({quarter4:value}));
  else localStorage.removeItem(key);
  window.dispatchEvent(new StorageEvent('storage',{key,newValue:localStorage.getItem(key)}));
 },value);
 await revenue({gsv:3801,margin:18});
 await checkGoals(dept,['6300','3801','2520']);
 await checkGoals(pqm,['6300','3801','2520']);
 await revenue({gsv:null,margin:18});
 assert.doesNotMatch(await kpi('sales').locator('.qc-dept-part').first().innerText(),/目标/);
 assert.match(await kpi('margin').locator('.qc-dept-part').first().innerText(),/目标 18/);
 assert.equal(await kpi('scale').locator('.qc-dept-part b').first().innerText(),'—');
 await checkGoals(dept,['6300','2520']);
 await revenue(null);
 await choose('全部');
 await page.locator('[data-qc-period-mode="month"]').click();
 assert.doesNotMatch(await dept.locator('.qc-dept-total').first().innerText(),/目标|差额/);
 assert.equal(await kpi('scale').count(),0);
 await page.locator('[data-qc-period-mode="year"]').click();
 await checkGoals(dept,['72000','43200','28800']);
 await page.locator('[data-qc-metric="pqe"]').click();
 assert(await dept.isHidden());
 await choose('清洁');
 assert.match(await pqe.innerText(),/老品退货率目标达成率/);
 assert.equal(await pqe.locator('.fix tbody tr').count(),2);
 await page.locator('[data-qc-metric="pqm"]').click();
 await choose('厨电');
 await checkGoals(page.locator('#qc-metric-pqm .qc-person-groups:visible').first(),['18000','10800','7200']);
 await page.locator('#lt-system-nav').click();
 await page.locator('#lt-system .lt-sidebar').getByRole('link',{name:'品质中心目标',exact:true}).click();
 await page.locator('#qc-role-tab').click();
 assert.deepEqual(await page.locator('#qc-role-target-panel th[scope="rowgroup"]').allTextContents(),['PQM','PQE','SQE','体系工程师']);
 for(const [key,before,after] of [['controlledQ4','39','42'],['controlled','','123'],['topReturn','100','78'],['day90','100','72']]){
  const field=page.locator('[data-qc-role-goal="'+key+'"]');
  assert.equal(await field.inputValue(),before);
  await field.fill(after);
  await field.press('Tab');
  assert.equal(await field.inputValue(),after);
 }
 await page.goto(new URL('品质中心.html',page.url()).href);
 await page.reload();
 await page.locator('.jumpnav a[href="#qc-management"]').click();
 await page.locator('[data-qc-people-view="metrics"]').click();
 assert.match(await dept.innerText(),/42 份/);
 assert.match(await pqe.locator('.qc-grade-metric').innerText(),/目标 78%/);
 assert.match(await kpi('returns').innerText(),/目标 72/);
 await page.locator('[data-qc-period-mode="year"]').click();
 assert.match(await dept.innerText(),/123 份/);
 await page.goto(new URL('产品中心.html',page.url()).href);
 await page.locator('a[href="#dp-management"]').click();
 const business=page.locator('#pc-people-metrics .pc-dash-business').first();
 await snap(business,'product');
 assert.equal(await kpi('scale',business).locator('strong').innerText(),scale);
 await checkGoals(business,['18000','10800','7200']);
 await page.locator('#dp-management [data-pc-metric-chain="清洁"]').click();
 await checkGoals(business,['6300','3780','2520']);
 assert.deepEqual(errors,[]);
}
