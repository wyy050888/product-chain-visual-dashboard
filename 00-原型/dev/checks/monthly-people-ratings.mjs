import assert from 'node:assert/strict';

const scoreFields=['日报提交合规','风险事项主动披露','事项跟进过程透明','任务按期闭环'];
const workFields=['月重点工作','下月计划','月工作偏差','整改建议'];
const defaultFields=[workFields[3],...workFields.slice(0,3)];

async function verifyDrawer(page,{name,month,score}={}){
 const drawer=page.locator('#dialogbody .pc-score-detail');
 await drawer.waitFor();
 assert.equal(await page.locator('#dialogtitle').textContent(),'人员评分');
 assert.equal(await page.locator('#dialog').evaluate(node=>node.offsetWidth),Math.min(page.viewportSize().width,1080));
 if(name)assert.equal(await drawer.locator('.pc-score-rules h3').textContent(),name);
 if(month)assert.match(await drawer.locator('.pc-score-status').innerText(),new RegExp('26/'+month+'/01 — 26/'+month+'/'+(month===12?'11':'30')));
 if(Number.isFinite(score))assert.equal(Number(await drawer.locator('.pc-score-ring strong').textContent()),score);
 assert.deepEqual(await drawer.locator('.pc-score-bands b').allTextContents(),['优秀','良好','待提升','较差']);
 const breakdown=drawer.locator('.pc-score-rubric');
 assert.deepEqual(await breakdown.getByRole('columnheader').allTextContents(),['评分维度','月度得分','扣分依据']);
 assert.deepEqual(await breakdown.locator('tbody td:first-child').allTextContents(),scoreFields);
 assert.deepEqual(await drawer.locator('.pc-score-field h3').allTextContents(),workFields);
 await drawer.getByRole('button',{name:'月度扣分规则说明'}).hover();
 const tooltip=page.locator('#metric-tooltip');
 await tooltip.waitFor();
 const rules=tooltip.locator('.pc-score-rule-body li');
 assert.equal(await tooltip.locator('h4').innerText(),'月度扣分规则');
 assert.deepEqual(await rules.locator('h5').allTextContents(),scoreFields);
 assert.deepEqual(await rules.locator('.metric-rule-line>strong').allTextContents(),['20 分','30 分','25 分','25 分']);
 const descriptions=await rules.locator('.metric-rule-note').allTextContents();
 assert(descriptions.every(text=>text.split('\n').length===3));
 assert.match(descriptions[0],/迟交（超过规定提交时间），一次性扣 2 分/);
 assert.match(descriptions[3],/无任何说明，每条扣 10 分，扣完为止/);
 assert(await rules.evaluateAll(items=>items.every(item=>{
  const heading=item.querySelector('h5'),weight=item.querySelector('strong'),note=item.querySelector('.metric-rule-note');
  return Number(getComputedStyle(heading).fontWeight)>=600&&getComputedStyle(note).whiteSpace==='pre-line'
   &&heading.getBoundingClientRect().right<weight.getBoundingClientRect().left;
 })));
 if(Number.isFinite(score)){
  const parts=await breakdown.locator('.pc-score-monthly-points').allTextContents();
  assert.equal(parts.reduce((sum,part)=>sum+Number(part.split(' / ')[0]),0),score);
  assert.doesNotMatch(await drawer.locator('.pc-score-status').innerText(),/试算数据/);
  assert(await drawer.locator('[data-field="work"] li').count()>0);
 }
 await page.locator('#close').click();
}

