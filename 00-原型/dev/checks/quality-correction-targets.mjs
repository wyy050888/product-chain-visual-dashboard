import assert from 'node:assert/strict';

export async function qualityCorrectionTargets(page){
 const qualityUrl=new URL('品质中心.html',page.url()).href;
 await page.clock.setFixedTime(new Date('2026-12-11T04:00:00Z'));
 await page.goto(qualityUrl);
 const section=page.locator('#qc-cost-benefit'),summary=section.locator('.qc-cost-summary');
 const target=summary.locator('[data-qc-cost-target]'),gap=summary.locator('[data-qc-cost-gap]');
 const openBoard=()=>page.locator('#quality-department .jumpnav').getByRole('link',{name:'品质经营',exact:true}).click();
 // 以样例的分值校验差额，避免使用卡片上已经舍入的万元数。
 const quarterTotals=[341945000,2397073],yearTotals=[702159000,4020108];
 const wan=new Intl.NumberFormat('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
 const display=(cents,signed=false)=>{
  const rounded=Math.sign(cents)*Math.round(Math.abs(cents)/10000)||0;
  return `${signed&&rounded>0?'+':''}${wan.format(rounded/100)} 万元`;
 };
 const verify=async(expected,actual)=>{
  assert.deepEqual(await target.allTextContents(),expected.map(value=>display(value)));
  assert.deepEqual((await summary.locator('dd').allTextContents()).slice(1),actual.map(value=>display(value)));
  assert.deepEqual(await gap.allTextContents(),actual.map((value,i)=>display(value-expected[i],true)));
 };
 await openBoard();
 assert(await section.getByRole('heading',{name:'品质经营中心',exact:true}).isVisible());
 await verify([75000000,500000000],quarterTotals);
 assert.equal(await summary.locator('.qc-summary-amount :is(.metric-help,[title],[data-metric-rule])').count(),0,'目标和差额只显示标签与值');
 assert(await summary.locator('.qc-summary-amount b').evaluateAll(values=>values.length===4&&values.every(value=>{
  const number=getComputedStyle(value),unit=getComputedStyle(value.querySelector('.qc-money-unit'));
  return unit.fontSize==='12px'&&unit.fontWeight==='400'&&unit.color===number.color;
 })),'万元用常规小字，颜色跟随金额');
 assert(await summary.locator('.qc-summary-amount').evaluateAll(cards=>cards.length===2&&cards.every(card=>{
  const actual=card.querySelector('dd'),target=card.querySelector('[data-qc-cost-target]'),gap=card.querySelector('[data-qc-cost-gap]');
  const a=actual.getBoundingClientRect(),t=target.getBoundingClientRect(),g=gap.getBoundingClientRect();
  const size=node=>parseFloat(getComputedStyle(node).fontSize);
  return !card.querySelector('svg')&&a.right<g.left&&Math.abs(a.top-g.top)<1
   &&t.top>g.bottom&&Math.abs(t.right-g.right)<1&&size(actual)>size(gap)&&size(gap)>size(target);
 })),'实际在左、差额在右，底部目标与差额右对齐');
 await section.locator('[data-qc-cost-mode="month"]').click();
 assert.deepEqual(await summary.locator('[data-qc-count-target]').allTextContents(),['30','18','12']);
 const counts=await summary.locator('.qc-summary-counts :is(dd,.qc-count-split b)').allTextContents();
 const gaps=await summary.locator('[data-qc-count-gap]').allTextContents();
 assert.deepEqual(gaps.map(Number),counts.map((text,i)=>parseInt(text)-[30,18,12][i]));
 await section.locator('[data-qc-cost-mode="quarter"]').click();
 await page.locator('#lt-system-nav').click();
 await page.locator('#lt-system .lt-sidebar').getByRole('link',{name:'品质中心目标',exact:true}).click({timeout:1800});
 const editor=page.locator('#qc-target-page');
 const year=editor.locator('button.ui-year-trigger[aria-label="目标年度"]');
 const selectYear=async(trigger,value)=>{
  await trigger.click();
  await page.locator(`.ui-year-panel:popover-open [data-ui-year-value="${value}"]`).click();
 };
 const cost=editor.getByLabel('整改总产出目标',{exact:true}),gain=editor.getByLabel('整改总盈亏目标',{exact:true});
 const fill=async(input,value)=>{await input.fill(value);await input.press('Tab')};
 await selectYear(year,2026);
 assert.equal(await editor.locator('#qc-correction-target-panel thead th').last().textContent(),'年度目标（万元）');
 assert.equal(await cost.inputValue(),'300.00');
 assert.equal(await gain.inputValue(),'2000.00');
 await fill(gain,'');
 await page.reload();
 await selectYear(year,2026);
 assert.equal(await gain.inputValue(),'','清空演示值后不会重新回填');
 await fill(cost,'-1');
 assert.equal(await cost.getAttribute('aria-invalid'),'true');
 await fill(cost,'16.0000001');
 assert.equal(await cost.getAttribute('aria-invalid'),'true');
 await fill(cost,'16.000001');
 await fill(gain,'8');
 assert.equal(await page.evaluate(()=>localStorage.getItem('quality-correction-target-v1:2026:totalOutput')),'16000001');
 await selectYear(year,2025);
 assert.equal(await cost.inputValue(),'');
 await fill(cost,'0');
 await fill(gain,'-0.120001');
 await page.reload();
 await selectYear(year,2025);
 assert.equal(Number(await cost.inputValue()),0);
 assert.equal(Number(await gain.inputValue()),-0.120001);
 await selectYear(year,2026);
 assert.equal(Number(await cost.inputValue()),16.000001);
 await page.goto(qualityUrl);
 await openBoard();
 for(const [mode,expected] of [['quarter',[4000000,2000000]],['month',[1333333,666667]],['year',[16000001,8000000]]]){
  await section.locator(`[data-qc-cost-mode="${mode}"]`).click();
  await verify(expected,mode==='quarter'?quarterTotals:yearTotals);
 }
 for(const [on,off] of [['[data-qc-cost-type]:not([data-qc-cost-type="all"])','[data-qc-cost-type="all"]'],['[data-qc-cost-category]:not([data-qc-cost-category="all"])','[data-qc-cost-category="all"]'],['[data-qc-cost-status="整改有效"]','[data-qc-cost-status=""]'],['[data-qc-cost-metric]','[data-qc-cost-clear]']]){
  await section.locator(on).first().click();
  assert.equal(await target.count(),0);
  const visiblePlan=on.includes('category')||on==='[data-qc-cost-metric]';
  assert.equal(await summary.locator('.qc-summary-counts .qc-summary-foot').count(),visiblePlan?3:0);
  assert.equal(await summary.locator('.qc-summary-amount .qc-summary-foot,.qc-summary-gap').count(),0);
  assert.equal(await summary.locator('dd').count(),3);
  await section.locator(off).click();
  await verify([16000001,8000000],yearTotals);
 }
 await selectYear(section.locator('[data-qc-cost-year]').locator('..').locator(':scope>.ui-year-trigger'),2025);
 await verify([0,-120001],[0,0]);
 await page.setViewportSize({width:390,height:844});
 assert(await summary.locator(':scope > div').evaluateAll(cards=>cards.every(card=>{
  const footer=card.querySelector('.qc-summary-foot').getBoundingClientRect();
  return card.scrollWidth<=card.clientWidth+1&&footer.top>=card.querySelector('dd').getBoundingClientRect().bottom;
 })),'窄屏卡片不溢出，目标放在底部');
 await page.locator('[data-qc-board-switch]').click();
 await page.locator('[data-qc-board="pqm"]').click();
 await page.locator('#qc-cost-benefit .qc-cost-summary').waitFor();
 assert.equal(await target.count(),0,'链主的授权范围为单链群，不能和中心总目标比较');
}
