import assert from 'node:assert/strict';

export async function qualityCorrectionTargets(page){
 const qualityUrl=new URL('品质中心.html',page.url()).href;
 await page.clock.setFixedTime(new Date('2026-12-11T04:00:00Z'));
 await page.goto(qualityUrl);
 const section=page.locator('#qc-cost-benefit'),summary=section.locator('.qc-cost-summary');
 const target=summary.locator('[data-qc-cost-target]'),gap=summary.locator('[data-qc-cost-gap]');
 const openBoard=()=>page.locator('#quality-department .jumpnav').getByRole('link',{name:'品质经营',exact:true}).click();
 // 以样例的分值校验差额，避免使用卡片上已经舍入的万元数。
 const quarterTotals=[174139500,2397073],yearTotals=[343140350,4020108];
 const wan=new Intl.NumberFormat('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
 const display=(cents,signed=false)=>{
  const rounded=Math.sign(cents)*Math.round(Math.abs(cents)/10000)||0;
  return `${signed&&rounded>0?'+':''}${wan.format(rounded/100)} 万元`;
 };
 const verify=async(expected,actual)=>{
  assert.equal(await summary.locator('[data-qc-amount="totalInvestment"] dd.target-missed').count(),Number(actual[0]>expected[0]));
  assert.deepEqual(await target.allTextContents(),expected.map(value=>(value/1e6).toLocaleString('zh-CN',{maximumFractionDigits:2})+' 万元'));
  assert.deepEqual((await summary.locator('dd').allTextContents()).slice(1),actual.map(value=>display(value)));
  assert.deepEqual(await gap.allTextContents(),actual.map((value,i)=>display(value-expected[i],true)));
 };
 await openBoard();
 assert(await section.getByRole('heading',{name:'品质经营中心',exact:true}).isVisible());
 const checkStyle=async()=>{
  assert(await summary.locator(':scope>div').evaluateAll(cards=>cards.length===3&&cards.every(card=>{
   const s=getComputedStyle(card);
   return s.backgroundImage.includes('linear-gradient')&&s.borderTopStyle==='solid'&&
    parseFloat(s.borderTopWidth)>0&&card.scrollWidth<=card.clientWidth+1;
  })),'整改立项、总投入、总盈亏均保留完整卡片');
  const panel=summary.locator('[data-qc-amount="totalInvestment"]');
  assert(await panel.isVisible());
  if(await panel.locator('.qc-summary-gap').count())assert(await panel.locator('.qc-summary-gap').evaluate(node=>
   getComputedStyle(node,'::before').borderLeftStyle==='solid'),'投入差额分隔线');
 };
 await checkStyle();
 await verify([50000000,500000000],quarterTotals);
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
 assert.deepEqual(await summary.locator('[data-qc-count-target]').allTextContents(),['5','3','2']);
 const counts=await summary.locator('.qc-summary-counts :is(dd,.qc-count-split b)').allTextContents();
 const gaps=await summary.locator('[data-qc-count-gap]').allTextContents();
 assert.deepEqual(gaps.map(Number),counts.map((text,i)=>parseInt(text)-[5,3,2][i]));
 await section.locator('[data-qc-cost-mode="quarter"]').click();
 await page.locator('#lt-system-nav').click();
 await page.locator('#lt-system .lt-sidebar').getByRole('link',{name:'品质中心目标',exact:true}).click({timeout:1800});
 const editor=page.locator('#qc-target-page');
 const year=editor.locator('button.ui-year-trigger[aria-label="目标年度"]');
 const selectYear=async(trigger,value)=>{
  await trigger.click();
  await page.locator(`.ui-year-panel:popover-open [data-ui-year-value="${value}"]`).click();
 };
 const cost=editor.getByLabel('整改总投入上限',{exact:true}),gain=editor.getByLabel('整改总盈亏目标',{exact:true});
 const fill=async(input,value)=>{await input.fill(value);await input.press('Tab')};
 await editor.locator('#qc-role-tab').click();
 const exits=editor.locator('.qc-elimination-cycles:has([data-qc-role-goal="wholeEliminated"])');
 const fields=exits.locator('input');
 assert.equal(await exits.count(),1);
 assert.deepEqual(await exits.locator('label>span:first-child').allTextContents(),['Q1','Q2','Q3','Q4','年度']);
 assert.deepEqual(await exits.locator('.pt-sales-unit').allTextContents(),Array(5).fill('家'));
 assert.equal(await editor.locator('#qc-role-target-panel th[scope=rowgroup]').filter({hasText:/^SQE$/}).getAttribute('rowspan'),'5');
 const values=()=>fields.evaluateAll(nodes=>nodes.map(n=>n.value));
 const original=await values();
 await fill(fields.first(),'1.5');
 assert.equal(await fields.first().getAttribute('aria-invalid'),'true');
 const edited=['0','2','3','4','6'];
 for(const [i,n] of edited.entries())await fill(fields.nth(i),n);
 await editor.locator('#qc-violation-tab').click();
 await editor.locator('#qc-role-tab').click();
 assert.deepEqual(await values(),edited);
 for(const [i,n] of original.entries())await fill(fields.nth(i),n);
 assert.deepEqual(await values(),original);
 for(const width of [1920,1366,1280,1000,820,390]){
  await page.setViewportSize({width,height:720});
  assert(await fields.evaluateAll(inputs=>inputs.length===5&&inputs.every((input,i)=>{
   input.focus();
   const box=input.getBoundingClientRect(),unit=input.parentElement.querySelector('.pt-sales-unit').getBoundingClientRect();
   const prev=i&&inputs[i-1].getBoundingClientRect();
   return Math.abs(box.top-inputs[0].getBoundingClientRect().top)<1&&box.width>=50&&
    unit.width>0&&unit.right<=box.right&&unit.width<=parseFloat(getComputedStyle(input).paddingRight)&&(!prev||box.left>=prev.right-1);
  })),'五个淘汰目标横向排列，单位不重叠 '+width);
  const sticky=await editor.evaluate(async host=>{
   const scroller=innerWidth>700?host.closest('#sm-content'):document.scrollingElement;
   const rect=selector=>host.querySelector(selector).getBoundingClientRect();
   const nav=document.querySelector('.head.portal-header').getBoundingClientRect();
   scroller.scrollTo({top:scroller.scrollHeight,behavior:'instant'});
   await new Promise(resolve=>requestAnimationFrame(resolve));
   const bar=rect('.sm-target-head'),heading=rect('#qc-role-target-panel thead th');
   const inset=innerWidth>700?parseFloat(getComputedStyle(scroller).paddingTop):0;
   const fixed=scroller.scrollTop>100&&bar.top>=nav.bottom-1&&bar.top<=nav.bottom+inset+1&&
    (innerWidth<1000||Math.abs(heading.top-bar.bottom)<2);
   const positions=[scroller.scrollTop,nav.bottom,bar.top,bar.bottom,heading.top];
   scroller.scrollTo({top:0,behavior:'instant'});
   return {fixed,positions};
  });
  assert(sticky.fixed,'品质中心目标滚动吸顶 '+width+' '+sticky.positions);
 }
 await page.setViewportSize({width:1920,height:1080});
 await editor.locator('#qc-correction-tab').click();
 await selectYear(year,2026);
 const plans=editor.locator('#qc-initiation-targets');
 const planValues=()=>plans.locator('tbody input').evaluateAll(inputs=>inputs.map(input=>input.value));
 assert.deepEqual(await plans.locator('tbody th').allTextContents(),['品质整改立项（普通）','品质整改立项（专项）']);
 assert.deepEqual(await planValues(),['9','9','9','9','36','6','6','6','6','24']);
 await fill(plans.locator('[data-lt-number="5:3"]'),'11');
 await fill(plans.locator('[data-lt-number="5:annual"]'),'40');
 await fill(plans.locator('[data-lt-number="6:3"]'),'0');
 assert.equal(await editor.locator('#qc-correction-target-panel thead th').last().textContent(),'年度目标');
 assert.equal(await cost.locator('..').locator('.pt-sales-reading').innerText(),'200w');
 assert.equal(await cost.inputValue(),'200');
 assert.equal(await gain.inputValue(),'2000');
 await fill(gain,'');
 await page.reload();
 await selectYear(year,2026);
 assert.deepEqual(await planValues(),['10','10','10','11','40','6','6','6','0','24']);
 assert.equal(await gain.inputValue(),'','清空演示值后不会重新回填');
 await fill(cost,'-1');
 assert.equal(await cost.getAttribute('aria-invalid'),'true');
 await fill(cost,'16.001');
 assert.equal(await cost.getAttribute('aria-invalid'),'true');
 await fill(cost,'16.12');
 await fill(gain,'8');
 assert.equal(await page.evaluate(()=>localStorage.getItem('quality-correction-target-v1:2026:totalInvestment')),'16120000');
 await selectYear(year,2025);
 assert.deepEqual(await planValues(),Array(10).fill(''));
 assert.equal(await cost.inputValue(),'');
 await fill(cost,'0');
 await fill(gain,'-0.12');
 await page.reload();
 await selectYear(year,2025);
 assert.equal(Number(await cost.inputValue()),0);
 assert.equal(Number(await gain.inputValue()),-0.12);
 await selectYear(year,2026);
 assert.equal(Number(await cost.inputValue()),16.12);
 await page.goto(qualityUrl);
 await openBoard();
 for(const [mode,expected] of [['quarter',[4030000,2000000]],['month',[1343333,666667]],['year',[16120000,8000000]]]){
  await section.locator(`[data-qc-cost-mode="${mode}"]`).click();
  const plan={quarter:['11','11','0'],month:['3','3','0'],year:['64','40','24']}[mode];
  assert.deepEqual(await summary.locator('[data-qc-count-target]').allTextContents(),plan);
  await verify(expected,mode==='quarter'?quarterTotals:yearTotals);
 }
 for(const [on,off] of [['[data-qc-cost-type]:not([data-qc-cost-type="all"])','[data-qc-cost-type="all"]'],['[data-qc-cost-category]:not([data-qc-cost-category="all"])','[data-qc-cost-category="all"]'],['[data-qc-cost-status="整改有效"]','[data-qc-cost-status=""]'],['[data-qc-cost-metric]','[data-qc-cost-clear]']]){
  await section.locator(on).first().click();
  await checkStyle();
  assert.equal(await target.count(),0);
  const visiblePlan=false;
  assert.equal(await summary.locator('.qc-summary-counts .qc-summary-foot').count(),visiblePlan?3:0);
  assert.equal(await summary.locator('.qc-summary-amount .qc-summary-foot,.qc-summary-gap').count(),0);
  assert.equal(await summary.locator('dd').count(),3);
  await section.locator(off).click();
  await verify([16120000,8000000],yearTotals);
 }
 await selectYear(section.locator('[data-qc-cost-year]').locator('..').locator(':scope>.ui-year-trigger'),2025);
 await verify([0,-120000],[0,0]);
 await page.setViewportSize({width:390,height:844});
 assert(await summary.locator(':scope > div').evaluateAll(cards=>cards.every(card=>{
  const footer=card.querySelector('.qc-summary-foot')?.getBoundingClientRect();
  return card.scrollWidth<=card.clientWidth+1&&(!footer?card.matches('.qc-summary-counts'):footer.top>=card.querySelector('dd').getBoundingClientRect().bottom);
 })),'窄屏卡片不溢出，目标放在底部');
 await page.locator('[data-qc-board-switch]').click();
 await page.locator('[data-qc-board="pqm"]').click();
 await page.locator('#qc-cost-benefit .qc-cost-summary').waitFor();
 assert.equal(await target.count(),0,'链主的授权范围为单链群，不能和中心总目标比较');
}
