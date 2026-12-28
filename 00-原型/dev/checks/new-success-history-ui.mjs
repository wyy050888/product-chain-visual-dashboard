import {openNewProductSpu} from './new-products-detail.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
export async function newSuccessHistoryUI(page){
 const snapshot=()=>page.evaluate(()=>dashboardNewProductsSnapshot()),audit=()=>page.evaluate(()=>dashboardNewProductAssessmentSnapshot());
 const reload=async time=>{await page.clock.setFixedTime(new Date(time));await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready')};
 await reload('2026-11-15T04:00:00Z');
 const initial=await snapshot();assert.equal(initial.filters.launchStart,'');assert.equal(initial.filters.launchEnd,'');
 const exited=initial.rows.filter(r=>r.successQuarters.includes('2026-Q3')&&!r.inNewPool);assert(exited.length,'样例包含Q3成功且已出池的产品');
 await page.locator('[data-nsp-filter-toggle]').click();
 assert.equal(await page.getByRole('button',{name:'首次成功季度筛选',exact:true}).count(),0,'删除重复的首次成功季度筛选');
 assert.equal(await page.locator('#new-linked-filter [data-nsp-assessment-entry]').count(),0,'筛选区不再重复放考核入口');
 assert.equal('successQuarter' in initial.filters,false,'不保留失去入口的隐藏筛选');
 const entry=page.locator('[data-nsp-assessment-mode="quarter"] [data-nsp-assessment-entry]');
 assert.equal(await entry.innerText(),'查看季度考核');
 assert.equal(await entry.count(),1);
 await page.locator('[data-nsp-assessment-mode="quarter"] .nsp-kpi-title').click();assert.equal(await page.locator('.nsp-assessment').count(),0,'普通标题不再隐式打开考核');
 await entry.click();let data=await audit();assert.equal(data.period.mode,'quarter');assert.equal(data.result,'all');
 assert.equal(await page.locator('[data-nsp-assessment-controls] [data-nsp-assess-year]').count(),1,'年份选择位于正文筛选行');
 assert.equal(await page.locator('[data-nsp-assessment-controls] [data-nsp-assess-kind]').count(),2,'考核周期使用正文分段切换');
 assert.deepEqual(await page.locator('[data-nsp-assess-results] [role=tab]').allTextContents(),['全部纳入 '+data.summary.total,'成功 '+data.summary.success,'不成功 '+(data.summary.total-data.summary.success)]);
 assert.equal(await page.locator('[data-nsp-assess-quarter]').count(),0,'季度下拉已由四季矩阵替代');assert.equal(data.period.value,4);
 assert.equal(await page.locator('[data-nsp-assess-results] [aria-selected=true]').getAttribute('data-nsp-assess-result'),'all');
 const table=page.locator('[data-nsp-assessment-table]');
 assert.deepEqual(await table.locator('th').allTextContents(),['SPU系列','产品简称','上市日期','上市天数','GSV','利润率','总退','售价','上市季度','渠道供价','操作']);
 const cells=table.locator('tbody tr').first().locator('td');
 const id=await cells.last().locator('[data-nsp-assess-product]').getAttribute('data-nsp-assess-product');
 const product=data.rows.find(p=>p.spuId===id),main=product.platformFacts.filter(f=>f.gsvCents>0).sort((a,b)=>b.gsvCents-a.gsvCents)[0];
 const status=product.successAssessment.success?'成功':'不成功';
 assert.equal(await cells.first().locator('.nsp-spu-cell > :first-child').getAttribute('aria-label'),status);
 const typeTag=cells.first().locator('.nsp-spu-names + [data-nsp-primary-channel] + .nsp-assessment-project-type');
 if(product.developmentType==='-')assert.equal(await cells.first().locator('[data-project-type]').count(),0);
 else{
  assert.equal(await typeTag.innerText(),product.developmentType);
  assert(await typeTag.evaluate(tag=>{const name=tag.previousElementSibling.getBoundingClientRect(),badge=tag.getBoundingClientRect();return badge.left>=name.right&&badge.left-name.right<=5&&badge.height<=16}));
 }
 assert.equal(await cells.nth(2).innerText(),product.actualLaunch.slice(2).replaceAll('-','/'));
 assert.equal(await cells.nth(3).innerText(),((Date.parse(data.assessment.end)-Date.parse(product.actualLaunch))/86400000+1)+'天');
 const quarter=Math.ceil(Number(product.actualLaunch.slice(5,7))/3);
 const quarterTag=cells.nth(8).locator('.nsp-launch-quarter');
 assert.equal(await quarterTag.innerText(),`${product.actualLaunch.slice(2,4)}/Q${quarter}`);
 assert.equal(await quarterTag.evaluate(tag=>getComputedStyle(tag).backgroundColor),
  ['rgb(234, 242, 255)','rgb(231, 245, 242)','rgb(255, 243, 229)','rgb(241, 236, 255)'][quarter-1]);
 const channel=cells.first().locator('[data-nsp-primary-channel]');
 assert.equal(await channel.getAttribute('data-nsp-primary-channel'),main.platform);
 assert.equal(await channel.innerText(),'');
 assert.equal(await channel.locator('img').getAttribute('alt'),main.platform);
 const price=cents=>Number.isFinite(cents)?(cents/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})+'元':'—';
 assert.equal(await cells.nth(7).innerText(),price(product.guidePriceCents));
 assert.equal(await cells.nth(9).innerText(),price(product.primarySales.supplyCents));
 assert.match(await cells.nth(9).locator('span').getAttribute('title'),/原始销量最高的SKU/);
 assert.equal(data.summary.total,initial.success.total);assert.equal(data.summary.success,initial.success.success);
 await page.locator('[data-nsp-assess-matrix="3"][data-nsp-assess-chain="all"][data-nsp-assess-pool="all"]').first().click();data=await audit();assert(exited.every(r=>data.rows.some(v=>v.spuId===r.spuId)),'历史考核名单包含后来已出池产品');
 await page.locator('[data-nsp-assess-result="success"]').click();data=await audit();
 assert.deepEqual(data.rows.filter(r=>r.successAssessment.success).map(r=>r.spuId).sort(),initial.rows.filter(r=>r.successQuarters.includes('2026-Q3')).map(r=>r.spuId).sort(),'季度成功名单覆盖原首次成功季度查询');
 assert(data.rows.filter(r=>r.successAssessment.success).every(r=>r.successAssessment.firstSuccess.quarter==='2026-Q3'));
 await page.locator('[data-nsp-assess-result="all"]').click();data=await audit();
 const all=data.rows.length,success=data.summary.success;assert.equal(await page.locator('[data-nsp-assess-result="all"]').innerText(),'全部纳入 '+all);assert.equal(await page.locator('[data-nsp-assess-result="failure"]').innerText(),'不成功 '+(all-success));
 await openNewProductSpu(page.locator('[data-nsp-assess-product]').first());await page.locator('.up-detail').waitFor();await page.locator('#close').click();await page.locator('.nsp-assessment').waitFor();assert.equal((await audit()).period.value,3);assert.equal(await page.locator('[data-nsp-assess-results] [aria-selected=true]').getAttribute('data-nsp-assess-result'),'all');assert.equal(await page.locator('[data-nsp-assessment-controls] [data-nsp-assess-year]').inputValue(),'2026');await page.locator('[data-nsp-assess-result="failure"]').click();assert.equal((await audit()).result,'failure','返回后查询交互仍生效');await page.locator('#close').click();assert.deepEqual((await snapshot()).filters,initial.filters);
 for(const result of ['success','all']){
  await page.locator('[data-nsp-assessment-mode="quarter"] [data-nsp-assessment="'+result+'"]').click();data=await audit();
  assert.equal(data.result,result);assert.equal(data.summary.total,initial.success.total);assert.equal(data.summary.success,initial.success.success);
  await page.locator('#close').click();
 }
 assert.deepEqual((await snapshot()).period,initial.period,'历史考核不回写主表期间');
 await page.locator('#time-new [data-time-mode="year"]').click();
 const annual=await snapshot();await page.getByRole('button',{name:'查看年度考核'}).click();data=await audit();
 for(const row of data.rows){
  const main=row.platformFacts.filter(f=>f.gsvCents>0).sort((a,b)=>b.gsvCents-a.gsvCents)[0];
  assert.equal(row.primarySales?.channel,main?.platform,'年度主销渠道取整期累计GSV最高的平台');
  assert.equal(row.priceCents,row.guidePriceCents);
  assert.equal(row.priceCents,row.primarySales?.priceCents??null);
 }
 assert.equal(data.period.mode,'year','年度视图中的文字入口进入年度考核');assert.equal(data.period.year,annual.period.year);assert.equal(data.assessment.end,annual.success.end);
 await page.locator('#close').click();await page.locator('[data-nsp-assessment-mode="year"] [data-nsp-assessment="success"]').click();data=await audit();
 assert.equal(data.period.mode,'year','年度卡片数字仍进入独立年度考核');assert.equal(data.summary.total,annual.success.total);assert.equal(data.summary.success,annual.success.success);
 await page.locator('#close').click();await page.locator('#time-new [data-time-mode="day"]').click();
 const evidence=path.resolve('../outputs/new-success-review');fs.mkdirSync(evidence,{recursive:true});
 for(const width of [1920,1440,1024,390,320]){
  await page.setViewportSize({width,height:1080});
  const layout=await entry.evaluate(button=>{
   const rect=button.getBoundingClientRect(),card=button.closest('.newmetric'),box=card.getBoundingClientRect(),counts=card.querySelector('small').getBoundingClientRect(),value=card.querySelector('.num').getBoundingClientRect(),style=getComputedStyle(button);
   return {rect:rect.toJSON(),box:box.toJSON(),buttonOverlapsCounts:rect.left<counts.right&&rect.right>counts.left&&rect.top<counts.bottom&&rect.bottom>counts.top,valueBottom:value.bottom,border:style.borderTopWidth,background:style.backgroundColor,cardOverflow:card.scrollWidth-card.clientWidth};
  });
  assert.equal(layout.border,'0px');assert.equal(layout.background,'rgba(0, 0, 0, 0)','入口为无底色文字按钮');
  assert(layout.rect.left>=layout.box.left&&layout.rect.right<=layout.box.right&&layout.rect.bottom<=layout.box.bottom,'考核入口保持在卡片内 '+width);
  assert(layout.rect.top>=layout.valueBottom&&!layout.buttonOverlapsCounts,'底部入口不遮挡主值及纳入数量 '+width);
  assert(layout.cardOverflow<=1,'卡片不横向溢出 '+width);
  assert(await page.locator('#new').evaluate(n=>n.scrollWidth<=n.clientWidth+2),'新品模块无横向溢出 '+width);
  if([1920,390].includes(width)){
   await page.locator('#newtop').screenshot({path:path.join(evidence,'assessment-entry-'+width+'.png')});
  }
  await entry.click();
  assert(await page.locator('#dialogbody').evaluate(n=>n.scrollWidth<=n.clientWidth+2),'考核正文仅表格内部横向滚动 '+width);
  const controls=await page.locator('.nsp-assessment-head-controls').boundingBox(),dialog=await page.locator('#dialog').boundingBox();
  assert(controls.x>=dialog.x&&controls.x+controls.width<=dialog.x+dialog.width,'筛选控件不超出抽屉 '+width);
  assert(await page.locator('[data-nsp-assess-results]').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'三个结果Tab完整展示 '+width);
  if([1920,390].includes(width))await page.locator('#dialog').screenshot({path:path.join(evidence,'assessment-result-tabs-'+width+'.png')});
  await page.locator('#close').click();
  if(![1920,390].includes(width))continue;
  await page.setViewportSize({width,height:1080});const help=page.locator('[data-nsp-assessment-help]');await help.scrollIntoViewIfNeeded();await page.mouse.move(0,0);
  if(width===390){
   await help.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await help.press('Enter');
  }
  else await help.hover();
  const tooltip=page.locator('#metric-tooltip');await tooltip.waitFor({state:'visible'});assert((await tooltip.getAttribute('class')).includes('metric-tooltip-nsp-assessment'));assert.match(await tooltip.innerText(),/当季/);assert.match(await tooltip.innerText(),/跨年/);assert(!/90|120|从上线累计/.test(await tooltip.innerText()));
  const rect=await tooltip.boundingBox();assert(rect.x>=7&&rect.x+rect.width<=width-7);await page.screenshot({path:path.join(evidence,'success-tooltip-'+width+'.png')});await page.mouse.move(0,0);
 }
 await page.setViewportSize({width:320,height:1080});assert(await page.locator('#new').evaluate(n=>n.scrollWidth<=n.clientWidth+2));
 await page.setViewportSize({width:1920,height:1080});await reload('2027-01-15T04:00:00Z');const cross=await snapshot();assert.equal(cross.filters.launchStart,'');assert(cross.successScope.some(r=>r.successAssessment.included&&r.successAssessment.carried),'跨年滚入不被默认上市年份排除');await page.locator('[data-nsp-assessment="all"]').first().click();data=await audit();assert(data.rows.length>0);assert(data.rows.every(r=>r.actualLaunch<'2027-01-01'&&r.successAssessment.carried));assert.equal(data.matrix.periods.filter(p=>!p.available).length,3,'未到的季度不可选择');await page.locator('#close').click();
 await reload('2026-12-21T04:00:00Z');
 await page.locator('#time-new [data-time-mode="month"]').click();
 let members;
 for(const month of ['8','9']){
  await page.locator('#time-new [data-time-value]').selectOption(month);
  const monthly=await snapshot(),end=month==='8'?'2026-08-31':'2026-09-30';
  assert.deepEqual([monthly.success.start,monthly.success.end,monthly.success.success,monthly.success.total],['2026-07-01','2026-09-30',1,16]);
  assert(monthly.rows.every(row=>row.actualLaunch<=end),'季度名单不影响当月新品明细');
  const card=page.locator('[data-nsp-assessment-mode="quarter"]');
  assert.equal(await card.locator('strong').textContent(),'6.3%');
  await card.locator(month==='8'?'[data-nsp-assessment-entry]':'[data-nsp-assessment="all"]').click();
  data=await audit();
  assert.deepEqual(data.summary,monthly.success);
  const ids=data.rows.map(row=>row.seriesId).sort();
  if(members)assert.deepEqual(ids,members,'同季度不同月份纳入名单一致');
  members=ids;
  await page.locator('[data-nsp-assess-kind="year"]').click();
  assert.equal((await audit()).assessment.end,end,'年度仍统计到所选月末');
  await page.locator('[data-nsp-assess-kind="quarter"]').click();
  assert.deepEqual((await audit()).summary,monthly.success,'切回季度后还原卡片范围');
  await page.locator('#close').click();
 }
}
