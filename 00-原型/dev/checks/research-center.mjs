import assert from 'node:assert/strict';

async function checkDeliveryFiles(page,panel,role){
 const anchors=page.locator('#qc-management .qc-role-anchors a');
 const cards=await panel.locator('.qc-card-stages:last-child').evaluateAll(nodes=>nodes.map(card=>{
  const list=card.querySelector('.rd-file-columns');
  const count=row=>parseInt(row.lastElementChild.textContent.replaceAll(',',''),10);
  const totals=[...card.querySelectorAll('.rd-delivery-totals>span')].map(count);
  const stages=[...list.querySelectorAll('.rd-file-stage')].map(stage=>({
   subtotal:count(stage.querySelector('h5')),
   files:[...stage.querySelectorAll('.rd-file-row')].map(row=>({
    type:row.closest('.rd-file-stage').dataset.type,qty:count(row),visible:row.getClientRects().length>0
   }))
  }));
  return {totals,stages,columns:new Set([...list.querySelectorAll('.rd-file-row')].map(s=>s.offsetLeft)).size,
   aligned:list.children.length===3&&new Set([...list.children].map(s=>s.offsetTop)).size===1,
   fits:[card,list].every(el=>el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1)};
 }));
 assert.equal(cards.length,role==='id'?8:11);
 const columnSizes=await panel.locator('.rd-file-columns').evaluateAll(lists=>
  lists.map(list=>Array.from(list.children,col=>col.childElementCount)));
 for(const sizes of columnSizes)assert.deepEqual(sizes,role==='id'?[3,1,2]:[4,3,7]);
 const sum=files=>files.reduce((n,file)=>n+file.qty,0);
 const batches=cards.map(({totals,stages,columns,fits,aligned})=>{
  assert(fits&&aligned&&columns>1,'任务环节逐行对齐，文件分列显示，无内部滚动');
  for(const stage of stages)assert.equal(sum(stage.files),stage.subtotal);
  const files=stages.flatMap(stage=>stage.files);
  assert.equal(files.length,role==='id'?17:26);
  assert(files.every(file=>file.visible));
  assert.deepEqual(totals,['自研','创新研发',''].map(type=>sum(files.filter(file=>!type||file.type===type))));
  return files;
 });
 batches[0].forEach((file,i)=>assert.equal(file.qty,sum(batches.slice(1).map(files=>files[i]))));
 const delivery=panel.locator('.rd-delivery-totals,.rd-file-columns');
 assert.equal(await delivery.locator('button,a,[role=button],[tabindex],[data-rd-detail]').count(),0);
 assert(await delivery.locator('.rd-qty').evaluateAll(nodes=>nodes.length>0&&nodes.every(el=>
  getComputedStyle(el).cursor!=='pointer'&&getComputedStyle(el,'::after').content==='none')));
 const url=page.url();
 for(const selector of ['.qc-role-overview .rd-delivery-totals .rd-qty','.qc-role-overview h5 .rd-qty']){
  await panel.locator(selector).first().click();
  assert(await page.locator('#overlay').isHidden());
  assert.equal(page.url(),url);
 }
 assert(await panel.locator('.rd-file-stage h5>span:first-child').evaluateAll(nodes=>nodes.length>0&&nodes.every(el=>{
  const style=getComputedStyle(el);
  return style.fontSize==='12px'&&style.fontWeight==='600';
 })),role+' 交付文件标题规格一致');
 if(role==='structure'){
  const files=panel.locator('.qc-role-overview .rd-file-row');
  for(const name of ['技术可实现性分析报告-研发部','竞品分析报告-研发部'])assert.equal(await files.getByText(name,{exact:true}).count(),2);
  assert.equal(await files.getByText('功能手板问题整改清单-研发部',{exact:true}).count(),1);
  assert.equal(await panel.locator('.qc-role-overview .rd-file-stage').count(),14);
 }
 if(role==='id'){
  const files=panel.locator('.qc-role-overview .rd-file-stage[data-type="自研"] .rd-file-row');
  for(const file of ['ID预研','产品2D设计稿'])assert(await files.getByText(file,{exact:true}).isVisible());
  assert.equal(await files.getByText('UI及UE交互逻辑',{exact:true}).count(),1);
  assert.equal(await files.getByText('外观评审表',{exact:true}).count(),1);
 }
 await anchors.nth(1).click();
 await panel.locator('[data-qc-role-person]:visible .rd-file-row .rd-qty').first().click();
 assert(await page.locator('#overlay').isHidden());
 assert.equal(page.url(),url);
}

async function checkStructurePerformance(page,panel){
 const strips=panel.locator('.rd-structure-performance');
 const values=await strips.evaluateAll(items=>items.map(strip=>{
  const card=strip.closest('article');
  const reports=[...card.querySelectorAll('.rd-file-stage[data-type="自研"] .rd-file-row')]
   .find(row=>row.textContent.includes('竞品分析报告-研发部'));
  return {
   actual:[...strip.querySelectorAll('strong')].map(el=>Number(el.textContent)),
   goals:[...strip.querySelectorAll('dd:first-of-type span')].map(el=>Number(el.textContent.slice(2))),
   gaps:[...strip.querySelectorAll('dd .pc-launch-gap')].map(el=>el.textContent),
   reports:reports?parseInt(reports.lastElementChild.textContent,10):0
  };
 }));
 assert.equal(values.length,11);
 for(const row of values){
  assert.deepEqual(row.goals,[3,1,3,4,1,3]);
  assert.deepEqual(row.gaps,row.actual.map((n,i)=>'差额 '+(n>row.goals[i]?'+':'')+(n-row.goals[i])));
  assert.equal(row.actual[5],row.reports,'只统计自研竞品报告');
 }
 values[0].actual.forEach((n,i)=>assert.equal(n,values.slice(1).reduce((sum,v)=>sum+v.actual[i],0)));
 const summary=strips.first(),tip=page.locator('#metric-tooltip');
 assert.doesNotMatch(await summary.innerText(),/达成率/);
 assert(await strips.locator('dd').evaluateAll(rows=>rows.every(row=>{
  const badge=row.querySelector('.pc-launch-gap').getBoundingClientRect();
  const box=row.getBoundingClientRect();
  return Math.abs(box.right-badge.right)<1&&badge.top>=box.top&&badge.bottom<=box.bottom;
 })),'差额与实际值同一行，靠右对齐');
 for(const [index,pattern] of [/应用了创新研发的自研项目数/,/审核通过日期/].entries()){
  const help=summary.locator('button.metric-help[data-qc-rule]').nth(index);
  await help.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await help.hover();
  await tip.waitFor({state:'visible'});
  assert.match(await tip.innerText(),pattern);
  const height=await summary.evaluate(el=>el.offsetHeight);
  await help.click();
  await summary.locator('dt').first().hover();
  await tip.waitFor({state:'hidden'});
  assert.equal(await summary.evaluate(el=>el.offsetHeight),height);
 }
}

