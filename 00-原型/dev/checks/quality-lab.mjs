import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

function verifyCompetitorBacklog(){
 const context=createContext({
  qcLabSnapshotDate:'2026-12-03',qcLabSampleCategories:[],
  filterCatalog:{productCategories:[],dashboardBrands:[]}
 });
 for(const file of ['02-lab-special-model','03-lab-ledger-columns','03-lab-specials']){
  const source=new URL('../../src/modules/quality-center/'+file+'.js',import.meta.url);
  runInContext(readFileSync(source,'utf8'),context);
 }
 const make=(id,due,done='')=>({id,due,done,tested:done,status:done?'已完成':'',source:'竞品',category:'清洁'});
 const view=context.qcLbCompetitors([
  make('按时','2026-11-15','2026-11-15'),make('延期','2026-11-15','2026-11-20'),
  make('往期待测','2026-10-31'),make('本期待测','2026-11-30','2026-12-01')
 ],['2026-11-01','2026-11-30']);
 assert.deepEqual(Array.from(view.entries,({values})=>[values[0],values[8],values[9]]).sort(),
  [['往期待测','','未完成'],['本期待测','','未完成']]);
 assert.deepEqual(Array.from(view.charts[0].rows,([name,counts])=>[name,[...counts]]),[['清洁',[1,1,0]]]);
 const chart=context.qcLbTestResultChart('结果',[{band:'清洁',status:'合格'},{band:'清洁',status:''}],['清洁']);
 assert.equal(chart.trailingCounts[0].value(chart.rows[0][1],'清洁'),'50%');
}

