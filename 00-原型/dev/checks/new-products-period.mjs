import assert from 'node:assert/strict';
import {verifyNewProductOperatingTotals} from './new-products-overview.mjs';
const shown=date=>date.slice(2).replaceAll('-','/');
// 新增经营期间不新增成功标准；月与滚动期仍按截止季度考核。
export async function verifyNewProductPeriods(page){
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready',null,{timeout:60000});
 await page.locator('a[href="#new"]').click();
 const scope=page.locator('#time-new'),snapshot=()=>page.evaluate(()=>window.dashboardNewProductsSnapshot());
 const today=await page.evaluate(()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date()));
 const start=new Date(Date.parse(today+'T00:00:00Z')-29*86400000).toISOString().slice(0,10),quarter=Math.ceil(Number(today.slice(5,7))/3);
 const assertDeliveryPeriod=async ({success,timeliness},cutoff=success.end)=>{
  const year=Number(success.start.slice(0,4)),firstMonth=Number(success.start.slice(5,7));
  const periodEnd=new Date(Date.UTC(year,success.annual?12:firstMonth+2,0)).toISOString().slice(0,10);
  assert.deepEqual([timeliness.range.start,timeliness.range.end,timeliness.range.cutoff],[success.start,periodEnd,cutoff]);
  assert.equal(timeliness.annual,success.annual);
  const label=success.annual?success.start.slice(0,4)+'年':success.label;
  const {period}=await snapshot();
  const gradeLabel=period.mode==='month'?period.value+'月':label;
  assert.deepEqual(await page.locator('#newtop .nsp-period').allTextContents(),[label,gradeLabel,label,label,label,gradeLabel]);
  assert.equal(await page.locator('#newtop [data-nsp-delivery-mode] .num').innerText(),timeliness.planned?(timeliness.ontime/timeliness.planned*100).toFixed(1)+'%':'--');
  assert.equal(await page.locator('[data-nsp-assessment-mode]').count(),1);
  assert.equal(await page.locator('[data-nsp-assessment-mode]').getAttribute('data-nsp-assessment-mode'),success.annual?'year':'quarter');
 };
 assert.equal(await scope.locator('[data-time-mode="quarter"]').getAttribute('aria-pressed'),'true');
 assert.equal(await scope.locator('[data-time-value]').inputValue(),String(quarter));
 assert.deepEqual(await page.evaluate(()=>dashboardNewProductsSnapshot().period),{mode:'quarter',year:+today.slice(0,4),value:quarter});
 await scope.locator('[data-time-mode="day"]').click();
 const initial=await snapshot();
 assert.deepEqual(await scope.locator('[data-time-mode]').allTextContents(),['近30日','月','季','年']);
 assert.equal(initial.period.mode,'day');
 assert.equal(await scope.locator('select').count(),0,'滚动期不显示无关年月下拉');
 assert.equal(await page.locator('#product-date-trigger-new').innerText(),shown(start)+' — '+shown(today));
 assert.deepEqual((await page.locator('#newtable th').allTextContents()).slice(3,6),['GSV','销量','利润率']);
 assert.equal(initial.success.label,'Q'+quarter);assert.equal(initial.success.end,today);
 const overview=page.locator('#newtop');
 const trend=overview.locator('.nsp-sales-trend'),slider=trend.getByRole('slider');
 async function checkTrend(mode,rangeStart=start){
  const links=overview.locator('[data-nsp-group="assessment"] .nsp-kpi-link');
  assert.equal(await links.count(),3);
  assert(await links.evaluateAll(buttons=>buttons.every(button=>{
   const title=button.closest('.newmetric').firstElementChild.getBoundingClientRect();
   const link=button.getBoundingClientRect();
   return link.width>0&&title.right<=link.left&&Math.abs((title.top+title.bottom)-(link.top+link.bottom))<=2;
  })),mode+' 考核与明细按钮均对齐各卡片的标题行');
  const grain=mode==='day'?'month':mode;
  const size={month:12,quarter:8,year:2}[grain];
  assert.equal(await trend.getAttribute('data-trend-mode'),grain);
  assert.equal(await slider.getAttribute('aria-valuemax'),String(size));
  assert.equal(await trend.locator('.nsp-trend-axis span').count(),size);
  const columns=trend.locator('.nsp-trend-period');
  assert.equal(await columns.count(),size);
  // 日筛选下卡片按实际日期统计，趋势末列按当月统计。
  const card=overview.locator('[data-nsp-operating="spu"]');
  const soldMetric=overview.locator('[data-nsp-operating="sold"] .num');
  const soldCount=Number((await soldMetric.innerText()).replace(/[^0-9]/g,''));
  const salesValue=await overview.locator('[data-nsp-operating="sales"]').getAttribute('data-value');
  const efficiency=await overview.locator('[data-nsp-operating="efficiency"]').getAttribute('data-value');
  assert.equal(efficiency,soldCount&&salesValue?String(Number(salesValue)/1e6/soldCount):'','新品品效分母应与动销新品数一致');
  if(mode!=='day'){
   assert.equal(await card.locator('.num').innerText(),(await columns.last().locator('[data-nsp-fresh]').textContent())+'个');
   assert.equal(await soldMetric.innerText(),await columns.last().locator('[data-nsp-sold]').textContent()+'个');
  }
  assert(await columns.evaluateAll(nodes=>nodes.every((node,i)=>{
   const axis=node.parentElement.getBoundingClientRect();
   const center=axis.left+axis.width*(i+.5)/nodes.length;
   const [date,fresh,sold]=[...node.children].map(el=>el.getBoundingClientRect());
   return date.width>0&&fresh.top>=date.bottom&&sold.top>=fresh.bottom&&[date,fresh,sold].every(r=>Math.abs(r.left+r.width/2-center)<1);
  })),'各期上市数、动销数应依次对齐周期列');
  assert.deepEqual(await trend.locator('.nsp-axis-caption b').allTextContents(),['新品上市数','动销新品数']);
  assert(await trend.locator('.nsp-trend-frame').evaluate(el=>{
   const divider=getComputedStyle(el,'::after');
   return divider.borderTopWidth==='1px'&&divider.boxShadow==='none'
    &&[...el.querySelectorAll('.nsp-trend-period b')].every(cell=>cell.classList.contains('is-zero')===(cell.textContent==='0'));
  }),'只保留月份下方分隔线，零值保留数字并弱化');
  assert.equal(await overview.locator('.kpt-row,.nsp-sales-breakdown,.kpt-pickers').count(),0);
  assert.deepEqual(await trend.locator('.nsp-trend-metric span').allTextContents(),['新品GSV','新品GSV占比','利润率']);
  assert.doesNotMatch(await trend.innerText(),/NaN|Infinity/);
  await slider.press('Home');
  assert(await columns.first().evaluate(node=>node.classList.contains('is-current')));
  const [fresh,sold]=await columns.first().locator('b').allTextContents();
  assert((await slider.getAttribute('aria-valuetext')).includes('新品上市数 '+fresh+'个，动销新品数 '+sold+'个'));
  const year=Number(today.slice(0,4)),month=Number(today.slice(5,7))-1;
  const step={month:1,quarter:3,year:12}[grain];
  const first=new Date(Date.UTC(year,month-month%step-step*(size-1),1)).toISOString().slice(0,10);
  const launches=new Map(initial.filtered.map(row=>[row.seriesId,row.members.map(m=>m.actualLaunch).sort()[0]]));
  if(mode==='day'){
   const launched=[...launches.values()].filter(d=>d>=rangeStart&&d<=today).length;
   assert.equal(await card.locator('.num').innerText(),launched+'个');
   assert.match(await soldMetric.innerText(),/^\d+个$/);
  }
  const expected=Array.from({length:size},(_,i)=>{
   const offset=month-month%step-step*(size-1-i);
   const start=new Date(Date.UTC(year,offset,1)).toISOString().slice(0,10);
   const end=i===size-1?today:new Date(Date.UTC(year,offset+step,0)).toISOString().slice(0,10);
   return String([...launches.values()].filter(date=>date>=start&&date<=end).length);
  });
  assert.deepEqual(await columns.locator('[data-nsp-fresh]').allTextContents(),expected,'按简称最早上市日分期，后续型号不重复计数');
  if(grain==='month'){
   const crossYear=first.slice(0,4)!==today.slice(0,4);
   assert.equal(await trend.locator('.nsp-axis-caption').evaluate(el=>el.firstChild.textContent),crossYear?'周期':year+' 年');
   const labels=Array.from({length:size},(_,i)=>{
    const date=new Date(Date.UTC(year,month-size+1+i,1)),m=date.getUTCMonth()+1;
    return (crossYear&&(i===0||m===1)?String(date.getUTCFullYear()).slice(2)+'年':'')+m+'月';
   });
   assert.deepEqual(await columns.locator('span').allTextContents(),labels);
  }
  assert((await slider.getAttribute('aria-valuetext')).startsWith(shown(first)),'按截止日跨年回看完整周期');
  await slider.press('End');
  assert(await columns.last().evaluate(node=>node.classList.contains('is-current')));
  await columns.first().locator('[data-nsp-fresh]').hover();
  assert.equal(await slider.getAttribute('aria-valuenow'),'1');
  await trend.locator('h4').hover();
  assert.equal(await slider.getAttribute('aria-valuenow'),String(size));
  assert((await slider.getAttribute('aria-valuetext')).includes(shown(today)));
  if(mode!=='day'){
   const amount=async key=>Number(await overview.locator('[data-nsp-operating="'+key+'"]').getAttribute('data-value'));
   const values=(await trend.locator('.nsp-trend-metric strong').allTextContents()).map(v=>v.replaceAll(',',''));
   assert.deepEqual(values,[(await amount('sales')/1e6).toFixed(1)+'万',(await amount('share')).toFixed(1)+'%',(await amount('margin')).toFixed(1)+'%']);
  }
 }
 await checkTrend('day');
 assert.equal(await overview.locator('.nsp-kpis').count(),1);
 assert.equal(await overview.locator('.nsp-kpis .newmetric').count(),15);
 const structure=overview.locator('.kpm-structure-targets');
 assert.deepEqual(await structure.locator('thead th').allTextContents(),['等级','实际','目标','差额']);
 assert.deepEqual(await structure.locator('th[scope="row"]').allTextContents(),['S级','A级','B级','C级','合计']);
 async function checkStructure(annual=false){
  assert.equal(await structure.locator('h4').evaluate(h=>h.firstChild.textContent),'上新产品结构达成');
  assert.equal(await structure.locator('.metric-help').count(),0);
  const numbers=await structure.locator('[data-kpm-target-level]').evaluateAll(nodes=>nodes.map(row=>[...row.cells].slice(1).map(cell=>Number(cell.textContent.replace(/个$/,'')))));
  const selected=(await snapshot()).period;
  const monthly=selected.mode==='month';
  const target=[4,8,12,8].map(n=>annual?n*4:monthly?Math.floor(n/3)+Number((selected.value-1)%3<n%3):n);
  assert.deepEqual(numbers.map(row=>row[1]),[...target,target.reduce((sum,n)=>sum+n,0)]);
  assert(numbers.every(([actual,target,gap])=>Number.isInteger(actual)&&actual-target===gap));
  assert.equal(numbers[4][0],numbers.slice(0,4).reduce((sum,row)=>sum+row[0],0));
  const {successScope}=await snapshot();
  if(!monthly)assert.equal(numbers[4][0],successScope.filter(row=>row.current.sales>0).length,'上新结构按当期考核名单分级，含往季滚入，无销量不分级');
  assert.equal(parseInt(await overview.locator('[data-nsp-achievement="sa"] small b').innerText()),numbers[0][0]+numbers[1][0],'SA 与上新结构共用同一批产品');
  return numbers;
 }
 const dayStructure=await checkStructure();
 const share=overview.locator('[data-nsp-operating="share"]');
 // 取新品专项当前期间的同范围商品总额，产品管理有独立的日期及筛选条件。
 const types=['自研','自选','产品迭代'];
 const checkShare=async({filtered,shareFacts},selected='all')=>{
  const pool=filtered.filter(row=>row.inNewPool);
  const sum=rows=>rows.reduce((total,row)=>total+row.current.gsvCents,0);
  const {newGsv,totalGsv,byType}=shareFacts;
  assert(totalGsv>0,'当前筛选范围有商品业绩');
  assert.equal(newGsv,sum(pool),'分子按期末在池系列汇总，包含未归类新品');
  assert(Math.abs(shareFacts.share-newGsv/totalGsv*100)<1e-9,'占比取当前范围的分子和分母计算');
  const percent=cents=>(cents/totalGsv*100).toLocaleString('zh-CN',{minimumFractionDigits:1,maximumFractionDigits:1})+'%';
  assert.equal(await share.locator('strong').innerText(),percent(newGsv));
  const shown=selected==='all'?types:[];
  assert.equal(await share.locator('.nsp-project-shares').count(),Number(selected==='all'));
  if(!shown.length)return;
  await share.locator('.nsp-project-shares').hover();
  const tip=page.locator('#metric-tooltip .nsp-share-list');
  await tip.waitFor({state:'visible',timeout:3000});
  assert.deepEqual(await tip.locator('dt').allTextContents(),['自研','自选','迭代']);
  assert.deepEqual(await tip.locator('dd').allTextContents(),shown.map(type=>{
   const cents=sum(pool.filter(row=>row.developmentType===type));
   assert.equal(byType[type],cents);
   return percent(cents);
  }),'自研、自选和迭代分项共用当前筛选范围内的全部商品 GSV');
 };
 assert.equal(await share.locator('dt').count(),0);
 await checkShare(initial);
 for(const type of types){
  await page.locator(`#nsp-project-tabs [data-nsp-project="${type}"]`).click();
  const selected=await snapshot();
  assert.equal(selected.shareFacts.newGsv,initial.shareFacts.byType[type]);
  assert(selected.shareFacts.totalGsv<initial.shareFacts.totalGsv,type+'筛选同时缩小分母');
  await checkShare(selected,type);
 }
 await page.locator('#nsp-project-tabs [data-nsp-project="all"]').click();
 const restored=await snapshot();
 assert.deepEqual(restored.shareFacts,initial.shareFacts,'切回全部恢复原始分子、分母及占比');
 await checkShare(restored);
 assert.deepEqual(await overview.locator('.nsp-sales-kpis .newmetric > small').evaluateAll(nodes=>nodes.map(n=>n.firstChild.textContent.trim())),['环比','环比','环比','环比','环比']);
 assert.equal(await overview.locator('[data-nsp-delivery-mode="quarter"]').count(),1);
 const delivery=overview.locator('[data-nsp-delivery-mode]');
 assert.equal(await delivery.locator('.nsp-kpi-link,.nsp-detail-number').count(),0);
 await delivery.locator('.num').click();
 assert.ok(await page.locator('#overlay').isHidden(),'点击上线及时率不打开明细');
 await assertDeliveryPeriod(initial);
 await verifyNewProductOperatingTotals(page,initial.filtered.filter(p=>p.inNewPool));
 const other=await page.locator('#time-note-sales').innerText();
 await scope.locator('[data-time-mode="month"]').click();
 let state=await snapshot();assert.equal(state.period.mode,'month');
 await checkTrend('month');
 assert.equal(await scope.locator('[data-time-value]').inputValue(),String(Number(today.slice(5,7))));
 assert.equal(await page.locator('#time-note-new .period-range').innerText(),shown(today.slice(0,7)+'-01')+' — '+shown(today));
 assert.equal(state.success.label,'Q'+quarter,'月度沿用季度考核');assert.equal(state.success.end,today);
 await assertDeliveryPeriod(state);
 await verifyNewProductOperatingTotals(page,state.filtered.filter(p=>p.inNewPool));
 await checkStructure();
 assert.deepEqual(state.timeliness,initial.timeliness,'同一统计日切换日和月，及时率及项目范围一致');
 assert.deepEqual((await page.locator('#newtable th').allTextContents()).slice(3,6),['GSV','销量','利润率']);
 if(Number(today.slice(5,7))>1){
  await scope.locator('[data-time-value]').selectOption(String(Number(today.slice(5,7))-1),{force:true});state=await snapshot();
  const end=new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7))-1,0)).toISOString().slice(0,10);
  const q=Math.ceil(Number(end.slice(5,7))/3);
  assert.equal(state.success.label,'Q'+q);assert.equal(state.success.end,end,'季度考核不纳入所选月份之后的数据');
  await assertDeliveryPeriod(state,end);
 }
 await scope.locator('[data-time-mode="day"]').click();
 state=await snapshot();assert.equal(state.period.mode,'day');
 assert.deepEqual(state.rows.map(p=>p.current.gsvCents),initial.rows.map(p=>p.current.gsvCents),'切回近30天恢复同区间数据');
 await scope.locator('[data-time-mode="quarter"]').click();state=await snapshot();assert.equal(state.period.mode,'quarter');
 await checkTrend('quarter');
 await assertDeliveryPeriod(state);
 assert.deepEqual(await checkStructure(),dayStructure);
 assert.deepEqual(state.timeliness,initial.timeliness,'季度与同截止日的日模式采用相同项目范围');
 await verifyNewProductOperatingTotals(page,state.filtered.filter(p=>p.inNewPool));
 await scope.locator('[data-time-mode="year"]').click();state=await snapshot();assert(state.success.annual);assert.equal(state.success.label,today.slice(2,4)+'年');
 await checkTrend('year');
 await assertDeliveryPeriod(state);
 await checkStructure(true);
 const annualCard=overview.locator('[data-nsp-assessment-mode="year"]');
 await annualCard.getByRole('button',{name:'查看年度考核'}).click();
 const annualAssessment=await page.evaluate(()=>dashboardNewProductAssessmentSnapshot());
 assert.equal(annualAssessment.period.mode,'year');
 assert.equal(annualAssessment.assessment.end,today);
 assert.equal((await annualCard.locator('strong').innerText()).replace(/\s/g,''),annualAssessment.summary.rate.toFixed(1)+'%');
 await page.locator('#close').click();

 await verifyNewProductOperatingTotals(page,state.filtered.filter(p=>p.inNewPool));
 await scope.locator('[data-time-mode="day"]').click();
 const dateTrigger=page.locator('#product-date-trigger-new'),picker=page.locator('#product-date-popover');
 await dateTrigger.click();
 const customStart=new Date(Date.parse(today+'T00:00:00Z')-6*86400000).toISOString().slice(0,10);
 const chooseDay=date=>picker.locator('[data-range-date="'+date+'"]:not(.outside)');
 await chooseDay(customStart).click();
 await chooseDay(today).click();
 await checkTrend('day',customStart);
 await verifyNewProductOperatingTotals(page,(await snapshot()).filtered.filter(p=>p.inNewPool));
 await dateTrigger.click();await picker.locator('[data-range-preset="30"]').click();
 assert.equal(await page.locator('#time-note-sales').innerText(),other,'新品时间独立于销售达成');
 for(const width of [1920,1440,1024,390,320]){
  await page.setViewportSize({width,height:1080});
  assert(await page.locator('#new').evaluate(n=>n.scrollWidth<=n.clientWidth+2),'新品无横向溢出 '+width);
  assert(await scope.locator('[data-time-mode]').evaluateAll(ns=>ns.every(n=>n.getBoundingClientRect().width>0)));
 }
 await page.setViewportSize({width:1920,height:1080});
}
