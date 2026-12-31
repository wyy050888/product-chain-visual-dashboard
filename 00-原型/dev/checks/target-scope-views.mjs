import assert from 'node:assert/strict';

async function checkNewProductScopes(page){
 const top=page.locator('#newtop');
 const project=value=>page.locator('#nsp-project-tabs [data-nsp-project="'+value+'"]').click();
 const chain=value=>page.locator('#nsp-category-tabs [data-nsp-category="'+value+'"]').click();
 const mode=value=>page.locator('#time-new [data-time-mode="'+value+'"]').click();
 const check=async(sales,sa,listed)=>{
  const values=await top.locator('[data-nsp-operating] [data-goal-value]').evaluateAll(nodes=>
   Object.fromEntries(nodes.map(n=>[n.closest('[data-nsp-operating]').dataset.nspOperating,+n.dataset.goalValue])));
  assert.deepEqual(values,sales);
  const saCard=top.locator('[data-nsp-achievement="sa"]');
  assert.deepEqual(await saCard.locator('.nsp-success-target').allTextContents(),sa===null?[]:['目标 '+sa+'个']);
  assert.deepEqual(await saCard.locator('.nsp-rate-goal').allTextContents(),sa?['目标 100%']:[]);
  assert.equal(await top.locator('.kpm-structure-targets thead th').count(),sa===null?2:4);
  const launches=await top.locator('[data-nsp-operating="spu"] .nsp-success-target').innerText();
  if(listed!==undefined)assert.equal(launches,'目标 '+listed+'个');
  assert.deepEqual((await top.locator('.nsp-success-target').allTextContents()).filter(s=>s.endsWith('%')).sort(),
   ['目标 100%','目标 100%','目标 50%','目标 95%']);
 };
 await mode('quarter');
 await check({sales:18000e6,margin:15,share:25},12);
 await chain('清洁');
 await check({sales:6300e6,margin:15},null,72);
 await project('自研');
 await check({sales:3780e6,margin:16},null,30);
 await chain('环境');
 await check({sales:6480e6,margin:(3780*16+2700*17)/6480},null,48);
 await chain('all');
 await check({sales:10800e6,margin:16,share:30},8);
 await project('自选');
 await check({sales:7200e6,margin:13.5,share:20},4);
 await mode('year');
 await check({sales:28800e6,margin:13.5,share:20},16);
 await mode('month');
 await check({},1);
 await chain('清洁');
 await check({},null,14);
 await project('all');
 await chain('all');
 console.log('新品季度、年度、月度与链群、类型、交叉筛选通过');
}

