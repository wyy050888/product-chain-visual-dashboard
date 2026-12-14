import assert from 'node:assert/strict';
import {setProductCenterRole} from './product-center-role-fixture.mjs';

const labels=['项目管理','竞品分析与产品企划','产品档案','产品运营'];
const groupRows=[
 [['selfStarted','selectedStarted','iterationStarted'],['selfLaunched','selectedLaunched','iterationLaunched'],['lights','newLights','closedLights']],
 [['market','definition','competitor','materials'],['launchFiles','timeliness','training','linePlanning']],
 [['archive','samples']],
 [['successMeeting','afterSalesMeeting','keyProductMeeting','brandMeeting']]
];
const expectedManagers=['潘东跃','张晓阳','姚栋','孟森祥','刘萱','豆振宇'];
const leadManagers=['张晓阳','姚栋','刘萱','豆振宇'];
const entries=root=>root.locator('[data-pc-metric-person]');
const values=(root,key)=>root.locator(`[data-pc-metric="${key}"] dd`);
const names=root=>entries(root).locator('h3').allTextContents();

export async function verifyPeopleMetricCards(page){
 const people=page.locator('#dp-management');
 const metrics=people.locator('#pc-people-metrics');
 await metrics.waitFor({state:'visible'});
 const navigation=people.getByRole('navigation',{name:'人员指标导航'});
 const link=label=>navigation.getByRole('link',{name:label,exact:true});
 const card=label=>metrics.getByRole('article',{name:label,exact:true});
 const group=(scope,key)=>scope.locator(`[data-pc-metric-group="${key}"]`);
 const content=metrics.locator('#pc-person-metrics-content');
 const mode=key=>people.locator('[data-pc-people-mode="'+key+'"]');
 const year=people.locator('[data-pc-people-year]'),period=people.locator('[data-pc-people-value]');
 const chains=['环境','清洁','厨电','个护&健康'];
 await link('全部').waitFor();
 assert.deepEqual(await navigation.getByRole('link').allTextContents(),['全部',...expectedManagers]);
 assert.equal(await people.locator('.sectionhead .pc-metric-person-tabs').count(),0);
 assert.equal(await people.locator('.sectionhead + .pc-metric-person-toolbar .pc-metric-person-tabs').count(),1);
 assert.equal(await link('全部').getAttribute('aria-current'),'location');
 assert.equal(await metrics.getByRole('group',{name:'链群筛选'}).count(),0);
 if(await mode('month').getAttribute('aria-pressed')!=='true')await mode('month').click();
 await year.selectOption('2026');await period.selectOption('12');
 assert.equal(await people.getByText('12 月数据为模拟值',{exact:true}).count(),0);
 assert.deepEqual(await names(metrics),expectedManagers);
 assert.equal(await metrics.locator('[data-pc-metric-person] .pc-data-pending').count(),0);
 const december=card('潘东跃');
 assert.equal(await values(december,'selectedLaunched').textContent(),'2');
 assert.equal(await values(december,'market').textContent(),'3 份');
 assert.equal(await values(december,'timeliness').textContent(),'75.0%');
 assert.equal(await values(december,'archive').textContent(),'85.7%');
 assert.equal(await december.locator('[data-pc-metric="archive"] .pc-metric-track i').evaluate(bar=>parseFloat(bar.style.width).toFixed(1)),'85.7');
 assert.equal(await values(december,'successMeeting').textContent(),'1 次');
 await period.selectOption('11');
 assert.deepEqual(await names(metrics),expectedManagers);
 assert.deepEqual((await card('刘萱').locator('[data-pc-metric-group] h4').allTextContents()).map(label=>label.trim()),labels);
 const groupHelp=group=>group.locator('h4 [data-qc-rule]');
 assert.equal(await groupHelp(group(metrics,'projects')).count(),0);
 const tips=[
  ['planning','竞品分析与产品企划',/^上市资料提供及时率 = .*产品资料相关/s,
   [/文件创建人.*文件名/s,/运营罗盘.*项目管理/s,/实际结束日期/,/基准日期前 60 至 30 天/,/实际完成日期.*延期完成日期.*计划完成日期/s],
   ['产品资料相关','https://alidocs.dingtalk.com/i/nodes/Exel2BLV5zgqON4pt7LXgkw5Jgk9rpMq']],
  ['system','产品档案',/^产品档案更新完成率 = .*直播间样机提供及时率 = /s,
   [/产品档案库/,/封样评审.*实际结束日期/s,/实际到样日期 − 计划到样日期 ≤ 2 天/]],
  ['operations','产品运营',/产品中心知识库.*产品相关会议纪要/s,
   [/文件创建人.*文件名/s,/品牌方前后协同周例会/],
   ['产品相关会议纪要','https://alidocs.dingtalk.com/i/nodes/Amq4vjg890Z9O2g5IY2a4bRXJ3kdP0wQ']]
 ];
 const tooltip=page.locator('#metric-tooltip.metric-rule-card');
 const stepTitles={
  planning:['资料及培训统计','已完成筹备项目数','及时项目数'],
  system:['封样评审与档案关联','考核单数','及时到样单数']
 };
 for(const [key,title,summary,rules,source] of tips){
  assert.equal(await groupHelp(group(metrics,key)).count(),expectedManagers.length);
  const button=group(card('潘东跃'),key).getByRole('button',{name:'查看'+title+'指标口径',exact:true});
  await page.mouse.move(0,0);
  await button.evaluate(async node=>{
   node.scrollIntoView({block:'center',behavior:'instant'});
   await new Promise(requestAnimationFrame);
  });
  await button.hover();
  await tooltip.waitFor({state:'visible'});
  assert.equal(await tooltip.locator('h4').textContent(),'计算规则');
  assert.match(await tooltip.locator('.metric-rule-body>.ip-overview-rule-summary').textContent(),summary);
  const steps=await tooltip.locator('.ip-overview-rule-steps').textContent();
  for(const rule of rules)assert.match(steps,rule);
  if(stepTitles[key]){
   const groups=tooltip.locator('.ip-overview-rule-steps>li');
   assert.deepEqual(await groups.locator('h5').allTextContents(),stepTitles[key]);
   assert.equal(await groups.locator('dl').count(),0);
   assert(await groups.locator('p').evaluateAll(lines=>lines.every(line=>line.textContent.includes('\n')&&getComputedStyle(line).whiteSpace==='pre-line')));
  }
  if(key==='planning')assert.doesNotMatch(steps,/任务名全匹配|含两端/);
  if(source){
   const [name,href]=source;
   assert.equal(await tooltip.getByRole('link',{name,exact:true}).getAttribute('href'),href);
  }
  assert.equal(await tooltip.locator('.ip-overview-rule-steps .metric-rule-formula-name').count(),0);
  await page.keyboard.press('Escape');
  await tooltip.waitFor({state:'hidden'});
 }
 assert.equal(await card('刘萱').getByRole('tab').count(),0);
 assert.deepEqual(await card('刘萱').locator('.pc-metric-chains > span').allTextContents(),chains);
 assert.equal(await card('豆振宇').locator('.total-rating-avatar').textContent(),'振宇');
 const metricRows=root=>root.locator(':scope > dl').evaluateAll(rows=>rows.map(row=>[...row.children].map(tile=>tile.dataset.pcMetric)));
 const firstPerson=group(card('刘萱'),'projects');
 assert.deepEqual(await metricRows(firstPerson),groupRows[0]);
 assert.deepEqual(await card('刘萱').locator('dt').allTextContents(),[
  '自研立项数','自选立项数','迭代立项数','自研上品数','自选上品数','迭代上品数',
  '项目红 / 黄灯数','新增红 / 黄灯风险数','闭环红 / 黄灯风险数',
  '市场分析报告','产品定义报告','竞品样机体验与分析报告','产品培训资料',
  '产品上市资料','上市资料提供及时率','销售培训与推广次数','产品线规划',
  '产品档案更新完成率','直播间样机提供及时率',
  '新品上市成功率提拉会议','产品售后分析及供应链管理会议','产品链关键单品前后拉通会议','品牌方前后协同周例会'
 ]);
 const launchValues=scope=>Promise.all(groupRows[0][1].map(key=>values(scope,key).textContent()));
 assert.deepEqual(await launchValues(card('豆振宇')),['5','6','0']);
 assert.notDeepEqual(await launchValues(firstPerson),await launchValues(card('豆振宇')));
 assert.equal(await metrics.locator('.pc-metric-overview,.pc-project-charts').count(),0);
 const grid=content.locator(':scope > .pc-metric-cards');
 assert.equal(await link('全部').getAttribute('href'),'#pc-person-metrics-content');
 assert.equal(await content.evaluate(node=>node.firstElementChild?.matches('.pc-metric-cards')),true);
 const firstCard=entries(metrics).first();
 const metricColumns=key=>group(firstCard,key).locator('dl').first().evaluate(row=>getComputedStyle(row).gridTemplateColumns.split(' ').length);
 for(const [width,columns,metricCount] of [[1920,2,2],[1280,2,2],[390,1,1]]){
  await page.setViewportSize({width,height:918});
  for(const key of ['planning','operations']){
   assert.equal(await metricColumns(key),metricCount);
   const line=await group(firstCard,key).locator('dt').first().evaluate(dt=>getComputedStyle(dt,'::after').borderBottomStyle);
   assert.equal(line,width===1920?'dashed':'none');
  }
  assert.deepEqual(await grid.evaluate(node=>({
   columns:getComputedStyle(node).gridTemplateColumns.split(' ').length,
   contained:[...node.children].every(card=>card.scrollWidth<=card.clientWidth+1)
  })),{columns,contained:true});
 }
 await page.setViewportSize({width:1920,height:1080});
 await grid.evaluate(node=>window.scrollTo({top:scrollY+node.getBoundingClientRect().top+80,behavior:'instant'}));
 await page.waitForFunction(()=>{
  const dock=document.querySelector('#dp-management>.pc-personnel-header');
  const header=dock.querySelector('.sectionhead'),tabs=dock.querySelector('.pc-metric-person-tabs');
  return Math.abs(dock.getBoundingClientRect().top-parseFloat(getComputedStyle(dock).top))<1
   &&tabs.getBoundingClientRect().top>=header.getBoundingClientRect().bottom;
 });
 const jumpTarget=(label,target)=>target.evaluate((node,label)=>{
  const dock=node.closest('.pc-personnel').querySelector('.pc-personnel-header');
  const gap=node.getBoundingClientRect().top-dock.getBoundingClientRect().bottom;
  const active=dock.querySelector('[aria-current="location"]');
  return active?.textContent===label&&gap>=0&&gap<=20;
 },label);
 await link('豆振宇').press('Enter');
 assert(await jumpTarget('豆振宇',card('豆振宇')),'键盘进入同排右侧人员锚点');
 assert(await card('豆振宇').evaluate(node=>node===document.activeElement));
 assert.deepEqual(await names(metrics),expectedManagers);
 assert.deepEqual(await metricRows(group(card('豆振宇'),'planning')),groupRows[1]);
 assert.equal(await values(card('豆振宇'),'market').textContent(),'8 份');
 assert.equal(await values(card('豆振宇'),'training').textContent(),'4 次');
 assert.deepEqual(await metricRows(group(card('豆振宇'),'system')),groupRows[2]);
 assert.equal(await values(card('豆振宇'),'archive').textContent(),'100.0%');
 assert.deepEqual(await metricRows(group(card('豆振宇'),'operations')),groupRows[3]);
 assert.deepEqual(await group(card('豆振宇'),'operations').locator('.pc-metric-unit').allTextContents(),['次','次','次','次']);
 assert.equal(await values(card('豆振宇'),'successMeeting').textContent(),'3 次');
 await link('刘萱').click();
 assert(await jumpTarget('刘萱',card('刘萱')));
 assert.deepEqual(await card('刘萱').locator('.pc-metric-chains>span').allTextContents(),chains);
 await link('全部').click();
 assert(await jumpTarget('全部',content));
 assert(await content.evaluate(node=>node===document.activeElement));
 assert.deepEqual(await names(metrics),expectedManagers);
 for(const [width,label] of [[1920,'潘东跃'],[1920,'姚栋'],[390,'张晓阳'],[390,'全部']]){
  await page.setViewportSize({width,height:918});
  const anchor=label==='全部'?content:card(label);
  await anchor.evaluate((node,label)=>{
   const dock=node.closest('.pc-personnel').querySelector('.pc-personnel-header');
   const offset=Number.parseFloat(getComputedStyle(dock).top)+dock.offsetHeight;
   window.scrollTo({top:scrollY+node.getBoundingClientRect().top-offset-(label==='全部'?24:4),behavior:'instant'});
  },label);
  await page.waitForFunction(label=>document.querySelector('.pc-metric-person-tabs [aria-current="location"]')?.textContent===label,label);
 }
 await page.setViewportSize({width:1920,height:1080});
 await link('全部').click();
 await mode('week').click();
 assert(await people.getByRole('button',{name:'选择人员指标所在周'}).isVisible());
 assert.deepEqual(await metricRows(group(card('刘萱'),'projects')),groupRows[0]);
 await mode('quarter').click();await period.selectOption('3');
 assert.deepEqual(await metricRows(group(card('刘萱'),'projects')),groupRows[0]);
 await mode('year').click();await year.selectOption('2025');
 assert.deepEqual(await metricRows(group(card('刘萱'),'projects')),groupRows[0]);
 await mode('month').click();await year.selectOption('2026');await period.selectOption('11');
 await people.getByRole('tab',{name:'人员评分',exact:true}).click();
 assert(await navigation.isHidden());
 await people.getByRole('tab',{name:'关键指标大盘',exact:true}).click();
 assert(await navigation.isVisible());
}

export async function productCenterPeopleMetrics(page){
 await page.clock.setFixedTime(new Date('2026-12-11T04:00:00Z'));
 await page.goto(new URL('产品中心.html',page.url()).href);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.locator('a[href="#dp-management"]').click();
 await verifyPeopleMetricCards(page);
 await setProductCenterRole(page,'owner');
 const project=page.locator('#pc-people-metrics');
 assert.deepEqual(await page.locator('#dp-management').getByRole('navigation',{name:'人员指标导航'}).getByRole('link').allTextContents(),['全部',...leadManagers]);
 assert.deepEqual(await names(project),leadManagers);
 assert.equal(await project.locator('.pc-metric-overview').count(),0);
 assert((await project.locator('.pc-metric-chains > span').allTextContents()).every(label=>label==='环境'));
 await page.locator('#dp-management [data-pc-people-value]').selectOption('12');
 assert.equal(await project.locator('[data-pc-metric-person] .pc-data-pending').count(),0);
}
