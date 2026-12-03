import assert from 'node:assert/strict';
async function verifyAmountFonts(grid){
 const rows=await grid.locator('.qc-cost-breakdown').evaluateAll(buttons=>buttons.map(button=>{
  const cells=button.closest('tr').cells,size=el=>getComputedStyle(el).fontSize;
  return [size(cells[7]),size(button),size(cells[11].firstElementChild)];
 }));
 assert(rows.length>0,'应有带收益的样本可供字号检查');
 for(const [cost,revenue,gain] of rows)assert.deepEqual([revenue,gain],[cost,cost],'总收益、净收益与同一行总投入字号一致');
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
 assert.deepEqual(await verifyCounts(section),[8,6,2]);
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
 const closureHelp=section.getByRole('button',{name:'查看整改闭环与成功数据来源'});
 await closureHelp.focus();
 const ledger=sourceTip.getByRole('link',{name:'《整改核算收益清单》'});
 assert.equal(await ledger.getAttribute('href'),'https://www.kdocs.cn/l/coMNYIj785V5');
 await ledger.hover();
 await ledger.click({trial:true});
 await page.keyboard.press('Escape');
 await sourceTip.waitFor({state:'hidden'});
 const grid=page.locator('#qc-cost-details table'),host=grid.locator('..');
 for(const type of ['old','new']){
  await page.locator('[data-qc-cost-type="'+type+'"]').evaluate(button=>button.click());
  await verifyCounts(section);
  const pics=grid.locator('td:first-child img');
  const prefix=type==='old'?'老品':'新品';
  const labels=await grid.locator('.qc-cost-product small').allTextContents();
  assert.deepEqual(new Set(labels),new Set([prefix+'普通整改',prefix+'专项整改']));
  assert(await pics.count()>0&&await pics.count()===await grid.locator('tbody tr').count());
  await pics.evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
 }
 for(const width of [1920,1280,390]){
  await page.setViewportSize({width,height:918});
  await verifyAmountFonts(grid);
  await page.waitForFunction(expected=>Math.abs(document.querySelector('#qc-cost-details th').getBoundingClientRect().width-expected)<=1,width>600?300:176);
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
  const summary=grid.locator('.qc-cost-breakdown').first();
  await summary.evaluate(el=>{
   const host=el.closest('.pc-data-scroll'),row=el.closest('tr');
   const left=row.cells[0].getBoundingClientRect().right,right=row.cells[row.cells.length-1].getBoundingClientRect().left;
   const rect=el.getBoundingClientRect();
   host.scrollLeft+=(rect.left+rect.right-left-right)/2;
  });
  const cols=()=>grid.locator('thead th').evaluateAll(c=>c.map(e=>e.offsetWidth));
  const before=await cols(),height=await summary.evaluate(e=>e.closest('tr').offsetHeight);
  await summary.hover();
  const tip=page.locator('#metric-tooltip');
  await tip.waitFor();assert.match(await tip.innerText(),/退货率下降收益[\s\S]*工厂承担节省/);
  assert(await tip.evaluate(el=>el.offsetWidth<=260&&el.scrollWidth<=el.clientWidth),'收益提示宽度贴合内容且金额完整可见');
  assert.deepEqual(await cols(),before);
  assert.equal(await summary.evaluate(e=>e.closest('tr').offsetHeight),height);
  await page.mouse.move(0,0);await tip.waitFor({state:'hidden'});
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
