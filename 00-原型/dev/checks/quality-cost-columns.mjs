import assert from 'node:assert/strict';
async function verifyAmountFonts(grid){
 const rows=await grid.evaluate(table=>{
  const indexes=['totalInvestment','costChange','gain']
   .map(key=>table.querySelector('[data-qc-cost-sort="'+key+'"]').closest('th').cellIndex);
  const size=el=>getComputedStyle(el).fontSize;
  return [...table.tBodies[0].rows].filter(row=>row.cells.length>1).map(row=>{
   const [investment,unitCost,gain]=indexes.map(index=>row.cells[index]);
   const delta=unitCost.querySelector('.qc-cost-delta');
   return {sizes:[size(investment),size(unitCost),size(gain.firstElementChild)],delta:delta&&size(delta)};
  });
 });
 assert(rows.length>0,'应有带收益的样本可供字号检查');
 for(const {sizes:[investment,unitCost,gain],delta} of rows){
  assert.deepEqual([unitCost,gain],[investment,investment],'整改成本、盈亏与总投入字号一致');
  if(delta)assert(parseFloat(delta)<parseFloat(unitCost),'成本变化用较小字号显示');
 }
}
export async function qualityCostColumns(page){
 await page.clock.setFixedTime(new Date('2026-12-03T04:00:00Z'));
 await page.goto(new URL('品质中心.html',page.url()).href);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 async function verifyCounts(section){
  assert.deepEqual(await section.locator('.qc-cost-filters .pp-scope-label').allTextContents(),['整改类型','类目','整改效果']);
  assert.equal(await section.getByRole('tablist',{name:'整改效果',exact:true}).count(),1);
  const count=async selector=>Number(await section.locator(selector+' > span').innerText());
  const total=await count('[data-qc-cost-type][aria-selected="true"]');
  const assessed=await count('[data-qc-cost-status=""]');
  const effective=await count('[data-qc-cost-status="整改有效"]');
  const ineffective=await count('[data-qc-cost-status="整改无效"]');
  assert.equal(assessed,effective+ineffective);
  assert.equal(total,assessed);
  assert.equal(await count('[data-qc-cost-category][aria-pressed="true"]'),total);
  assert.equal(await section.locator('[data-qc-cost-status=""]').getAttribute('aria-selected'),'true');
  assert.equal(await section.getByRole('tablist',{name:'整改效果'}).getByRole('tab',{name:'全部',exact:true}).count(),1);
  assert.doesNotMatch(await section.locator('.qc-cost-list-heading').innerText(),/共\s*\d+\s*个项目/);
  return [total,effective,ineffective];
 }
 const section=page.locator('#qc-cost-benefit');
 assert.deepEqual(await verifyCounts(section),[8,5,3]);
 const sourceTip=page.locator('#metric-tooltip.metric-rule-card');
 const executionHelp=section.getByRole('button',{name:'查看立项与执行数据来源'});
 await executionHelp.evaluate(button=>{
  button.scrollIntoView({block:'center',behavior:'instant'});
  return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 });
 await executionHelp.hover();
 await sourceTip.waitFor();
 assert.equal(await sourceTip.locator('h4').innerText(),'数据来源');
 assert.deepEqual(await sourceTip.locator('li h5').allTextContents(),['计划立项','实际立项、进行中']);
 assert.match(await sourceTip.innerText(),/产品全生命周期管控[\s\S]*运营罗盘/);
 const closureHelp=section.getByRole('button',{name:'查看整改闭环与有效数据来源'});
 await closureHelp.focus();
 assert.match(await sourceTip.innerText(),/实际盈亏大于 0/);
 const ledger=sourceTip.getByRole('link',{name:'《整改核算收益清单》'});
 assert.equal(await ledger.getAttribute('href'),'https://www.kdocs.cn/l/coMNYIj785V5');
 await ledger.hover();
 await ledger.click({trial:true});
 await page.keyboard.press('Escape');
 await sourceTip.waitFor({state:'hidden'});
 const grid=page.locator('#qc-cost-details table'),host=grid.locator('..');
 const firstProduct=grid.locator('tbody .qc-cost-product-name').first();
 assert.equal(await firstProduct.innerText(),'康佳破壁豆浆机0801S');
 assert.deepEqual(await grid.locator('tbody tr').first().locator('.qc-cost-product-name + .project-channel-logos [role="img"]').evaluateAll(marks=>marks.map(mark=>mark.getAttribute('aria-label'))),['兴趣电商','天猫']);
 const columns=await grid.locator('thead th').allTextContents();
 const statusIndex=columns.indexOf('整改状态'),gainIndex=columns.indexOf('实际盈亏');
 assert.equal(columns[1],'整改完成月份');
 assert.deepEqual(columns.slice(4),['整改状态','总投入','实际盈亏','整改成本','月度销量','工厂承担节省','整改前总退','盈亏点退货率下降','实际退货率下降','操作']);
 assert.equal(await grid.locator('thead .metric-help').count(),0);
 const amount=text=>parseFloat(text.replaceAll(',',''));
 const rowAmounts=await grid.locator('tbody .qc-cost-price').evaluateAll(prices=>prices.map(price=>{
  const delta=price.nextElementSibling;
  return [price.textContent,delta.textContent,delta.getBoundingClientRect().top>price.getBoundingClientRect().top];
 }));
 assert.deepEqual(rowAmounts[0],['56.00 → 56.00 元','持平',true]);
 assert.equal(await grid.locator('tbody tr').first().locator('td').nth(columns.indexOf('总投入')).innerText(),'0.00 元');
 for(const [pair,delta,isSecondLine] of rowAmounts){
  assert.match(pair,/^[\d,.]+ → [\d,.]+ 元$/);
  const [before,after]=pair.split(' → ').map(amount);
  assert.equal(delta,after===before?'持平':`增加 ${(after-before).toFixed(2)}元`);
  assert(isSecondLine);
 }
 const figures=await grid.evaluate((table,statusIndex)=>{
  const indexes=['monthlySales','saved','before','gain','reduction','actualReduction'].map(key=>table.querySelector('[data-qc-cost-sort="'+key+'"]').closest('th').cellIndex);
  return [...table.tBodies[0].rows].map(row=>{
   const [sales,saved,before,gain,expected,actual]=indexes.map(index=>row.cells[index]);
   const dot=actual.querySelector('.pp-traffic-pill');
   return {sales:sales.textContent,saved:saved.textContent,before:before.textContent,gain:gain.textContent,
    tone:gain.firstElementChild.className,status:row.cells[statusIndex].textContent,
    expected:parseFloat(expected.textContent),actual:parseFloat(actual.textContent),
    light:actual.querySelector('[data-light]')?.dataset.light,
    textColor:getComputedStyle(actual).color,dotColor:dot&&getComputedStyle(dot).backgroundColor};
  });
 },statusIndex);
 assert(figures.every(row=>/^[\d,]+$/.test(row.sales)&&/^\d+\.\d%$/.test(row.before)));
 assert(figures.some(row=>row.saved==='4,190.00 元'));
 assert.deepEqual(new Set(figures.map(row=>row.status)),new Set(['有效','无效']));
 assert(figures.some(row=>row.gain.startsWith('-')&&row.tone==='red'));
 assert(figures.some(row=>parseFloat(row.gain)>0&&row.tone==='green'));
 assert(figures.some(row=>row.actual===row.expected),'样例覆盖实际降幅刚好达标');
 const underBreakEven=figures.filter(row=>amount(row.saved)===0&&row.actual<row.expected);
 assert.equal(underBreakEven.length,3);
 assert(underBreakEven.every(row=>amount(row.gain)<0&&row.status==='无效'),'实际降幅低于盈亏点且无工厂承担的项目均为亏损');
 for(const row of figures){
  assert.equal(row.light,row.actual>=row.expected?'绿灯':'红灯');
  assert.equal(row.textColor,row.dotColor,'实际降幅数字与圆点同色');
  assert.equal(row.status,amount(row.gain)>0?'有效':'无效');
 }
 const cards=section.locator('.qc-cost-summary');
 assert.deepEqual(await cards.locator('dt').allTextContents(),['整改总投入','实际盈亏']);
 const verifyCards=async rows=>{
  for(const [total,,price,sales] of rows){
   const [before,after]=price.split(' → ').map(amount);
   assert.equal(amount(total),Math.round((after-before)*100)*amount(sales)/100,'总投入取单台增加成本乘月度销量');
  }
  const investment=rows.reduce((sum,[total])=>sum+amount(total),0);
  const profit=rows.reduce((sum,[,gain])=>sum+amount(gain),0);
  assert.deepEqual((await cards.locator('dd').allTextContents()).map(amount),
   [Number(investment.toFixed(2)),Number(profit.toFixed(2))]);
 };
 const currentFigures=()=>grid.locator('tbody tr').evaluateAll((rows,indexes)=>rows.map(row=>indexes.map(index=>
  (row.cells[index].querySelector('.qc-cost-price')||row.cells[index]).textContent)),
  ['总投入','实际盈亏','整改成本','月度销量'].map(label=>columns.indexOf(label)));
 await verifyCards(await currentFigures());
 await section.locator('[data-qc-cost-status="整改无效"]').click();
 assert.deepEqual((await grid.locator(`tbody td:nth-child(${gainIndex+1})`).allTextContents()).map(amount),underBreakEven.map(row=>amount(row.gain)));
 await verifyCards(await currentFigures());
 await section.locator('[data-qc-cost-status=""]').click();
 const costSort=grid.getByRole('button',{name:/^整改成本.*排序/});
 for(const [direction,sign] of [['asc',1],['desc',-1]]){
  await costSort.click();
  assert.equal(await costSort.getAttribute('data-direction'),direction);
  const increases=await grid.locator('tbody .qc-cost-price').allTextContents();
  const values=increases.map(pair=>{
   const [before,after]=pair.split(' → ').map(amount);
   return Math.round((after-before)*100);
  });
  assert.deepEqual(values,[...values].sort((a,b)=>sign*(a-b)),'整改成本按整改前后单台成本差排序');
 }
 await grid.locator('[data-qc-cost-sort="completionMonth"]').click();
 const salesHeader=grid.locator('[data-qc-cost-sort="monthlySales"]');
 assert.equal(await salesHeader.getAttribute('title'),'统计 2026年12月，截至 26/12/03');
 const period=section.locator('.qc-cost-time');
 await period.getByRole('button',{name:'月',exact:true}).click();
 await period.locator('[data-qc-cost-value]').selectOption('10');
 assert.equal(await salesHeader.getAttribute('title'),'统计 2026年10月，截至 26/10/31');
 await period.locator('[data-qc-cost-value]').selectOption('11');
 const breakEven=grid.getByRole('row').filter({hasText:'创维循环扇机械款Q517'});
 assert.deepEqual(await breakEven.locator(`td:nth-child(${statusIndex+1}),td:nth-child(${gainIndex+1})`).allTextContents(),['无效','0.00 元']);
 const vacuum=grid.getByRole('row').filter({hasText:'康佳无线吸尘器基础款1911JC'});
 assert(amount(await vacuum.locator(`td:nth-child(${gainIndex+1})`).innerText())<0,'跨月结论对应的首批成本一并计入闭环月');
 await period.getByRole('button',{name:'季',exact:true}).click();
 for(const type of ['新品普通整改','新品专项整改','老品普通整改','老品专项整改']){
  await page.locator('[data-qc-cost-type="'+type+'"]').evaluate(button=>button.click());
  const [count]=await verifyCounts(section);
  const pics=grid.locator('.qc-cost-product>img');
  const labels=await grid.locator('.qc-cost-product small').allTextContents();
  assert.equal(labels.length,count);
  assert.deepEqual(new Set(labels),new Set([type]));
  await verifyCards(await currentFigures());
  assert(await pics.count()>0&&await pics.count()===await grid.locator('tbody tr').count());
  await pics.evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
 }
 for(const width of [1920,1280,390]){
  await page.setViewportSize({width,height:918});
  await verifyAmountFonts(grid);
  await page.waitForFunction(expected=>Math.abs(document.querySelector('#qc-cost-details th').getBoundingClientRect().width-expected)<=1,width>600?300:176);
  const layouts=await grid.locator('.qc-cost-product-name').evaluateAll(names=>names.map(name=>{
   const cell=name.closest('td').getBoundingClientRect(),range=document.createRange();
   range.selectNodeContents(name);
   const nameBoxes=[...range.getClientRects()];
   const marks=[...(name.nextElementSibling?.querySelectorAll('.project-channel-logo')??[])];
   return marks.length>0&&marks.every(mark=>{
    const r=mark.getBoundingClientRect();
    return r.height===16&&r.left>=cell.left&&r.right<=cell.right&&nameBoxes.every(box=>
     r.left>=box.right||r.right<=box.left||r.top>=box.bottom||r.bottom<=box.top);
   });
  }));
  assert(layouts.length>0&&layouts.every(Boolean),'销售渠道图标统一为 16px 高，与产品名分开且留在同一列');
  for(const fraction of [0,0.5,1]){
   const anchored=await host.evaluate((e,f)=>{
    e.scrollLeft=(e.scrollWidth-e.clientWidth)*f;
    const left=e.getBoundingClientRect().left+e.clientLeft,right=left+e.clientWidth;
    return [...e.querySelectorAll('tr')].every(row=>
     Math.abs(row.cells[0].getBoundingClientRect().left-left)<=1 &&
     Math.abs(row.cells[row.cells.length-1].getBoundingClientRect().right-right)<=1);
   },fraction);
   assert(anchored,'横向滚动时，产品名称和操作的表头、数据行均固定在两端');
  }
  await host.evaluate(e=>{e.scrollIntoView({block:'center'});e.scrollLeft=e.scrollWidth});
  const measure=()=>grid.evaluate(t=>[...t.rows].flatMap(row=>[...row.cells].slice(4).flatMap(cell=>{
   const r=cell.getBoundingClientRect();
   const range=document.createRange();const nodes=[...cell.childNodes].filter(n=>n.nodeName!=='SPAN'||!n.hasAttribute?.('data-ui-column-handle'));
   return nodes.flatMap(n=>{range.selectNodeContents(n);return [...range.getClientRects()].filter(box=>box.width>0&&(box.left<r.left-1||box.right>r.right+1)).map(()=>cell.textContent.trim())});
  })));
  assert.deepEqual(await measure(),[],'表头和数值不越过各自的列边界');
  assert(await host.evaluate(e=>e.scrollWidth>e.clientWidth));
 }
 await page.setViewportSize({width:1920,height:918});
 for(const board of ['pqm','pqe']){
  await page.locator('[data-qc-board-switch]').click();
  await page.locator('[data-qc-board="'+board+'"]').click();
  const panel=page.locator('#qc-board-'+board);
  await panel.locator('.qc-cost-time').getByRole('button',{name:'年',exact:true}).click();
  await verifyCounts(panel);
  await verifyAmountFonts(panel.locator('.qc-cost-table'));
 }
}
