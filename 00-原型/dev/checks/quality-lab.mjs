import assert from 'node:assert/strict';
export async function qualityLab(page){
 await page.goto(new URL('品质中心.html#qc-board-lab',page.url()).href);
 const board=page.locator('#qc-board-lab'),p=board.locator('#qc-management'),s=board.locator('#qc-lab-samples'),o=board.locator('#qc-lab-orders'),f=board.locator('#qc-lab-faults');
 await p.locator('[data-qc-people-view="ratings"]').waitFor();
 assert.deepEqual(await p.locator('[data-qc-people-view]').allTextContents(),['人员评分','人员指标大盘','人员周报']);
 assert.equal(await p.locator('.sectionhead h2').innerText(),'人员管理');
 assert.equal(await p.locator('.qc-cost-summary,[data-lb-search],[data-lb-demo]').count(),0);
 assert(await p.locator('#qc-people-ratings').isVisible());
 const labNames=['屈晨晨','宋文毫','韩强强','刘炜'];
 const scoreNames=await p.locator('[data-pc-rating-person]').evaluateAll(els=>els.map(e=>e.dataset.pcRatingPerson));
 assert(scoreNames.length&&scoreNames.every(n=>labNames.includes(n)||n==='宋文豪'));
 assert.equal(await board.locator('[data-lab-section]').count(),3);
 for(const section of [s,o,f]){
  assert.equal(await section.locator('.qc-cost-summary>div').count(),4);assert(await section.locator('.qc-cost-chart').count());
  assert.equal(await section.locator('.qc-cost-summary svg').count(),0);
  assert.equal(await section.locator('[data-lb-search]').count(),1);
  const detail=section.locator('[data-lb-results] .pc-data-scroll');
  assert(await detail.locator('thead tr').evaluate(row=>row.getBoundingClientRect().height<65),'专项列头应保持紧凑');
 }
 const progress=s.locator('.qc-distribution').first();
 assert(await progress.evaluate(chart=>chart.clientWidth>=chart.parentElement.clientWidth-4),'样机进度图应占满图表区域');
 assert.deepEqual(await progress.locator('.qc-chart-columns .pp-distribution-counts>span').allTextContents(),['按时完成','延期完成','未完成']);
 assert.equal(await s.locator('.qc-cost-summary dt').nth(1).innerText(),'按时完成');
 const orderProgress=o.locator('.qc-distribution').first();
 assert.deepEqual(await orderProgress.locator('.qc-chart-columns .pp-distribution-counts>span').allTextContents(),['按时完成','延期完成','未完成']);
 assert(await progress.evaluate(chart=>{
  const row=chart.querySelector('.pp-bars>.pp-link');
  const heads=[...chart.querySelectorAll('.qc-chart-columns .pp-distribution-counts>span')];
  const values=[...row.querySelectorAll('.pp-distribution-counts>b')];
  const center=node=>node.getBoundingClientRect().left+node.getBoundingClientRect().width/2;
  return row.querySelector('.pp-bar-line').getBoundingClientRect().left-row.getBoundingClientRect().left<=144&&
   heads.every((head,i)=>Math.abs(center(head)-center(values[i]))<1);
 }),'条形靠近左侧标签，右侧图例和数字逐列对齐');
 const resultCharts=s.locator('.qc-distribution').filter({has:page.locator('[data-lb-result-scope]')});
 assert.equal(await resultCharts.count(),2);
 const resultTotals=chart=>chart.locator('.pp-bars>.pp-link').evaluateAll(rows=>rows.reduce((sum,row)=>{
  const values=[...row.querySelectorAll('.pp-distribution-counts>b')].map(n=>Number(n.textContent));
  return [sum[0]+values[0],sum[1]+values[1]];
 },[0,0]));
 const chain=page.locator('[data-lb-result-scope="chain"]'),supplier=page.locator('[data-lb-result-scope="supplier"]');
 for(const selector of [chain,supplier])await selector.selectOption('all');
 const overall=await resultTotals(resultCharts.first());
 assert.deepEqual(await resultTotals(resultCharts.last()),overall);
 assert.equal(overall[1],Number(await s.locator('.qc-cost-summary dd').last().evaluate(el=>el.firstChild.textContent.trim())));
 await supplier.selectOption('明泰');
 assert.deepEqual(await resultTotals(resultCharts.last()),[3,6]);
 assert.deepEqual(await resultTotals(resultCharts.first()),overall);
 await chain.selectOption('清洁');
 // 清洁链另有两笔待确品，超出现有样机测试的七个阶段。
 assert.deepEqual(await resultTotals(resultCharts.first()),[0,14]);
 assert.equal(await p.locator('[data-lb-mode="week"]').count(),0);
 await p.locator('[data-qc-people-view="metrics"]').click();
 assert.equal(await p.locator('[data-qc-metric]').count(),1);
 const matrix=await p.locator('#qc-metric-lab table').innerText();for(const n of labNames)assert(matrix.includes(n));
 await p.locator('[data-qc-people-view="weekly"]').click();
 assert.deepEqual((await p.locator('[data-qc-weekly-person]').allTextContents()).sort(),labNames.sort());
 assert.equal(await p.locator('[data-qc-weekly-role]').count(),1);
 assert(await p.locator('[data-qc-weekly-week]').isVisible());
 assert.equal(await board.locator('[data-lb-demo]').count(),0);
 assert.doesNotMatch(await board.innerText(),/演示样本|补充样本|样例数据|样本数据|DEMO-/);
 assert.equal(await s.locator('.qc-cost-list-heading h3').innerText(),'未完成样机测试清单');
 assert.equal(await s.locator('[data-lb-group="status"]').count(),0);
 const sampleResults=s.locator('[data-lb-results]');
 assert.deepEqual((await sampleResults.locator('thead th').allTextContents()).slice(0,8),
  ['测试编号','需求完成日期','预计完成日期','产品类目','制造商','品牌','产品名称','产品型号']);
 const unfinishedCount=Number(await s.locator('.qc-cost-summary dd').nth(2).evaluate(el=>el.firstChild.textContent.trim()));
 assert.equal(await sampleResults.locator('tbody tr').count(),unfinishedCount);
 const initialRows=await sampleResults.innerText();
 await s.locator('[data-lb-chart="band"][data-segment="延期完成"]').first().click();
 assert.equal(await sampleResults.innerText(),initialRows,'点击完成类柱段不能带出已完成记录');
 await s.locator('[data-lb-chart="band"][data-value="自选-封样"][data-segment="未完成"]').click();
 assert.equal(await s.locator('button[data-lb-chart="band"][data-value="自选-封样"]').getAttribute('aria-pressed'),'true');
 assert.deepEqual(await sampleResults.locator('thead th').allTextContents(),[
  '测试编号','需求完成日期','预计完成日期','产品类目','制造商','品牌','产品名称','产品型号','测试日期','测试结果','产品测试状态','测试阶段',
  '品牌（竞品）','产品名称（竞品）','产品型号（竞品）','测试日期（竞品）','竞品测试状态','对比结果','送样单位','送样人','测试人','备注','不合格描述','父记录'
 ]);
 const selectedSample=sampleResults.locator('tbody tr').first();
 assert.equal(await selectedSample.locator('td').nth(10).textContent(),'未完成');
 assert.equal(await selectedSample.locator('td').nth(11).textContent(),'封样测试');
 assert.match(await s.locator('[data-lb-results]').innerText(),/M18/);
 await s.locator('[data-lb-search]').fill('找不到的编号');assert.match(await s.locator('[data-lb-results]').innerText(),/暂无符合条件|无匹配/);
 await s.locator('[data-lb-search]').fill('M18');assert.match(await s.locator('[data-lb-results]').innerText(),/M18/);
 assert.match(await f.locator('.qc-cost-charts').innerText(),/不出雾/);
 assert.equal(await o.locator('.qc-cost-list-heading h3').innerText(),'未完成派单测试清单');
 assert.equal(await o.locator('[data-lb-group="status"]').count(),0);
 assert.doesNotMatch(await o.locator('.qc-cost-charts').innerText(),/截至|已登记|未填写/);
 const orderResults=o.locator('[data-lb-results]');
 assert.deepEqual(await orderResults.locator('thead th').allTextContents(),[
  '序号','产品类目','计划拍单月份','拍单工程师','拍单平台','拍单测试日期','拍单测试产品','测试结论','主要不良现象','产品测试问题',
  '不良照片','改善措施','PQM&PQE','改善效果确认','闭环日期','备注'
 ]);
 assert.deepEqual(await orderResults.locator('tbody td:nth-child(6)').allTextContents(),['—','—']);
 const orderRows=await orderResults.locator('tbody').innerText();
 await orderProgress.locator('[data-segment="按时完成"]').first().click();
 assert.equal(await orderResults.locator('tbody').innerText(),orderRows);
 await o.locator('[data-lb-group="band"] [data-lb-option="京东"]').click();
 assert.deepEqual(await orderResults.locator('tbody td:nth-child(5)').allTextContents(),['京东']);
 await o.locator('[data-lb-group="band"] [data-lb-option="all"]').click();
 assert.doesNotMatch(await board.innerText(),/按期完成/);
 await o.locator('[data-lb-mode="week"]').click();
 assert.equal(await o.locator('[data-lb-period-trigger]').getAttribute('data-period-start'),'2026-11-23');
 assert.match(await o.locator('[data-lb-results]').innerText(),/手持吸尘器/);
 await o.locator('[data-lb-period-trigger]').click();await page.locator('[data-range-date="2026-11-16"]:visible').first().click();assert.equal(await o.locator('[data-lb-period-trigger]').getAttribute('data-period-start'),'2026-11-16');
 assert.equal(await s.locator('[data-lb-period-trigger]').getAttribute('data-period-start'),'2026-11-01');
 await page.setViewportSize({width:390,height:900});assert(await board.evaluate(e=>e.getBoundingClientRect().right<=391));
 const nav=page.locator('.qc-navigation-toolbar .jumpnav');
 assert(await nav.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'窄屏专项导航应完整显示');
 await nav.locator('a[href="#qc-lab-faults"]').click();
 assert.equal(await nav.locator('a[href="#qc-lab-faults"]').getAttribute('aria-current'),'location');
 await page.setViewportSize({width:1920,height:1080});
 const open=async key=>{await page.locator('[data-qc-board-switch]').click();await page.locator('[data-qc-board="'+key+'"]').click()};
 await open('director');assert(await page.locator('#qc-board-director').isVisible());const dept=page.locator('#qc-board-director #qc-management');
 await dept.locator('[data-qc-people-view="metrics"]').click();await dept.locator('[data-qc-metric="lab"]').click();
 assert.equal(await dept.locator('#qc-metric-lab table').innerText(),matrix);
 await open('lab');assert(await p.locator('#qc-people-ratings').isVisible());
}