async function checkDesignTasks(panel,role){
 if(role==='structure'){
  const ok=await panel.locator('.qc-stage-scroll').evaluateAll(lists=>lists.length===11&&lists.every(list=>{
   const rect=selector=>list.querySelector(selector).getBoundingClientRect();
   const head=rect('thead th'),foot=rect('tfoot td'),row=rect('tbody tr');
   const visible=(foot.top-head.bottom)/row.height;
   list.scrollTop=list.scrollHeight;
   const pinned=Math.abs(rect('thead th').top-head.top)<1&&Math.abs(rect('tfoot td').top-foot.top)<1;
   const end=Math.abs(rect('tbody tr:last-child').bottom-foot.top)<1&&list.scrollTop>0;
   list.scrollTop=0;
   return pinned&&end&&Math.abs(visible-5.5)<.02&&Math.abs(row.height-43)<1&&list.scrollWidth<=list.clientWidth+1;
  }));
  assert(ok,'结构任务表首屏 5.5 行，表头和合计固定，可滚动至最后一项');
 }

 const cards=await panel.locator('.qc-stage-table').evaluateAll(tables=>tables.map(table=>({
  headings:[...table.tHead.rows[0].cells].map(c=>c.textContent),
  types:[...table.tBodies[0].rows].map(r=>r.cells[0].lastElementChild.dataset.type),
  labels:[...table.tBodies[0].rows].map(r=>r.cells[0].firstChild.textContent),
  rows:[...table.rows].slice(1).map(r=>[...r.cells].slice(1).map(c=>c.textContent.trim().replaceAll(',','')))
 })));
 assert.equal(cards.length,role==='id'?8:11);
 const strips=panel.locator('.rd-id-performance');
 assert.equal(await strips.count(),role==='id'?cards.length:0);
 const freezes=await strips.locator('.rd-freeze-count').evaluateAll(nodes=>nodes.map(node=>{
  const actual=node.querySelector('strong'),goal=node.querySelector('.rd-freeze-target');
  const red=el=>{
   const [r,,b]=getComputedStyle(el).color.match(/\d+/g).map(Number);
   return r>b;
  };
  const badge=node.querySelector('.pc-launch-gap');
  return {actual:Number(actual.textContent),target:Number(goal.textContent.split(' ')[1]),red:red(actual),targetRed:red(goal),
   gap:badge.textContent,gapRed:red(badge)};
 }));
 assert.equal(freezes.length,role==='id'?cards.length:0);
 if(role==='id'){
  const quarter=Number((await panel.locator('.pc-group-title h4').innerText()).match(/Q([1-4])/)[1]);
  const costGoal=[50,90,90,80][quarter-1];
  const savings=await strips.evaluateAll(nodes=>nodes.map(node=>{
   const cost=node.querySelector('.rd-saving-count');
   const actual=cost.querySelector('strong');
   return {value:Number(actual.textContent.replaceAll(',','')),missed:actual.classList.contains('target-missed'),
    target:cost.querySelector('.rd-saving-target').textContent,gap:cost.querySelector('.pc-launch-gap').textContent,
    fits:node.offsetHeight===52&&node.scrollWidth<=node.clientWidth+1&&node.nextElementSibling.matches('.qc-card-groups')};
  }));
  const first=savings[0];
  assert(savings.every(s=>s.fits&&s.value===first.value&&s.target==='目标 '+costGoal+' 万元'&&s.gap===first.gap),'降本实际、目标和差额在岗位与个人卡片共享');
  assert.equal(first.missed,first.value<costGoal);
  const diff=Number((first.value-costGoal).toFixed(2));
  assert.equal(first.gap,'差额 '+(diff>0?'+':'')+diff+' 万元');
  assert.equal(freezes[0].actual,freezes.slice(1).reduce((n,row)=>n+row.actual,0));
  for(const [index,row] of freezes.entries()){
   assert.equal(row.target,index?2:14,'季度目标含主管，个人每季 2 个');
   assert.equal(row.red,row.actual<row.target);
   const gap=row.actual-row.target;
   assert.equal(row.gap,'差额 '+(gap>0?'+':'')+gap+' 个');
   assert.equal(row.gapRed,gap<0);
   assert(!row.targetRed);
  }
 }
 for(const {headings,labels,types,rows} of cards){
  assert.deepEqual(headings,['任务环节','总任务','已完成','按时完成','按时完成率']);
  const expected=role==='id'?['ID外观设计','ID 3D设计及评审','ID外观手板评审','ID冻结+专利申请','外观风格定位']:
   ['创新模块预研','结构堆叠设计','结构设计','功能手板打样及评审测试','投模评审','投模决策','T0试模评审',
    '创新需求与痛点收集','竞品深度拆解','技术可行性评审','结构堆叠设计','创新难点预研'];
  assert.deepEqual(labels,expected);
  assert.deepEqual(types,expected.map((_,i)=>i<(role==='id'?4:7)?'自研':'创新研发'));
  assert(rows.every(([,done])=>/^\d+$/.test(done)),'任务表独立统计已完成数');
  for(const row of rows){
   const [total,completed,onTime]=row.map(Number);
   assert(total>=completed&&completed>=onTime&&onTime>=0);
   assert.equal(row[3],total?Number((100*onTime/total).toFixed(1))+'%':'—');
  }
  for(const j of [0,1,2])assert.equal(+rows.at(-1)[j],rows.slice(0,-1).reduce((n,row)=>n+Number(row[j]),0));
 }
 cards[0].rows.forEach((row,i)=>{
  for(const j of [0,1,2])assert.equal(+row[j],cards.slice(1).reduce((n,c)=>n+Number(c.rows[i][j]),0));
 });
 assert.equal(await panel.locator('.qc-stage-table :is(button,a,[data-rd-detail])').count(),0);
}

async function checkTaskProgress(panel,role){
 if(role==='id'||role==='structure')return checkDesignTasks(panel,role);
 const cards=await panel.locator('.rd-delivery-table').evaluateAll(tables=>tables.map(table=>({
  headings:[...table.tHead.rows[0].cells].map(cell=>cell.textContent),
  values:[...table.querySelectorAll('tbody tr,tfoot tr')].map(row=>
   [...row.cells].slice(1).map(c=>Number(c.textContent.split(' / ')[0].replaceAll(',',''))))
 })));
 const size={electronics:4,mold:4,patent:2,dqe:2}[role];
 assert.equal(cards.length,1+await panel.locator('[data-qc-role-person]').count());
 assert.equal(await panel.locator('.qc-stage-table,.rd-workload').count(),0);
 for(const {headings,values} of cards){
  const goals=role==='electronics'&&values===cards[0].values;
  assert.deepEqual(headings,[role==='patent'?'报告类型':'交付项','总任务数',goals?'已完成 / 目标':'已完成','未完成']);
  assert.equal(values.length,size+1);
  for(const [total,done,pending] of values){
   assert.equal(total,done+pending);
   assert(done>=0&&pending>=0);
  }
  values.at(-1).forEach((n,i)=>assert.equal(n,values.slice(0,-1).reduce((sum,row)=>sum+row[i],0)));
 }
 cards[0].values.forEach((row,i)=>row.forEach((n,j)=>
  assert.equal(n,cards.slice(1).reduce((sum,card)=>sum+card.values[i][j],0))));
 const metricCount={electronics:3,mold:3,patent:4,dqe:1}[role];
 assert.equal(await panel.locator('.qc-card-metrics>div').count(),metricCount*cards.length);
 if(role==='dqe'){
  assert.equal(await panel.getByText('测试问题按时闭环率',{exact:true}).count(),cards.length);
  assert.equal(await panel.locator('.qc-product-counts span').filter({hasText:'按时闭环'}).count(),cards.length);
 }
}

async function checkElectronics(panel,mode){
 const summary=panel.locator('.qc-role-overview');
 const people=panel.locator('[data-qc-role-person]');
 const goals=mode==='month'?[]:Array(2).fill(mode==='year'?'/ 4':'/ 1');
 const targetText=async selector=>(await summary.locator(selector).allTextContents()).map(t=>t.trim());
 assert.deepEqual(await targetText('.rd-delivery-target'),goals);
 assert.deepEqual(await targetText('.rd-electronics-innovation dd:first-of-type span'),goals);
 assert.equal(await people.locator('.rd-electronics-cost,.rd-delivery-target,.rd-electronics-performance dd span').count(),0);
 const cost=summary.locator('.rd-electronics-cost');
 assert.equal(await cost.locator('dt').textContent(),'新品成本达成率');
 const metric=cost.locator('.pc-launch-strip > [data-pc-metric="costPass"]');
 assert.equal(await metric.locator('dd>span').textContent(),'目标 95%');
 assert.equal(await metric.locator('.pc-launch-track b').evaluate(el=>el.style.left),'95%');
 const detail=await metric.getAttribute('title');
 const rate=await cost.locator('strong').textContent();
 if(detail==='暂无考核对象')assert.equal(rate,'—');
 else{
  const [passed,total]=detail.match(/\d+/g).map(Number);
  assert.equal(parseFloat(rate),Number((passed*100/total).toFixed(1)));
  const gap=Number((parseFloat(rate)-95).toFixed(2));
  assert.deepEqual(await metric.locator('.pc-launch-gap').allTextContents(),gap<0?[`差额 ${gap}%`]:[]);
 }
 if(mode!=='quarter')return;
 const actuals=await panel.locator('.rd-electronics-performance').evaluateAll(rows=>rows.map(el=>
  [...el.querySelectorAll('section:first-child strong')].map(s=>Number(s.textContent))));
 assert.equal(actuals.length,4);
 for(const i of [0,1])assert.equal(actuals[0][i],actuals.slice(1).reduce((n,v)=>n+v[i],0));
 assert.deepEqual(await summary.locator('tr:has(.rd-delivery-target) th').allTextContents(),['迭代升级方案（份）','竞品拆机报告（份）']);
 assert.match(await summary.locator('.rd-delivery-table').innerText(),/实用新型专利受理/);
}

