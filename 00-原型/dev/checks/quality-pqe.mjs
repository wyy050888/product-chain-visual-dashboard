import assert from 'node:assert/strict';
import {checkQualityRoleLifecycle} from './quality-role-lifecycle.mjs';
import {readFile} from 'node:fs/promises';
import {editImportWorkbookCells} from './import-template-workbook.mjs';

export async function qualityPqe(page){
 await page.clock.setFixedTime(new Date('2026-12-03T04:00:00Z'));
 await page.goto(new URL('品质中心.html',page.url()).href);
 const open=async key=>{
  await page.locator('[data-qc-board-switch]').click();
  await page.locator('[data-qc-board="'+key+'"]').click();
 };
 await open('pqe');
 assert.equal(await page.locator('#toast').innerText(),'以环境类-王志振模拟PQE看板。');
 const panel=page.locator('#qc-board-pqe');
 assert.equal(await panel.locator('.section:not([hidden])').count(),8);
 const savings=panel.locator('#cost');
 await page.locator('#quality-department .jumpnav').getByRole('link',{name:'降本增效',exact:true}).click();
 assert(await savings.isVisible());
 assert(await savings.locator('[data-cc-card]').count()>0);
 await savings.locator('[data-cc-view="category"]').click();
 await savings.locator('[data-cc-category="fine"]').click();
 assert.deepEqual([...new Set(await page.locator('#dialogbody [data-cc-context]').allTextContents())],['品质中心']);
 await page.locator('#close').click();
 await savings.locator('[data-cc-view="department"]').click();
 assert.deepEqual(await savings.locator('[data-cc-row]').evaluateAll(rows=>rows.map(row=>row.dataset.ccRow)),['quality']);
 await savings.locator('[data-cc-department="quality"]').click();
 assert.deepEqual(await page.locator('#drawer-tabs [role="tab"]').allTextContents(),['品质中心']);
 await page.locator('#close').click();
 assert.deepEqual(await panel.locator('[data-rp-board]').evaluateAll(nodes=>nodes.map(n=>+n.dataset.rpBoard).sort()),[0,1,6,8]);
 await panel.locator('#riskrail [data-risk="1"]').click();
 assert.deepEqual(await page.locator('#dialogbody select[aria-label="核心主营产品链群"] option').allTextContents(),['环境']);
 assert.match(await page.locator('#dialogbody .rp-shop-table').innerText(),/DEMO-SHOP-007/);
 assert.doesNotMatch(await page.locator('#dialogbody .rp-shop-table').innerText(),/康佳清洁电器旗舰店/);
 await page.locator('#close').click();
 const shopNames=await page.evaluate(()=>{
  const names=new Map(shopRiskAudit().map(shop=>[shop.shopId,shop.name]));
  return riskBoardPeriodAudit().find(board=>board.kind===1).records.map(row=>names.get(row.shopId));
 });
 assert(shopNames.includes('创维生活电器抖音演示2号旗舰店'));
 assert(!shopNames.includes('康佳清洁电器旗舰店'));
 const assertFixed=async(selector,attribute,state)=>{
  const options=panel.locator(selector);
  assert.deepEqual(await options.evaluateAll((ns,a)=>ns.map(n=>n.getAttribute(a)),attribute),['环境']);
  assert.equal(await options.first().getAttribute(state),'true');
 };
 await assertFixed('[data-rp-chain-menu="0"] [data-rp-chain-option]','data-rp-chain-option','aria-checked');
 await assertFixed('[data-pp-category-tab]','data-pp-category-tab','aria-pressed');
 await assertFixed('[data-kpm-scope-filter="category"]','data-kpm-scope-value','aria-pressed');
 await assertFixed('[data-qc-cost-category]','data-qc-cost-category','aria-pressed');
 assert.equal(await panel.locator('[data-lt-chain="all"]').isVisible(),false);
 assert.equal(await panel.locator('[data-lt-chain="2"]').getAttribute('aria-selected'),'true');
 await panel.locator('#riskrail [data-risk="0"]').click();
 assert.deepEqual(await page.locator('#dialogbody select[aria-label="链群"] option').allTextContents(),['环境']);
 await page.locator('#close').click();
 const data=await page.evaluate(()=>({
  projects:projectPanoramaAudit().scope.map(p=>[p.category,p.type]),
  lifecycle:lifecycleProjectCompletionAudit(5,'year').records.map(p=>[p.category,p.correctionType]),
  tasks:globalDiagnosisAudit().tasks.map(({task})=>[task.gdCategory,task.department])
 }));
 assert(data.projects.length&&data.projects.every(([c,t])=>c==='环境'&&t==='品质整改'));
 const sample=panel.locator('#projects tr').filter({has:page.locator('[data-pp-ledger="9261203"]')});
 assert.match(await sample.innerText(),/循环扇高速档振动整改/);
 assert.match(await sample.innerText(),/减振垫装配间隙偏大/);
 const sampleRisk=await page.evaluate(()=>{
  const a=projectPanoramaAudit(),demo=a.filtered.find(p=>p.sourceKey==='DEMO-PQE-FAN');
  const event=projectRiskEventsAudit().groups.flatMap(g=>g.new).filter(e=>e.project.id===demo.id);
  return [demo.status,demo.correctionType,demo.ledger.length,demo.departments,event.length];
 });
 assert.deepEqual(sampleRisk,['黄灯','老品普通整改',1,['品质中心'],1]);
 assert(data.lifecycle.length&&data.lifecycle.every(([c])=>c==='环境'));
 for(const [chain,department] of data.tasks)assert.deepEqual([chain,department],['环境','品质中心']);
 const ai=panel.locator('#ai');
 for(const [part,key] of [['coordination','work'],['resource','deviations']]){
  await ai.locator('[data-gd-part="'+part+'"]').click();
  const rows=await page.evaluate(k=>globalDiagnosisAudit()[k],key);
  assert.equal(Number(await ai.locator('[data-gd-part="'+part+'"] .gd-card-number').innerText()),rows.length);
  assert.equal(await ai.locator('[data-gd-category="环境"]').getAttribute('aria-pressed'),'true');
  assert.deepEqual(await ai.locator('[data-gd-category]').evaluateAll(ns=>ns.map(n=>n.dataset.gdCategory)),['环境']);
  assert.deepEqual(await ai.locator('[data-gd-department]').evaluateAll(ns=>ns.map(n=>[n.dataset.gdDepartment,n.getAttribute('aria-pressed')])),[['品质中心','true']]);
  for(const row of rows){
   assert.deepEqual(row.departments,['品质中心']);assert(row.categories.includes('环境'));
   if(key==='deviations')assert(row.participants.every(p=>['品质部','品质中心'].includes(p.department)));
  }
  if(key==='work')for(const tab of ['project','high-risk']){
   const button=ai.locator('[data-gd-tab="'+tab+'"]');await button.click();
   assert.equal(Number(await button.locator('span').first().innerText()),rows.filter(r=>r.keyType===tab).length);
  }
 }
 const visibleDemoIds=await page.evaluate(()=>globalDiagnosisAudit().deviations.map(r=>r.id));
 assert(visibleDemoIds.includes('pqm-demo-fan-noise')&&visibleDemoIds.includes('pqe-demo-return-review'),'同链两位工程师的偏差均应可见');
 const demo=ai.locator('[data-gd-deviation="pqe-demo-return-review"]');
 assert.match(await demo.innerText(),/环境链循环扇老品整改/);
 assert.doesNotMatch(await demo.innerText(),/演示样例·/);
 await demo.getByRole('button',{name:'查看依据'}).click();
 const evidence=page.locator('#dialogbody [data-gd-analysis-detail="pqe-demo-return-review"]');
 await evidence.locator('[data-gd-follow-evidence]').click();assert.match(await evidence.innerText(),/回访栏为空/);
 await page.locator('#close').click();
 await page.locator('#ai [data-gd-part="tasks"]').click();
 assert.deepEqual(await page.locator('#ai [data-gd-department]').evaluateAll(ns=>ns.map(n=>[n.dataset.gdDepartment,n.getAttribute('aria-pressed')])),[['品质中心','true']]);
 assert.deepEqual(await page.locator('#ai [data-gd-category]').evaluateAll(ns=>ns.map(n=>[n.dataset.gdCategory,n.getAttribute('aria-pressed')])),[['环境','true']]);
 assert.equal(Number(await page.locator('#ai [data-gd-part="tasks"] .gd-card-number').innerText()),data.tasks.length);
 await panel.locator('[data-gd-part="execution"]').click();
 assert.deepEqual(await panel.getByRole('table',{name:'部门周报下载表'}).getByRole('columnheader').allTextContents(),['统计周','本周结果','最大风险','品质中心']);
 assert.deepEqual(await panel.locator('#qc-people-ratings [data-pc-rating-person]').evaluateAll(ns=>ns.map(n=>n.dataset.pcRatingPerson).sort()),['杨绪平','王志振'].sort());
 await panel.locator('[data-qc-people-view="metrics"]').click();
 assert.deepEqual(await panel.locator('[data-qc-metric]').evaluateAll(ns=>ns.map(n=>n.dataset.qcMetric)),['pqe']);
 const pqeTables=panel.locator('#qc-metric-pqe .qc-metrics-scroll');
 assert.deepEqual(await pqeTables.evaluateAll(tables=>tables.map(table=>table.getAttribute('aria-label'))),['老品品质']);
 const meetings=panel.getByRole('group',{name:'复盘次数',exact:true});
 assert.deepEqual(await meetings.locator('[data-qc-minutes-person]').evaluateAll(bars=>bars.map(bar=>bar.dataset.qcMinutesPerson)),['汇总','杨绪平','王志振']);
 for(const table of await pqeTables.all()){
  assert.deepEqual(await table.locator('tbody:not(.pc-data-total) .qc-fixed-person').allTextContents(),['杨绪平','王志振']);
 }
 await pqeTables.first().getByRole('button',{name:'查看王志振 · 环境的老品整改立项数跳转说明',exact:true}).click();
 assert.match(await page.locator('#toast').innerText(),/项目类型 = 品质整改-老品专项整改、老品普通整改[\s\S]*链群 = 环境[\s\S]*项目经理 = 王志振/);
 const costTypes=panel.locator('[data-qc-cost-type]');
 assert.deepEqual(await costTypes.evaluateAll(tabs=>tabs.map(tab=>tab.firstChild.textContent)),['全部','新品普通','新品专项','老品普通','老品专项']);
 assert.equal(await costTypes.first().getAttribute('aria-selected'),'true');
 await panel.locator('[data-qc-cost-mode="year"]').click();
 const counts=await costTypes.evaluateAll(tabs=>tabs.map(tab=>Number(tab.querySelector('span').textContent)));
 assert(counts.slice(1).every(count=>count>0));
 assert.equal(counts[0],counts.slice(1).reduce((sum,count)=>sum+count,0));
 for(const tab of (await costTypes.all()).slice(1)){
  await tab.click();
  const type=await tab.getAttribute('data-qc-cost-type');
  assert((await panel.locator('.qc-cost-product small').allTextContents()).every(label=>label===type));
 }
 await costTypes.first().click();
 await checkQualityRoleLifecycle(page);
 await panel.locator('[data-qc-people-view="weekly"]').click();
 assert.deepEqual(await panel.locator('[data-qc-weekly-person]').allTextContents(),['杨绪平','王志振']);
 assert.equal(await panel.locator('[data-qc-weekly-person][aria-selected="true"]').innerText(),'王志振');
 await panel.locator('[data-qc-weekly-upload]').click();
 const dialog=page.locator('#qc-weekly-import-dialog');
 const template=await readFile(new URL('../../assets/templates/quality-weekly/pqe.xlsx',import.meta.url));
 await dialog.locator('input[type=file]').setInputFiles({name:'环境链周报.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:editImportWorkbookCells(template,{E39:'环境链复核'})});
 await dialog.getByRole('button',{name:'确认导入',exact:true}).click();
 await dialog.waitFor({state:'hidden'});
 assert.equal(await panel.locator('[data-qc-cell="E39"]').innerText(),'环境链复核');
 await open('director');
 await page.locator('#qc-board-director #new').waitFor({state:'visible'});
 await page.locator('#qc-board-director #lifecycle').waitFor({state:'visible'});
 assert.equal(await page.locator('#lifecards .lifecard:visible').count(),8);
 assert(await page.locator('#lt-chain-tabs [data-lt-chain="all"]').isVisible());
 assert(await page.locator('[data-pp-category-tab="all"]').isVisible());
 assert(await page.locator('[data-qc-cost-category="all"]').isVisible());
}