export async function qualityLab(page){
 verifyCompetitorBacklog();
 await page.clock.setFixedTime(new Date('2026-12-04T04:00:00Z'));
 await page.goto(new URL('品质中心.html#qc-board-lab',page.url()).href);
 const board=page.locator('#qc-board-lab'),p=board.locator('#qc-management'),s=board.locator('#qc-lab-samples'),c=board.locator('#qc-lab-competitors'),o=board.locator('#qc-lab-orders'),f=board.locator('#qc-lab-faults');
 await p.locator('[data-qc-people-view="ratings"]').waitFor();
 assert.deepEqual(await p.locator('[data-qc-people-view]').allTextContents(),['员工评级','关键指标大盘','人员周报']);
 assert.equal(await p.locator('.sectionhead h2').innerText(),'部门管理');
 assert.equal(await p.locator('.qc-cost-summary,[data-lb-search],[data-lb-demo]').count(),0);
 assert(await p.locator('#qc-people-ratings').isVisible());
 const labNames=['屈晨晨','宋文毫','韩强强','刘炜'];
 const scoreNames=await p.locator('[data-pc-rating-person]').evaluateAll(els=>els.map(e=>e.dataset.pcRatingPerson));
 assert(scoreNames.length&&scoreNames.every(n=>labNames.includes(n)||n==='宋文豪'));
 assert.equal(await p.locator('[data-pc-rating-week],[data-pc-rating-mode]').count(),0);
 await p.locator('[data-pc-rating-month] [data-period-month-value]').selectOption('11');
 assert.equal(await p.locator('[data-pc-rating-month] [data-period-month-value]').inputValue(),'11');
 const nav=page.locator('.qc-navigation-toolbar .jumpnav');
 assert.deepEqual(await nav.locator('a').allTextContents(),['部门管理','竞品测试','新品测试','店铺拍单测试','市场问题机分析']);
 assert.equal(await f.locator('.sectionhead h2').textContent(),'市场问题机分析');
 assert.deepEqual(await board.locator('[data-lab-section]').evaluateAll(rows=>rows.map(row=>row.dataset.labSection)),
  ['lab-competitors','lab-samples','lab-orders','lab-faults']);
 const sourceHelp=board.locator('[data-lab-section] .titlegroup .metric-help:is([data-rule-href],[data-rule-links])');
 const sources=['《实验室竞品测试记录》','《实验室自研品测试记录》 / 《实验室自选品测试台帐》','《实验室拍单测试记录》','《实验室故障样机分析测试记录》'];
 assert.deepEqual(await sourceHelp.evaluateAll(nodes=>nodes.map(node=>node.dataset.metricRule)),sources);
 assert.equal(await board.locator('[data-lab-section] .sectionhead a').count(),0);
 const refresh=board.locator('[data-lab-section] .titlegroup [data-qc-refresh-source]');
 assert.equal(await refresh.count(),4);
 await sourceHelp.first().hover();
 const sourceLink=page.locator('#metric-tooltip a');
 assert.equal(await sourceLink.innerText(),sources[0]);
 assert.match(await sourceLink.getAttribute('href'),/^https:\/\//);
 assert.equal(await sourceLink.getAttribute('target'),'_blank');
 await sourceLink.hover();
 assert(await sourceLink.isVisible());
 await page.keyboard.press('Escape');
 await page.mouse.move(0,0);
 await sourceHelp.nth(1).evaluate(async el=>{
  el.scrollIntoView({block:'center',behavior:'instant'});
  await new Promise(requestAnimationFrame);
 });
 await sourceHelp.nth(1).hover();
 await sourceLink.nth(1).waitFor();
 assert.deepEqual(await sourceLink.evaluateAll(nodes=>nodes.map(a=>a.href)),['https://alidocs.dingtalk.com/i/nodes/9bN7RYPWdMPDxklec69yxnAYVZd1wyK0','https://alidocs.dingtalk.com/i/nodes/LeBq413JAwOay0zYcLdYyoPXWDOnGvpb']);
 await page.keyboard.press('Escape');
 await sourceHelp.first().evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 const month=s.locator('[data-period-month-value]');
 assert.equal(await s.locator('[data-period-month-year]').inputValue(),'2026');
 assert.equal(await month.inputValue(),'11');
 await month.selectOption('10');
 const search=s.locator('[data-lb-search]');
 await search.fill('不存在的台账编号');
 await s.getByRole('button',{name:'刷新数据源',exact:true}).click();
 assert.equal(await search.inputValue(),'不存在的台账编号');
 assert.match(await s.locator('[data-lb-results]').innerText(),/暂无符合条件/);
 assert.match(await page.locator('#toast').textContent(),/已刷新当前台账快照/);
 await search.fill('');
 assert.equal(await s.locator('[data-period-start]').getAttribute('data-period-start'),'2026-10-01');
 assert.equal(await o.locator('[data-period-start]').getAttribute('data-period-start'),'2026-11-01');
 await month.selectOption('11');
 for(const section of [s,c,o,f]){
  assert.equal(await section.locator('.qc-cost-summary>div').count(),section===c||section===f?3:4);assert(await section.locator('.qc-cost-chart').count());
  assert.equal(await section.locator('.qc-cost-summary svg').count(),0);
  assert.equal(await section.locator('[data-lb-search]').count(),1);
  const detail=section.locator('[data-lb-results] .pc-data-scroll').first();
  assert(await detail.locator('thead tr').evaluate(row=>row.getBoundingClientRect().height<65),'专项列头应保持紧凑');
 }
 const sampleCharts=s.locator('.qc-distribution'),progress=sampleCharts.first();
 assert(await sampleCharts.evaluateAll(([a,b])=>{
  const left=a.getBoundingClientRect(),right=b.getBoundingClientRect();
  return Math.abs(left.top-right.top)<1&&left.right<=right.left&&Math.abs(left.width-right.width)<1;
 }),'样机两张图应同一行等宽显示');
 assert.deepEqual(await progress.locator('.qc-chart-columns .pp-distribution-counts>span').allTextContents(),['总任务','已测试','按时测试','延期测试','未测试']);
 const progressRows=await progress.locator('.pp-bars>.pp-link').evaluateAll(rows=>rows.map(row=>
  [...row.querySelectorAll('.pp-distribution-counts>b')].map(cell=>Number(cell.textContent))));
 assert.equal(progressRows.length,6);
 assert.doesNotMatch(await progress.locator('.pp-bars .pp-bar-label').allTextContents().then(labels=>labels.join(' ')),/竞品/);
 assert.equal(await s.locator('[data-lb-option="竞品"]').count(),0);
 assert(progressRows.every(([plan,completed,onTime,late,pending])=>plan===completed+pending&&completed===onTime+late));
 assert.deepEqual(await s.locator('.qc-cost-summary dt').allTextContents(),['总任务 / 已测试','按时完成率','合格数 / 不合格数','合格率']);
 assert.deepEqual(await s.locator('.qc-cost-summary dd').evaluateAll(cells=>cells.map(cell=>cell.firstChild.textContent.trim())),
  ['50 / 50','98%','7 / 43','14%']);
 const orderProgress=o.locator('.qc-distribution').first();
 const orderLabels=()=>orderProgress.locator('.qc-chart-columns .pp-distribution-counts>span').allTextContents();
 const monthOrderLabels=['计划数','已测试','按时测试','延期测试','未测试'];
 assert.deepEqual(await orderLabels(),monthOrderLabels);
 assert(await progress.evaluate(chart=>{
  const row=chart.querySelector('.pp-bars>.pp-link');
  const heads=[...chart.querySelectorAll('.qc-chart-columns .pp-distribution-counts>span')];
  const values=[...row.querySelectorAll('.pp-distribution-counts>b')];
  const center=node=>node.getBoundingClientRect().left+node.getBoundingClientRect().width/2;
  return row.querySelector('.pp-bar-line').getBoundingClientRect().left-row.getBoundingClientRect().left<=144&&
   heads.every((head,i)=>Math.abs(center(head)-center(values[i]))<1);
 }),'条形靠近左侧标签，右侧图例和数字逐列对齐');
 assert.equal(await s.locator('.qc-distribution').count(),2);
 assert.equal(await progress.locator('h3').innerText(),'新品测试进度');
 const resultChart=s.locator('.qc-distribution').filter({has:page.getByRole('heading',{name:'样机各阶段测试结果',exact:true})});
 const dimensions=chart=>chart.locator('.pp-tabs').getByRole('button');
 const scope=chart=>chart.locator('[data-lb-sample-option]');
 const chartRows=chart=>chart.locator('.pp-bars>.pp-link').evaluateAll(rows=>rows.map(row=>
  [...row.querySelectorAll('.pp-distribution-counts>b')].map(cell=>cell.textContent)));
 const totals=async (chart,width)=>(await chartRows(chart)).reduce((sum,row)=>
  sum.map((value,i)=>value+Number(row[i])),Array(width).fill(0));
 async function checkResultBars(chart){
  const rows=await chart.locator('.pp-bars>.pp-link').evaluateAll(items=>items.map(row=>{
   const track=row.querySelector('.pp-track');
   const counts=row.querySelectorAll('.pp-distribution-counts > b');
   const [passed,failed]=[...counts].slice(-3,-1).map(cell=>Number(cell.textContent));
   const widths=['pp-green','pp-red'].map(tone=>{
    const bar=track.querySelector(`i.${tone}`);
    return bar?bar.getBoundingClientRect().width/track.getBoundingClientRect().width:0;
   });
   return {passed,failed,widths};
  }));
  const peak=Math.max(1,...rows.map(({passed,failed})=>passed+failed));
  assert(rows.length&&rows.every(({passed,failed,widths})=>[passed,failed].every((count,i)=>Math.abs(widths[i]-count/peak)<.005)),
   '测试结果应按同一数量尺度堆叠合格数和不合格数');
  assert.equal(await chart.locator('.qc-chart-rate-point,.qc-chart-rate-axis').count(),0);
 }
 assert.deepEqual(await resultChart.locator('.qc-chart-columns .pp-distribution-counts>span').allTextContents(),
  ['合格','不合格','合格率']);
 assert.deepEqual(await totals(resultChart,2),[7,43]);
 await checkResultBars(resultChart);
 for(const [pass,fail,rate] of await chartRows(resultChart)){
  const count=Number(pass)+Number(fail);
  assert.equal(rate,count?Number((100*Number(pass)/count).toFixed(1))+'%':'—');
 }
 for(const chart of [progress,resultChart]){
  assert.equal(await chart.locator('select').count(),0);
  assert.deepEqual(await dimensions(chart).allTextContents(),['分类目','分品牌']);
  assert.deepEqual(await scope(chart).allTextContents(),['全部','个护','环境','清洁','厨电','健康']);
  assert.equal(await scope(chart).first().getAttribute('aria-pressed'),'true');
  assert(await chart.locator('.qc-chart-columns').evaluate(header=>{
   const filters=header.querySelector('.pp-scope-tabs').getBoundingClientRect();
   const metrics=header.querySelector('.pp-distribution-counts').getBoundingClientRect();
   return filters.right<=metrics.left&&filters.top<metrics.bottom&&filters.bottom>metrics.top;
  }),'筛选项与指标列头应在同一行');
 }
 await progress.getByRole('button',{name:'清洁',exact:true}).click();
 assert((await totals(progress,5))[0]<50);
 assert.deepEqual(await totals(resultChart,2),[7,43]);
 await resultChart.getByRole('button',{name:'清洁',exact:true}).click();
 assert.deepEqual(await totals(resultChart,2),[0,14]);
 await checkResultBars(resultChart);
 await resultChart.getByRole('button',{name:'健康',exact:true}).click();
 assert.deepEqual(await totals(resultChart,2),[0,0]);
 assert((await chartRows(resultChart)).every(row=>row[2]==='—'));
 await checkResultBars(resultChart);
 const brandNames=await page.evaluate(()=>['全部',...FilterCatalog.dashboardBrands,'其他品牌']);
 await resultChart.getByRole('button',{name:'分品牌',exact:true}).click();
 for(const [chart,width] of [[progress,5],[resultChart,2]]){
  assert.equal(await chart.getByRole('button',{name:'分品牌',exact:true}).getAttribute('aria-pressed'),'true');
  assert.deepEqual(await scope(chart).allTextContents(),brandNames);
  const all=await totals(chart,width),sum=Array(width).fill(0);
  for(const name of brandNames.slice(1)){
   await chart.getByRole('button',{name,exact:true}).click();
   (await totals(chart,width)).forEach((count,i)=>{sum[i]+=count});
  }
  assert.deepEqual(sum,all,'五个品牌与其他品牌合计应等于全部');
 }
 await progress.getByRole('button',{name:'分类目',exact:true}).click();
 assert.equal(await resultChart.getByRole('button',{name:'分类目',exact:true}).getAttribute('aria-pressed'),'true');
 assert.equal(await resultChart.getByRole('button',{name:'健康',exact:true}).getAttribute('aria-pressed'),'true');
 assert.equal(await progress.getByRole('button',{name:'清洁',exact:true}).getAttribute('aria-pressed'),'true');
 await progress.getByRole('button',{name:'全部',exact:true}).click();
 await resultChart.getByRole('button',{name:'全部',exact:true}).click();
 const competitorLink=nav.getByRole('link',{name:'竞品测试',exact:true});
 await competitorLink.click();
 assert.equal(await competitorLink.getAttribute('aria-current'),'location');
 assert.equal(await c.locator('.sectionhead h2').innerText(),'竞品测试');
 assert.deepEqual(await c.locator('.qc-cost-summary dt').allTextContents(),['总任务 / 已测试','未测试','按时完成率']);
 const competitorCards=()=>c.locator('.qc-cost-summary dd').evaluateAll(cells=>cells.map(cell=>cell.firstChild.textContent.trim()));
 assert.deepEqual(await competitorCards(),['20 / 20','0','90%']);
 const competitorProgress=c.locator('.qc-distribution');
 assert.equal(await competitorProgress.locator('.pp-card-head small').count(),0);
 assert.equal(await c.locator('.qc-cost-list-heading h3').innerText(),'竞品未测试清单');
 assert.equal(await c.locator('[data-lb-group="status"]').count(),0);
 const competitorTable=c.locator('[data-lb-results]');
 assert.deepEqual(await competitorTable.locator('thead th').allTextContents(),[
  '测试编号','需求完成日期','预计完成日期','品牌','产品类目','产品名称','产品型号','竞品是否留样','测试日期','测试状态','送样单位','送样人','测试人','备注'
 ]);
 assert.match(await competitorTable.locator('tbody').innerText(),/暂无符合条件/);
 const competitorSearch=c.locator('[data-lb-search]');
 await competitorSearch.fill('JL-JP-261123-245');
 assert.match(await competitorTable.locator('tbody').innerText(),/暂无符合条件/);
 await c.locator('[data-segment="延期测试"]').first().click();
 assert.equal(await competitorSearch.inputValue(),'JL-JP-261123-245');
 await competitorSearch.fill('');
 await c.locator('[data-lb-mode="week"]').click();
 assert.equal(await c.locator('[data-lb-period-trigger]').getAttribute('data-period-start'),'2026-11-23');
 const [planned,tested,onTime]=await competitorProgress.locator('.pp-bars>.pp-link').evaluateAll(rows=>rows.reduce(
  (totals,row)=>[...row.querySelectorAll('.pp-distribution-counts>b')].map((cell,i)=>totals[i]+Number(cell.textContent)),
  [0,0,0,0,0]
 ));
 assert.deepEqual(await competitorCards(),[planned+' / '+tested,'0',planned?+(onTime*100/planned).toFixed(1)+'%':'—']);
 assert.equal(await s.locator('[data-period-start]').getAttribute('data-period-start'),'2026-11-01');
 assert.equal(await p.locator('[data-lb-mode="week"]').count(),0);
 await p.locator('[data-qc-people-view="metrics"]').click();
 const roleRefresh=p.getByRole('button',{name:'刷新数据源',exact:true});
 assert(await roleRefresh.isVisible(),'实验室岗位也应显示整块刷新入口');
 const metricTable=await p.locator('#qc-metric-lab table').first().elementHandle();
 const headers=await Promise.all([s,c,o,f].map(block=>block.locator('.sectionhead').elementHandle()));
 await c.getByRole('button',{name:'刷新数据源',exact:true}).click();
 assert.equal(await headers[1].evaluate(header=>header.isConnected),false);
 for(const index of [0,2,3])assert(await headers[index].evaluate(header=>header.isConnected));
 assert(await metricTable.evaluate(table=>table.isConnected));
 const refreshedCompetitor=await c.locator('.sectionhead').elementHandle();
 await roleRefresh.click();
 for(const header of [headers[0],refreshedCompetitor,headers[2],headers[3]])assert.equal(await header.evaluate(node=>node.isConnected),false);
 assert.equal(await metricTable.evaluate(table=>table.isConnected),false);
 assert.equal(await c.locator('[data-lb-mode="week"]').getAttribute('aria-pressed'),'true');
 assert.equal(await p.locator('[data-qc-metric]').count(),1);
 assert(await p.getByRole('tab',{name:'实验室工程师',exact:true}).isVisible());
 assert.equal(await p.getByRole('button',{name:'人员对比表'}).count(),0);
 assert.equal(await p.locator('#qc-metric-lab [data-qc-role-person]:visible').count(),labNames.length);
 const comparison=p.locator('#qc-metric-lab [data-qc-role-comparison]');
 const matrix=await comparison.locator('table').allInnerTexts();
 assert.equal(matrix.length,4);
 const metricNames=await comparison.locator('tbody th[scope="row"]').allTextContents();
 assert.deepEqual([...new Set(metricNames)].sort(),[...labNames].sort());
 const labHeaders=await comparison.locator('thead tr:last-child th').allTextContents();
 assert.equal(labHeaders.filter(label=>label.trim()==='合格率').length,8);
 const peopleOrderRate=await p.locator('#qc-role-lab-summary [data-qc-card-section="店铺拍单测试"] dt')
  .filter({hasText:/^合格率$/}).locator('+ dd').innerText();
 const competitor=p.locator('#qc-metric-lab .qc-metric-block-title h3').filter({hasText:'竞品测试'});
 assert.equal(await competitor.count(),1);
 await p.locator('[data-qc-people-view="weekly"]').click();
 assert.deepEqual((await p.locator('[data-qc-weekly-person]').allTextContents()).sort(),labNames.sort());
 assert.equal(await p.locator('[data-qc-weekly-role]').count(),1);
 assert(await p.locator('[data-qc-weekly-role="lab"]').isVisible());
 assert(await p.locator('[data-qc-weekly-week]').isVisible());
 await p.locator('[data-qc-weekly-person="韩强强"]').click();
 const weeklyTable=p.locator('.qc-weekly-table');
 assert.equal(await weeklyTable.locator('[data-qc-cell="G4"]').innerText(),'完成率');
 assert.equal(await weeklyTable.locator('.metric-help,[data-metric-rule]').count(),0);
 assert.equal(await board.locator('[data-lb-demo]').count(),0);
 assert.doesNotMatch(await board.innerText(),/演示样本|补充样本|样例数据|样本数据|DEMO-/);
 assert.equal(await s.locator('.qc-cost-list-heading h3').innerText(),'未完成新品测试清单');
 assert.equal(await s.locator('[data-lb-group="status"]').count(),0);
 const sampleResults=s.locator('[data-lb-results]');
 assert.deepEqual((await sampleResults.locator('thead th').allTextContents()).slice(0,8),
  ['测试编号','需求完成日期','预计完成日期','产品类目','制造商','品牌','产品名称','产品型号']);
 assert.equal(await sampleResults.locator('tbody tr').count(),3,'未完成清单保留到期但没有测试日期的记录');
 const initialRows=await sampleResults.innerText();
 await s.locator('[data-lb-chart="band"][data-segment="延期测试"]').first().click();
 assert.equal(await sampleResults.innerText(),initialRows,'点击完成类柱段不能带出已完成记录');
 const pendingSeal=s.locator('[data-lb-group="band"] [data-lb-option="自选-封样"]');
 await pendingSeal.click();
 assert.equal(await pendingSeal.getAttribute('aria-pressed'),'true');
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
 assert.deepEqual(await f.locator('.qc-cost-summary dt').allTextContents(),[
  '已测试','OK 数 / NG 数','合格率'
 ]);
 assert.deepEqual(await f.locator('.qc-cost-summary dd').evaluateAll(cells=>cells.map(cell=>cell.firstChild.textContent.trim())),['88','25 / 63','28.4%']);
 const faultCharts=f.locator('.qc-distribution');
 assert.deepEqual(await faultCharts.locator('h3').allTextContents(),['市场问题机测试结果','改善履约','主要不良现象占比']);
 const [faultResult,faultImprovement,faultSymptoms]=await faultCharts.all();
 assert.deepEqual(await faultResult.locator('.qc-chart-columns .pp-distribution-counts>span').allTextContents(),['已测试','OK 数','NG 数','合格率']);
 assert.deepEqual(await totals(faultResult,3),[88,25,63]);
 await checkResultBars(faultResult);
 assert.deepEqual(await faultImprovement.locator('.qc-chart-columns .pp-distribution-counts>span').allTextContents(),['需改善','已改善','未改善']);
 assert.deepEqual(await totals(faultImprovement,3),[63,8,55]);
 assert.deepEqual(await faultImprovement.locator('.qc-chart-pending').allTextContents(),['16','14','15','10']);
 await faultResult.getByRole('button',{name:'分品牌',exact:true}).click();
 assert.deepEqual(await faultResult.locator('.pp-link .pp-bar-label').allTextContents(),brandNames.slice(1));
 assert.deepEqual(await totals(faultResult,3),[88,25,63]);
 await checkResultBars(faultResult);
 await faultImprovement.getByRole('button',{name:'分责任人',exact:true}).click();
 assert.match(await faultImprovement.innerText(),/程相杰/);
 assert.match(await faultImprovement.innerText(),/未分配/);
 assert.deepEqual(await totals(faultImprovement,3),[63,8,55]);
 assert.equal(await faultResult.getByRole('button',{name:'分品牌',exact:true}).getAttribute('aria-pressed'),'true');
 const faultCategoryNames=['全部','个护','环境','清洁','厨电','健康'];
 assert.deepEqual(await faultSymptoms.getByRole('group',{name:'类目',exact:true}).getByRole('button').allTextContents(),faultCategoryNames);
 await faultSymptoms.getByRole('button',{name:'健康',exact:true}).click();
 assert.equal(await faultSymptoms.locator('.pp-bars>.pp-link').count(),0);
 await faultSymptoms.getByRole('button',{name:'环境',exact:true}).click();
 assert.match(await faultSymptoms.innerText(),/不出雾[\s\S]*2 次 · 100%/);
 assert.equal(await faultSymptoms.getByRole('button',{name:'环境',exact:true}).getAttribute('aria-pressed'),'true');
 await faultSymptoms.getByRole('button',{name:'分品牌',exact:true}).click();
 assert.deepEqual(await faultSymptoms.getByRole('group',{name:'品牌',exact:true}).getByRole('button').allTextContents(),brandNames);
 const fullWidthSymptoms=charts=>charts.evaluateAll(nodes=>{
  const [a,b,c]=nodes.map(chart=>chart.getBoundingClientRect());
  return Math.abs(a.top-b.top)<1&&a.right<=b.left&&c.top>=Math.max(a.bottom,b.bottom)&&
   Math.abs(c.left-a.left)<1&&Math.abs(c.right-b.right)<1;
 });
 assert(await fullWidthSymptoms(faultCharts),'市场问题机测试结果和改善履约并排，主要不良现象占比独占第二行');
 assert.deepEqual(await f.locator('.qc-cost-list-heading h3').allTextContents(),['市场问题机清单']);
 assert.equal(await f.locator('[data-lb-results] table').count(),1);
 const faultStatuses=f.getByRole('group',{name:'状态',exact:true});
 const analysisStatus=faultStatuses.locator('[data-lb-option="待分析"]'),improvementStatus=faultStatuses.locator('[data-lb-option="待改善"]');
 assert.deepEqual(await faultStatuses.getByRole('button').evaluateAll(buttons=>buttons.map(button=>button.dataset.lbOption)),['待分析','待改善']);
 assert.equal(await analysisStatus.getAttribute('aria-pressed'),'true');
 assert.match(await analysisStatus.innerText(),/6/);
 assert.match(await improvementStatus.innerText(),/55/);
 const faultDetail=f.getByRole('region',{name:'市场问题机清单',exact:true});
 assert.deepEqual(await faultDetail.locator('thead th').allTextContents(),[
  '序号','分析编号','不良收集日期','不良到样日期','不良分析日期','类目','工厂','机型','收集现象','NGOK异常',
  '寄回日期','分析人','主要不良现象','实验室故障分析','故障照片','工厂原因分析','改善措施','PQM/PQE','改善效果确认','闭环日期','备注'
 ]);
 assert.equal(await faultDetail.locator('tbody tr').count(),6);
 assert.match(await faultDetail.innerText(),/337[\s\S]*2612-266[\s\S]*启动问题/);
 assert((await faultDetail.locator('tbody td:nth-child(5)').allTextContents()).every(value=>value==='—'));
 const faultCategories=f.locator('[data-lb-group="band"]');
 await faultCategories.locator('[data-lb-option="环境"]').click();
 assert.equal(await faultDetail.locator('tbody tr').count(),3);
 await improvementStatus.click();
 assert.equal(await improvementStatus.getAttribute('aria-pressed'),'true');
 assert.equal(await faultCategories.locator('[data-lb-option="环境"]').getAttribute('aria-pressed'),'true');
 assert((await faultDetail.locator('tbody td:nth-child(10)').allTextContents()).every(result=>result==='NG'));
 await faultCategories.locator('[data-lb-option="清洁"]').click();
 assert.equal(await faultDetail.locator('tbody tr').count(),10);
 assert((await faultDetail.locator('tbody td:nth-child(6)').allTextContents()).every(category=>category==='清洁'));
 await f.locator('[data-lb-search]').fill('不存在的机型');
 assert.match(await faultDetail.innerText(),/暂无符合条件的数据/);
 await f.locator('[data-lb-search]').fill('');
 assert.equal(await faultDetail.locator('tbody tr').count(),10);
 await faultCategories.locator('[data-lb-option="all"]').click();
 assert.match(await f.locator('[data-lb-results]').innerText(),/共\s*55\s*条/);
 await analysisStatus.click();
 assert.equal(await faultDetail.locator('tbody tr').count(),6);
 assert.equal(await o.locator('.qc-cost-list-heading h3').innerText(),'未完成拍单测试清单');
 assert.equal(await o.locator('[data-lb-group="status"]').count(),0);
 assert.doesNotMatch(await o.locator('.qc-cost-charts').innerText(),/截至|已登记|未填写/);
 const orderResults=o.locator('[data-lb-results]');
 assert.deepEqual(await orderResults.locator('thead th').allTextContents(),[
  '序号','产品类目','计划拍单月份','拍单工程师','拍单平台','拍单测试日期','拍单测试产品','测试结论','主要不良现象','产品测试问题',
  '不良照片','改善措施','PQM&PQE','改善效果确认','闭环日期','备注'
 ]);
 assert.deepEqual(await orderResults.locator('tbody td:first-child').allTextContents(),['','']);
 assert.deepEqual(await orderResults.locator('tbody td:nth-child(6)').allTextContents(),['—','—']);
 const orderRows=await orderResults.locator('tbody').innerText();
 await orderProgress.locator('[data-segment="按时测试"]').first().click();
 assert.equal(await orderResults.locator('tbody').innerText(),orderRows);
 const platformFacet=o.locator('[data-lb-group="platform"]');
 const categoryFacet=o.locator('[data-lb-group="category"]');
 await platformFacet.locator('[data-lb-option="京东"]').click();
 assert.deepEqual(await orderResults.locator('tbody td:nth-child(5)').allTextContents(),['京东']);
 await categoryFacet.locator('[data-lb-option="个护"]').click();
 assert.equal(await orderResults.locator('tbody td:nth-child(2)').count(),0);
 await platformFacet.locator('[data-lb-option="all"]').click();
 assert.deepEqual(await orderResults.locator('tbody td:nth-child(2)').allTextContents(),['个护']);
 await categoryFacet.locator('[data-lb-option="all"]').click();
 const orderTabs=orderProgress.locator('.pp-tabs');
 const orderResultChart=o.locator('.qc-distribution').filter({has:page.getByRole('heading',{name:'拍单测试结果',exact:true})});
 const orderResultTabs=orderResultChart.locator('.pp-tabs');
 const groupingLabels=['分平台','分类目','分品牌'];
 assert.deepEqual(await orderTabs.getByRole('button').allTextContents(),groupingLabels);
 assert.deepEqual(await orderResultTabs.getByRole('button').allTextContents(),groupingLabels);
 assert.deepEqual(await o.locator('.qc-cost-summary dt').allTextContents(),['总任务 / 已测试','按时完成率','合格数 / 不合格数','合格率']);
 const orderCardValues=()=>o.locator('.qc-cost-summary dd').evaluateAll(cells=>cells.map(cell=>cell.firstChild.textContent.trim()));
 assert.deepEqual(await orderCardValues(),['44 / 42','93.2%','17 / 21','44.7%']);
 assert.equal((await orderCardValues()).at(-1),peopleOrderRate,'同一期间两套看板的拍单合格率一致');
 assert.deepEqual(await orderResultChart.locator('.qc-chart-columns .pp-distribution-counts>span').allTextContents(),['合格','不合格','合格率']);
 assert.deepEqual(await totals(orderResultChart,2),[17,21]);
 await checkResultBars(orderResultChart);
 const orderCharts=o.locator('.qc-distribution');
 assert.deepEqual(await orderCharts.locator('h3').allTextContents(),['拍单测试进度','拍单测试结果','主要不良现象占比']);
 assert(await fullWidthSymptoms(orderCharts),'进度和结果在第一行，主要不良现象占比独占第二行');
 const totalsByOrderStatus=()=>orderProgress.locator('.pp-bars>.pp-link').evaluateAll(rows=>rows.reduce((totals,row)=>
  [...row.querySelectorAll('.pp-distribution-counts>b')].map((value,i)=>(totals[i]||0)+Number(value.textContent)),[]));
 const platformTotals=await totalsByOrderStatus();
 assert.deepEqual(platformTotals,[44,42,41,1,2]);
 await orderTabs.getByRole('button',{name:'分类目'}).click();
 assert.equal(await orderTabs.getByRole('button',{name:'分类目'}).getAttribute('aria-pressed'),'true');
 assert.equal(await orderResultTabs.getByRole('button',{name:'分类目'}).getAttribute('aria-pressed'),'true');
 assert.deepEqual(await totalsByOrderStatus(),platformTotals);
 assert.deepEqual(await totals(orderResultChart,2),[17,21]);
 await checkResultBars(orderResultChart);
 assert.match(await orderProgress.locator('.pp-bars').innerText(),/清洁/);
 await orderProgress.locator('[data-value="清洁"][data-segment="未测试"]').click();
 assert.deepEqual(await orderResults.locator('tbody td:nth-child(2)').allTextContents(),['清洁']);
 assert.equal(await categoryFacet.locator('[data-lb-option="清洁"]').getAttribute('aria-pressed'),'true');
 await orderResultTabs.getByRole('button',{name:'分品牌'}).click();
 assert.equal(await orderTabs.getByRole('button',{name:'分品牌'}).getAttribute('aria-pressed'),'true');
 for(const chart of [orderProgress,orderResultChart]){
  assert.deepEqual(await chart.locator('.pp-link .pp-bar-label').allTextContents(),brandNames.slice(1));
 }
 const brandRows=await chartRows(orderResultChart);
 assert.deepEqual(brandRows[brandNames.indexOf('康佳')-1],['0','9','0%']);
 assert.deepEqual(brandRows[brandNames.indexOf('其他品牌')-1],['0','0','—']);
 assert.deepEqual(await totals(orderResultChart,2),[17,21]);
 assert.deepEqual(await totalsByOrderStatus(),platformTotals);
 const symptoms=o.locator('.qc-distribution').filter({has:page.getByRole('heading',{name:'主要不良现象占比',exact:true})});
 const defectCategory=symptoms.getByRole('group',{name:'类目',exact:true});
 const categoryNames=['全部','个护','环境','清洁','厨电','健康'];
 assert.equal(await symptoms.locator('select').count(),0);
 assert.deepEqual(await defectCategory.getByRole('button').allTextContents(),categoryNames);
 assert(await symptoms.evaluate(card=>{
  const header=card.querySelector('.qc-chart-columns');
  const filters=header.querySelector('.pp-scope-tabs').getBoundingClientRect();
  const metrics=header.querySelector('.pp-distribution-counts').getBoundingClientRect();
  const values=card.querySelector('.pp-link .pp-distribution-counts').getBoundingClientRect();
  return filters.right<=metrics.left&&filters.top<metrics.bottom&&filters.bottom>metrics.top&&Math.abs(metrics.left-values.left)<1;
 }));
 const environment=defectCategory.getByRole('button',{name:'环境',exact:true});
 await environment.click();
 assert.equal(await environment.getAttribute('aria-pressed'),'true');
 assert.match(await symptoms.innerText(),/9 次 · 75%/);
 await defectCategory.getByRole('button',{name:'清洁',exact:true}).click();
 assert.equal(await symptoms.locator('.pp-bars>.pp-link').count(),0);
 await symptoms.getByRole('button',{name:'分品牌',exact:true}).click();
 const defectBrand=symptoms.getByRole('group',{name:'品牌',exact:true});
 assert.deepEqual(await defectBrand.getByRole('button').allTextContents(),brandNames);
 await defectBrand.getByRole('button',{name:'其他品牌',exact:true}).click();
 assert.match(await symptoms.innerText(),/外观问题/);
 assert.deepEqual(await orderResults.locator('tbody td:nth-child(2)').allTextContents(),['清洁']);
 await orderTabs.getByRole('button',{name:'分平台'}).click();
 assert.equal(await categoryFacet.locator('[data-lb-option="清洁"]').getAttribute('aria-pressed'),'true');
 assert.doesNotMatch(await board.innerText(),/按期完成/);
 await o.locator('[data-lb-mode="week"]').click();
 assert.equal(await o.locator('[data-lb-period-trigger]').getAttribute('data-period-start'),'2026-11-23');
 assert.deepEqual(await orderLabels(),['本月计划数','本周完成']);
 assert.deepEqual(await totalsByOrderStatus(),[44,21]);
 assert.deepEqual((await orderCardValues()).slice(0,2),['44 / 42','93.2%']);
 assert.doesNotMatch(await orderProgress.innerText(),/按时完成|延期完成/);
 assert.match(await o.locator('[data-lb-results]').innerText(),/手持吸尘器/);
 await orderTabs.getByRole('button',{name:'分类目'}).click();
 assert.deepEqual(await totalsByOrderStatus(),[44,21]);
 await orderTabs.getByRole('button',{name:'分平台'}).click();
 await o.locator('[data-lb-period-trigger]').click();await page.locator('[data-range-date="2026-11-16"]:visible').first().click();assert.equal(await o.locator('[data-lb-period-trigger]').getAttribute('data-period-start'),'2026-11-16');
 assert.deepEqual(await totalsByOrderStatus(),[44,19]);
 await o.locator('[data-lb-period-trigger]').click();
 await page.locator('[data-range-date="2026-11-30"]:visible').first().click();
 assert.deepEqual(await totalsByOrderStatus(),[144,142]);
 await o.locator('[data-lb-mode="month"]').click();
 assert.deepEqual(await orderLabels(),monthOrderLabels);
 assert.equal(await s.locator('[data-period-start]').getAttribute('data-period-start'),'2026-11-01');
 await page.setViewportSize({width:390,height:900});assert(await board.evaluate(e=>e.getBoundingClientRect().right<=391));
 assert(await sampleCharts.evaluateAll(([a,b])=>
  a.getBoundingClientRect().bottom<=b.getBoundingClientRect().top&&
  [a,b].every(chart=>chart.scrollWidth<=chart.clientWidth+1)
 ),'窄屏样机图表应纵向排列并完整显示');
 assert(await orderProgress.evaluate(chart=>chart.scrollWidth<=chart.clientWidth+1));
 assert(await defectBrand.evaluate(group=>group.scrollWidth<=group.clientWidth+1));
 assert(await nav.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'窄屏专项导航应完整显示');
 await nav.locator('a[href="#qc-lab-faults"]').click();
 assert.equal(await nav.locator('a[href="#qc-lab-faults"]').getAttribute('aria-current'),'location');
 await page.setViewportSize({width:1920,height:1080});
 const open=async key=>{await page.locator('[data-qc-board-switch]').click();await page.locator('[data-qc-board="'+key+'"]').click()};
 await open('director');assert(await page.locator('#qc-board-director').isVisible());const dept=page.locator('#qc-board-director #qc-management');
 await dept.locator('[data-qc-people-view="metrics"]').click();await dept.locator('[data-qc-metric="lab"]').click();
 // 部门默认按季度展示，跨看板比对时切到实验室样例所在的同一个月。
 await dept.locator('[data-qc-period-mode="month"]').click();
 await dept.locator('[data-qc-period-value]').selectOption('11');
 assert(await dept.locator('#qc-role-lab-summary').isVisible());
 assert.deepEqual(await dept.locator('#qc-metric-lab [data-qc-role-comparison] table').allInnerTexts(),matrix);
 await open('lab');assert(await p.locator('#qc-people-ratings').isVisible());
}
