import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// 完成数只说明拟跳转条件，不改项目查询、不跳模块、不打开下市产品抽屉。
export async function lifecycleProjectLinks(page){
 await page.locator('a[href="#lifecycle"]').click();
 const types=['自研','自选','自研','自选','产品迭代','品质整改','创新研发'];
 const notice=(stage,period)=>stage===7?'点击跳转产品中心-预下市，筛选条件为：\n下市时间 = '+period:
  stage<2?'项目类型 = '+types[stage]+'\n产品简称首次上市日期 = '+period:
  '点击跳转项目列表，筛选条件为：\n项目类型 = '+types[stage]+'\n立项日期 = '+period+'\n项目状态 ≠ 已取消、已暂停';
 // 同一天的完成记录中，取消/暂停不计入五类立项规划。
 const ctx=vm.createContext({window:{},filterCatalog:{chainByIndex:[]},periodFor:()=>({year:2026,mode:'month',value:10}),bounds:()=>({start:'2026-10-01',cutoff:'2026-10-31'}),ppProjectType:type=>type,pfCategory:row=>row.category,ppDate:value=>value,lifeChainMonthFacts:()=>[],renderLife:()=>{}});
 vm.runInContext(fs.readFileSync(new URL('../../src/modules/project-panorama/14-lifecycle-links.js',import.meta.url),'utf8'),ctx);
 for(const [stage,type] of ['自研开发','自选开发','自研开发','自选开发','产品迭代','品质整改','创新研发'].entries()){
  if(stage<2)continue;
  ctx.ppSourceRows=()=>['未开始','进行中','已完成','已暂停','已取消','已暂停/取消'].map((projectState,id)=>({id,type,category:'环境',projectState,actual:'2026-10-01',started:'2026-10-01'}));
  assert.deepEqual(Array.from(ctx.ppLifecycleCompletedProjects(stage,'period'),row=>row.projectState),['未开始','进行中','已完成']);
 }
 // 同一简称只计一次，跨季追加型号不重复计入，未分类不摊入自研或自选。
 vm.runInContext(fs.readFileSync(new URL('../../src/modules/new-products/01-first-launch.js',import.meta.url),'utf8'),ctx);
 const launch=(seriesId,developmentType,actualLaunch='2026-10-05')=>({seriesId,developmentType,actualLaunch,members:[],category:'环境'});
 Object.assign(ctx,{nspEligibleProduct:row=>row.developmentType!=='品质整改',upIdentity:r=>r,upProduct:r=>r,nspSeriesFor:()=>launch('earlier','自选','2026-09-02'),
  productRows:()=>[launch('a','自研'),launch('a','自研'),launch('b','自选'),launch('c','-'),launch(null,'自选')]});
 for(const [stage,id] of ['a','b'].entries()){
  assert.deepEqual(Array.from(ctx.ppLifecycleCompletedProjects(stage,'period'),row=>row.seriesId),[id]);
 }
 const before=await page.evaluate(()=>({state:projectPanoramaAudit().state,period:dashboardPeriodSnapshot().modules.projects}));
 const hash=new URL(page.url()).hash;
 await page.locator('#time-lifecycle [data-time-year]').selectOption('2025');
 for(const mode of ['month','quarter','year']){
  await page.locator(`#time-lifecycle [data-time-mode="${mode}"]`).click();
  if(mode!=='year')await page.locator('#time-lifecycle [data-time-value]').selectOption(mode==='month'?'2':'3');
  for(let stage=0;stage<8;stage++){
   const selected=await page.evaluate(()=>dashboardLifecycleSnapshot().stage);
   await page.locator(`#lifecards [data-life="${stage}"]`).locator('[data-lt-card-actual]').first().click();
   assert.equal(await page.locator('#toast').innerText(),notice(stage,mode==='year'?'2025年':mode==='month'?'2025年2月':'2025年第3季度'));
   assert.equal((await page.evaluate(()=>dashboardLifecycleSnapshot())).stage,selected,'卡片完成数字不切换规划');
   await page.locator(`#lifecards [data-life="${stage}"]`).locator('h3').click();
   const facts=await page.evaluate(()=>dashboardLifecycleSnapshot());
   assert.equal(facts.summary.actual,facts.chains.reduce((sum,row)=>sum+row.actual,0));
   for(const scope of mode==='year'?['period']:['period','year']){
    const period=scope==='year'||mode==='year'?'2025年':mode==='month'?'2025年2月':'2025年第3季度';
    const expected=notice(stage,period);
    const buttons=page.locator(`#lifetable [data-life-completed="${scope}"]`);
    assert.equal(await buttons.count(),5,'汇总及四个品链都保留完成数字入口');
    for(let row=0;row<5;row++){
     await buttons.nth(row).click();
     assert(await page.locator('#toast').isVisible());
     assert.equal(await page.locator('#toast').innerText(),expected+(row?'\n链群 = '+facts.chains[row-1].name:''));
     assert(await page.locator('#overlay').isHidden());
     assert.equal(new URL(page.url()).hash,hash);
    }
   }
   assert.deepEqual(await page.evaluate(()=>({state:projectPanoramaAudit().state,period:dashboardPeriodSnapshot().modules.projects})),before);
   assert.equal((await page.evaluate(()=>dashboardLifecycleSnapshot())).stage,stage);
  }
 }
 await page.locator('#time-lifecycle [data-time-mode="month"]').click();
 await page.locator('#time-lifecycle [data-time-year]').selectOption('2026');
 await page.locator('#time-lifecycle [data-time-mode="quarter"]').click();
 await page.locator('#time-lifecycle [data-time-value]').selectOption('4');
 for(const stage of [1,0]){
  await page.locator(`#lifecards [data-life="${stage}"] h3`).click();
  const {summary,quarter,year}=await page.evaluate(stage=>({
   summary:dashboardLifecycleSnapshot().summary,quarter:lifecycleProjectCompletionAudit(stage).records,
   year:lifecycleProjectCompletionAudit(stage,'year').records
  }),stage);
  assert.equal(summary.actual,quarter.length);
  assert.equal(summary.yearActual,year.length);
  assert.equal(new Set(year.map(row=>row.seriesId)).size,year.length);
  assert(quarter.every(row=>row.actualLaunch>='2026-10-01'&&row.type===types[stage]));
  if(stage===1)assert.equal(year.find(row=>row.seriesId==='new-series-heater-voice')?.actualLaunch,'2026-09-14');
 }
 await page.locator('#time-lifecycle [data-time-mode="month"]').click();
 console.log('通过：八类规划完成数Toast、月/季/年及年度列、汇总/品链、零值可点、无跳转/抽屉及项目条件保持');
}
