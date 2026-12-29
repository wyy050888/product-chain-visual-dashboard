import assert from 'node:assert/strict';

export async function unifiedPlanningTargets(page){
 await page.clock.setFixedTime(new Date('2026-12-29T04:00:00Z'));
 const go=async file=>{
  await page.goto(new URL(file,page.url()).href);
  await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 };
 const oldKey='product-chain-targets-v1/chain-iteration/2026';
 const old={环境:[1,2,3,10,70],清洁:[0,0,0,0,20],厨电:[0,0,0,3,30],'个护&健康':[0,0,0,4,40]};
 await page.evaluate(([key,values])=>localStorage.setItem(key,JSON.stringify(values)),[oldKey,old]);
 await go('index.html#system-product-allocation');
 assert.equal(new URL(page.url()).hash,'#system-lifecycle-targets');
 assert.equal(await page.locator('.lt-sidebar [aria-current=page]').innerText(),'产品链目标');
 const row=page.locator('#lt-table tr').filter({hasText:'迭代上品'});
 const field=q=>row.locator('input').nth(q);
 const edit=async(q,value)=>{await field(q).fill(value);await field(q).press('Enter')};
 const chain=c=>page.locator('#lt-categories [data-lt-category="'+c+'"]').click();
 const filters=page.locator('#lt-categories');
 const filterStyle=()=>filters.evaluate(group=>{
  const active=group.querySelector('[aria-selected=true]');
  const style=getComputedStyle(active);
  return [getComputedStyle(group).backgroundColor,style.backgroundColor,style.color,style.lineHeight,style.paddingInlineStart];
 });
 assert.deepEqual(await filters.getByRole('tab').allTextContents(),Object.keys(old));
 const initialStyle=await filterStyle();
 assert.deepEqual(initialStyle.slice(0,3),['rgb(238, 242, 248)','rgb(255, 255, 255)','rgb(22, 119, 255)']);
 assert.equal(await row.locator('button').count(),0);
 const annual=page.locator('#lt-table [data-lt-row-total]');
 const checkFill=async()=>{
  const colors=await annual.evaluateAll(cells=>[...new Set(cells.map(td=>getComputedStyle(td).backgroundColor))]);
  assert.deepEqual(colors,['rgb(247, 250, 255)']);
 };
 await checkFill();
 await page.locator('#lt-table [data-lt-plan-toggle="0"]').click();
 await page.locator('#lt-table [data-lt-brand-row] [data-lt-row-total]').first().hover();
 await checkFill();
 await field(4).click();
 await checkFill();
 await field(4).press('Escape');
 await page.locator('#lt-table [data-lt-plan-toggle="0"]').click();
 assert.deepEqual(await row.locator('input').evaluateAll(nodes=>nodes.map(n=>+n.value)),old.环境);
 await edit(3,'');
 await page.reload();
 assert.deepEqual(await filterStyle(),initialStyle,'原产品中心链接与公共入口的筛选样式一致');
 assert.equal(await field(3).inputValue(),'','清空后旧目标不回填');
 await edit(3,'13');
 assert.equal(await field(4).inputValue(),'70');
 await chain(1);
 assert.equal(await filters.getByRole('tab',{selected:true}).innerText(),'清洁');
 assert.deepEqual(await filterStyle(),initialStyle,'切换链群后选中样式一致');
 assert.equal(await field(3).inputValue(),'0');
 assert.equal(await field(4).inputValue(),'20');
 const upload=async brand=>{
  const csv='年度,链群,计划,品牌,Q1,Q2,Q3,Q4,年度目标\n2026,清洁,迭代上品,'+brand+',,,,6,18';
  await page.locator('#lt-import-file').setInputFiles({name:'规划.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  await page.locator('#lt-import-confirm').click();
 };
 await page.locator('[data-lt-import]').click();
 await upload('创维');
 await page.locator('#lt-import-dialog .ui-import-feedback.is-error').waitFor();
 assert.equal(await field(3).inputValue(),'0','品牌行不能覆盖链群目标');
 await upload('');
 await page.locator('#lt-import-dialog').waitFor({state:'hidden'});
 assert.equal(await field(3).inputValue(),'6');
 assert.equal(await field(4).inputValue(),'18');
 assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),oldKey),old);
 await go('产品中心.html#dp-management');
 const board=page.locator('#pc-people-metrics'),cell='[data-pc-metric="iterationLaunched"] em';
 const target=board.locator('.pc-department-summary').locator(cell);
 await target.waitFor();
 assert.equal(await target.innerText(),'26');
 assert(await board.locator(cell).count()>1,'部门与人员均显示迭代上品目标');
 await page.locator('[data-pc-people-mode=year]').click();
 assert.equal(await target.innerText(),'158');
 await page.locator('[data-pc-people-mode=month]').click();
 assert.equal(await target.innerText(),'8','12 月按各链群季度拆月后合计');
}