async function verifyDepartmentRating(page,section,month){
 const panel=section.locator('.pc-people-ratings');
 await panel.waitFor();
 assert.equal(await section.locator('[data-pc-rating-mode],[data-pc-rating-week]').count(),0,'评分只提供月份选择');
 assert(await panel.getByRole('heading',{name:'本月评分',exact:true}).isVisible());
 const summary=panel.locator('.pc-rating-summary');
 assert.doesNotMatch(await summary.innerText(),/试算数据/);
 const cards=summary.locator(':scope > article');
 assert.deepEqual(await cards.locator('h3').allTextContents(),['本月评分','日报提交','月工作偏差']);
 assert.deepEqual(await cards.nth(1).locator('.pc-rating-card-value span').allTextContents(),['已交','应交']);
 assert.match(await cards.nth(1).locator('.pc-rating-card-meta').innerText(),/^迟交 \d+\s+未交 \d+$/);
 assert(await cards.evaluateAll(nodes=>nodes.every((node,_,cards)=>{
  const value=node.querySelector('.pc-rating-card-value strong');
  return node.offsetHeight===cards[0].offsetHeight&&getComputedStyle(node).backgroundColor==='rgb(248, 251, 255)'
   &&getComputedStyle(value).color==='rgb(32, 57, 85)'&&getComputedStyle(value).fontSize==='24px';
 })));
 assert.deepEqual(await cards.first().locator('.pc-rating-card-meta span:not(:first-child)').evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).color)),
  ['rgb(0, 154, 41)','rgb(22, 119, 255)','rgb(251, 189, 35)','rgb(180, 35, 59)']);
 const config=panel.getByRole('button',{name:'指标配置',exact:true});
 await config.click();
 assert.deepEqual(await panel.getByRole('columnheader').allTextContents(),['姓名/岗位','人员评分',...defaultFields,'操作']);
 assert.deepEqual(await panel.locator('.pc-rating-config input:checked').evaluateAll(nodes=>nodes.map(node=>node.closest('label').textContent.trim())),defaultFields);
 assert.equal(await panel.locator('.pc-rating-config input:not(:checked)').count(),0);
 await page.keyboard.press('Escape');
 const row=panel.locator('tbody tr').filter({has:page.locator('[data-pc-score-value]')}).first();
 assert.equal(await row.locator('.pc-rating-grade').evaluate(node=>getComputedStyle(node).color),'rgb(99, 116, 141)');
 const identity=await row.locator('td:first-child').evaluate(node=>node.firstChild.textContent.trim());
 const score=Number(await row.locator('[data-pc-score-value]').textContent());
 await row.getByRole('button',{name:'查看明细',exact:true}).click();
 await verifyDrawer(page,{name:identity,month,score});
 return panel;
}

export async function monthlyPeopleRatings(page){
 const base=page.url();
 await page.clock.setFixedTime(new Date('2026-12-11T04:00:00Z'));
 await page.reload({waitUntil:'domcontentloaded'});
 const total=page.locator('#people-rating');
 await page.locator('.jumpnav a[href="#people-rating"]').click();
 await total.locator('[data-total-rating-rank="high"] .total-rating-rank-entry').first().click();
 await verifyDrawer(page,{month:12,score:100});

 await page.goto(new URL('产品中心.html',base).href);
 await page.locator('.jumpnav a[href="#dp-management"]').click();
 const product=page.locator('#dp-management');
 await product.locator('[data-pc-people-view="ratings"]').click();
 await verifyDepartmentRating(page,product,12);
 await product.locator('[data-pc-rating-month]').click();
 await product.getByRole('dialog',{name:'选择人员评分所在月'}).getByRole('button',{name:'11月',exact:true}).click();
 await verifyDepartmentRating(page,product,11);

 await page.goto(new URL('品质中心.html',base).href);
 for(const board of ['director','pqm','pqe','lab','system']){
  if(board!=='director'){
   await page.locator('[data-qc-board-switch]').click();
   await page.locator('[data-qc-board="'+board+'"]').click();
  }
  await page.locator('.jumpnav a[href="#qc-management"]').click();
  const section=page.locator('#qc-management');
  await section.locator('[data-qc-people-view="ratings"]').click();
  await verifyDepartmentRating(page,section,12);
 }
}
