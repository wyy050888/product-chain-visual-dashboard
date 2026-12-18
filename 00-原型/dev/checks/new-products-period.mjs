import assert from 'node:assert/strict';
import {verifyNewProductOperatingTotals} from './new-products-overview.mjs';
const shown=date=>date.slice(2).replaceAll('-','/');
// 新增经营期间不新增成功标准；月与滚动期仍按截止季度考核。
export async function verifyNewProductPeriods(page){
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready',null,{timeout:60000});
 await page.locator('a[href="#new"]').click();
 const scope=page.locator('#time-new'),snapshot=()=>page.evaluate(()=>window.dashboardNewProductsSnapshot());
 const initial=await snapshot(),today=await page.evaluate(()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date()));
 const start=new Date(Date.parse(today+'T00:00:00Z')-29*86400000).toISOString().slice(0,10),quarter=Math.ceil(Number(today.slice(5,7))/3);
 const assertDeliveryPeriod=async ({success,timeliness})=>{
  const year=Number(success.start.slice(0,4)),firstMonth=Number(success.start.slice(5,7));
  const periodEnd=new Date(Date.UTC(year,success.annual?12:firstMonth+2,0)).toISOString().slice(0,10);
  assert.deepEqual([timeliness.range.start,timeliness.range.end,timeliness.range.cutoff],[success.start,periodEnd,success.end]);
  assert.equal(timeliness.annual,success.annual);
  const card=page.locator('[data-nsp-delivery-mode="'+(success.annual?'year':'quarter')+'"]');
  assert.equal(await card.locator(':scope > span').textContent(),success.label+'新品上市及时率');
  assert.equal(await card.locator('small').innerText(),`按期完成 ${timeliness.ontime} / 应上市项目 ${timeliness.planned}`);
 };
 assert.deepEqual(await scope.locator('[data-time-mode]').allTextContents(),['近30日','月','季','年']);
 assert.equal(initial.period.mode,'day');
 assert.equal(await scope.locator('select').count(),0,'滚动期不显示无关年月下拉');
 assert.equal(await page.locator('#product-date-trigger-new').innerText(),shown(start)+' — '+shown(today));
 assert.deepEqual((await page.locator('#newtable th').allTextContents()).slice(3,6),['GSV','销量','利润率']);
 assert.equal(initial.success.label,'Q'+quarter);assert.equal(initial.success.end,today);
 const overview=page.locator('#newtop');
 const trend=overview.locator('.nsp-sales-trend'),cursor=trend.getByRole('slider');
 async function checkTrend(mode,days){
  assert.equal(await trend.getAttribute('data-trend-mode'),mode);
  const size=Number(await cursor.getAttribute('aria-valuemax'));
  assert.equal(size,days??({month:12,quarter:8,year:Math.min(5,Number(today.slice(0,4))-2024)})[mode]);
  await cursor.press('Home');
  assert.equal(await cursor.getAttribute('aria-valuenow'),'1');
  await cursor.press('End');
  assert.equal(await cursor.getAttribute('aria-valuenow'),String(size));
  assert((await cursor.getAttribute('aria-valuetext')).includes(shown(today)));
  const latest=await trend.locator('.nsp-trend-metric strong').allTextContents();
  const amount=async key=>Number(await overview.locator('[data-nsp-operating="'+key+'"]').getAttribute('data-value'));
  assert.deepEqual(await trend.locator('.nsp-trend-metric span').allTextContents(),['新品GSV','新品GSV占比','利润率']);
  assert.match(latest[1],/^\d+\.\d%$/);
  assert.equal(await trend.locator('.nsp-trend-plot [data-trend-key="share"] path').count(),1);
  assert.doesNotMatch(await trend.locator('.nsp-trend-plot').innerText(),/个/);
  if(mode!=='day'){
   assert.equal(latest[1],(await amount('share')).toFixed(1)+'%');
   assert.equal(latest[0].replaceAll(',',''),(await amount('sales')/1e6).toFixed(1)+'万');
   assert.equal(latest[2],(await amount('margin')).toFixed(1)+'%');
  }
 }
 await checkTrend('day',30);
 const year=today.slice(2,4)+'年',q='Q'+quarter;
 assert.deepEqual(await overview.locator('.nsp-sales-kpis .newmetric > span:first-child').allTextContents(),[
  '新品GSV','新品GSV占比','新品利润率','SPU个数','新品品效','平均客单价'
 ]);
 assert.deepEqual(await overview.locator('.nsp-project-kpis .newmetric > span:first-child').allTextContents(),[
  q+'新品销售成功率',year+'新品销售成功率',q+'新品目标成本达标率',
  q+'新品上市及时率',year+'新品上市及时率','已提货未销售'
 ]);
 const structure=overview.locator('.kpm-structure-targets');
 assert.deepEqual(await structure.locator('thead th').allTextContents(),['等级','实际','目标','差额']);
 assert.deepEqual(await structure.locator('th[scope="row"]').allTextContents(),['S级','A级','B级','C级','合计']);
 async function checkStructure(annual=false){
  assert.equal(await structure.locator('h4').textContent(),(annual?year:q)+'上新产品结构达成');
  assert.equal(await structure.locator('.metric-help').count(),0);
  const numbers=await structure.locator('[data-kpm-target-level]').evaluateAll(nodes=>nodes.map(row=>[...row.cells].slice(1).map(cell=>Number(cell.textContent.replace(/个$/,'')))));
  assert.deepEqual(numbers.map(row=>row[1]),annual?[16,32,48,32,128]:[4,8,12,8,32]);
  assert(numbers.every(([actual,target,gap])=>Number.isInteger(actual)&&actual-target===gap));
  assert.equal(numbers[4][0],numbers.slice(0,4).reduce((sum,row)=>sum+row[0],0));
  return numbers;
 }
 const dayStructure=await checkStructure();
 const share=overview.locator('[data-nsp-operating="share"]');
 // 产品管理台账已包含在池新品，分母只汇总一次。
 const products=await page.evaluate(()=>dashboardKeyProductsSnapshot().rows.map(row=>[row.spuId,row.facts.gsvCents]));
 const ids=new Set(products.map(([id])=>id));
 assert(initial.filtered.filter(p=>p.inNewPool).every(row=>ids.has(row.spuId)),'全量台账包含在池新品');
 const newGsv=initial.filtered.filter(p=>p.inNewPool).reduce((sum,row)=>sum+row.current.gsvCents,0);
 const totalGsv=products.reduce((sum,[,gsv])=>sum+gsv,0);
 assert.equal(await share.locator('strong').innerText(),(newGsv/totalGsv*100).toFixed(1)+'%');
 const types=['自研','自选'];
 const typeShares=types.map(type=>{
  const cents=initial.filtered.filter(p=>p.inNewPool&&p.developmentType===type).reduce((sum,p)=>sum+p.current.gsvCents,0);
  return (cents/totalGsv*100).toFixed(1)+'%';
 });
 assert.deepEqual(await share.locator('dt').allTextContents(),types);
 assert.deepEqual(await share.locator('dd').allTextContents(),typeShares);
 for(const [index,type] of types.entries()){
  await page.locator(`#nsp-project-tabs [data-nsp-project="${type}"]`).click();
  assert.equal(await share.locator('strong').innerText(),typeShares[index]);
  assert.deepEqual(await share.locator('dd').allTextContents(),types.map(t=>t===type?typeShares[index]:'--'));
 }
 await page.locator('#nsp-project-tabs [data-nsp-project="all"]').click();
 assert.deepEqual(await share.locator('dd').allTextContents(),typeShares);
 const count=overview.locator('[data-nsp-operating="spu"]');
 const unique=new Set(initial.filtered.filter(p=>p.inNewPool).flatMap(p=>p.members.map(m=>m.spuId))).size;
 assert.equal(await count.getAttribute('data-value'),String(unique));
 assert.equal(await count.locator('b').innerText(),(unique/ids.size*100).toFixed(1)+'%');
 assert.deepEqual(await overview.locator('.nsp-sales-kpis .newmetric > small').evaluateAll(nodes=>nodes.map(n=>n.firstChild.textContent.trim())),['环比','环比','环比','占比','环比','环比']);
 assert.equal(await overview.locator('[data-nsp-delivery-mode="quarter"] .metric-help').count(),1);
 assert.equal(await overview.locator('[data-nsp-delivery-mode="year"] .metric-help').count(),0);
 const annualCard=overview.locator('[data-nsp-assessment-mode="year"]');
 await annualCard.getByRole('button',{name:'查看年度考核'}).click();
 const annualAssessment=await page.evaluate(()=>dashboardNewProductAssessmentSnapshot());
 assert.equal(annualAssessment.period.mode,'year');
 assert.equal(annualAssessment.assessment.end,today);
 assert.equal((await annualCard.locator('strong').innerText()).replace(/\s/g,''),annualAssessment.summary.rate.toFixed(1)+'%');
 await page.locator('#close').click();
 await assertDeliveryPeriod(initial);
 await verifyNewProductOperatingTotals(page,initial.filtered.filter(p=>p.inNewPool),'近30日');
 const other=await page.locator('#time-note-sales').innerText();
 await scope.locator('[data-time-mode="month"]').click();
 let state=await snapshot();assert.equal(state.period.mode,'month');
 await checkTrend('month');
 assert.equal(await scope.locator('[data-time-value]').inputValue(),String(Number(today.slice(5,7))));
 assert.equal(await page.locator('#time-note-new .period-range').innerText(),shown(today.slice(0,7)+'-01')+' — '+shown(today));
 assert.equal(state.success.label,'Q'+quarter,'月度沿用季度考核');assert.equal(state.success.end,today);
 await assertDeliveryPeriod(state);
 await verifyNewProductOperatingTotals(page,state.filtered.filter(p=>p.inNewPool),Number(today.slice(5,7))+'月');
 assert.deepEqual(await checkStructure(),dayStructure);
 assert.deepEqual(state.timeliness,initial.timeliness,'同一统计日切换日和月，及时率及项目范围一致');
 assert.deepEqual((await page.locator('#newtable th').allTextContents()).slice(3,6),['GSV','销量','利润率']);
 if(Number(today.slice(5,7))>1){
  await scope.locator('[data-time-value]').selectOption(String(Number(today.slice(5,7))-1),{force:true});state=await snapshot();
  const end=new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7))-1,0)).toISOString().slice(0,10);
  assert.equal(state.success.label,'Q'+Math.ceil(Number(end.slice(5,7))/3));assert.equal(state.success.end,end,'历史月按月末截止');
  await assertDeliveryPeriod(state);
 }
 await scope.locator('[data-time-mode="day"]').click();
 state=await snapshot();assert.equal(state.period.mode,'day');
 assert.deepEqual(state.rows.map(p=>p.current.gsvCents),initial.rows.map(p=>p.current.gsvCents),'切回近30天恢复同区间数据');
 await scope.locator('[data-time-mode="quarter"]').click();state=await snapshot();assert.equal(state.period.mode,'quarter');
 await checkTrend('quarter');
 await assertDeliveryPeriod(state);
 assert.deepEqual(await checkStructure(),dayStructure);
 assert.deepEqual(state.timeliness,initial.timeliness,'季度与同截止日的日模式采用相同项目范围');
 await verifyNewProductOperatingTotals(page,state.filtered.filter(p=>p.inNewPool),'Q'+quarter);
 await scope.locator('[data-time-mode="year"]').click();state=await snapshot();assert(state.success.annual);assert.equal(state.success.label,today.slice(2,4)+'年');
 await checkTrend('year');
 await assertDeliveryPeriod(state);
 await checkStructure(true);
 await verifyNewProductOperatingTotals(page,state.filtered.filter(p=>p.inNewPool),today.slice(2,4)+'年');
 await scope.locator('[data-time-mode="day"]').click();
 const dateTrigger=page.locator('#product-date-trigger-new'),picker=page.locator('#product-date-popover');
 await dateTrigger.click();
 const customStart=new Date(Date.parse(today+'T00:00:00Z')-6*86400000).toISOString().slice(0,10);
 const chooseDay=date=>picker.locator('[data-range-date="'+date+'"]:not(.outside)');
 await chooseDay(customStart).click();
 await chooseDay(today).click();
 await checkTrend('day',7);
 await verifyNewProductOperatingTotals(page,(await snapshot()).filtered.filter(p=>p.inNewPool),'所选期间');
 await dateTrigger.click();await picker.locator('[data-range-preset="30"]').click();
 assert.equal(await page.locator('#time-note-sales').innerText(),other,'新品时间独立于销售达成');
 for(const width of [1920,1440,1024,390,320]){
  await page.setViewportSize({width,height:1080});
  assert(await page.locator('#new').evaluate(n=>n.scrollWidth<=n.clientWidth+2),'新品无横向溢出 '+width);
  assert(await scope.locator('[data-time-mode]').evaluateAll(ns=>ns.every(n=>n.getBoundingClientRect().width>0)));
 }
 await page.setViewportSize({width:1920,height:1080});
}
