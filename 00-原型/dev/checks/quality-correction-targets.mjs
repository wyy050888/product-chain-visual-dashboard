import assert from 'node:assert/strict';

export async function qualityCorrectionTargets(page){
 const qualityUrl=new URL('品质中心.html',page.url()).href;
 await page.clock.setFixedTime(new Date('2026-12-11T04:00:00Z'));
 await page.goto(qualityUrl);
 const section=page.locator('#qc-cost-benefit'),summary=section.locator('.qc-cost-summary');
 const target=summary.locator('[data-qc-cost-target]'),gap=summary.locator('[data-qc-cost-gap]');
 const openBoard=()=>page.locator('#quality-department .jumpnav').getByRole('link',{name:'整改收益',exact:true}).click();
 const amount=text=>Math.round(Number(text.replace(/[+,元\s]/g,''))*100);
 const wan=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2});
 const display=(cents,signed=false)=>{
  const rounded=Math.sign(cents)*Math.round(Math.abs(cents)/10000)||0;
  return `${signed&&rounded>0?'+':''}${wan.format(rounded/100)} 万元`;
 };
 const verify=async(expected)=>{
  assert.deepEqual(await target.allTextContents(),expected.map(value=>display(value)));
  const actual=(await summary.locator('dd').allTextContents()).map(amount);
  assert.deepEqual(await gap.allTextContents(),actual.map((value,i)=>display(value-expected[i],true)));
 };
 await openBoard();
 await verify([75000000,750000000]);
 assert.equal(await summary.locator('.qc-money-comparison :is(.metric-help,[title],[data-metric-rule])').count(),0,'目标和差额只显示标签与值');
 assert(await summary.locator('.qc-money-comparison b').evaluateAll(values=>values.every(value=>{
  const number=getComputedStyle(value),unit=getComputedStyle(value.querySelector('.qc-money-unit'));
  return unit.fontSize==='12px'&&unit.fontWeight==='400'&&unit.color===number.color;
 })),'万元单位用常规小字，颜色跟随金额');
 assert(await summary.locator(':scope > div').evaluateAll(cards=>cards.every(card=>{
  const comparison=card.querySelector('.qc-money-comparison').getBoundingClientRect();
  const decoration=card.querySelector('svg').getBoundingClientRect();
  const target=card.querySelector('[data-qc-cost-target]'),gap=card.querySelector('[data-qc-cost-gap]');
  const first=target.getBoundingClientRect(),second=gap.getBoundingClientRect();
  const size=node=>parseFloat(getComputedStyle(node).fontSize);
  return decoration.left-comparison.right>=48&&Math.abs(first.top-second.top)<1&&first.right<second.left
   &&size(card.querySelector('dd'))>size(gap)&&size(gap)>size(target)&&size(target)>=16;
 })),'实际金额最突出，差额其次，目标保留清晰的阅读字号');
 await page.locator('#lt-system-nav').click();
 await page.locator('#lt-system .lt-sidebar').getByRole('link',{name:'品质目标',exact:true}).click({timeout:1800});
 const editor=page.locator('#qc-target-page');
 const year=editor.getByRole('combobox',{name:'目标年度'});
 const selectYear=async(trigger,value)=>{
  await trigger.click();
  await page.locator(`.ui-year-panel:popover-open [data-ui-year-value="${value}"]`).click();
 };
 const cost=editor.getByLabel('整改总投入目标',{exact:true}),gain=editor.getByLabel('整改盈亏目标',{exact:true});
 const fill=async(input,value)=>{await input.fill(value);await input.press('Tab')};
 await selectYear(year,2026);
 assert.equal(Number(await cost.inputValue()),3000000);
 assert.equal(Number(await gain.inputValue()),30000000);
 await fill(gain,'');
 await page.reload();
 await selectYear(year,2026);
 assert.equal(await gain.inputValue(),'','清空演示值后不会重新回填');
 await fill(cost,'-1');
 assert.equal(await cost.getAttribute('aria-invalid'),'true');
 await fill(cost,'160000.01');
 await fill(gain,'80000');
 await selectYear(year,2025);
 assert.equal(await cost.inputValue(),'');
 await fill(cost,'0');
 await fill(gain,'-1200.01');
 await page.reload();
 await selectYear(year,2025);
 assert.equal(Number(await cost.inputValue()),0);
 assert.equal(Number(await gain.inputValue()),-1200.01);
 await selectYear(year,2026);
 assert.equal(Number(await cost.inputValue()),160000.01);
 await page.goto(qualityUrl);
 await openBoard();
 for(const [mode,expected] of [['quarter',[4000000,2000000]],['month',[1333333,666667]],['year',[16000001,8000000]]]){
  await section.locator(`[data-qc-cost-mode="${mode}"]`).click();
  await verify(expected);
 }
 for(const [on,off] of [['[data-qc-cost-type]:not([data-qc-cost-type="all"])','[data-qc-cost-type="all"]'],['[data-qc-cost-category]:not([data-qc-cost-category="all"])','[data-qc-cost-category="all"]'],['[data-qc-cost-status="整改有效"]','[data-qc-cost-status=""]'],['[data-qc-cost-metric]','[data-qc-cost-clear]']]){
  await section.locator(on).first().click();
  assert.equal(await target.count(),0);
  assert.equal(await summary.locator('dd').count(),2);
  await section.locator(off).click();
  await verify([16000001,8000000]);
 }
 await selectYear(section.locator('[data-qc-cost-year]').locator('..').locator(':scope>.ui-year-trigger'),2025);
 await verify([0,-120001]);
 await page.setViewportSize({width:390,height:844});
 assert(await summary.locator(':scope > div').evaluateAll(cards=>cards.every(card=>{
  const comparison=card.querySelector('.qc-money-comparison').getBoundingClientRect();
  return card.scrollWidth<=card.clientWidth+1&&comparison.top>=card.querySelector('dd').getBoundingClientRect().bottom;
 })),'窄屏目标和差额放在实际金额下方');
 await page.locator('[data-qc-board-switch]').click();
 await page.locator('[data-qc-board="pqm"]').click();
 await page.locator('#qc-cost-benefit .qc-cost-summary').waitFor();
 assert.equal(await target.count(),0,'链主的授权范围为单链群，不能和中心总目标比较');
}
