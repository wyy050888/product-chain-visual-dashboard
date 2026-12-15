import assert from 'node:assert/strict';
import {setProductCenterRole} from './product-center-role-fixture.mjs';

const labels=['项目管理','竞品分析与产品企划','产品档案','产品运营'];
const groupRows=[
 [['selfStarted','selectedStarted','iterationStarted'],['selfLaunched','selectedLaunched','iterationLaunched'],['lights','newLights','closedLights']],
 [['market','definition','competitor','materials','linePlanning','launchFiles','training','timeliness']],
 [['archive','samples']],
 [['successMeeting','afterSalesMeeting','keyProductMeeting','brandMeeting']]
];
const expectedManagers=['潘东跃','张晓阳','姚栋','孟森祥','刘萱','豆振宇'];
const leadManagers=['张晓阳','姚栋','刘萱','豆振宇'];
const entries=root=>root.locator('[data-pc-metric-person]');
const values=(root,key)=>root.locator(`[data-pc-metric="${key}"] dd`);
const names=root=>entries(root).locator('h3').allTextContents();
const actual=(root,key)=>values(root,key).evaluate(dd=>dd.querySelector('.pc-planning-comparison b')?.textContent??dd.textContent);
async function checkProjectTargets(metrics,expected){
 const groups=await metrics.locator('[data-pc-metric-group=projects]').evaluateAll(nodes=>nodes.map(group=>
  [...group.querySelectorAll('.pc-project-matrix-row .pc-planning-comparison')].map(pair=>{
   const goal=pair.querySelector('span:nth-child(2) b').textContent;
   return [pair.closest('[data-pc-metric]').dataset.pcMetric,goal==='—'?null:Number(goal.replaceAll(',',''))];
  })));
 assert.equal(groups.length,await entries(metrics).count()+1);
 for(const group of groups)assert.deepEqual(group.map(([key])=>key),groupRows[0].slice(0,2).flat());
 const [summary,...people]=groups.map(group=>group.map(([,goal])=>goal));
 assert.deepEqual(summary,expected);
 for(const [i,goal] of summary.entries()){
  if(goal===null)assert(people.every(row=>row[i]===null));
  else{
   assert(people.every(row=>Number.isInteger(row[i])&&row[i]>=0));
   assert.equal(goal,people.reduce((sum,row)=>sum+row[i],0));
  }
 }
 return people;
}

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
 const summary=metrics.getByRole('article',{name:'部门汇总',exact:true});
 assert.deepEqual((await summary.locator('h4').allTextContents()).map(label=>label.trim()),labels);
 assert.equal(await summary.locator('dt').count(),23);
 const totalTexts=keys=>Promise.all(keys.map(key=>actual(summary,key)));
 assert.deepEqual(await totalTexts(groupRows[0][0]),['7','11','4']);
 assert.deepEqual(await totalTexts(groupRows[0][1]),['5','8','3']);
 assert.deepEqual(await totalTexts(['lights','timeliness','archive','samples','successMeeting']),['11 / 7','85.7%','88.9%','82.9%','11 次']);
 assert.deepEqual(await totalTexts(['market','competitor','linePlanning']),['21','19','8']);
 const monthlyGoals=[34,51,28,28,44,18];
 const personalGoals=await checkProjectTargets(metrics,monthlyGoals);
 assert.deepEqual(personalGoals[0],[5,8,4,4,7,3]);
 const planningGoals=()=>metrics.locator('[data-pc-metric-group=planning] .pc-planning-comparison>span:nth-child(2) b').evaluateAll(nodes=>nodes.map(n=>Number(n.textContent)));
 const decemberGoals=await planningGoals();
 assert.deepEqual(decemberGoals.slice(0,3),[8,6,2]);
 assert.equal(decemberGoals.length,3*(expectedManagers.length+1));
 const december=card('潘东跃');
 assert.equal(await actual(december,'selectedLaunched'),'2');
 assert.equal(await actual(december,'market'),'3');
 assert.equal(await values(december,'timeliness').textContent(),'75.0%');
 assert.equal(await values(december,'archive').textContent(),'85.7%');
 assert.equal(await december.locator('[data-pc-metric="archive"] .pc-metric-track i').evaluate(bar=>parseFloat(bar.style.width).toFixed(1)),'85.7');
 assert.equal(await values(december,'successMeeting').textContent(),'1 次');
 const openArchive=async(scope,owners)=>{
  await values(scope,'archive').getByRole('button').click();
  const drawer=page.locator('#dialogbody .pc-archive-drawer');
  await drawer.waitFor({state:'visible'});
  assert.deepEqual(await drawer.locator('tbody td:nth-child(3)').allTextContents(),owners);
  await page.locator('#close').click();
 };
 await openArchive(december,['潘东跃']);
 await openArchive(summary,['潘东跃','张晓阳','姚栋','刘萱']);
 await openArchive(card('豆振宇'),[]);
 await period.selectOption('10');
 const octoberGoals=await planningGoals();
 await period.selectOption('11');
 const novemberGoals=await planningGoals();
 assert.equal(await values(summary,'archive').textContent(),'83.8%');
 await openArchive(card('姚栋'),['姚栋','姚栋']);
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
  assert.equal(await groupHelp(group(metrics,key)).count(),expectedManagers.length+1);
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
  '产品线规划','产品上市资料','销售培训与推广次数','上市资料提供及时率',
  '产品档案更新完成率','直播间样机提供及时率',
  '新品上市成功率提拉会议','产品售后分析及供应链管理会议','产品链关键单品前后拉通会议','品牌方前后协同周例会'
 ]);
 const launchValues=scope=>Promise.all(groupRows[0][1].map(key=>actual(scope,key)));
 assert.deepEqual(await launchValues(card('豆振宇')),['5','6','0']);
 assert.notDeepEqual(await launchValues(firstPerson),await launchValues(card('豆振宇')));
 assert.equal(await metrics.locator('.pc-metric-overview,.pc-project-charts').count(),0);
 const grid=content.locator(':scope > .pc-metric-cards');
 assert.equal(await link('全部').getAttribute('href'),'#pc-person-metrics-content');
 assert.equal(await content.evaluate(node=>node.firstElementChild?.matches('.pc-department-summary')),true);
 const firstCard=entries(metrics).first();
 const metricColumns=key=>group(firstCard,key).locator('dl').first().evaluate(row=>getComputedStyle(row).gridTemplateColumns.split(' ').length);
 for(const [width,groupColumns,metricCount] of [[1920,2,2],[1280,2,2],[390,1,1]]){
  await page.setViewportSize({width,height:918});
  assert(await summary.evaluate(node=>[node,...node.querySelectorAll('.pc-metric-group,dl>div')].every(el=>el.scrollWidth<=el.clientWidth+1)),'部门汇总不横向溢出 '+width);
  for(const key of ['planning','operations']){
   assert.equal(await metricColumns(key),metricCount);
   const line=await group(firstCard,key).locator('dt').first().evaluate(dt=>getComputedStyle(dt,'::after').borderBottomStyle);
   assert.equal(line,width===1920?'dashed':'none');
  }
  assert.deepEqual(await grid.evaluate(node=>({
   columns:getComputedStyle(node).gridTemplateColumns.split(' ').length,
   groupColumns:getComputedStyle(node.querySelector('.pc-department-groups')).gridTemplateColumns.split(' ').length,
   contained:[...node.children].every(card=>card.scrollWidth<=card.clientWidth+1)
  })),{columns:1,groupColumns,contained:true});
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
 assert(await jumpTarget('豆振宇',card('豆振宇')),'键盘进入最后一张人员卡片');
 assert(await card('豆振宇').evaluate(node=>node===document.activeElement));
 assert.deepEqual(await names(metrics),expectedManagers);
 assert.deepEqual(await metricRows(group(card('豆振宇'),'planning')),groupRows[1]);
 assert.equal(await actual(card('豆振宇'),'market'),'8');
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
 assert.equal(await metrics.locator('.pc-planning-comparison').count(),0);
 const checkTargets=async expected=>{
  const groups=await metrics.locator('[data-pc-metric-group=planning]').evaluateAll(nodes=>nodes.map(node=>({
   order:[...node.querySelectorAll('[data-pc-metric]')].map(el=>el.dataset.pcMetric),
   pairs:[...node.querySelectorAll('.pc-planning-comparison')].map(el=>[el.closest('[data-pc-metric]').dataset.pcMetric,...[...el.querySelectorAll('b')].map(b=>Number(b.textContent))])
  })));
  assert.equal(groups.length,expectedManagers.length+1);
  for(const row of groups){
   assert.deepEqual(row.order,groupRows[1][0]);
   assert.deepEqual(row.pairs.map(pair=>pair[0]),['market','competitor','linePlanning']);
  }
  assert.deepEqual(groups[0].pairs.map(pair=>pair[2]),expected);
  for(const [index,pair] of groups[0].pairs.entries())for(const value of [1,2]){
   assert.equal(pair[value],groups.slice(1).reduce((sum,row)=>sum+row.pairs[index][value],0));
  }
 };
 await mode('quarter').click();await period.selectOption('4');await checkTargets([24,18,8]);
 assert.deepEqual(await planningGoals(),decemberGoals.map((goal,i)=>goal+octoberGoals[i]+novemberGoals[i]));
 assert.deepEqual(await checkProjectTargets(metrics,monthlyGoals.map(n=>n*3)),personalGoals.map(row=>row.map(n=>n*3)));
 const projectValues=await metrics.locator('[data-pc-metric-group=projects]').evaluateAll(groups=>groups.map(group=>
  [...group.querySelectorAll('.pc-project-matrix-row dd')].map(dd=>Number(dd.querySelector('b')?.textContent??dd.textContent))));
 assert.equal(projectValues.length,expectedManagers.length+1);
 assert(projectValues.every(row=>row.length===6&&row.every(Number.isFinite)));
 for(const [i,count] of projectValues[0].entries()){
  assert.equal(count,projectValues.slice(1).reduce((sum,row)=>sum+row[i],0));
 }
 assert.equal(await metrics.locator('.pc-project-lights .pc-planning-comparison').count(),0);
 for(const width of [1920,1280,390,320]){
  await page.setViewportSize({width,height:918});
  assert(await metrics.locator('.pc-project-matrix-row').evaluateAll(rows=>rows.every(row=>
   [row,...row.children].every(el=>el.scrollWidth<=el.clientWidth+1))),'项目实际与目标完整显示 '+width);
  assert(await metrics.locator('[data-pc-metric-group=projects]').evaluateAll(groups=>groups.every(group=>{
   const [starts,launches]=[...group.querySelectorAll('.pc-project-matrix-row')].map(row=>
    [...row.querySelectorAll('.pc-planning-comparison>span')].map(item=>
     [item.getBoundingClientRect().left,item.querySelector('b').getBoundingClientRect().right]));
   return starts.length===6&&launches.length===6&&launches.every(([label,value],i)=>
    Math.abs(label-starts[i][0])<1&&Math.abs(value-starts[i][1])<1);
  })),'部门及人员的六项实际、目标上下对齐 '+width);
  assert(await metrics.locator('[data-pc-metric-group=planning]').evaluateAll(nodes=>nodes.every(node=>[node,...node.querySelectorAll('dl>div')].every(el=>el.scrollWidth<=el.clientWidth+1))),'企划实际与目标完整显示 '+width);
 }
 await page.setViewportSize({width:1920,height:1080});
 await mode('year').click();await checkTargets([96,72,32]);
 assert.deepEqual(await checkProjectTargets(metrics,monthlyGoals.map(n=>n*12)),personalGoals.map(row=>row.map(n=>n*12)));
 await mode('quarter').click();await period.selectOption('3');
 await checkProjectTargets(metrics,monthlyGoals.map(n=>n*3));
 assert.deepEqual(await metricRows(group(card('刘萱'),'projects')),groupRows[0]);
 await mode('year').click();await year.selectOption('2025');
 assert.equal(await summary.locator('[data-pc-archive-review]').count(),0);
 await checkProjectTargets(metrics,Array(6).fill(null));
 assert.equal(await summary.locator('.pc-planning-comparison .pc-data-pending').count(),12);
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
 const summary=project.locator('.pc-department-summary');
 assert.equal(await values(summary,'archive').textContent(),'88.0%');
 await checkProjectTargets(project,[24,34,20,20,29,13]);
 assert.equal(await project.locator('[data-pc-metric-group=planning] .pc-planning-comparison').count(),15);
}
