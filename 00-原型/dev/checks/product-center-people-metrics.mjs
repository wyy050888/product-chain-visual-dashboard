import assert from 'node:assert/strict';
import {setProductCenterRole} from './product-center-role-fixture.mjs';

const labels=['新品表现','12月上新产品结构','产品规划','竞品分析与产品企划','会议管理','项目风险','资料与样机交付'];
const groupRows=[
 [['selfStarted','selectedStarted','totalStarted'],['selfLaunched','selectedLaunched','totalLaunched'],['iterationStarted','delisted']],
 [['market','competitor','linePlanning','training','definition','materials','launchFiles']],
 [['archive','samples','timeliness']],
 [['successMeeting','afterSalesMeeting','keyProductMeeting','brandMeeting']]
];
const expectedManagers=['潘东跃','张晓阳','姚栋','孟森祥','刘萱','豆振宇'];
const leadManagers=['张晓阳','姚栋','刘萱','豆振宇'];
const roster={'环境':leadManagers,'清洁':['潘东跃','孟森祥','刘萱'],'厨电':['姚栋','孟森祥','刘萱'],'个护&健康':['姚栋','刘萱']};
const planningByChain={'环境':[11,8,4],'清洁':[8,6,2],'厨电':[3,3,1],'个护&健康':[2,1,1]};
function assertChainGoals(rows,byChain){
 assert.equal(rows.length,expectedManagers.length+1);
 for(const [i,name] of ['部门汇总',...expectedManagers].entries()){
  const chains=Object.keys(roster).filter(chain=>i===0||roster[chain].includes(name));
  const expected=byChain[chains[0]].map((_,j)=>chains.reduce((sum,chain)=>sum+byChain[chain][j],0));
  assert.deepEqual(rows[i],expected,name+'按负责链群汇总目标，共管链群不拆分');
 }
}
const entries=root=>root.locator('[data-pc-metric-person]');
const values=(root,key)=>root.locator(`[data-pc-metric="${key}"] dd, :is(td,dd)[data-pc-metric="${key}"]`);
const names=root=>entries(root).locator('h3').allTextContents();
const actual=(root,key)=>values(root,key).evaluate(dd=>dd.querySelector('.pc-planning-comparison b,.pc-dash-pair b')?.textContent??dd.textContent);
async function checkTargetColors(metrics){
 const mismatches=await metrics.evaluate(root=>{
  const red=getComputedStyle(root.querySelector('.pc-risk-legend .is-red')).color;
  const numeric=node=>parseFloat(node.textContent.replace(/[年度目标≥=,\s%]/g,''));
  const errors=[];
  for(const pair of root.querySelectorAll('.pc-dash-progress tbody tr,.pc-dash-structure tbody tr,.pc-planning-comparison,.pc-dash-pair,.pc-dash-kpi')){
   const [actual,goal]=pair.matches('tr')?[pair.querySelector('.pc-dash-actual,.pc-dash-rate'),pair.querySelector('.pc-dash-goal')]:
    pair.querySelectorAll(':scope>span>b,:scope>b,:scope>em,.pc-dash-reading strong,.pc-dash-target');
   const isRed=node=>getComputedStyle(node).color===red;
   if(!goal){if(isRed(actual))errors.push(pair.textContent);continue}
   if(isRed(actual)!==(numeric(actual)<numeric(goal))||isRed(goal)){
    errors.push(pair.textContent);
   }
  }
  return errors;
 });
 assert.deepEqual(mismatches,[],'只有低于目标的实际值显示红色');
}
async function checkProjectTargets(metrics,expected,innovation){
 const groups=await metrics.locator('[data-pc-metric-group=projects]').evaluateAll(nodes=>nodes.map(group=>{
  const read=node=>!node||node.textContent==='—'?null:Number(node.textContent.replaceAll(',',''));
  return Object.fromEntries([...group.querySelectorAll('td[data-pc-metric]')].map(td=>
   [td.dataset.pcMetric,[read(td.querySelector('b')),read(td.querySelector('em'))]]));
 }));
 assert.equal(groups.length,await entries(metrics).count()+1);
 if(innovation)assertChainGoals(groups.map(group=>[group.innovationStarted[1]]),innovation);
 const sum=items=>items.includes(null)?null:items.reduce((a,b)=>a+b,0);
 const [summary,...people]=groups.map(group=>{
  for(const i of [0,1]){
   const starts=['self','selected','iteration','innovation'].map(k=>group[k+'Started'][i]);
   assert.equal(group.totalStarted[i],sum(starts),'立项合计包括迭代和创新');
   assert.equal(group.totalLaunched[i],sum([group.selfLaunched[i],group.selectedLaunched[i]]));
  }
  const launches=groupRows[0][1].map(key=>group[key][1]);
  const starts=[group.selfStarted[1],group.selectedStarted[1]];
  return [...starts,sum(starts),...launches];
 });
 assert.deepEqual(summary,expected);
 for(const row of [summary,...people])for(const i of [0,3]){
  const [self,selected,total]=row.slice(i,i+3);
  assert.equal(total,self===null||selected===null?null:self+selected);
 }
 if(people.length===leadManagers.length){
  for(const row of people)assert.deepEqual(row,summary,'单链群下各负责人共用完整目标');
 }else{
  const byName=Object.fromEntries(expectedManagers.map((name,i)=>[name,people[i]]));
  assert.deepEqual(byName.刘萱,summary,'负责全部链群的人员与部门目标相同');
  assert.deepEqual(byName.张晓阳,byName.豆振宇,'同一链群的人员目标相同');
  for(const [i,goal] of summary.entries()){
   if(goal===null)assert(people.every(row=>row[i]===null));
   else{
    assert(people.every(row=>Number.isInteger(row[i])&&row[i]>=0&&row[i]<=goal));
    assert.equal(goal,byName.潘东跃[i]+byName.姚栋[i],'清洁和其余三个链群的目标合计与部门一致');
   }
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
 const chainFilter=people.getByRole('group',{name:'链群筛选'});
 assert.deepEqual(await chainFilter.getByRole('button').allTextContents(),['全部',...chains]);
 if(await mode('month').getAttribute('aria-pressed')!=='true')await mode('month').click();
 await year.selectOption('2026');await period.selectOption('12');
 assert.equal(await people.getByText('12 月数据为模拟值',{exact:true}).count(),0);
 assert.deepEqual(await names(metrics),expectedManagers);
 assert.equal(await entries(metrics).locator('.pc-dash-projects .pc-data-pending').count(),2*expectedManagers.length);
 const summary=metrics.getByRole('article',{name:'部门汇总',exact:true});
 assert.match(await summary.locator('.pt-market-summary h4').innerText(),/^市占率排名/);
 assert.deepEqual((await summary.locator('[data-pc-metric-group] h4').allTextContents()).map(label=>label.trim()),labels);
 assert.equal(await summary.locator('.pc-dash-core .pc-metric-group').count(),3);
 assert.equal(await summary.locator('.pc-dash-kpi').count(),5);
 await checkTargetColors(metrics);
 const launch=summary.locator('.pc-dash-progress');
 const launchNames=['新品上线及时率','新品成本达成率','新品退货目标达成率','SA目标达成率'];
 const checkLaunchNames=async prefix=>{
  const boards=metrics.locator('.pc-kpi-board');
  assert.deepEqual(await boards.evaluateAll(nodes=>nodes.map(n=>n.dataset.assessmentLabel)),Array(7).fill(prefix));
  assert.deepEqual(await boards.locator('[data-pc-metric-group=launch] [data-nsp-kpi]').evaluateAll(nodes=>
   nodes.map(n=>n.dataset.nspKpi)),[...launchNames,...Array(6).fill([...launchNames.slice(0,3),'SA新品数']).flat()]);
  assert.equal(await boards.locator('.pc-launch-strip,[data-pc-metric=salesSuccess] .metric-help,[data-nsp-assessment-help]').count(),0);
  assert.equal(await boards.locator('.pc-dash-split b').count(),7*10);
  assert.deepEqual(await boards.locator('.pc-dash-split [data-project-type]').allTextContents(),Array(7*5).fill(['自研','自选']).flat());
  assert.equal(await boards.locator('.pc-dash-kpi:not([data-pc-metric=sales],[data-pc-metric=margin]) .pc-dash-split small').count(),0);
  const sales=boards.locator('[data-pc-metric=sales]');
  assert(await sales.evaluateAll(cards=>cards.length===7&&cards.every(card=>{
   const total=parseFloat(card.querySelector('strong').textContent);
   const parts=card.querySelectorAll('.pc-dash-split>span');
   return parts.length===2&&[...parts].every(part=>{
    const amount=parseFloat(part.querySelector('b').textContent),share=part.querySelector('.pc-dash-kind small')?.textContent;
    if(!Number.isFinite(amount))return share===undefined;
    if(!(total>0))return share==='—';
    // 金额和占比各自保留一位小数。
    return Math.abs(parseFloat(share)-100*amount/total)<=.051+10/total;
   });
  })),'占比按当前卡片的新品 GSV 计算');
 };
 await checkLaunchNames('Q4');
 const listedGoal=await launch.locator('[data-pc-metric=listed] .pc-dash-goal').textContent();
 assert.equal(await values(summary,'totalLaunched').locator('em').textContent(),listedGoal);
 const percentages=await launch.locator('.pc-dash-rate').allTextContents();
 assert.deepEqual(await launch.locator('.pc-dash-goal').allTextContents(),['50%','100%','95%','100%',listedGoal]);
 assert.equal(await summary.locator('.pc-dash-sa small').textContent(),'目标 100%');
 assert.equal(await metrics.locator('.pc-dash-progress td[title]').count(),0);
 const fractions=await launch.locator('.pc-dash-rate').evaluateAll(nodes=>nodes.slice(0,3).map(n=>n.getAttribute('aria-description')));
 for(const [i,fraction] of fractions.entries()){
  const [numerator,denominator]=fraction.match(/\d+/g).map(Number);
  assert.equal(percentages[i],(100*numerator/denominator).toFixed(1)+'%');
 }
 assert.deepEqual(fractions.slice(1),['按时 3 / 5','达标 6 / 8']);
 assert.deepEqual(await metrics.locator('[data-pc-metric="onTimeLaunch"] .pc-dash-goal').allTextContents(),Array(7).fill('100%'));
 assert.equal(await values(summary,'delisted').locator('em').textContent(),'6');
 const delistGoals=await entries(metrics).locator('[data-pc-metric=delisted] .pc-dash-pair em').evaluateAll(nodes=>nodes.map(n=>+n.textContent));
 assert.deepEqual(delistGoals,[2,2,4,4,6,2],'下市目标按负责链群汇总');
 const totalTexts=keys=>Promise.all(keys.map(key=>actual(summary,key)));
 assert.deepEqual(await totalTexts(groupRows[0][0].slice(0,2)),['7','11']);
 assert.deepEqual(await totalTexts(groupRows[0][1]),['5','8','13']);
 assert.deepEqual(await totalTexts(['lights','timeliness','archive','samples','successMeeting']),['11 / 7','85.7%','88.9%','82.9%','11 次']);
 assert.deepEqual(await totalTexts(['market','competitor','linePlanning']),['21','19','8']);
 const lights=metrics.locator('.pc-project-lights>div');
 assert.equal(await lights.count(),3*(expectedManagers.length+1));
 assert(await lights.evaluateAll(items=>items.every(item=>{
  const slash=item.querySelector('dd .ms-value-divider');
  return slash?.textContent==='/'&&getComputedStyle(slash).color==='rgb(151, 168, 191)';
 })),'红黄灯数值的分隔符为灰色');
 assert.deepEqual(await summary.locator('.pc-risk-legend i').allTextContents(),['红灯','黄灯']);
 for(const [key,headers] of [['progress',['指标','自研','自选','整体','目标']],['structure',['等级','自研','自选','合计','目标','差额']],['projects',['类型','立项数','上品数']]]){
  const tables=metrics.locator('.pc-dash-'+key);
  const personHeaders=key==='structure'?headers.slice(0,4):headers;
  assert.deepEqual(await tables.locator('th').allTextContents(),[...headers,...Array(expectedManagers.length).fill(personHeaders).flat()]);
  assert(await tables.evaluateAll(nodes=>nodes.every(table=>[...table.tBodies[0].rows].every(row=>row.cells.length===table.tHead.rows[0].cells.length))));
 }
 assert.deepEqual(await values(summary,'iterationStarted').locator('b,em').allTextContents(),['4','0']);
 const projectRules=await group(metrics,'projects').locator('[data-qc-rule]').evaluateAll(nodes=>nodes.map(n=>n.dataset.qcRule));
 assert.equal(new Set(projectRules).size,1,'部门与人员共用产品规划口径');
 assert.doesNotMatch(projectRules[0],/实际\s*[\d—]|目标\s*[\d—]/);
 const monthlyGoals=[0,2,2,28,44,72];
 const personalGoals=await checkProjectTargets(metrics,monthlyGoals);
 assert.deepEqual(personalGoals[0],[0,0,0,10,14,24],'仅负责清洁时取清洁链群的完整月度计划');
 const planningGoals=()=>metrics.locator('[data-pc-metric-group=planning] .pc-planning-comparison>span:nth-child(2) b').evaluateAll(nodes=>nodes.map(n=>Number(n.textContent)));
 const decemberGoals=await planningGoals();
 assert.deepEqual(decemberGoals.slice(0,3),[6,5,1],'企划按链群拆月后再汇总');
 assert.equal(decemberGoals.length,3*(expectedManagers.length+1));
 const december=card('潘东跃');
 assert.equal(await actual(december,'selectedLaunched'),'2');
 assert.equal(await actual(december,'market'),'3');
 assert.equal(await values(december,'timeliness').textContent(),'75.0%');
 assert.equal(await values(december,'archive').textContent(),'85.7%');
 assert.equal(await group(metrics,'system').locator('.pc-metric-track,.pc-launch-track').count(),0);
 assert.equal(await values(december,'archive').evaluate(dd=>getComputedStyle(dd).fontSize),'14px');
 assert.equal(await values(december,'successMeeting').textContent(),'1 次');
 const openArchive=async(scope,owners)=>{
  const archive=values(scope,'archive').getByRole('button');
  assert(await archive.evaluate(button=>{
   const [red,green,blue]=getComputedStyle(button).color.match(/\d+/g).map(Number);
   return blue>green&&green>red&&getComputedStyle(button,'::after').content==='">"';
  }),'档案完成率为蓝色且显示箭头');
  await archive.click();
  const drawer=page.locator('#dialogbody .pc-archive-drawer');
  await drawer.waitFor({state:'visible'});
  assert.deepEqual(await drawer.locator('tbody td:nth-child(3)').allTextContents(),owners);
  await page.locator('#close').click();
 };
 await openArchive(december,['潘东跃']);
 await openArchive(summary,['潘东跃','张晓阳','姚栋','刘萱']);
 await openArchive(card('豆振宇'),[]);
 await period.selectOption('3');
 await checkProjectTargets(metrics,[0,2,2,23,39,62]);
 assert.equal(await values(summary,'delisted').locator('em').textContent(),'6');
 await period.selectOption('10');
 const octoberGoals=await planningGoals();
 await period.selectOption('11');
 const novemberGoals=await planningGoals();
 assert.equal(await values(summary,'archive').textContent(),'83.8%');
 await openArchive(card('姚栋'),['姚栋','姚栋']);
 assert.deepEqual(await names(metrics),expectedManagers);
 assert.deepEqual((await card('刘萱').locator('[data-pc-metric-group] h4').allTextContents()).map(label=>label.trim()),labels);
 const groupHelp=group=>group.locator('h4 [data-qc-rule]');
 assert.equal(await groupHelp(group(metrics,'projects')).count(),expectedManagers.length+1);
 const tips=[
  ['planning','竞品分析与产品企划',/产品中心知识库.*产品资料相关/s,
   [/文件创建人.*文件名/s],
   ['产品资料相关','https://alidocs.dingtalk.com/i/nodes/Exel2BLV5zgqON4pt7LXgkw5Jgk9rpMq']],
  ['system','资料与样机交付',/^产品档案更新完成率 = .*直播间样机提供及时率 = .*上市资料提供及时率 = /s,
   [/产品档案库/,/封样评审.*实际结束日期/s,/实际到样日期 − 计划到样日期 ≤ 2 天/,/运营罗盘.*项目管理/s,/实际结束日期/,/基准日期前 60 至 30 天/,/实际完成日期.*延期完成日期.*计划完成日期/s]],
  ['operations','会议管理',/产品中心知识库.*产品相关会议纪要/s,
   [/文件创建人.*文件名/s,/新品销售分析会、产品品质分析会、产品项目协同会、品牌方协同会/],
   ['产品相关会议纪要','https://alidocs.dingtalk.com/i/nodes/Amq4vjg890Z9O2g5IY2a4bRXJ3kdP0wQ']]
 ];
 const tooltip=page.locator('#metric-tooltip.metric-rule-card');
 const hoverRule=async button=>{
  await page.mouse.move(0,0);
  await button.evaluate(async node=>{
   node.scrollIntoView({block:'center',behavior:'instant'});
   await new Promise(requestAnimationFrame);
  });
  await button.hover();
  await tooltip.waitFor({state:'visible',timeout:3000});
 };
 for(const scope of [summary,card('刘萱')]){
  const icons=scope.locator('[data-pc-metric-group=launch] [data-nsp-kpi]');
  for(const [i,formula] of [/按期完成项目数/,/达成项目数/,/达标新品数/,scope===summary?/两级目标合计/:/S 级新品数.*A 级新品数/].entries()){
   await hoverRule(icons.nth(i));
   assert.match(await tooltip.locator('.nsp-tip-formula').textContent(),formula);
   await page.keyboard.press('Escape');
   await tooltip.waitFor({state:'hidden'});
  }
  await hoverRule(groupHelp(group(scope,'launch')));
  assert.equal(await tooltip.locator('.ip-overview-rule-summary').count(),0);
  assert.deepEqual(await tooltip.locator('.ip-overview-rule-steps h5').allTextContents(),['新品销售成功率','新品上线及时率','新品成本达成率','人员归属']);
  await page.keyboard.press('Escape');
  await tooltip.waitFor({state:'hidden'});
  await hoverRule(groupHelp(group(scope,'projects')));
  assert.deepEqual(await tooltip.locator('.ip-overview-rule-steps h5').allTextContents(),['统计范围','目标来源','链群目标']);
  assert.match(await tooltip.textContent(),/目标来源.*产品链目标/s);
  assert.doesNotMatch(await tooltip.textContent(),/人员计划|按人均分|个人目标|实际\s*[\d—]|目标\s*[\d—]/);
  await page.keyboard.press('Escape');
  await tooltip.waitFor({state:'hidden'});
 }
 const stepTitles={
  planning:['资料及推广统计'],
  system:['封样评审与档案关联','考核单数','及时到样单数','已完成筹备项目数','及时项目数']
 };
 for(const [key,title,summary,rules,source] of tips){
  assert.equal(await groupHelp(group(metrics,key)).count(),expectedManagers.length+1);
  const button=group(card('潘东跃'),key).getByRole('button',{name:'查看'+title+'指标口径',exact:true});
  await hoverRule(button);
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
  if(key==='system')assert.doesNotMatch(steps,/任务名全匹配|含两端/);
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
 const metricRows=root=>root.locator('dl').evaluateAll(rows=>rows.map(row=>[...row.children].map(tile=>tile.dataset.pcMetric)));
 const firstPerson=group(card('刘萱'),'projects');
 const checkProjectRows=async scope=>assert.deepEqual(await scope.locator('.pc-dash-projects tbody td:first-child').allTextContents(),['自研','自选','迭代','创新','合计']);
 await checkProjectRows(firstPerson);
 assert.deepEqual(await card('刘萱').locator('dt').allTextContents(),[
  '下市 SKU 数','市场分析报告','竞品分析报告','产品线规划','销售推广次数',
  '产品定义报告','产品培训资料','产品上市资料',
  '新品销售分析会','产品品质分析会','产品项目协同会','品牌方协同会',
  '项目数','新增风险','闭环风险','产品档案更新完成率','直播间样机提供及时率','上市资料提供及时率'
 ]);
 const launchValues=scope=>Promise.all(groupRows[0][1].map(key=>actual(scope,key)));
 assert.deepEqual(await launchValues(card('豆振宇')),['5','6','11']);
 assert.notDeepEqual(await launchValues(firstPerson),await launchValues(card('豆振宇')));
 assert.equal(await metrics.locator('.pc-metric-overview,.pc-project-charts').count(),0);
 const grid=content.locator(':scope > .pc-metric-cards');
 assert.equal(await link('全部').getAttribute('href'),'#pc-person-metrics-content');
 assert.equal(await content.evaluate(node=>node.firstElementChild?.matches('.pc-department-summary')),true);
 const firstCard=entries(metrics).first();
 const metricColumns=key=>group(firstCard,key).locator('dl').first().evaluate(row=>getComputedStyle(row).gridTemplateColumns.split(' ').length);
 for(const [width,groupColumns] of [[1920,3],[1280,3],[390,1]]){
  await page.setViewportSize({width,height:918});
  assert(await summary.evaluate(node=>[node,...node.querySelectorAll('.pc-metric-group,dl>div')].every(el=>el.scrollWidth<=el.clientWidth+1)),'部门汇总不横向溢出 '+width);
  for(const key of ['planning','operations']){
   assert.equal(await metricColumns(key),key==='planning'&&width>=1280?2:1);
   const line=await group(firstCard,key).locator('.pc-dash-list dt').first().evaluate(dt=>getComputedStyle(dt,'::after').borderBottomStyle);
   assert.equal(line,'dashed');
  }
  assert.deepEqual(await grid.evaluate(node=>({
   columns:getComputedStyle(node).gridTemplateColumns.split(' ').length,
   groupColumns:getComputedStyle(node.querySelector('.pc-dash-core')).gridTemplateColumns.split(' ').length,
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
 assert.deepEqual(await people.locator('[data-pc-people-mode]').allTextContents(),['月','季','年']);
 const checkTargets=async (expected,quarters)=>{
  const groups=await metrics.locator('[data-pc-metric-group=planning]').evaluateAll(nodes=>nodes.map(node=>({
   order:[...node.querySelectorAll('[data-pc-metric]')].map(el=>el.dataset.pcMetric),
   pairs:[...node.querySelectorAll('.pc-planning-comparison')].map(el=>[el.closest('[data-pc-metric]').dataset.pcMetric,...[...el.querySelectorAll('b')].map(b=>Number(b.textContent))])
  })));
  assert.equal(groups.length,expectedManagers.length+1);
  for(const row of groups){
   assert.deepEqual(row.order,groupRows[1].flat());
   assert.deepEqual(row.pairs.map(pair=>pair[0]),['market','competitor','linePlanning']);
  }
  assert.deepEqual(groups[0].pairs.map(pair=>pair[2]),expected);
  for(const [index,pair] of groups[0].pairs.entries()){
   assert.equal(pair[1],groups.slice(1).reduce((sum,row)=>sum+row.pairs[index][1],0),'企划实际值按人员统计');
  }
  assertChainGoals(groups.map(group=>group.pairs.map(pair=>pair[2])),
   Object.fromEntries(Object.entries(planningByChain).map(([chain,row])=>[chain,row.map(n=>n*quarters)])));
 };
 await mode('quarter').click();await period.selectOption('4');await checkTargets([24,18,8],1);
 await checkTargetColors(metrics);
 assert.deepEqual(await planningGoals(),decemberGoals.map((goal,i)=>goal+octoberGoals[i]+novemberGoals[i]));
 const quarterGoals=[6,9,15,84,132,216];
 const secondHalfInnovation={'环境':[1],'清洁':[1],'厨电':[1],'个护&健康':[0]};
 const quarterPeople=await checkProjectTargets(metrics,quarterGoals,secondHalfInnovation);
 assert.deepEqual(quarterPeople.map(row=>row.slice(3)),personalGoals.map(row=>row.slice(3).map(n=>n*3)));
 const projectValues=await metrics.locator('[data-pc-metric-group=projects]').evaluateAll(groups=>groups.map(group=>
  ['selfStarted','selectedStarted','iterationStarted','selfLaunched','selectedLaunched','totalLaunched'].map(key=>
   Number(group.querySelector('[data-pc-metric="'+key+'"] b').textContent))));
 assert.equal(projectValues.length,expectedManagers.length+1);
 assert(projectValues.every(row=>row.length===6&&row.every(Number.isFinite)));
 for(const row of projectValues)assert.equal(row[5],row[3]+row[4]);
 for(const [i,count] of projectValues[0].entries()){
  assert.equal(count,projectValues.slice(1).reduce((sum,row)=>sum+row[i],0));
 }
 assert.equal(await metrics.locator('.pc-project-lights .pc-planning-comparison').count(),0);
 for(const width of [1920,1280,390,320]){
  await page.setViewportSize({width,height:918});
  assert(await metrics.locator('.pc-dash-projects').evaluateAll(tables=>tables.every(table=>{
   const heads=[...table.querySelectorAll('th')];
   return [...table.querySelectorAll('tbody tr')].every(row=>[...row.cells].every((cell,i)=>
    cell.scrollWidth<=cell.clientWidth+1&&Math.abs(cell.getBoundingClientRect().right-heads[i].getBoundingClientRect().right)<1));
  })),'立项与上品数据完整且与对应表头对齐 '+width);
  assert(await metrics.locator('[data-pc-metric-group=planning]').evaluateAll(nodes=>nodes.every(node=>[node,...node.querySelectorAll('dl>div')].every(el=>el.scrollWidth<=el.clientWidth+1))),'企划实际与目标完整显示 '+width);
 }
 await page.setViewportSize({width:1920,height:1080});
 await mode('year').click();await checkTargets([96,72,32],4);
 await checkTargetColors(metrics);
 // 创新立项的年度目标独立配置，不以四季目标相加。
 await checkProjectTargets(metrics,quarterGoals.map(n=>n*4),{'环境':[3],'清洁':[3],'厨电':[3],'个护&健康':[1]});
 await checkLaunchNames('2026年');
 await hoverRule(launch.locator('[data-nsp-kpi="新品上线及时率"]'));
 assert.match(await tooltip.locator('.nsp-tip-definitions').textContent(),/本年/);
 await page.keyboard.press('Escape');
 await mode('quarter').click();await period.selectOption('3');
 await checkLaunchNames('Q3');
 await checkProjectTargets(metrics,quarterGoals,secondHalfInnovation);
 await checkProjectRows(group(card('刘萱'),'projects'));
 await mode('year').click();await year.selectOption('2025');
 await checkTargetColors(metrics);
 assert.equal(await summary.locator('[data-pc-archive-review]').count(),0);
 assert.equal(await summary.locator('.pc-dash-progress [data-result=empty] .pc-dash-rate').count(),4);
 await checkProjectTargets(metrics,Array(6).fill(null));
 assert.equal(await group(summary,'projects').locator('.pc-dash-pair em').count(),0);
 await checkProjectRows(group(card('刘萱'),'projects'));
 await mode('month').click();await year.selectOption('2026');await period.selectOption('11');
 await people.getByRole('tab',{name:'员工评级',exact:true}).click();
 assert(await navigation.isHidden());
 await people.getByRole('tab',{name:'关键指标大盘',exact:true}).click();
 assert(await navigation.isVisible());
}

async function verifyChainMetrics(page){
 const people=page.locator('#dp-management');
 const filters=people.getByRole('group',{name:'链群筛选'});
 const select=label=>filters.getByRole('button',{name:label,exact:true}).click();
 const nav=people.getByRole('navigation',{name:'人员指标导航'});
 const summary=people.locator('.pc-department-summary');
 const person=name=>people.getByRole('article',{name,exact:true});
 const totals=()=>summary.evaluate(el=>['totalStarted','totalLaunched','market','competitor','linePlanning','successMeeting','lights','newLights','closedLights'].flatMap(key=>{
  const dd=el.querySelector('[data-pc-metric="'+key+'"] dd, td[data-pc-metric="'+key+'"]');
  const values=[...dd.querySelectorAll('b,.pc-metric-light')];
  return (values.length?values:[dd]).map(node=>parseInt(node.textContent,10)||0);
 }));
 const period=people.locator('[data-pc-people-value]');
 const readGoals=()=>people.locator('.pc-department-summary,[data-pc-metric-person]').evaluateAll(cards=>cards.map(card=>
  [...card.querySelectorAll('[data-pc-metric-group=projects] .pc-dash-pair em,[data-pc-metric-group=planning] .pc-planning-comparison>span:nth-child(2) b')]
   .map(n=>Number(n.textContent.replaceAll(',','')))));
 // 共享链群的实际值一致，部门不会因多人负责重复计入。
 const readActuals=scope=>scope.evaluate(node=>({
  values:[...node.querySelectorAll('.pc-dash-reading strong,.pc-dash-split b,.pc-dash-progress tbody td:is(:nth-child(2),:nth-child(3),:nth-child(4)),.pc-dash-structure tbody td:is(:nth-child(2),:nth-child(3),:nth-child(4)),.pc-dash-breakdown b')].map(n=>n.textContent),
  fractions:[...node.querySelectorAll('.pc-dash-progress td[aria-description]')].map(n=>n.getAttribute('aria-description').match(/\d+/g).map(Number))
 }));
 for(const month of ['11','12']){
  await period.selectOption(month);
  const all=await totals(),sum=all.map(()=>0);
  const allGoals=await readGoals(),byChain={};
  const combined=await readActuals(person('孟森祥')),parts=[];
  assert.deepEqual(await person('孟森祥').locator('.pc-metric-chains>span').allTextContents(),['清洁','厨电']);
  assert.deepEqual(await readActuals(person('刘萱')),await readActuals(summary));
  for(const [chain,managers] of Object.entries(roster)){
   await select(chain);
   const [goals,...personal]=await readGoals();
   assert.equal(goals.length,12,'产品规划九项目标和企划三项目标');
   assert(goals.every(Number.isInteger));
   assert.deepEqual(personal,managers.map(()=>goals),chain+'共管人员各自展示完整链群目标');
   assert.deepEqual(goals.slice(-3),planningByChain[chain].map(n=>Math.floor(n/3)+(n%3>Number(month)-10?1:0)),'按链群将季度企划目标的余数优先分至季初');
   byChain[chain]=goals;
   const current=await readActuals(summary);
   for(const name of managers)assert.deepEqual(await readActuals(person(name)),current);
   if(managers.includes('孟森祥'))parts.push(current);
   assert.equal(await summary.locator('h3').textContent(),chain+'链群汇总');
   assert.equal(await summary.locator('.pc-summary-chain').evaluate(el=>getComputedStyle(el).borderRightWidth),'1px');
   assert.deepEqual(await nav.getByRole('link').allTextContents(),['全部',...managers]);
   assert.deepEqual(await names(people),managers);
   assert.deepEqual(await people.locator('.pc-metric-chains>span').allTextContents(),managers.map(()=>chain));
   assert.match(await values(person('刘萱'),'market').locator('b').last().innerText(),/^\d+$/);
   (await totals()).forEach((n,i)=>sum[i]+=n);
  }
  assert.equal(parts.length,2);
  for(const [i,pair] of combined.fractions.entries()){
   assert.deepEqual(pair,pair.map((_,j)=>parts[0].fractions[i][j]+parts[1].fractions[i][j]));
  }
  for(let i=0;i<3;i++){
   const sales=part=>parseFloat(part.values[i])||0;
   assert(Math.abs(sales(combined)-sales(parts[0])-sales(parts[1]))<.16);
  }
  assert.deepEqual(sum,all,'分链群项目、资料、会议和风险合计与部门汇总一致');
  assertChainGoals(allGoals,byChain);
  await select('全部');
  assert.deepEqual(await totals(),all);
 }
 await select('清洁');
 await period.selectOption('11');
 assert.equal(await values(summary,'archive').innerText(),'86.7%');
 await values(summary,'archive').getByRole('button').click();
 assert.deepEqual(await page.locator('.pc-archive-drawer tbody td:nth-child(2)').allTextContents(),['清洁','清洁']);
 await page.locator('#close').click();
 await nav.getByRole('link',{name:'刘萱'}).click();
 assert(await person('刘萱').evaluate(el=>el===document.activeElement));
 await select('环境');
 assert.equal(await nav.locator('[aria-current="location"]').innerText(),'全部');
 await people.getByRole('tab',{name:'员工评级'}).click();
 assert.equal(await people.locator('[data-pc-metric-chain]:visible').count(),0);
 await people.getByRole('tab',{name:'关键指标大盘'}).click();
 assert.equal(await filters.locator('[aria-pressed="true"]').innerText(),'环境');
 await select('厨电');
}

async function checkLaunchDrilldown(page){
 const board=page.locator('#pc-people-metrics');
 const summary=board.locator('.pc-department-summary'),member=board.locator('[data-pc-metric-person="姚栋"]');
 assert.equal(await board.locator('.pc-dash-progress button.nsp-detail-number').filter({hasText:/^(—|--)$/}).count(),0);
 const delivery=board.locator('[data-pc-metric="onTimeLaunch"] td[aria-description]');
 assert.ok(await delivery.count()>0);
 assert.equal(await delivery.locator('button').count(),0);
 for(const [root,key,type] of [[summary,'salesSuccess','自选'],[member,'returns','自研'],[member,'costPass','all']]){
  const button=root.locator('[data-pc-launch-detail="'+key+'"][data-pc-launch-type="'+type+'"]');
  const expected=await button.evaluate(node=>node.parentElement.getAttribute('aria-description').match(/\d+/g).map(Number));
  await button.click();
  const actual=await page.locator('#dialogbody').evaluate((drawer,key)=>{
   if(key==='costPass')return ['passed','all'].map(k=>+drawer.querySelector('[data-cost-filter="'+k+'"] span').textContent);
   const {summary,assessment,developmentType}=window.dashboardNewProductAssessmentSnapshot();
   return [summary.success,summary.total,assessment.metric,developmentType];
  },key);
  if(['salesSuccess','returns'].includes(key))expected.push(key==='returns'?'returns':'sales',type);
  assert.deepEqual(actual,expected,key+'数字与抽屉范围一致');
  await page.locator('#close').click();
 }
}

async function checkNewProductLinks(page){
 const cards=page.locator('#newtop .newmetric:has(.nsp-kpi-link)');
 assert.equal(await cards.count(),4);
 for(const card of await cards.all()){
  const number=card.locator('.nsp-detail-number');
  assert.equal(await number.evaluate(node=>getComputedStyle(node,'::after').content),'">"');
  const contents=[];
  for(const button of [number,card.locator('.nsp-kpi-link')]){
   await button.click();
   const drawer=page.locator('#dialogbody');
   await drawer.waitFor({state:'visible'});
   contents.push(await drawer.innerText());
   await page.locator('#close').click();
  }
  assert.ok(contents[0].trim());
  assert.equal(contents[0],contents[1],'数字与原文字入口展示相同明细');
 }
}

async function checkNewProductCounts(page){
 await checkLaunchDrilldown(page);
 const summary=page.locator('#pc-people-metrics .pc-department-summary');
 const cells=summary.locator('[data-pc-metric="returns"] td[aria-description]');
 await cells.first().waitFor();
 const counts=await cells.evaluateAll(items=>items.map(td=>td.getAttribute('aria-description').match(/\d+/g)));
 const structure=await summary.locator('.pc-dash-structure tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].slice(1,4).map(cell=>Number(cell.textContent))));
 const listed=await summary.locator('[data-pc-metric="listed"] td').allTextContents();
 await page.locator('a[href="#dp-new"]').click();
 await page.locator('#time-new [data-time-mode="quarter"]').click();
 await checkNewProductLinks(page);
 for(const [index,type] of ['自研','自选','all'].entries()){
  await page.locator('#nsp-project-tabs [data-nsp-project="'+type+'"]').click();
  const actual=await page.locator('#newtop [data-nsp-achievement="returns"] small b').allTextContents();
  assert.deepEqual(counts[index],actual.map(value=>String(parseInt(value))),type+'退货达标数、纳入数与新品专项一致');
  const levels=await page.locator('#newtop [data-kpm-target-level]').evaluateAll(rows=>rows.map(row=>parseInt(row.cells[1].textContent)));
  assert.deepEqual(levels,structure.map(row=>row[index]),type+'简称分级与部门大盘一致');
  assert.equal(await page.locator('#newtop [data-nsp-operating="spu"]').getAttribute('data-value'),listed[index+1],type+'上市数按简称核对');
  assert.equal(parseInt(await page.locator('#newtop [data-nsp-achievement="sa"]').evaluate(card=>(card.querySelector('small b')||card.querySelector('.num')).textContent)),levels[0]+levels[1]);
 }
 await page.locator('a[href="#dp-management"]').click();
}

export async function productCenterPeopleMetrics(page){
 await page.clock.setFixedTime(new Date('2026-12-11T04:00:00Z'));
 await page.goto(new URL('产品中心.html',page.url()).href);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.locator('a[href="#dp-management"]').click();
 assert.equal(await page.locator('#dp-management [data-pc-people-mode="quarter"]').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('#dp-management [data-pc-people-value]').inputValue(),'4');
 await checkNewProductCounts(page);
 await verifyPeopleMetricCards(page);
 await verifyChainMetrics(page);
 await setProductCenterRole(page,'owner');
 assert.equal(await page.locator('#dp-management [data-pc-metric-chain]').count(),0);
 const project=page.locator('#pc-people-metrics');
 assert.deepEqual(await page.locator('#dp-management').getByRole('navigation',{name:'人员指标导航'}).getByRole('link').allTextContents(),['全部',...leadManagers]);
 assert.deepEqual(await names(project),leadManagers);
 assert.equal(await project.locator('.pc-metric-overview').count(),0);
 assert((await project.locator('.pc-metric-chains > span').allTextContents()).every(label=>label==='环境'));
 await page.locator('#dp-management [data-pc-people-value]').selectOption('12');
 assert.equal(await entries(project).locator('.pc-dash-projects .pc-data-pending').count(),2*leadManagers.length);
 const summary=project.locator('.pc-department-summary');
 assert.equal(await values(summary,'archive').textContent(),'88.0%');
 await checkProjectTargets(project,[0,1,1,6,12,18]);
 assert.equal(await values(summary,'iterationStarted').locator('em').textContent(),'0');
 assert.equal(await values(summary,'delisted').locator('em').textContent(),'2');
 assert.equal(await project.locator('[data-pc-metric-group=planning] .pc-planning-comparison').count(),15);
}