export async function researchCenter(page){
 const url=new URL('研发中心.html',page.url());
 const open=async()=>{
  await page.goto(url.href);
  await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready',null,{timeout:12000});
 };
 url.hash='rd-department-cost';
 await open();
 url.hash='';
 const root=page.locator('.rd-workspace');
 await root.locator('[data-rd-nav=cost][aria-current=location]').waitFor();
 assert.equal(page.url(),url.href,'旧链接完成定位后清除模块后缀');
 await page.reload();
 await root.locator('[data-rd-nav=risk]').click();
 assert.equal(page.url(),url.href,'刷新后导航保持独立入口地址');
 await root.locator('[data-rd-nav=cost]').click();
 assert.equal(page.url(),url.href,'点击降本增效不写入锚点');
 assert.equal(await root.locator('.qc-navigation-toolbar select').count(),0);
 assert.equal(await root.locator('.qc-navigation-toolbar > :first-child').getAttribute('aria-label'),'研发中心模块导航');
 assert.equal(await root.locator('[data-rd-nav]').count(),9);
 assert.equal(await root.locator('[data-rd-nav=lifecycle]').innerText(),'产品规划');
 assert.equal(await root.locator('[data-rd-nav=inventory],#dp-inventory').count(),0);
 assert.equal(await root.locator('[data-rp-board]').count(),3);
 assert.equal(await root.locator('[data-qc-metric]').count(),6);
 await root.locator('[data-cc-view=department]').click();
 assert.deepEqual(await root.locator('#costtable tbody .cc-row-name').allTextContents(),['研发中心']);
 await root.locator('[data-cc-department=research]').click();
 assert.deepEqual(await page.locator('.cc-department-table tbody .cc-row-name').allTextContents(),['工艺降本','设计优化降本']);
 await page.locator('#close').click();
 await root.locator('[data-rd-nav=management]').click();
 assert.equal(page.url(),url.href);
 const management=root.locator('#qc-management');
 const prototypeCopy=/示例|模拟数据|演示数据|待接入|原型说明|钉钉组织快照/;
 assert.doesNotMatch(await management.locator('.pc-personnel-header').innerText(),prototypeCopy);
 assert.doesNotMatch(await root.locator('#rd-innovation').innerText(),prototypeCopy);
 assert(await management.isVisible());
 assert.deepEqual(await management.locator('.pc-people-tabs button').allTextContents(),['员工评级','关键指标大盘']);
 assert.equal(await management.locator('[data-qc-people-view=ratings] .ai-logo').count(),1);
 assert.equal(await management.locator('.pc-rating-summary article').count(),3);
 assert.match(await management.locator('.pc-rating-summary').innerText(),/27 \/ 27 人/);
 assert.equal(await management.locator('[data-qc-rating-role] option').count(),12);
 for(const [job,name] of [['director','孟刚'],['product-director','张金辉'],['bom','陈婷婷'],['id-lead','张文韬'],['mold','叶洪辉']]){
  await management.locator('[data-qc-rating-role]').selectOption(job);
  assert.equal(await management.locator('[data-pc-rating-person]').count(),1);
  assert.equal(await management.locator('[data-pc-rating-person]').getAttribute('data-pc-rating-person'),name);
 }
 await management.locator('[data-pc-rating-person]').first().click();
 assert.equal(await page.locator('#dialogbody .pc-score-rubric tbody tr').count(),4);
 assert.equal(await page.locator('#dialogbody .pc-score-field').count(),4);
 const status=await page.locator('#dialogbody .pc-score-status').innerText();
 assert.match(status,/模具工艺工程师/);
 assert.doesNotMatch(status,prototypeCopy);
 await page.locator('#close').click();
 await management.locator('[data-quarter-kpi]').click();
 assert.match(await page.locator('.pc-kpi-upload').innerText(),/研发中心/);
 await page.locator('[data-kpi-close][aria-label="关闭"]').click();
 await management.locator('[data-qc-people-view=metrics]').click();
 assert.doesNotMatch(await management.locator('.pc-personnel-header').innerText(),prototypeCopy);
 const people=new Set();
 for(const [role,count] of Object.entries({id:7,structure:10,electronics:3,dqe:2,patent:1,mold:1})){
  await management.locator('[data-qc-metric='+role+']').click();
  const panel=management.locator('#qc-metric-'+role);
  assert.equal(await panel.locator('[data-qc-role-person]').count(),count);
  const launch=panel.locator('[data-pc-metric-group="launch"]');
  const design=role==='id'||role==='structure';
  assert.equal(await launch.count(),design?1:0,'完整的新品三项指标仅在 ID 和结构岗位汇总展示');
  if(role==='electronics')await checkElectronics(panel,'quarter');
  if(design){
   assert.equal(await panel.locator('.qc-role-overview > h3 + .pc-department-groups .pc-launch-strip').count(),1);
   assert.match(await launch.locator('h4').innerText(),/Q[1-4] 新品表现/);
   assert.deepEqual(await launch.locator('dt').allTextContents(),['新品销售成功率','新品上线及时率','新品成本达成率']);
   assert.equal(await launch.locator('.pc-launch-track b').count(),3);
  }
  if(role==='structure')await checkStructurePerformance(page,panel);
  else assert.equal(await panel.locator('.rd-structure-performance').count(),0);
  await checkTaskProgress(panel,role);
  const metricLinks=panel.locator('[data-rd-detail]');
  if(role==='id'||role==='structure'){
   assert.equal(await metricLinks.count(),0);
   const risks=panel.locator('.qc-card-risks .qc-card-metrics');
   assert.equal(await risks.count(),count+1);
   assert.equal(await risks.locator('button,a,[role=button],[tabindex]').count(),0);
   assert(await risks.evaluateAll(groups=>groups.every(group=>{
    const values=[...group.querySelectorAll('dd')];
    return values.length===3&&values.every(value=>getComputedStyle(value).cursor!=='pointer'
     &&['.red','.orange'].every(selector=>/^\d+$/.test(value.querySelector(selector)?.textContent)));
   })),role+' 项目管理保留三组静态红黄灯数值');
  }else{
   const linked=await metricLinks.evaluateAll(items=>items.length>0&&items.every(item=>{
    const css=getComputedStyle(item),arrow=getComputedStyle(item,'::after');
    return css.cursor==='pointer'&&arrow.content==='none'&&item.getAttribute('aria-label')?.endsWith('明细')
     &&item.scrollWidth<=item.clientWidth+1;
   }));
   assert(linked,role+' 明细入口保留名称及交互，默认不显示箭头');
   const entry=metricLinks.first();
   await entry.hover();
   assert(await entry.evaluate(el=>getComputedStyle(el).textDecorationLine==='underline'&&getComputedStyle(el).textUnderlineOffset==='3px'));
  }
  assert.equal(await panel.locator('.qc-product-counts [data-rd-detail]').count(),0);
  const anchors=management.locator('.qc-role-anchors a');
  const allCards=panel.locator('.qc-role-overview:visible,[data-qc-role-person]:visible');
  assert.equal(await allCards.count(),count+1);
  assert.equal(await panel.locator('.rd-compare,[data-rd-sort]').count(),0);
  const fit=await allCards.evaluateAll(nodes=>nodes.every((el,i)=>{
   const cards=[...el.querySelectorAll('.qc-card-groups>section:nth-child(-n+3)')].map(c=>c.getBoundingClientRect());
   const groups=[...el.querySelectorAll('.qc-card-metrics')];
   const tiles=groups.flatMap(g=>[...g.children]);
   const widths=groups.every(g=>[...g.children].every(t=>Math.abs(t.offsetWidth-g.firstElementChild.offsetWidth)<2));
   if(el.querySelector('.rd-file-columns')){
    const [tasks,quality,risk]=cards;
    const [first,second,count, ...risks]=tiles;
    return (!i||el.getBoundingClientRect().top>=nodes[i-1].getBoundingClientRect().bottom)
     &&tasks.top===quality.top&&Math.abs(tasks.bottom-risk.bottom)<1
     &&first.offsetHeight===second.offsetHeight&&first.offsetHeight===groups[1].offsetHeight
     &&first.offsetWidth+second.offsetWidth<=count.offsetWidth&&risks.length===3
     &&tiles.every(tile=>tile.scrollWidth<=tile.clientWidth+1);
   }
   const table=el.querySelector('.rd-delivery-table');
   return (!i||el.getBoundingClientRect().top>=nodes[i-1].getBoundingClientRect().bottom)
    &&cards.length===2&&cards[0].top===cards[1].top&&cards[0].height===cards[1].height&&widths
    &&table.scrollWidth<=cards[0].width+1&&tiles.length>0
    &&tiles.every(tile=>tile.scrollWidth<=tile.clientWidth+1&&tile.offsetHeight===tiles[0].offsetHeight);
  }));
  assert(fit,role+' 个人卡纵向排列，左右栏对齐，指标无溢出');
  await anchors.last().click();
  const target=panel.locator('[data-qc-role-person]').last();
  assert(await target.evaluate(el=>el===document.activeElement&&el.getBoundingClientRect().top>0));
  assert.equal(await allCards.count(),count+1);
  await anchors.first().click();
  assert(await panel.locator('.qc-role-overview').isVisible());
  const lastMetric={id:'返工次数',structure:'开模返工次数',electronics:'EMC/安规问题数'}[role];
  if(lastMetric){
   const quality=panel.locator(role==='electronics'?'[data-qc-card-section="硬件测试与评审"] .qc-card-metrics':'[data-qc-card-section="交付质量"] .qc-card-metrics');
   assert.equal(await quality.count(),count+1);
   const uniform=await quality.evaluateAll((rows,label)=>rows.every(row=>{
    const tiles=[...row.children];
    const styles=tiles.map(tile=>{
     const css=getComputedStyle(tile),value=getComputedStyle(tile.querySelector('dd .link')??tile.querySelector('dd'));
     return [css.backgroundColor,css.border,css.borderRadius,css.padding,value.fontSize,value.fontWeight].join('|');
    });
    return tiles.map(tile=>tile.dataset.qcKind).join(',')==='quality-rate,quality-rate,count'
     &&tiles[2].querySelector('dt').textContent.replace(/\s/g,'')===label
     &&(label.endsWith('返工次数')?styles[0]===styles[1]&&tiles[2].offsetWidth>tiles[0].offsetWidth&&getComputedStyle(tiles[2],'::before').borderBottomStyle==='dashed':
       styles[0]===styles[1]&&styles[2]!==styles[0]&&tiles.every(tile=>tile.offsetWidth===tiles[0].offsetWidth));
   }),lastMetric);
   assert(uniform,role+' 交付质量比例、计数卡片样式及顺序一致');
   if(role==='id'||role==='structure'){
    assert.equal(await quality.locator('button,a,[role=button],[tabindex],[data-rd-detail]').count(),0);
    const values=quality.locator('dd:not(.qc-product-counts)');
    assert.equal(await values.count(),3*(count+1));
    assert(await values.evaluateAll(items=>items.every(el=>/\d/.test(el.textContent)&&getComputedStyle(el).cursor!=='pointer')));
   }else{
    await quality.first().locator('[data-qc-kind="count"] button').click();
    assert.equal((await page.locator('#dialogtitle').innerText()).replace(/\s/g,''),lastMetric);
    await page.locator('#close').click();
   }
  }
  const links=await management.locator('.qc-role-anchors a').allTextContents();
  assert.equal(links.length,count+1);
  for(const name of links.slice(1))people.add(name);
  if(role==='electronics')assert.match(await panel.locator('[data-qc-role-person="古昌林"] > header').innerText(),/硬件工程师/);
  if(role==='id')assert.match(await panel.locator('[data-qc-role-person="张文韬"] > header').innerText(),/工业设计负责人/);
  if(role==='id'||role==='structure'){
   await checkDeliveryFiles(page,panel,role);
   for(const card of ['.qc-role-overview','[data-qc-role-person]']){
    await panel.locator(card+' .qc-card-risks dd').first().click();
    assert(await page.locator('#overlay').isHidden());
   }
  }else{
   await panel.locator('.qc-role-overview [data-rd-detail=files]').first().click();
   assert(await page.locator('#dialogbody .rd-table').isVisible());
   assert.doesNotMatch(await page.locator('#dialogsub').innerText(),prototypeCopy);
   if(role==='mold')assert.match(await page.locator('#dialogbody').innerText(),/结构工程师/);
   await page.locator('#close').click();
  }
 }
 assert.equal(people.size,24);
 await management.locator('.qc-role-anchors a').nth(1).click();
 assert.equal(page.url(),url.href);
 assert(await management.locator('#qc-metric-mold [data-qc-role-person]').first().evaluate(card=>document.activeElement===card));
 await management.locator('[data-qc-period-mode=month]').click();
 await management.locator('[data-qc-metric-all]').click();
 await checkElectronics(management.locator('#qc-metric-electronics'),'month');
 assert.equal(await management.locator('.pc-launch-strip:visible').count(),3);
 const idOverview=management.locator('#qc-metric-id .qc-role-overview .qc-stage-table');
 assert.equal(await idOverview.locator('thead th').nth(2).textContent(),'已完成');
 const idBand=management.locator('#qc-metric-id .qc-role-overview .rd-id-performance');
 const freezeHeader=idBand.locator('.rd-freeze-count');
 assert.match(await freezeHeader.innerText(),/ID冻结数量\s*\d+\s*个/);
 assert.equal(await idBand.locator('.rd-freeze-target,.rd-saving-target,.target-missed,.pc-launch-gap').count(),0);
 assert.equal(await idBand.locator('.rd-saving-count').count(),1);
 const performance=management.locator('#qc-role-structure-summary .rd-structure-performance');
 assert.equal(await performance.locator('strong').count(),6);
 assert.equal(await performance.locator('dd:first-of-type span').count(),0);
 assert.doesNotMatch(await performance.innerText(),/达成率|目标|差额/);
 await management.locator('[data-qc-period-mode=year]').click();
 await checkElectronics(management.locator('#qc-metric-electronics'),'year');
 assert.deepEqual(await performance.locator('dd:first-of-type span').allTextContents(),['/ 12','/ 4','/ 12','/ 16','/ 4','/ 12']);
 assert.equal(await performance.locator('dd .pc-launch-gap').count(),6);
 assert.match(await performance.locator('[data-rd-performance=sales] .rd-achievement').innerText(),/发明\s*\d+\/1\s*实用新型\s*\d+/);
 assert.equal(await freezeHeader.locator('.rd-freeze-target').textContent(),'目标 56 个');
 assert.equal(await idBand.locator('.rd-saving-target').textContent(),'目标 310 万元');
 const idGap=Number(await freezeHeader.locator('strong').textContent())-56;
 assert.equal(await freezeHeader.locator('.pc-launch-gap').textContent(),'差额 '+(idGap>0?'+':'')+idGap+' 个');
 assert.equal(await idOverview.locator('.rd-freeze-target').count(),0);
 for(const role of ['id','structure']){
  assert.match(await management.locator('#qc-metric-'+role+' .pc-group-title h4').innerText(),/\d{4}年 新品表现/);
 }
 await management.locator('[data-qc-period-mode=month]').click();
 await management.locator('[data-qc-overview-chain="环境"]').click();
 assert(await management.locator('[data-qc-no-metrics]').isVisible(),'未分配链群时不推测人员归属');
 assert.equal(await management.locator('[data-qc-role-person]:visible').count(),0);
 await management.locator('[data-qc-period-mode=year]').click();
 await management.locator('[data-qc-refresh-role]').click();
 await root.locator('[data-rd-nav=innovation]').click();
 const ip=root.locator('#rd-innovation');
 const filter=value=>ip.locator('[data-rd-filter=category][value="'+value+'"]').click();
 assert.deepEqual(await ip.locator('.kpm-scope-label').allTextContents(),['类目','专利类型','法律状态','转化状态']);
 assert.equal(await ip.locator('[data-rd-filter=type]').count(),0);
 assert.equal(await ip.locator('[data-rd-filter=category]').count(),5);
 assert.deepEqual((await ip.locator('.rd-ip-head,.rd-ip-title h3').allTextContents()).map(t=>t.trim()),['研发立项','专利布局','专利法律状态分布','专利销售转化','专利明细']);
 assert.equal(await ip.locator('.rd-ip-body :is(h3,h4) svg').count(),0);
 assert.deepEqual(await ip.locator('.rd-ip-projects h4').allTextContents(),['创新提案采纳率','创新研发立项','自研立项']);
 const types=['发明专利','实用新型专利','外观设计专利'];
 const patentCards=ip.locator('.rd-ip-layout .rd-ip-card');
 assert.deepEqual(await patentCards.locator('h4').allTextContents(),types);
 assert.equal(await ip.locator('.rd-ip-layout table').count(),0);
 const scopeStyle=node=>['.kpm-scope-label','.kpm-scope-group:first-child','button[aria-pressed=true]','button[aria-pressed=true]>span'].map(selector=>{
  const css=getComputedStyle(node.querySelector(selector));
  return [css.padding,css.fontSize,css.lineHeight,css.backgroundColor,css.borderLeft,css.borderRadius,css.height];
 });
 const expectedScope=await root.locator('#matrix>.kpm-scope-tabs').evaluate(scopeStyle);
 for(const scope of await ip.locator('.kpm-scope-tabs').all())assert.deepEqual(await scope.evaluate(scopeStyle),expectedScope);
 const aligned=await ip.locator('.rd-ip-cards').evaluate(cards=>{
  const sameTop=selector=>{
   const tops=[...cards.querySelectorAll(selector)].map(el=>el.getBoundingClientRect().top);
   return Math.max(...tops)-Math.min(...tops)<1;
  };
  const groups=[...cards.querySelectorAll('.rd-ip-group')];
  return groups.length===2&&groups.every(g=>g.clientHeight===groups[0].clientHeight&&g.scrollWidth<=g.clientWidth+1)
   &&sameTop('.rd-ip-head')&&sameTop('h4')&&sameTop('.rd-ip-foot')&&sameTop('.rd-ip-main')
   &&new Set([...cards.querySelectorAll('.rd-ip-foot')].map(f=>f.offsetHeight)).size===1
   &&[...cards.querySelectorAll('.rd-ip-card')].every(row=>row.scrollWidth<=row.clientWidth+1);
 });
 assert(aligned,'立项、提案和专利标题与指标对齐，卡片等高且无溢出');
 const panelStyle=el=>['h4','thead th','tbody td'].map(sel=>{
  const style=getComputedStyle(el.querySelector(sel));
  return [style.color,style.fontWeight,style.backgroundColor,style.borderBottom];
 });
 const reference=await root.locator('#newtop .kpm-structure-targets').evaluate(panelStyle);
 for(const panel of await ip.locator('.rd-ip-pair>section').all()){
  assert.deepEqual(await panel.evaluate(panelStyle),reference,'专利图表与新品专项共用标题、表头及表体样式');
 }
 const counts=locator=>locator.evaluateAll(nodes=>nodes.map(n=>Number(n.textContent.replaceAll(',',''))));
 const countBadges=()=>counts(ip.locator('[data-rd-filter=category]>span'));
 const starts=async()=>counts(ip.locator('[data-rd-card$="-starts"] .rd-ip-main strong')).then(([innovation,self])=>[self,innovation]);
 const [self,innovation]=await starts();
 const badges=await countBadges(),[all]=badges;
 assert.equal(all,self+innovation);
 assert.equal(all,badges.slice(1).reduce((n,v)=>n+v,0));
 const adoption=ip.locator('[data-rd-card=proposals]');
 const checkAdoption=async expected=>{
  const [adopted,total]=await counts(adoption.locator('.rd-ip-foot b'));
  assert.equal(Number(adopted),expected,'采纳数按创新研发立项统计，不重复计入自研立项');
  const denominator=Number(total);
  assert(denominator>=expected,'提案总数包含全部成功立项项目');
  assert.equal(await adoption.locator('.rd-ip-main').innerText(),denominator>0?Number((expected*100/denominator).toFixed(1))+'%':'—');
  return denominator;
 };
 const allProposals=await checkAdoption(innovation);
 for(const [key,actual] of [['self-starts',self],['innovation-starts',innovation]]){
  const block=ip.locator('[data-rd-card="'+key+'"]');
  assert.equal(await block.locator('.rd-ip-main strong').innerText(),String(actual));
  const [target,gap]=await block.locator('.rd-ip-foot b').allTextContents();
  const value=key==='self-starts'?Number(await block.locator('.rd-ip-applied b').innerText()):actual;
  assert.deepEqual([target,Number(gap)],['10 个',value-10]);
 }
 const details=ip.locator('.rd-ip-details');
 const detailText=await details.innerText();
 const metrics=ip.locator('.rd-ip-cards');
 assert.equal(await metrics.locator('.rd-ip-projects .rd-ip-card :is(button,a,[role=button])').count(),0);
 assert.equal(await metrics.locator('.rd-ip-card').count(),6);
 assert.equal(await metrics.locator('.rd-ip-layout [data-rd-drill]').count(),12);
 for(const figure of await metrics.locator('.rd-ip-projects .rd-ip-main strong').all()){
  await figure.click();
  assert(await page.locator('#overlay').isHidden());
  assert.equal(await details.innerText(),detailText,'立项数字不触发专利联动');
 }
 const patentCounts=(label,total=false)=>counts(patentCards.locator('.lt-card-fact:nth-child('+(label==='申报数'?1:2)+') '+(total?'b':'strong')));
 const cumulative=()=>counts(patentCards.locator('.lt-card-fact b'));
 const cumulativeAll=await cumulative();
 const checkPatentLabels=async period=>{
  const labels=await patentCards.locator(':scope > .lt-card-label').allTextContents();
  assert.deepEqual(labels,types.flatMap(()=>['累计',period+'新增']));
 };
 const filed=await patentCounts('申报数'),grants=await patentCounts('授权数');
 const pickerYear=Number(await ip.locator('[data-rd-innovation-year]').inputValue());
 await checkPatentLabels(String(pickerYear).slice(-2)+'年');
 const annualDate=String(pickerYear).slice(-2)+'/';
 const pager=details.locator('.list-pagination');
 const patentRows=[];
 const pages=Number(await pager.getAttribute('data-list-pages',{timeout:1500}).catch(()=>0));
 const columns=await details.locator('thead th').allTextContents();
 const detailTypes=['发明','实用新型','外观设计'];
 assert.deepEqual(await details.locator('[data-rd-patent-filter=kind]').evaluateAll(bs=>bs.map(b=>b.value)),['all',...detailTypes]);
 if(pages)assert.deepEqual(columns,['专利名称','申报日期','法律状态','授权日期','关联产品 / 项目','应用日期','转化状态','转化销售日期']);
 for(let n=1;n<=pages;n++){
  if(n>1)await details.getByRole('button',{name:'下一页'}).click();
  assert.equal(await pager.getAttribute('data-list-current'),String(n));
  const rows=await details.locator('tbody tr').evaluateAll(rs=>rs.map(r=>({
   cells:[...r.cells].map((c,i)=>i?c.innerText:c.querySelector('.rd-patent-name').innerText),
   kind:r.cells[0].querySelector('.rd-patent-name + [data-rd-kind]').innerText
  })));
  assert.equal(await details.locator('tbody td:first-child [data-project-type]').count(),0);
  const tags=await details.locator('tbody td:nth-child(5) .nsp-assessment-project-type').allTextContents();
  assert.equal(tags.length,rows.length);
  assert(tags.every(type=>['自研','创新研发'].includes(type)));
  assert.equal(await details.locator('tbody td:first-child .tag').count(),rows.length);
  assert.equal(await details.locator('tbody td:nth-child(3) .rd-legal-status .dot').count(),rows.length);
  assert(await details.locator('tr > :is(:first-child,:nth-child(3),:nth-child(5))').evaluateAll(cells=>cells.every(c=>getComputedStyle(c).textAlign==='left')));
  for(const {cells,kind} of rows){
   assert.equal(cells.length,columns.length);
   assert(detailTypes.includes(kind));
   patentRows.push({...Object.fromEntries(columns.map((key,i)=>[key,cells[i]])),专利类型:kind});
  }
 }
 const sum=patentRows.length;
 const progress=ip.locator('.rd-ip-progress tbody tr'),conversion=ip.locator('.rd-ip-conversion tbody tr');
 assert.equal(await ip.locator('.rd-ip-performance,[data-rd-scope=conversion]').count(),0);
 const conversionTotals=ip.locator('.rd-ip-conversion tfoot td');
 const conversionValues=(filed,used,first)=>[String(filed),String(used),String(first),String(filed-used),
  filed?Number((100*used/filed).toFixed(1))+'%':'—'];
 const checkConversion=async(label=annualDate.slice(0,2)+'年')=>{
  assert.equal(await ip.locator('.rd-ip-conversion table :is(button,a,[role=button],[tabindex]:not([role=separator]),[data-rd-drill])').count(),0,'销售转化表仅保留表头列宽调整');
  assert.deepEqual(await ip.locator('.rd-ip-conversion thead th').allTextContents(),['专利类型','累计申报','累计转化',label+'转化','未转化','转化率']);
  const rows=await conversion.evaluateAll(rs=>rs.map(r=>[...r.querySelectorAll('td')].map(c=>c.innerText)));
  assert.deepEqual(rows.map(r=>Number(r[0])),await patentCounts('申报数',true),'转化分母为截至期末累计申报');
  for(const row of rows){
   assert(+row[2]<=+row[1]&&+row[1]<=+row[0]);
   assert.deepEqual(row,conversionValues(+row[0],+row[1],+row[2]));
  }
  const total=i=>rows.reduce((n,r)=>n+Number(r[i]),0);
  assert.deepEqual(await conversionTotals.allTextContents(),conversionValues(total(0),total(1),total(2)),'合计按总件数计算转化率');
 };
 await checkConversion();
 const scope=(key,range)=>ip.locator('[data-rd-scope="'+key+'"][value="'+range+'"]');
 for(const r of patentRows){
  assert.equal(r.转化状态,r.转化销售日期==='—'?'未转化':'已转化');
  assert.match(r.授权日期,/^(暂未授权|\d{2}\/\d{2}\/\d{2})$/);
  assert.match(r.应用日期,/^(暂未应用|\d{2}\/\d{2}\/\d{2})$/);
  if(r.转化状态==='已转化')assert(r.应用日期!=='暂未应用'&&r.转化销售日期>=r.应用日期);
 }
 assert.equal(await scope('progress','cumulative').getAttribute('aria-pressed'),'true');
 const checkGrantRates=async(rows,cutoff)=>{
  const rate=list=>{
   const issued=list.filter(r=>r.授权日期!=='暂未授权'&&r.授权日期<=cutoff);
   return list.length?Number((100*issued.length/list.length).toFixed(1))+'%':'—';
  };
  const expected=detailTypes.map(t=>rate(rows.filter(r=>r.专利类型===t)));
  assert.deepEqual(await ip.locator('.rd-ip-progress .nsp-distribution-rate').allTextContents(),[...expected,rate(rows)]);
 };
 await checkGrantRates(patentRows,annualDate+'12/31');
 assert.deepEqual(await counts(ip.locator('.rd-ip-progress tbody td:first-of-type')),await patentCounts('申报数',true));
 if(pickerYear===2026&&patentRows.some(r=>r.转化销售日期==='26/12/12')){
  assert.deepEqual(await conversionTotals.allTextContents(),conversionValues(29,16,9));
 }
 await checkConversion();
 await scope('progress','period').click();
 assert.equal(Number(await ip.locator('.rd-ip-progress tfoot td').first().innerText()),filed.reduce((n,v)=>n+v,0));
 await checkGrantRates(patentRows.filter(r=>r.申报日期.startsWith(annualDate)),annualDate+'12/31');
 const legalColumns=(await ip.locator('.rd-ip-progress thead th').allTextContents()).slice(2).map(text=>text.trim());
 assert.equal(legalColumns[legalColumns.indexOf('驳回')+1],'下证率');
 const states=legalColumns.filter(label=>label!=='下证率');
 assert.deepEqual(states,['受理','初审公告','一审','办登','专利权维持','驳回','专利权终止','本国优先权视撤','其他']);
 const otherButton=details.locator('[popovertarget="rd-law-more"]');
 const otherMenu=details.locator('#rd-law-more');
 assert.deepEqual(await details.locator('.kpm-scope-tabs [data-rd-patent-filter=status]').evaluateAll(buttons=>buttons.map(b=>b.value)),['all','受理','专利权维持','驳回']);
 const moreStates=states.filter(s=>!['受理','专利权维持','驳回'].includes(s));
 assert.deepEqual(await otherMenu.locator('button').evaluateAll(buttons=>buttons.map(b=>b.value)),moreStates);
 assert.equal(await otherButton.locator('span').innerText(),String(patentRows.filter(r=>moreStates.includes(r.法律状态)).length));
 assert(await otherMenu.isHidden());
 assert.equal(await ip.locator('.rd-ip-progress thead th:last-child .metric-help').count(),0);
 const stateHelp=ip.getByRole('button',{name:'查看专利法律状态分布口径'});
 // 看板滚动时会关闭提示，跨区域悬浮前先等滚动结束。
 const centerForHover=async locator=>{
  await locator.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 };
 await centerForHover(stateHelp);
 await ip.locator('.rd-ip-progress h4').hover();
 await stateHelp.hover();
 const stateTip=page.locator('#metric-tooltip');
 await stateTip.waitFor({state:'visible'});
 assert.match(await stateTip.locator('.metric-rule-body>p').innerText(),/按申请日统计.*未填写申请日/);
 assert.doesNotMatch(await stateTip.innerText(),/下证率/);
 const notes=stateTip.locator('table');
 assert.deepEqual(await notes.locator('th').allTextContents(),['法律状态','含义']);
 assert.deepEqual(await notes.locator('tbody td:first-child').allTextContents(),states);
 assert.match(await notes.getByRole('row',{name:/其他/}).innerText(),/法律状态为空.*未进入专利申请流程.*已转出/);
 assert.match(await notes.getByRole('row',{name:/本国优先权视撤/}).locator('td').last().innerText(),/原申请依法视为撤回/);
 assert(await notes.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await page.keyboard.press('Escape');
 const rateHelp=ip.locator('.rd-ip-progress thead th').filter({hasText:'下证率'}).getByRole('button',{name:'查看下证率计算公式'});
 await centerForHover(rateHelp);
 await rateHelp.hover();
 await stateTip.waitFor({state:'visible'});
 assert.match(await stateTip.innerText(),/下证率 = .*申报中已下证的件数 ÷ .*申报数 × 100%/);
 await ip.locator('.rd-ip-progress thead th').first().hover();
 await stateTip.waitFor({state:'hidden'});
 const conversionHelp=ip.getByRole('button',{name:'查看专利销售转化口径'});
 await centerForHover(conversionHelp);
 await conversionHelp.hover();
 await stateTip.waitFor({state:'visible'});
 const conversionRule=await stateTip.innerText();
 assert.match(conversionRule,/累计至所选期末/);
 assert.match(conversionRule,/首次有效销售日.*含往期申报/);
 assert.match(conversionRule,/累计转化 ÷ 累计申报/);
 await page.keyboard.press('Escape');
 for(const [i,name] of detailTypes.entries()){
  const patents=patentRows.filter(r=>r.专利类型===name);
  const submitted=patents.filter(r=>r.申报日期.startsWith(annualDate)),issued=patents.filter(r=>r.授权日期.startsWith(annualDate));
  assert.equal(filed[i],submitted.length);
  assert.equal(grants[i],issued.length);
  const row=progress.nth(i);
  assert.equal(Number(await row.locator('td').first().innerText()),filed[i]);
  const amounts=(await row.locator('td:not(:has(.nsp-distribution-rate))').allTextContents()).slice(1).map(Number);
  assert.deepEqual(amounts,states.map(state=>submitted.filter(r=>r.法律状态===state).length));
  assert.equal(amounts.reduce((total,n)=>total+n,0),filed[i]);
  const used=patents.filter(r=>r.转化状态==='已转化').length;
  const first=patents.filter(r=>r.转化销售日期.startsWith(annualDate)).length;
  assert.deepEqual(await conversion.nth(i).locator('td').allTextContents(),conversionValues(patents.length,used,first));
 }
 const detailFilter=(key,value)=>details.locator('button[data-rd-patent-filter="'+key+'"][value="'+value+'"]');
 const search=details.getByRole('searchbox',{name:'搜索专利名称、关联产品或项目'});
 assert(await search.evaluate(input=>{
  const field=input.closest('.ui-search-field.unified-input-group'),bar=field.closest('.kpm-scope-tabs');
  const rect=field.getBoundingClientRect(),first=bar.firstElementChild.getBoundingClientRect();
  const reset=bar.querySelector('[data-rd-reset]').getBoundingClientRect();
  return Math.abs(bar.getBoundingClientRect().right-reset.right)<2&&rect.top<first.bottom&&reset.left>rect.right;
 }),'搜索框和重置与筛选项同行右对齐');
 assert.equal(await details.locator('.rd-ip-title select,.kpm-scope-tabs select').count(),0);
 const resetPatents=details.getByRole('button',{name:'重置',exact:true});
 assert(await resetPatents.isVisible());
 if(pages){
  const dates=patentRows.map(r=>r.申报日期);
  assert.deepEqual(dates,[...dates].sort().reverse());
  assert.equal(await details.locator('th[aria-sort=descending]').textContent(),'申报日期');
  assert.equal(await details.locator('thead [data-rp-sort]').count(),4);
  for(const field of ['申报日期','授权日期','应用日期','转化销售日期']){
   const column=columns.indexOf(field)+1,head=details.locator('th:nth-child('+column+')');
   const missing=({授权日期:'暂未授权',应用日期:'暂未应用'})[field]??'—';
   const known=patentRows.map(r=>r[field]).filter(v=>v!==missing).sort();
   for(const order of field==='申报日期'?['ascending','descending']:['descending','ascending']){
    await head.locator('button').click();
    assert.equal(await head.getAttribute('aria-sort'),order);
    assert.equal(await pager.getAttribute('data-list-current'),'1');
    const expected=order==='ascending'?known:[...known].reverse();
    const cells=details.locator('tbody td:nth-child('+column+')');
    assert.deepEqual(await cells.allTextContents(),expected.concat(Array(sum-known.length).fill(missing)).slice(0,10));
   }
  }
  await resetPatents.click();
  assert.equal(await details.locator('th[aria-sort=descending]').textContent(),'申报日期');
 }
 // 仅专利布局和法律状态分布联动明细。
 const drills=await ip.evaluate(section=>{
  const reports=[];
  for(const b of section.querySelectorAll('[data-rd-drill]')){
   const expected=b.textContent;
   b.click();
   const total=section.querySelector('.rd-ip-list .list-pagination')?.dataset.listTotal||'0';
   reports.push([b.getAttribute('aria-label'),Number(expected),Number(total)]);
  }
  return reports;
 });
 assert.equal(drills.length,12+4*(states.length+1));
 for(const [name,expected,actual] of drills)assert.equal(actual,expected,name);
 await search.fill('无结果');
 await conversionTotals.nth(2).click();
 await conversionTotals.last().locator('span').click();
 assert.equal(await search.inputValue(),'无结果','点击转化数量和转化率不改变明细');
 await ip.locator('.rd-ip-progress tfoot td').first().locator('button').click();
 assert.equal(await search.inputValue(),'');
 assert.equal(await details.locator('.rd-ip-range').innerText(),annualDate.slice(0,2)+'年申报');
 assert((await details.locator('tbody td:nth-child(2)').allTextContents()).every(date=>date.startsWith(annualDate)));
 await detailFilter('kind','发明').click();
 await search.fill('无结果');
 await resetPatents.click();
 assert.equal(await search.inputValue(),'');
 assert.equal(await details.locator('.rd-ip-range').textContent(),'');
 assert.equal(await details.locator('button[aria-pressed=true][value=all]').count(),3);
 if(sum){
  assert.equal(await pager.getAttribute('data-list-current'),'1');
  assert.equal(await pager.getAttribute('data-list-total'),String(sum));
 }
 assert(await details.evaluate(el=>{
  const bounds=selector=>el.querySelector(selector).getBoundingClientRect();
  return bounds('.rd-ip-title').bottom<=bounds('.kpm-scope-tabs').top&&bounds('.kpm-scope-tabs').bottom<=bounds('.rd-ip-list').top;
 }));
 if(sum){
  const sample=patentRows[0];
  await search.fill('  '+sample.专利名称+'  ');
  assert.equal(await pager.getAttribute('data-list-current'),'1');
  assert.equal(await details.locator('.rd-patent-name').first().innerText(),sample.专利名称);
  assert.equal(await detailFilter('kind','all').locator('span').innerText(),String(patentRows.filter(r=>r.专利名称.includes(sample.专利名称)).length));
  await search.fill('无匹配专利名称');
  assert(await details.locator('.empty').isVisible());
  assert.equal(await otherButton.locator('span').innerText(),'0');
  if(pickerYear===2026){
   await search.fill('gs60');
   await detailFilter('kind','发明').click();
   assert.equal(await details.locator('.rd-patent-name').innerText(),'果蔬清洗水质检测方法');
   assert.equal(await detailFilter('kind','all').locator('span').innerText(),'2');
   await detailFilter('kind','all').click();
  }
  await search.fill('');
  assert.equal(await pager.getAttribute('data-list-total'),String(sum));
  const withdrawn=patentRows.filter(r=>r.法律状态==='本国优先权视撤');
  const withdrawal=detailFilter('status','本国优先权视撤');
  assert.equal(await withdrawal.locator('span').innerText(),String(withdrawn.length));
  await otherButton.click();
  await otherMenu.waitFor({state:'visible'});
  await withdrawal.click();
  assert(await otherMenu.isHidden());
  assert.match(await otherButton.innerText(),/本国优先权视撤/);
  assert.equal(await details.locator('tbody tr').count(),Math.min(10,withdrawn.length));
  if(!withdrawn.length)assert(await details.locator('.empty').isVisible());
  await otherButton.click();
  await detailFilter('status','其他').click();
  const others=patentRows.filter(r=>r.法律状态==='其他');
  assert.equal(await detailFilter('kind','all').locator('span').innerText(),String(others.length));
  assert.equal(await detailFilter('status','all').locator('span').innerText(),String(sum));
  assert.equal(await details.locator('tbody tr').count(),Math.min(10,others.length));
  assert.equal(await details.locator('.rd-legal-status[data-rd-state="其他"] .dot').count(),Math.min(10,others.length));
  assert.equal(await details.locator('td:has(.rd-legal-status) .metric-help').count(),0);
  if(pickerYear===2026)assert.deepEqual(others.map(r=>r.专利名称).sort(),['无线吸尘器（延伸款）','车载净化器复合滤芯']);
  await detailFilter('status','all').click();
  await detailFilter('kind',detailTypes[2]).click();
  await detailFilter('status','专利权维持').click();
  await detailFilter('usage','已转化').click();
  const matches=patentRows.filter(r=>r.专利类型===detailTypes[2]&&r.法律状态==='专利权维持'&&r.转化状态==='已转化');
  assert.equal(await details.locator('tbody tr').count(),Math.min(10,matches.length));
  assert.equal(await detailFilter('usage','已转化').locator('span').innerText(),String(matches.length));
  await detailFilter('usage','all').click();
  assert.equal(await details.locator('tbody tr').count(),Math.min(10,patentRows.filter(r=>r.专利类型===detailTypes[2]&&r.法律状态==='专利权维持').length));
  await detailFilter('kind','all').click();
  await detailFilter('status','all').click();
  assert.equal(await details.locator('button[aria-pressed=true][value=all]').count(),3);
  assert.equal(await pager.getAttribute('data-list-total'),String(sum));
 }
 const checkFilingTargets=async(filedYtd,quarterly=false)=>{
  const labels=await patentCards.locator('.rd-ip-foot .lt-card-label').allTextContents();
  assert.deepEqual(labels,types.flatMap(()=>['年度申报目标',quarterly?'年度差额':'差额']));
  const values=await patentCards.locator('.rd-ip-foot b').allTextContents();
  const targets=[4,8,24];
  assert.deepEqual(values,targets.flatMap((target,i)=>filedYtd?[String(target),String(filedYtd[i]-target)]:['—','—']));
  const tones=await patentCards.locator('.lt-card-fact strong').evaluateAll(nodes=>nodes.map(n=>n.classList.contains('target-missed')));
  assert.deepEqual(tones,targets.flatMap((target,i)=>[!!filedYtd&&!quarterly&&filedYtd[i]<target,false]),'仅年度新增申报数按目标标色');
 };
 await checkFilingTargets(pickerYear===2026?filed:null);
 if(pickerYear===2026){
  assert(patentRows.some(r=>r.申报日期.startsWith('25/')&&r.授权日期.startsWith('26/')),'往年申报的今年授权专利可追溯');
 }
 const picker=ip.getByRole('combobox',{name:'创新研发年份'});
 const yearRange=ip.locator('.sectionhead .period-range');
 const currentYear=Number(await ip.locator('[data-rd-innovation-year]').inputValue());
 const currentRange=await yearRange.innerText();
 const selectYear=async year=>{
  await picker.click();
  await ip.locator('[data-ui-year-value="'+year+'"]').click();
  assert.equal(await picker.innerText(),year+' 年');
 };
 assert.deepEqual(await ip.locator('.sectionhead .period-segment button').allTextContents(),['季','年']);
 const quarterPicker=ip.getByRole('combobox',{name:'创新研发季度'});
 assert.equal(await quarterPicker.count(),0);
 const periodValues=async()=>[...await starts(),...await patentCounts('申报数'),...await patentCounts('授权数')];
 const annualValues=await periodValues();
 await ip.locator('[data-rd-innovation-mode=quarter]').click();
 const quarters=await quarterPicker.locator('option').allTextContents();
 const lastQuarter=Math.ceil(Number(currentRange.slice(-5,-3))/3);
 assert.deepEqual(quarters,['Q1','Q2','Q3','Q4'].slice(0,lastQuarter));
 assert.equal(await quarterPicker.inputValue(),String(lastQuarter));
 await checkPatentLabels('Q'+lastQuarter);
 const periodSum=annualValues.map(()=>0);
 let proposalTotal=0;
 for(let q=1;q<=lastQuarter;q++){
  await quarterPicker.selectOption(String(q));
  await checkPatentLabels('Q'+q);
  await checkConversion('Q'+q);
  const from=['01/01','04/01','07/01','10/01'][q-1],to=q===lastQuarter?currentRange.slice(-5):['03/31','06/30','09/30'][q-1];
  assert.equal(await yearRange.innerText(),annualDate+from+' — '+annualDate+to);
  const values=await periodValues();
  values.forEach((n,i)=>periodSum[i]+=n);
  await checkFilingTargets(currentYear===2026?periodSum.slice(2,5):null,true);
  const [count]=await countBadges();
  assert.equal(count,values[0]+values[1]);
  proposalTotal+=await checkAdoption(values[1]);
  assert.deepEqual(await ip.locator('[data-rd-card$="-starts"] .rd-ip-foot>div:first-child b').allTextContents(),Array(2).fill('3 个'));
  const inQuarter=date=>date.startsWith(annualDate)&&date.slice(-5)>=from&&date.slice(-5)<=to;
  const events=patentRows.filter(r=>r.申报日期<=annualDate+to);
  await checkGrantRates(events,annualDate+to);
  await scope('progress','period').click();
  await checkGrantRates(events.filter(r=>inQuarter(r.申报日期)),annualDate+to);
  const used=events.filter(r=>r.转化销售日期!=='—'&&r.转化销售日期<=annualDate+to).length;
  const first=events.filter(r=>inQuarter(r.转化销售日期)).length;
  assert.deepEqual(await conversionTotals.allTextContents(),conversionValues(events.length,used,first));
  assert.equal(await detailFilter('kind','all').locator('span').innerText(),String(events.length));
  await conversionTotals.nth(2).click();
  assert.equal(await details.locator('.rd-ip-range').textContent(),'');
  assert.equal(await details.locator('tbody tr').count(),Math.min(events.length,10));
  assert.deepEqual(await patentCounts('申报数'),detailTypes.map(type=>events.filter(r=>r.专利类型===type&&inQuarter(r.申报日期)).length));
  assert.deepEqual(await patentCounts('授权数'),detailTypes.map(type=>events.filter(r=>r.专利类型===type&&inQuarter(r.授权日期)).length));
 }
 assert.deepEqual(periodSum,annualValues,'各季立项、申报和授权新增合计与年度一致');
 assert.equal(proposalTotal,allProposals);
 assert.deepEqual(await cumulative(),cumulativeAll);
 await ip.locator('[data-rd-innovation-mode=year]').click();
 assert.equal(await quarterPicker.count(),0);
 assert.equal(await yearRange.innerText(),currentRange);
 assert.deepEqual(await periodValues(),annualValues);
 if(currentYear>2025){
  await selectYear(2025);
  assert.equal(await yearRange.innerText(),'25/01/01 — 25/12/31');
  await checkPatentLabels('25年');
  const [annual]=await countBadges(),[regular,innovative]=await starts();
  assert.equal(annual,regular+innovative);
  assert.equal(await checkAdoption(innovative),innovative);
  assert.deepEqual(await patentCounts('申报数'),[1,3,5]);
  await checkFilingTargets(null);
  assert.deepEqual(await patentCounts('授权数'),[0,0,0]);
  assert.deepEqual(await cumulative(),[1,0,3,0,5,0],'往年累计不包含之后才发生的授权');
  if(currentYear===2026){
   const prior=await patentCounts('申报数',true);
   assert.deepEqual(cumulativeAll,filed.flatMap((n,i)=>[prior[i]+n,grants[i]]),'本年新增分别按申请日和授权日累加');
  }
  await checkConversion('25年');
  assert.deepEqual(await conversionTotals.allTextContents(),conversionValues(9,7,7));
  assert.equal(await details.locator('tbody tr').count(),9);
  await detailFilter('status','专利权维持').click();
  assert.equal(await details.locator('tbody tr').count(),0);
  await selectYear(currentYear);
  assert.equal(await yearRange.innerText(),currentRange);
  assert.deepEqual(await countBadges(),badges);
  assert.deepEqual(await starts(),[self,innovation]);
  assert.equal(await checkAdoption(innovation),allProposals);
  assert.deepEqual(await patentCounts('申报数'),filed);
  if(sum)assert.equal(await details.locator('.list-pagination').getAttribute('data-list-current'),'1');
 }
 await filter('环境');
 if(currentYear>2025){
  await selectYear(2025);
  assert.equal(await ip.locator('[data-rd-filter][aria-pressed=true]').getAttribute('value'),'环境');
  await selectYear(currentYear);
 }
 const categories=await ip.locator('[data-rd-filter=category]').evaluateAll(items=>items.slice(1).map(b=>b.value));
 let proposalSum=0,detailSum=0;
 const cumulativeByCategory=cumulativeAll.map(()=>0);
 let environmentRate,environmentDetails,environmentStarts;
 for(const [index,category] of categories.entries()){
  await filter(category);
  const [regular,innovative]=await starts();
  assert.equal(regular+innovative,badges[index+1]);
  proposalSum+=await checkAdoption(innovative);
  if(category==='环境')environmentRate=await adoption.locator('.rd-ip-main').innerText();
  await checkFilingTargets(null);
  (await cumulative()).forEach((n,i)=>cumulativeByCategory[i]+=n);
  await checkConversion();
  const scoped=Number(await detailFilter('kind','all').locator('span').innerText());
  if(category==='环境'){environmentDetails=scoped;environmentStarts=[regular,innovative]}
  detailSum+=scoped;
  assert.equal(await details.locator('tbody tr').count(),Math.min(10,scoped));
 }
 assert.equal(proposalSum,allProposals);
 assert.equal(detailSum,sum,'各类目专利明细之和与全部一致');
 assert.deepEqual(cumulativeByCategory,cumulativeAll,'各类目累计申报、授权之和与整体一致');
 await filter('all');
 assert.deepEqual(await starts(),[self,innovation]);
 await page.goto(url.href+'#system-roles');
 const director=page.locator('#system-role-page').getByRole('row').filter({has:page.getByRole('cell',{name:'总监',exact:true})});
 await director.getByRole('button',{name:'修改',exact:true}).click();
 const editor=page.getByRole('dialog',{name:'修改角色'});
 await editor.getByRole('tab',{name:'产品链看板',exact:true}).click();
 await editor.getByRole('tab',{name:'研发中心',exact:true}).click();
 const tree=editor.locator('#rm-board-research');
 assert.deepEqual(await tree.locator('[data-rm-picker-value]').allTextContents(),Array(6).fill('研发中心'));
 const costField=tree.getByRole('button',{name:'研发中心 · 降本增效部门',exact:true});
 await costField.click();
 const costPicker=tree.locator('#rm-departments-research-cost');
 const costOptions=await costPicker.locator('label').allTextContents();
 assert.deepEqual(costOptions,await editor.locator('#rm-departments-quality-cost label').allTextContents());
 assert.deepEqual(await costPicker.locator('[data-rm-picker-option]:checked + span').allTextContents(),['研发中心']);
 await costPicker.getByRole('checkbox',{name:'品质中心',exact:true}).check();
 await costField.press('Escape');
 assert.equal(await costField.locator('[data-rm-picker-value]').innerText(),'研发中心、品质中心');
 assert.equal(await tree.locator('[data-rm-position="rating"] option').count(),12);
 assert.equal(await tree.locator('[data-rm-position="people-metrics"] option').count(),7);
 await tree.locator('[data-rm-position="people-metrics"]').selectOption('mold');
 await tree.locator('[data-rm-module-toggle="rating"]').uncheck();
 const permission=tree.locator('[data-rm-module-toggle="innovation"]');
 const chainScope=tree.locator('[data-rm-scope="innovation"]');
 assert.equal(await tree.locator('[data-rm-parent="innovation"]').count(),0);
 assert(await permission.isChecked());
 assert.deepEqual(await chainScope.locator('option').allTextContents(),['全部','按用户关联链群']);
 await chainScope.selectOption('chain');
 await permission.uncheck();
 assert(await chainScope.isDisabled());
 await editor.getByRole('button',{name:'保存',exact:true}).click();
 await editor.waitFor({state:'hidden'});
 await open();
 await page.reload();
 await root.locator('[data-qc-metric=mold]').waitFor();
 await root.locator('#cost [data-cc-view=department]').click();
 assert.equal(await root.locator('#cost .sectionhead h2').innerText(),'降本增效');
 assert.deepEqual((await root.locator('#costtable tbody .cc-row-name').allTextContents()).sort(),['研发中心','品质中心'].sort());
 await root.locator('#costtable [data-cc-department=quality]').click();
 await page.locator('.cc-department-table tbody .cc-row-name').first().waitFor();
 await page.locator('#close').click();
 assert.equal(await root.locator('[data-qc-metric]').count(),1);
 assert.equal(await root.locator('[data-qc-people-view=ratings]').count(),0);
 assert.equal(await ip.count(),0,'取消创新研发授权时隐藏整个模块');
 assert.equal(await root.locator('[data-rd-nav=innovation]').count(),0);
 await page.evaluate(()=>{
  const user='research-center:姜宝坤';
  localStorage.setItem('pc-system-roles-v1',JSON.stringify([{id:25,status:'enabled',code:'designer',users:[user],dashboards:{research:{
   modules:['people-metrics','proposals'],scopes:{'people-metrics':'chain',proposals:'chain'},departments:{},positions:{'people-metrics':'id'}
  }}}]));
  localStorage.setItem('pc-system-chain-memberships-v1',JSON.stringify({研发中心:{环境:[user]}}));
 });
 url.searchParams.set('dashboard-account','research-center:姜宝坤');
 await open();
 assert.equal(await ip.count(),0,'旧权限只开放采纳率时不自动扩大授权');
 await page.evaluate(()=>{
  const roles=JSON.parse(localStorage.getItem('pc-system-roles-v1'));
  const access=roles[0].dashboards.research;
  for(const key of ['self-starts','innovation-starts','patents','applications','patent-details']){
   access.modules.push(key);access.scopes[key]='full';
  }
  localStorage.setItem('pc-system-roles-v1',JSON.stringify(roles));
 });
 url.searchParams.set('dashboard-tab','rd-department-innovation');
 await open();
 url.searchParams.delete('dashboard-tab');
 await page.waitForFunction(()=>!location.search.includes('dashboard-tab'));
 assert.equal(new URL(page.url()).searchParams.get('dashboard-account'),'research-center:姜宝坤');
 assert.equal(new URL(page.url()).hash,'');
 assert.equal(await root.locator('[data-qc-metric]').count(),1);
 assert.equal(await root.locator('.qc-navigation-toolbar select').count(),0);
 assert.equal(await root.locator('#cost').count(),0);
 assert.deepEqual(await ip.locator('[data-rd-filter=category]').allTextContents(),['环境'+(environmentStarts[0]+environmentStarts[1])]);
 assert.deepEqual(await root.locator('[data-rd-nav]').allTextContents(),['部门管理','创新研发']);
 assert.deepEqual(await starts(),environmentStarts);
 assert.equal(await adoption.locator('.rd-ip-main').innerText(),environmentRate);
 assert.equal(await details.count(),1);
 assert.equal(Number(await detailFilter('kind','all').locator('span').innerText()),environmentDetails);
 assert.equal(await ip.locator('.rd-ip-layout strong').count(),6);
 assert((await ip.locator('[data-rd-drill]').count())>0);
 await checkConversion();
 assert.equal(await root.locator('[data-qc-role-person]').count(),1);
 assert.equal(await root.locator('[data-qc-role-person]').getAttribute('data-qc-role-person'),'姜宝坤');
 assert.deepEqual(await root.locator('#qc-metric-id .rd-freeze-target').allTextContents(),['目标 2 个','目标 2 个'],'受限岗位汇总与个人只计可见人员');
 assert.equal(await root.locator('#qc-metric-id .rd-saving-count').count(),0,'没有研发降本权限时不展示共享金额');
 url.searchParams.set('dashboard-account','unknown');
 await open();
 assert.equal(await root.locator('[data-rd-nav]').count(),0);
}
