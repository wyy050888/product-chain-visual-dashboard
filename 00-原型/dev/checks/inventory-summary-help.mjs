import assert from 'node:assert/strict';
import {setProductCenterRole} from './product-center-role-fixture.mjs';

async function verifyCardBands(tooltip,key){
 const table=tooltip.getByRole('table');
 if(key==='refurb'){
  assert.equal(await table.count(),0,'翻新口径不附带其他指标的判灯表');
  return;
 }
 assert.equal(await table.count(),1,'每个指标只展示自身的判灯表');
 assert.deepEqual(await table.getByRole('columnheader').allInnerTexts(),['周期','绿灯','黄灯','红灯']);
 const rows=table.locator('tbody tr'),expected=key==='turn'
  ?[['月度','0.85','0.3'],['季度','2.5','0.9'],['年度','10','3.6']]:[['全部周期','98%','97.5%']];
 assert.equal(await rows.count(),expected.length);
 for(const [index,[period,green,yellow]] of expected.entries()){
  const cells=(await rows.nth(index).locator('td').allInnerTexts()).map(text=>text.replace(/\s/g,''));
  assert.equal(cells[0],period);assert(cells[1].includes(green)&&cells[2].includes(yellow)&&cells[3].includes(yellow),period+'按本指标设定判灯');
 }
}

export async function verifyInventoryOverviewHelp(page){
 const tooltip=page.locator('#metric-tooltip'),base=page.url();
 const headerHelp=page.locator('#inventory>.sectionhead .titlegroup .metric-help');
 const metrics=[
  ['turn','库存周转率计算规则',['期间销售成本','期间平均库存金额'],['渠道供价','期初我司可售库存','期末我司可售库存']],
  ['refurb','翻新闭环率统计口径',['应交付SKU采购单数','已交付SKU采购单数','计算公式','统计过滤说明'],['考核交付日期','33个自然日','采购单号','审核中']],
  ['delivery','新机交付及时率计算规则',null,['SPU','已交付量','最新良品库存数','人工导入','计划产量']]
 ];
 const read=async([key,title,headings,terms],keyboard=false)=>{
  const trigger=page.locator('#inventory [data-ip-overview-help="'+key+'"]');
  await page.mouse.move(0,0);
  await trigger.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  if(keyboard){await trigger.focus();await trigger.press('Enter')}else await trigger.hover();
  await tooltip.waitFor({state:'visible'});
  assert.equal(await trigger.getAttribute('aria-describedby'),'metric-tooltip');
  assert(await tooltip.getByRole('heading',{name:title,exact:true}).isVisible());
  const items=tooltip.locator('ol > li');
  assert.equal(await items.count(),headings?.length??3,title+'的分项数');
  for(const [i,item] of (await items.all()).entries()){
   const text=(await item.innerText()).replace(/\s/g,'');
   assert(text.startsWith(String(i+1).padStart(2,'0')),title+'的顺序编号');
   const heading=(await item.getByRole('heading').innerText()).replace(/\s/g,'');
   if(headings)assert.equal(heading,headings[i]);
  }
  const full=(await tooltip.innerText()).replace(/\s/g,'');
  for(const term of terms)assert(full.includes(term),title+'应说明'+term);
  await verifyCardBands(tooltip,key);
  assert(await tooltip.evaluate(el=>{
   const box=el.getBoundingClientRect();
   return Math.abs(box.width-Math.min(460,innerWidth-16))<=1&&box.left>=0&&box.right<=innerWidth+1&&box.top>=0&&box.bottom<=innerHeight+1&&el.scrollWidth<=el.clientWidth+1;
  }),title+'浮层和正文应适应可用空间');
  await page.keyboard.press('Escape');await tooltip.waitFor({state:'hidden'});
  return full;
 };
 const director=[];
 assert.equal(await headerHelp.count(),0,'总看板库存管控标题无综合问号');
 for(const metric of metrics)director.push(await read(metric));
 await page.goto(new URL('产品中心.html',base).href);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await setProductCenterRole(page,'owner');
 await page.locator('#department-view[data-department="product"] #inventory').waitFor({state:'visible'});
 assert.equal(await headerHelp.count(),0,'产品中心库存管控标题无综合问号');
 for(const [index,metric] of metrics.entries())assert.equal(await read(metric,true),director[index],'产品中心与总看板显示同一说明');
 await page.setViewportSize({width:390,height:844});await read(metrics[1],true);
 await page.setViewportSize({width:1920,height:1080});
 await page.goto(base);
}
export async function verifyInventoryTurnPeriodHelp(page){
 const root=page.locator('#inventory'),tip=page.locator('#metric-tooltip');
 const trigger=root.locator('[data-ip-overview-help="turn"]');
 assert.equal(await root.locator('.ip-group-heading .metric-help').count(),0);
 for(const [mode,label,viewport] of [
  ['quarter','季度',{width:1024,height:420}],['month','月度',{width:390,height:844}]
 ]){
  await page.setViewportSize(viewport);
  await root.locator('>.sectionhead [data-ip-time-mode="'+mode+'"]').click();
  await trigger.evaluate(el=>el.scrollIntoView({behavior:'instant',block:'center'}));
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  await trigger.focus();await trigger.press('Enter');await tip.waitFor({state:'visible'});
  assert.equal(await tip.locator('.is-current td:first-child').innerText(),label,'周转率阈值行随筛选周期切换');
  assert(await tip.evaluate(el=>{
   const b=el.getBoundingClientRect();
   return b.left>=0&&b.right<=innerWidth+1&&b.top>=0&&b.bottom<=innerHeight+1&&el.scrollWidth<=el.clientWidth+1
    &&Array.from(el.querySelectorAll('td')).every(cell=>cell.scrollWidth<=cell.clientWidth+1);
  }),'窄屏和短屏可在浮层内完整阅读阈值');
  assert.equal(await root.locator('>.sectionhead .titlegroup .metric-help').count(),0,'重绘后标题仍无问号');
  await page.keyboard.press('Escape');assert(await tip.isHidden());
 }
 await page.setViewportSize({width:1920,height:1080});
}
