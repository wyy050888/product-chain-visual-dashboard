import assert from 'node:assert/strict';
import {checkQualityRoleLifecycle} from './quality-role-lifecycle.mjs';
import {readFile} from 'node:fs/promises';
import {editImportWorkbookCells} from './import-template-workbook.mjs';

export async function qualityPqm(page){
 await page.clock.setFixedTime(new Date('2026-12-01T04:00:00Z'));
 await page.goto(new URL('品质中心.html',page.url()).href);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 const projectType=page.locator('#projects [data-pp-type-tab="品质整改"]');
 await projectType.click();
 const projects=await page.evaluate(()=>projectPanoramaAudit().scope);
 const validTypes=['新品普通整改','新品专项整改','老品普通整改','老品专项整改'];
 assert(projects.length>0&&projects.every(p=>validTypes.includes(p.correctionType)),'部门项目概览不计入未分类整改');
 const counts=await page.locator('#projects [data-pp-correction-tab]').evaluateAll(nodes=>nodes.map(n=>Number(n.querySelector('span:last-child').textContent)));
 assert.equal(counts.length,5);
 assert.equal(counts[0],counts.slice(1).reduce((sum,n)=>sum+n,0));
 assert((await page.locator('#projects .pp-product small').allTextContents()).every(t=>validTypes.includes(t)));
 await page.locator('#projects [data-pp-type-tab="all"]').click();
 const board=async key=>{
  await page.locator('[data-qc-board-switch]').click();
  await page.locator('[data-qc-board="'+key+'"]').click();
 };
 await page.locator('#projects [data-pp-type-tab="自选开发"]').click();
 await page.locator('#pp-filter-department').selectOption(['采购部'],{force:true});
 const previousProjectFilters=await page.evaluate(()=>projectPanoramaAudit().state);
 assert.deepEqual([previousProjectFilters.type,previousProjectFilters.department,previousProjectFilters.riskDepartment],
  [['自选开发'],['采购部'],'采购部']);
 await board('pqm');
 assert.equal(await page.locator('#toast').innerText(),'以环境类-程相杰模拟链主看板。');
 assert.equal(await page.locator('.qc-navigation-toolbar a[href="#qc-management"]').innerText(),'部门管理');
 assert.equal(await page.locator('#qc-board-pqm #qc-management .sectionhead h2').innerText(),'部门管理');
 const projectPanel=page.locator('#qc-board-pqm #projects');
 await projectPanel.locator('[data-pp-category-tab="环境"]').waitFor();
 assert.equal(await projectPanel.locator('[data-pp-type-tab],[data-pp-blocker-department],[data-pp-risk-department],[data-pp-event-department],[data-pp-filter="department"],[data-pp-analysis-department],.pp-card-tools').count(),0);
 const projectScope=await page.evaluate(()=>projectPanoramaAudit());
 assert.equal(projectScope.state.distribution,'category');
 assert.deepEqual(projectScope.state.department,[]);
 assert(projectScope.scope.every(project=>project.category==='环境'));
 assert(new Set(projectScope.scope.map(project=>project.type)).size>1);
 await checkQualityRoleLifecycle(page);
 assert.equal(await page.locator('#qc-board-pqm > .section:not([hidden])').count(),8);
 assert.equal(await page.locator('#qc-board-pqm [data-gd-part="execution"]').count(),0);
 await page.locator('[data-gd-part="coordination"]').click();
 const work=await page.evaluate(()=>globalDiagnosisAudit().work.map(r=>({departments:r.departments,chain:r.categories,tab:r.keyType})));
 assert(work.length>0);
 for(const row of work){assert.deepEqual(row.departments,['品质中心']);assert(row.chain.includes('环境'))}
 for(const tab of ['project','high-risk']){
  const button=page.locator('#ai [data-gd-tab="'+tab+'"]');
  await button.click();
  assert.deepEqual(await page.locator('#ai [data-gd-department]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.gdDepartment,n.getAttribute('aria-pressed')])),[['品质中心','true']]);
  assert.equal(Number(await button.locator('span').first().innerText()),work.filter(row=>row.tab===tab).length);
 }
 assert.equal(Number(await page.locator('[data-gd-part="coordination"] .gd-card-number').innerText()),work.length);
 await page.locator('[data-gd-part="resource"]').click();
 assert.deepEqual(await page.locator('#ai [data-gd-department]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.gdDepartment,n.getAttribute('aria-pressed')])),[['品质中心','true']]);
 const deviations=await page.evaluate(()=>globalDiagnosisAudit().deviations.map(r=>({departments:r.departments,names:r.participants.map(p=>p.assignee)})));
 for(const row of deviations){assert.deepEqual(row.departments,['品质中心']);assert(row.names.length)}
 assert.equal(Number(await page.locator('[data-gd-part="resource"] .gd-card-number').innerText()),deviations.length);
 assert.equal(await page.locator('#ai [data-gd-deviation="demo-omission-two-checks"]').count(),1,'同链品质中心其他人承担的偏差也应可见');
 const visibleDemoIds=await page.evaluate(()=>globalDiagnosisAudit().deviations.map(r=>r.id));
 assert(visibleDemoIds.includes('pqm-demo-fan-noise')&&visibleDemoIds.includes('pqe-demo-return-review'),'同链两位工程师的偏差均应可见');
 const demo=page.locator('#ai [data-gd-deviation="pqm-demo-fan-noise"]');
 assert.match(await demo.innerText(),/塔式循环扇噪声复测/);
 assert.doesNotMatch(await demo.innerText(),/演示样例·/);
 assert.match(await demo.locator('[data-label="涉及人员"]').innerText(),/程相杰/);
 await demo.getByRole('button',{name:'查看依据'}).click();
 const evidence=page.locator('#dialogbody [data-gd-analysis-detail="pqm-demo-fan-noise"]');
 await evidence.locator('[data-gd-follow-evidence]').click();
 assert.match(await evidence.innerText(),/高速档读数为空/);
 await page.locator('#close').click();
 assert.deepEqual(await page.locator('[data-nsp-category]').evaluateAll(ns=>ns.map(n=>[n.dataset.nspCategory,n.getAttribute('aria-pressed')])),[['环境','true']]);
 const data=await page.evaluate(()=>{
  const a=globalDiagnosisAudit(),bySpu=new Map(referenceSampleAudit().spus.map(p=>[p.spuId,p.chain]));
  return {chains:[projectPanoramaAudit().scope.map(p=>p.category),dashboardLifecycleSnapshot().filteredChains.map(p=>p.name),
   dashboardNewProductsSnapshot().rows.map(p=>p.category),dashboardKeyProductsSnapshot().rows.map(p=>p.category)],
   risk:riskBoardPeriodAudit().filter(b=>[0,6,8].includes(b.kind)).map(b=>b.records.map(p=>bySpu.get(p.spuId))),
   work:[...a.work,...a.deviations].map(row=>row.categories),tasks:a.tasks.map(({task})=>[task.gdCategory,task.department])};
 });
 for(const rows of data.chains){assert(rows.length);assert(rows.every(v=>v==='环境'))}
 for(const rows of data.risk)assert(rows.every(v=>v===2));
 assert(data.work.every(row=>row.includes('环境')));
 for(const [chain,department] of data.tasks)assert.deepEqual([chain,department],['环境','品质中心']);
 assert.deepEqual(await page.locator('[data-qc-cost-category]').evaluateAll(ns=>ns.map(n=>n.dataset.qcCostCategory)),['环境']);
 const cost=page.locator('#qc-cost-benefit'),types=cost.locator('[data-qc-cost-type]');
 const labels=['全部','新品普通','新品专项','老品普通','老品专项'];
 assert.deepEqual(await types.evaluateAll(nodes=>nodes.map(n=>n.firstChild.textContent)),labels);
 assert.equal(await types.first().getAttribute('aria-selected'),'true');
 await cost.locator('[data-qc-cost-mode="year"]').click();
 const seen=new Set(),all=types.first(),count=async tab=>Number(await tab.locator('span').innerText());
 const detailIds=()=>cost.locator('[data-qc-product]').evaluateAll(nodes=>nodes.map(n=>n.dataset.qcProduct).sort());
 const allIds=await detailIds(),total=await count(all);
 let subtotal=0;
 for(const tab of (await types.all()).slice(1)){
  await tab.click();
  subtotal+=await count(tab);
  assert.equal(await tab.getAttribute('aria-selected'),'true');
  const ids=await cost.locator('[data-qc-product]').evaluateAll(nodes=>nodes.map(n=>n.dataset.qcProduct));
  assert.equal(ids.length,Number(await cost.locator('[data-qc-cost-status=""] span').innerText()));
  assert(ids.length>0&&ids.length<=Number(await tab.locator('span').innerText()));
  const type=await tab.getAttribute('data-qc-cost-type');
  assert((await cost.locator('.qc-cost-product small').allTextContents()).every(label=>label===type));
  for(const id of ids){assert(!seen.has(id));seen.add(id)}
  assert.equal(await cost.locator('#'+await tab.getAttribute('aria-controls')).count(),1);
 }
 assert.equal(total,subtotal);
 assert.deepEqual([...seen].sort(),allIds);
 await all.click();
 assert.deepEqual(await detailIds(),allIds);
 await page.locator('#ai [data-gd-part="tasks"]').click();
 assert.deepEqual(await page.locator('#ai [data-gd-department]').evaluateAll(ns=>ns.map(n=>[n.dataset.gdDepartment,n.getAttribute('aria-pressed')])),[['品质中心','true']]);
 assert.deepEqual(await page.locator('#ai [data-gd-category]').evaluateAll(ns=>ns.map(n=>[n.dataset.gdCategory,n.getAttribute('aria-pressed')])),[['环境','true']]);
 assert.equal(Number(await page.locator('#ai [data-gd-part="tasks"] .gd-card-number').innerText()),data.tasks.length);
 const peers=['王明洋','程相杰','张茗淳','魏涛','窦辉身'].sort();
 const ratings=page.locator('#qc-people-ratings');
 assert(await page.locator('#qc-management .pc-rating-period [data-pc-rating-month]').isVisible());
 assert.deepEqual(await ratings.locator('[data-pc-rating-person]').evaluateAll(nodes=>nodes.map(n=>n.dataset.pcRatingPerson).sort()),peers);
 assert.match(await ratings.innerText(),/5\s*\/\s*5 人/);
 await page.locator('[data-qc-people-view="metrics"]').click();
 assert.equal(await page.locator('[data-qc-metric]').count(),1);
 assert(await page.locator('#qc-role-pqm-summary').isVisible());
 assert.deepEqual(await page.locator('#qc-metric-pqm [data-qc-role-person]').evaluateAll(nodes=>nodes.map(node=>node.dataset.qcRolePerson).sort()),peers);
 assert.equal(await page.locator('#qc-metric-pqm .qc-metrics-table').count(),3);
 assert.deepEqual([...new Set(await page.locator('#qc-metric-pqm tbody:not(.pc-data-total) .qc-fixed-person').allTextContents())].sort(),peers);
 await page.locator('[data-qc-people-view="weekly"]').click();
 assert.equal(await page.locator('[data-qc-weekly-role]').count(),1);
 assert.deepEqual((await page.locator('[data-qc-weekly-person]').allTextContents()).sort(),peers);
 await page.locator('[data-qc-weekly-person="张茗淳"]').click();
 assert.equal(await page.locator('[data-qc-weekly-upload]').count(),0);
 await page.locator('[data-qc-weekly-person="程相杰"]').click();
 const template=await readFile(new URL('../../assets/templates/quality-weekly/pqm.xlsx',import.meta.url));
 await page.locator('[data-qc-weekly-upload]').click();
 const dialog=page.locator('#qc-weekly-import-dialog');
 await dialog.locator('input[type=file]').setInputFiles({name:'环境周报.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:editImportWorkbookCells(template,{D31:'环境样机复测'})});
 await dialog.locator('[data-qc-weekly-confirm]').click();await dialog.waitFor({state:'hidden'});
 await board('director');
 const restored=await page.evaluate(()=>projectPanoramaAudit().state);
 for(const key of ['type','department','blockerDepartment','riskDepartment','distribution'])assert.deepEqual(restored[key],previousProjectFilters[key]);
 await page.locator('[data-qc-weekly-person="程相杰"]').click();
 assert.equal(await page.locator('[data-qc-cell="D31"]').innerText(),'环境样机复测');
}