export async function targetScopeViews(page){
 await page.clock.setFixedTime(new Date('2026-12-29T04:00:00Z'));
 const go=async file=>{
  await page.goto(new URL(file,page.url()).href);
  await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready',null,{timeout:30000});
 };
 const edit=async (selector,n)=>{
  const input=page.locator(selector).first();
  await input.fill(String(n));await input.blur();
 };
 await go('品质中心.html');
 const section=page.locator('#qc-cost-benefit');
 await page.locator('#quality-department .jumpnav').getByRole('link',{name:'品质经营',exact:true}).click();
 const summary=section.locator('.qc-benefit-summary');
 const style=async present=>{
  const boxes=await summary.locator(':scope > div').evaluateAll(cards=>cards.map(card=>{
   const s=getComputedStyle(card),r=card.getBoundingClientRect();
   return [s.borderTopStyle,s.backgroundImage.includes('linear-gradient'),r.height>50,card.scrollWidth<=card.clientWidth+1];
  }));
  assert.deepEqual(boxes,Array(3).fill(['solid',true,true,true]));
  assert.equal(await summary.locator('.qc-summary-gap').count(),present?2:0);
  assert.equal(await summary.locator('[data-qc-count-target]').count(),present?3:0);
  assert.equal(await summary.locator('dt svg').count(),present?0:3);
  if(!present)assert(await summary.locator('.qc-summary-amount dl').evaluateAll(items=>items.every(dl=>{
   const [label,amount]=Array.from(dl.children,node=>node.getBoundingClientRect());
   return label.right<amount.left&&Math.abs(label.top+label.bottom-amount.top-amount.bottom)<2;
  })),'无目标的金额卡标题和实际值同排居中');
  if(present)assert(await summary.locator('[data-qc-amount="totalInvestment"] .qc-summary-gap').evaluate(el=>getComputedStyle(el,'::before').borderLeftStyle==='solid'));
 };
 for(const width of [1920,1280,390]){
  await page.setViewportSize({width,height:1000});
  await style(true);
  await section.locator('[data-qc-cost-category="清洁"]').click();
  await style(false);
  await section.locator('[data-qc-cost-category="all"]').click();
  await style(true);
 }
 await page.setViewportSize({width:1920,height:1080});
 console.log('品质经营三张卡有目标及无目标、三种宽度通过');
 await go('index.html#new');
 await checkNewProductScopes(page);
 await go('index.html#system-lifecycle-targets');
 assert.equal(await page.locator('#lt-categories [data-lt-category="-1"]').count(),0);
 assert.equal(await page.locator('#lt-table tbody tr').filter({hasText:'品质整改立项'}).count(),0);
 await page.locator('#lt-categories [data-lt-category="0"]').click();
 await edit('#lt-table [data-lt-number="0:annual"]',70);
 await edit('#lt-table [data-lt-number="0:3"]',10);
 await page.reload();
 await page.locator('#lt-table input').first().waitFor();
 assert.equal(await page.locator('#lt-table [data-lt-number="0:annual"]').first().inputValue(),'70');
 assert.deepEqual((await page.evaluate(()=>lifecycleTargetsAudit().monthly)).slice(-3),[4,3,3]);
 await go('index.html#lifecycle');
 await page.locator('#lifecards [data-life="5"] h3').click();
 await page.locator('#lt-open-targets').click();
 await page.locator('#qc-initiation-targets').waitFor({state:'visible',timeout:4000});
 assert.equal(await page.locator('#qc-target-year').inputValue(),'2026');
 await go('index.html#system-business-rules');
 const activeTab=page.locator('[data-brc-new-tab][aria-selected="true"]');
 for(const id of ['identify','structure-plan','new-sales-goals','success','delivery','cost','return-achievement']){
  assert.equal(await activeTab.getAttribute('data-brc-new-tab'),id);
  const panel=page.locator('#'+await activeTab.getAttribute('aria-controls'));
  assert(await panel.isVisible());
  assert.equal(await panel.getAttribute('aria-labelledby'),await activeTab.getAttribute('id'));
  await activeTab.press('ArrowRight');
 }
 assert.equal(await activeTab.getAttribute('data-brc-new-tab'),'identify');
 const structureTab=page.locator('[data-brc-new-tab="structure-plan"]');
 await structureTab.click();
 const tables=page.locator('#structure-goals table');
 assert.deepEqual(await tables.locator('thead th:first-child').allTextContents(),['公司整体','自研','自选']);
 for(const [i,scope] of ['','自研','自选'].entries()){
  const table=tables.nth(i);
  assert.deepEqual(await table.locator('tbody th').allTextContents(),['S级','A级','B级','C级']);
  assert.equal(await table.locator('input[data-scope="'+scope+'"]').count(),20);
  assert(await table.evaluate(t=>t.scrollWidth<=t.parentElement.clientWidth+1));
 }
 const selfQ4='#structure-goals [data-scope="自研"][data-key="S"][data-cycle="quarter4"]';
 await edit(selfQ4,0);
 await edit('#structure-goals [data-scope="自选"][data-key="S"][data-cycle="year1"]',12);
 await page.locator('[data-brc-new-tab="new-sales-goals"]').click();
 const salesTables=page.locator('#new-sales-goals-page table');
 assert.equal(await salesTables.count(),1);
 assert.deepEqual(await salesTables.locator('thead th').allTextContents(),['指标','项目类型','全部链群','环境','清洁','厨电','个护&健康']);
 assert.deepEqual(await salesTables.locator('th[rowspan]').allTextContents(),['新品 GSV','新品利润率','新品 GSV 占比']);
 const cycle=key=>page.locator('[data-sales-cycle="'+key+'"]').click();
 const cross='#new-sales-goals [data-scope="自研/环境"][data-key="gsv"]';
 const amount=page.locator(cross),cell=amount.locator('..');
 const reading=cell.locator('.pt-sales-reading'),unit=cell.locator('.pt-sales-unit');
 assert.equal(await salesTables.locator('.pt-inapplicable input').count(),0);
 assert.equal(await salesTables.locator('[data-key="share"] + .pt-sales-reading').first().innerText(),'25%');
 assert.equal(await reading.innerText(),'2700w');
 assert(await unit.isHidden());
 await amount.click();
 assert(await reading.isHidden());
 assert.equal(await unit.innerText(),'w');
 await amount.fill('1227.9');
 await amount.press('Enter');
 assert.equal(await reading.innerText(),'1227.9w');
 assert(await unit.isHidden());
 await amount.fill('99');
 await amount.press('Escape');
 assert.equal(await amount.inputValue(),'1227.9');
 await edit(cross,2700);
 for(const key of ['quarter1','quarter2','quarter3','quarter4','year1']){
  await cycle(key);
  assert.equal(await salesTables.locator('input[data-cycle="'+key+'"]').count(),33);
  assert.equal(await salesTables.locator('input[data-key="share"]').count(),3);
  assert.equal(await page.locator(cross).inputValue(),key==='year1'?'10800':'2700');
 }
 for(const width of [1920,1280,390]){
  await page.setViewportSize({width,height:860});
  await amount.focus();
  assert(await cell.evaluate(c=>{
   const box=c.getBoundingClientRect(),suffix=c.querySelector('.pt-sales-unit').getBoundingClientRect();
   const input=c.querySelector('input'),space=parseFloat(getComputedStyle(input).paddingRight);
   return suffix.width>0&&suffix.width<=space&&suffix.right<=box.right&&suffix.top>=box.top&&suffix.bottom<=box.bottom;
  }));
  await amount.blur();
  assert(await salesTables.evaluate(t=>document.documentElement.scrollWidth<=innerWidth+1&&
   (innerWidth<1000||t.scrollWidth<=t.parentElement.clientWidth+1)&&
   [...t.querySelectorAll('input')].every(input=>input.clientWidth>75)));
 }
 await page.setViewportSize({width:1920,height:1080});
 await edit('#new-sales-goals [data-scope="清洁"][data-key="margin"][data-cycle="year1"]',18.5);
 assert.equal(await salesTables.locator('[data-scope="清洁"][data-key="margin"] + .pt-sales-reading').innerText(),'18.5%');
 await structureTab.click();
 for(const [i,q4,year] of [[0,'4','16'],[1,'0','12'],[2,'1','12']]){
  const fields=tables.nth(i).locator('input[data-key="S"]');
  assert.equal(await fields.nth(3).inputValue(),q4);
  assert.equal(await fields.last().inputValue(),year);
 }
 for(const key of ['S','A','B','C'])await edit(selfQ4.replace('key="S"','key="'+key+'"'),'');
 await page.locator('[data-brc-new-tab="new-sales-goals"]').click();
 assert.equal(await page.locator('#new-sales-goals-page [data-scope="环境"][data-key="share"]').count(),0);
 assert.equal(await page.locator('#new-sales-goals [data-scope="清洁"][data-key="margin"][data-cycle="year1"]').inputValue(),'18.5');
 await edit('[data-matrix="new-revenue"][data-key="gsv"][data-cycle="year1"][data-scope=""]',30);
 await cycle('quarter4');
 await edit(cross,123.45);
 await edit('#new-sales-goals [data-scope="自研/环境"][data-key="margin"]','');
 assert.equal(await salesTables.locator('[data-scope="自研/环境"][data-key="margin"] + .pt-sales-reading').innerText(),'未设置');
 await edit('[data-matrix="new-revenue"][data-key="gsv"][data-cycle="quarter4"][data-scope=""]',0);
 assert.equal(await salesTables.locator('[data-scope=""][data-key="gsv"] + .pt-sales-reading').innerText(),'0w');
 await cycle('year1');
 assert.equal(await page.locator(cross).inputValue(),'10800');
 await cycle('quarter4');
 assert.equal(await page.locator(cross).inputValue(),'123.45');
 assert.equal(await salesTables.locator('[data-scope="环境"][data-key="gsv"]').inputValue(),'4500');
 assert.equal(await salesTables.locator('[data-scope="自研"][data-key="gsv"]').inputValue(),'10800');
 await go('index.html#new');
 const sales=page.locator('#newtop [data-nsp-operating="sales"]');
 await page.locator('#time-new [data-time-mode="quarter"]').click();
 assert.equal(await sales.locator('[data-goal-value]').getAttribute('data-goal-value'),'0');
 await page.locator('#nsp-category-tabs [data-nsp-category="环境"]').click();
 await page.locator('#nsp-project-tabs [data-nsp-project="自研"]').click();
 assert.equal(await sales.locator('[data-goal-value]').getAttribute('data-goal-value'),'123450000');
 assert.match(await sales.locator('.nsp-goal-comparison').innerText(),/123\.45w/);
 assert.equal(await page.locator('#newtop [data-nsp-operating="margin"] [data-goal-value]').count(),0);
 await page.locator('#nsp-category-tabs [data-nsp-category="all"]').click();
 await page.locator('#time-new [data-time-mode="month"]').click();
 assert.equal(await sales.locator('[data-goal-value],.target-missed').count(),0);
 assert.deepEqual(await page.locator('#newtop .kpm-structure-targets thead th').allTextContents(),['等级','实际']);
 console.log('目标独立保存、月度余数、零目标、无目标通过');
 await go('index.html#system-product-market');
 await edit('#pt-rank-brand','测试品牌');
 const picker=page.locator('#pt-rank-category'),panel=page.locator('#pt-category-panel');
 await picker.click();
 assert.equal(await panel.locator('[data-level="0"]').count(),5);
 await panel.getByRole('button',{name:'电风扇',exact:true}).click();
 await panel.getByRole('button',{name:'循环扇',exact:true}).click();
 assert.equal(await picker.evaluate(el=>el.value),'');
 await panel.getByRole('button',{name:'落地循环扇',exact:true}).click();
 assert.equal(await picker.innerText(),'电风扇 / 循环扇 / 落地循环扇');
 assert.equal(await panel.isVisible(),false);
 await edit('#pt-rank-limit',6);
 await page.locator('[data-rank-add]').click();
 assert.equal(await page.locator('#pt-market-table [data-rank]').count(),6);
 await go('产品中心.html#dp-management');
 const dept=page.locator('#pc-people-metrics .pc-department-summary');
 const checkPeriod=async(root,start)=>{
  const block=root.locator('.pt-market-summary');
  assert.equal(await block.locator('dt').count(),6);
  assert.equal(await block.locator('h4 .pt-market-period').innerText(),start?start.slice(2)+' — 26/12/29':'数据更新至 2026 年 10 月');
  assert.equal(await block.locator('dd small').last().innerText(),'年度目标 TOP 6');
  assert(await block.locator('dd').evaluateAll(rows=>rows.every(row=>{
   const box=row.getBoundingClientRect(),rank=row.querySelector('b').getBoundingClientRect(),goal=row.querySelector('small').getBoundingClientRect();
   return Math.abs(rank.left-box.left)<1&&Math.abs(goal.right-box.right)<1&&(goal.left>=rank.right||goal.top>=rank.bottom);
  })),'市占率名次靠左、年度目标靠右且不重叠');
  assert(await block.locator('h4').evaluate(h=>h.scrollWidth<=h.clientWidth+1&&h.querySelector('.pt-market-period').getBoundingClientRect().right>=h.getBoundingClientRect().right-1));
 };
 await checkPeriod(dept,'2026/10/01');
 const environment=page.locator('[data-pc-metric-person="张晓阳"] .pt-market-summary');
 const cleaning=page.locator('[data-pc-metric-person="潘东跃"] .pt-market-summary');
 assert.deepEqual(await environment.locator('dt').allTextContents(),['创维 · 电风扇','创维 · 电暖器','测试品牌 · 落地循环扇']);
 assert.deepEqual(await cleaning.locator('dt').allTextContents(),['苏泊尔 · 吸尘器','苏泊尔 · 洗地机','苏泊尔 · 除螨仪']);
 await page.evaluate(()=>{
  window.brandShareRankRows=[{year:2026,rank:4},{year:2026,mode:'month',value:11,rank:8},{year:2026,mode:'month',value:12,rank:7}]
   .map(row=>({...row,brand:'测试品牌',category:'落地循环扇'}));
 });
 for(const [mode,start,rank] of [['month','2026/12/01','第 7 名'],['year','2026/01/01','第 4 名'],['quarter','2026/10/01','—']]){
  await page.locator('[data-pc-people-mode="'+mode+'"]').click();
  await checkPeriod(dept,start);
  const titles=await page.locator('#pc-people-metrics [data-pc-metric-group="structure"] thead tr:first-child th:nth-child(2)').allTextContents();
  const prefix={month:'12月',quarter:'Q4',year:'2026年'}[mode];
  assert(titles.length>1&&titles.every(t=>t.trim().startsWith(prefix+'上新')),'汇总与个人产品等级结构表头同步显示'+prefix);
  const actual=dept.locator('.pt-market-summary dd b').last();
  assert.equal(await actual.innerText(),rank);
  assert.equal(await actual.evaluate(b=>b.classList.contains('target-missed')),mode==='month');
  assert.equal(await environment.locator('dd b').last().innerText(),rank);
  assert.equal(await environment.locator('.pt-market-period').innerText(),await dept.locator('.pt-market-period').innerText());
 }
 await go('index.html#matrix');
 await checkPeriod(page.locator('#matrix'));
 await page.locator('#time-matrix [data-time-mode="year"]').click();
 await checkPeriod(page.locator('#matrix'));
 await page.setViewportSize({width:390,height:844});
 await checkPeriod(page.locator('#matrix'));
 console.log('市占率配置、公共产品管理与部门汇总通过');
}
