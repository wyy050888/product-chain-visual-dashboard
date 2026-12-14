import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function verifyReportAssociations(){
 const shiftDate=(date,days)=>new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10);
 const runtime=vm.createContext({
  DATA_CUTOFF:'2026-12-06',shiftDate,gdRange:()=>({start:'2026-12-01',end:'2026-12-07'}),
  gdLogStatuses:{missing:'未提交',incomplete:'内容不完整',late:'逾期提交'},
  gdFocusMaterials:()=>({logs:[]})
 });
 vm.runInContext(readFileSync(new URL('../../src/modules/global-diagnosis/02-records.js',import.meta.url),'utf8'),runtime);
 const business={newProduct:{name:'样例新品'},product:{name:'样例产品'},
  by:source=>source?{name:source==='new'?'新品专项':source}:undefined};
 const weekly=()=>runtime.gdReports(business,true).find(row=>row.id==='report-cost-weekly');
 const pending=weekly();
 assert.deepEqual([pending.status,pending.missing,pending.due,pending.sourceName,pending.objectName],
  ['待提交',false,'2026-12-07','','未关联']);
 runtime.DATA_CUTOFF='2026-12-07';
 const overdue=weekly();
 assert.deepEqual([overdue.status,overdue.missing,overdue.sourceName,overdue.objectName],['未提交',true,'','未关联']);
 const submitted=runtime.gdReports(business,true).find(row=>row.id==='report-new-daily');
 assert.deepEqual([submitted.sourceName,submitted.objectName],['新品专项','样例新品']);
}

// 只验证现用四区入口与只读依据，不再断言已撤销的卡片和评分界面。
export async function diagnosisRebuild(page){
 verifyReportAssociations();
 const root=page.locator('#ai'),audit=()=>page.evaluate(()=>globalDiagnosisAudit());
 assert.deepEqual(await root.locator('#aigrid h3').allTextContents(),['重点工作清单','工作偏差预警','部门诊断','任务清单']);
 const taskIds=(await audit()).tasks.map(row=>row.task.id).sort();
 for(const part of ['coordination','resource','execution','tasks']){
  await root.locator('[data-gd-part="'+part+'"]').click();
  assert.equal(await root.locator('[data-gd-action="evidence"]').count(),0,'不恢复旧独立依据入口');
  assert.equal(await root.locator('[data-gd-part="closure"]').count(),0);
 }
 await root.locator('[data-gd-part="resource"]').click();
 const other=root.locator('[data-gd-other-departments]'),otherMenu=root.locator('#gd-ledger-other-menu');
 const departments=['发货部','计划管理部','订单管理部'];
 for(const name of departments){
  await other.click();
  assert.deepEqual(await otherMenu.locator('[data-gd-department]').evaluateAll(buttons=>buttons.map(button=>button.dataset.gdDepartment)),departments);
  await otherMenu.locator(`[data-gd-department="${name}"]`).click();
  assert.equal((await audit()).state.filters['resource/omission'].department,name);
  assert(await other.evaluate(button=>button.classList.contains('active')));
 }
 await root.locator('.gd-department-filter [data-gd-department="all"]').click();
 await root.locator('[data-gd-part="execution"]').click();
 assert(await root.getByRole('table',{name:'部门周报下载表'}).isVisible());
 const data=await audit();
 const inventoryEvidence=await page.evaluate(()=>{
  const required=['warehouse','transit','factoryAvailable','unproducedOrders','unrefurbishedUnits'];
  const rows=inventoryRiskAudit().all;
  const products=dashboardKeyProductsSnapshot().rows.filter(row=>Number.isFinite(row.stock?.totalCoverage15));
  const management=dashboardKeyProductManagementSnapshot();
  return {
   totalMatches:rows.length>0&&rows.every(row=>row.totalUnits===required.reduce((sum,key)=>sum+row[key],0)),
   shortageMatches:globalDiagnosisRiskSnapshot().sources.filter(row=>row.kind===3).some(row=>row.metrics.some(metric=>metric.name==='总可售天数')),
   keyProductsMatch:products.length>0&&products.every(({stock,stockRisks})=>
    stock.totalUnits===required.reduce((sum,key)=>sum+stock[key],0)&&stockRisks.includes('shortage')===(stock.totalCoverage15<30)),
   wordingClean:!/(工厂待检库存|工厂不良品库存)/.test(JSON.stringify(management.followups))
  };
 });
 assert.deepEqual(inventoryEvidence,{totalMatches:true,shortageMatches:true,keyProductsMatch:true,wordingClean:true});
 const stock={spuId:'DEMO',name:'演示产品',unproducedOrders:42};
 const context=vm.createContext({DATA_CUTOFF:'2026-11-14',shiftDate:()=> '2026-11-11',upSpus:new Map([[stock.spuId,stock]]),upProduct:p=>p,fmt:String});
 vm.runInContext(readFileSync(new URL('../../src/modules/global-diagnosis/03-omission-samples.js',import.meta.url),'utf8'),context);
 const [sample]=context.gdOmissionSamples({by:()=>({rows:[stock]})},[]);
 assert.equal(sample.sources[0].content,'未产订单：42件');
 assert.deepEqual(data.reports,[],'部门周报入口停用旧报告诊断结果');
 assert.equal(await root.locator('.gd-score,.gd-score-summary,[data-gd-rubric]').count(),0);
 assert.deepEqual(data.tasks.map(row=>row.task.id).sort(),taskIds,'查看周报下载表不新增任务');
 console.log('通过：现用四区、部门周报下载表、库存来源依据、只读查看不建任务');
}
