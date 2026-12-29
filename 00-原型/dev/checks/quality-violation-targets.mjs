import assert from 'node:assert/strict';

export async function qualityViolationTargets(page){
 await page.clock.setFixedTime(new Date('2026-12-11T04:00:00Z'));
 const qualityUrl=new URL('品质中心.html',page.url()).href;
 const board=page.locator('#riskrail [data-rp-board="0"]'),summary=board.locator('.rp-quality-summary');
 const names=['资金冻结','链接下架'],keys=['frozen','offShelf'];
 const normalize=text=>text.trim().replace(/\s+/g,' ');
 const targets=()=>summary.locator('[data-rp-summary-target]').allTextContents().then(values=>values.map(value=>value.replace(/\s/g,'')));
 const detailLabels=()=>summary.locator('.rp-quality-summary-detail-label').allTextContents().then(values=>values.map(normalize));
 const editor=page.locator('#qc-target-page');
 const edit=async()=>{
  await page.locator('#lt-system-nav').click();
  await page.locator('#lt-system .lt-sidebar').getByRole('link',{name:'品质中心目标',exact:true}).click();
  if(await editor.getByRole('tab',{name:'整改目标'}).getAttribute('aria-selected')==='true'){
   assert(await editor.getByRole('tabpanel',{name:'整改目标'}).isVisible());
   await editor.getByRole('tab',{name:'整改目标'}).press('ArrowRight');
  }
  assert(await editor.getByRole('tabpanel',{name:'违规考核'}).isVisible());
  assert(await editor.getByRole('columnheader',{name:'年度次数上限'}).isVisible());
 };
 const selectYear=async(select,value)=>{
  await select.locator('..').locator(':scope > .ui-year-trigger').click();
  await page.locator(`.ui-year-panel:popover-open [data-ui-year-value="${value}"]`).click();
 };
 const year=editor.locator('#qc-target-year');
 const inputs=names.map(name=>editor.getByLabel(name,{exact:true}));
 const fill=async(input,value)=>{await input.fill(value);await input.press('Tab')};

 for(const file of ['index.html','产品中心.html','品质中心.html']){
  await page.goto(new URL(file,qualityUrl).href);
  await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
  await summary.waitFor({state:'visible'});
  assert(await summary.evaluate(host=>{
   const title=host.querySelector(':scope > .rp-quality-summary-header > .rp-quality-summary-period');
   const grid=host.querySelector('.rp-quality-summary-metrics');
   if(!title||!grid)return false;
   const cards=[...grid.querySelectorAll('[data-rp-summary]')],rect=node=>node.getBoundingClientRect();
   const bounds=cards.map(rect);
   return cards.map(node=>node.dataset.rpSummary).join(',')==='violations,products,fine,frozen,offShelf,drop'&&
    rect(title).bottom<rect(grid).top&&bounds[2].top<bounds[3].top&&
    bounds.every((box,i)=>Math.abs(box.top-bounds[i<3?0:3].top)<1&&Math.abs(box.width-bounds[0].width)<1&&
     Math.abs(box.left-bounds[i%3].left)<1&&getComputedStyle(cards[i]).backgroundImage.includes('linear-gradient'));
  }),file+' 标题在卡片上方，六张渐变卡等宽三列两排');
 }
 const controls=board.locator('[data-rp-board-date="0"]');
 assert.deepEqual(await detailLabels(),['次数','次数 / 12月上限','12月上限']);
 assert.deepEqual(await targets(),['1次','1次'],'跨月的近30日取结束月上限');
 await controls.locator('[data-drawer-time-mode="month"]').click();
 assert.deepEqual(await detailLabels(),['次数','次数 / 12月上限','12月上限']);
 assert.deepEqual(await targets(),['1次','1次']);
 await controls.locator('[data-drawer-time-mode="quarter"]').click();
 assert.deepEqual(await detailLabels(),['次数','次数 / Q4上限','Q4上限']);
 assert.deepEqual(await targets(),['3次','3次']);
 await board.locator('[data-rp-product-type="new"]').click();
 assert.deepEqual(await targets(),[],'新品范围不比较公司上限');
 await board.locator('[data-rp-product-type="all"]').click();
 assert.deepEqual(await targets(),['3次','3次']);
 await controls.locator('[data-drawer-time-mode="year"]').click();
 assert.deepEqual(await detailLabels(),['次数','次数 / 26年上限','26年上限']);
 assert.deepEqual(await targets(),['12次','12次']);
 assert(await summary.evaluate(host=>{
  const actual=host.querySelector('[data-rp-summary="offShelf"] .rp-quality-summary-value');
  const sameStyle=(left,right)=>['fontSize','fontWeight','lineHeight'].every(prop=>getComputedStyle(left)[prop]===getComputedStyle(right)[prop]);
  const unit=node=>node.querySelector('.rp-quality-summary-unit');
  const fine=host.querySelector('[data-rp-summary="fine"] [data-rp-summary-count]');
  return [fine,...host.querySelectorAll('[data-rp-summary-target]')].every(target=>sameStyle(target,actual)&&sameStyle(unit(target),unit(actual))&&unit(target).previousSibling.textContent.endsWith(' '));
 }),'两处年度目标与链接下架实际值采用相同的数字和单位样式');
 for(const key of keys){
  const metric=summary.locator('[data-rp-summary="'+key+'"]');
  const count=metric.locator('[data-rp-summary-count]');
  const over=parseInt(await count.innerText())>12;
  assert.equal(await count.evaluate(node=>node.classList.contains('target-missed')),over);
  assert.equal(await metric.locator('[data-rp-summary-target].target-missed').count(),0);
 }
 assert.equal(await summary.locator('.rp-quality-summary-sign').count(),0,'年度考核只显示次数');
 assert(await summary.locator('[data-rp-summary="frozen"]').evaluate(metric=>{
  const [labelSlash,valueSlash]=[...metric.querySelectorAll('.rp-quality-summary-slash')].map(node=>getComputedStyle(node));
  return ['color','fontSize','fontWeight','lineHeight'].every(prop=>labelSlash[prop]===valueSlash[prop]);
 }),'资金冻结上下两行的斜杠采用相同的显示样式');
 const {summaryRecords}=await page.evaluate(()=>riskPlatformCardsSnapshot().boards.find(item=>item.kind===0));
 const events=summaryRecords.flatMap(record=>record.events).filter(event=>event.reasonType==='quality');
 const count=type=>events.filter(event=>event.type===type).length;
 const actual=async selector=>Number((await summary.locator(selector).textContent()).replace(/[^\d]/g,''));
 assert.equal(await actual('[data-rp-summary="violations"] dd'),['罚款','资金冻结','下架','掉权'].reduce((sum,type)=>sum+count(type),0));
 assert.equal(await actual('[data-rp-summary="products"] dd'),new Set(summaryRecords.map(row=>row.spuId)).size);
 for(const [key,type] of [['fine','罚款'],['frozen','资金冻结'],['offShelf','下架']])assert.equal(await actual(`[data-rp-summary="${key}"] [data-rp-summary-count]`),count(type));
 assert(await summary.locator('[data-rp-summary="offShelf"]').evaluate(metric=>{
  const rect=selector=>metric.querySelector(selector).getBoundingClientRect();
  const label=rect('dt'),count=rect('.rp-quality-summary-value[data-rp-summary-count]');
  const targetLabel=rect('.rp-quality-summary-detail-label'),target=rect('.rp-quality-summary-detail-values');
  return count.left===label.left&&count.bottom>label.bottom&&targetLabel.left>=count.right&&
   Math.abs(target.top-count.top)<1&&target.top>=targetLabel.bottom;
 }),'链接下架次数在左，年度目标标题及数值在右');
 assert.deepEqual(await summary.locator('[data-rp-summary-target]').evaluateAll(nodes=>nodes.map(node=>node.closest('[data-rp-summary]').dataset.rpSummary)),keys);

 await edit();
 assert.equal(await editor.getByLabel('平台罚款',{exact:true}).count(),0);
 await selectYear(year,2026);
 assert.deepEqual(await Promise.all(inputs.map(input=>input.inputValue())),['12','12']);
 for(const [index,value] of ['0','5'].entries())await fill(inputs[index],value);
 await fill(inputs[0],'2.5');
 assert.equal(await inputs[0].getAttribute('aria-invalid'),'true');
 await selectYear(year,2025);
 assert.deepEqual(await Promise.all(inputs.map(input=>input.inputValue())),['12','12']);
 for(const [index,value] of ['3','1'].entries())await fill(inputs[index],value);
 await fill(inputs[0],'');
 await page.evaluate(()=>localStorage.setItem('quality-violation-target-v1:2026:fine','99'));
 await page.reload();
 await editor.getByRole('tab',{name:'违规考核'}).click();
 await selectYear(year,2025);
 assert.deepEqual(await Promise.all(inputs.map(input=>input.inputValue())),['','1']);
 await selectYear(year,2026);
 assert.deepEqual(await Promise.all(inputs.map(input=>input.inputValue())),['0','5']);

 await page.goto(qualityUrl);
 await summary.waitFor({state:'visible'});
 await controls.locator('[data-drawer-time-mode="year"]').click();
 assert.deepEqual(await targets(),['0次','5次']);
 await selectYear(controls.locator('[data-drawer-time-year]'),2025);
 assert.deepEqual(await detailLabels(),['次数','次数','25年上限']);
 assert.deepEqual(await targets(),['1次']);
 for(const width of [1920,1280,1024,820,600,390,320]){
  await page.setViewportSize({width,height:1000});
  assert(await summary.evaluate(host=>host.scrollWidth<=host.clientWidth+1&&
   [...host.querySelectorAll('[data-rp-summary]')].every(metric=>metric.scrollWidth<=metric.clientWidth+1)),
  '违规汇总不横向溢出 '+width);
 }
 await page.setViewportSize({width:1920,height:1080});
 await edit();
 await selectYear(year,2026);
 await fill(inputs[1],'4');
 await page.evaluate(()=>location.hash='#quality-department');
 await summary.waitFor({state:'visible'});
 assert.deepEqual(await targets(),['1次'],'刷新目标不改已选统计年度');
 await selectYear(controls.locator('[data-drawer-time-year]'),2026);
 assert.deepEqual(await detailLabels(),['次数','次数 / 26年上限','26年上限']);
 assert.deepEqual(await targets(),['0次','4次'],'同页保存后返回看板即展示新值');
}
