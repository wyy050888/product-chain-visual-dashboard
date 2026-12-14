import {modelClock} from './model-clock.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
export async function projectRiskEvents(page){
 // 日期边界样例固定在10月10日。
 await page.clock.setFixedTime(new Date('2026-10-10T04:00:00Z'));await page.reload({waitUntil:'domcontentloaded',timeout:30000});
 const ctx=vm.createContext({...modelClock(),window:{},qcOnPqeBoard:()=>false});
 vm.runInContext(fs.readFileSync(new URL('../../src/data/filter-catalog.js',import.meta.url),'utf8'),ctx);
 for(const file of ['01-model','02-overview','10-risk-events-model'])vm.runInContext(fs.readFileSync(new URL('../../src/modules/project-panorama/'+file+'.js',import.meta.url),'utf8'),ctx);
 const rows=[{id:1,ledger:[{id:'a',light:'红灯',recordedAt:'2026-10-01',closedAt:'2026-10-10'},{id:'a',light:'红灯',recordedAt:'2026-10-01'},{id:'b',light:'黄灯',recordedAt:'2026-09-30',closedAt:'2026-10-01'},{id:'c',light:'红灯',deadline:'2026-10-05'},{id:'d',light:'绿灯',recordedAt:'2026-10-01'}]}];
 const facts=ctx.ppRiskEvents(rows,{start:'2026-10-01',end:'2026-10-10'});
 assert.equal(facts.filter(e=>e.kind==='new').length,1);assert.equal(facts.filter(e=>e.kind==='closed').length,2);
 const day={start:'2026-10-01',end:'2026-10-01'},shared={id:'shared',department:['产品中心','采购部'],light:'红灯',recordedAt:day.start,closedAt:day.end};
 const grouped=[{id:1,type:'自研开发',ledger:[shared,{...shared}]}];
 for(const department of ['全部','产品中心','采购部','研发中心']){
  const result=ctx.ppEventGroups(grouped,day,'type',department)[0],count=department==='研发中心'?0:1;
  assert.equal(result.new.length,count);assert.equal(result.closed.length,count);
 }
 const calendar=vm.createContext({...modelClock(),nspFilters:{}});
 for(const file of ['new-products/02-launch-picker','ui-controls/06-natural-period-model'])vm.runInContext(fs.readFileSync(new URL('../../src/modules/'+file+'.js',import.meta.url),'utf8'),calendar);
 assert.equal(calendar.uiPeriodValidDate('2024-02-29'),true);assert.equal(calendar.uiPeriodValidDate('2025-02-29'),false);
 assert.equal(calendar.uiNaturalPeriodRange({mode:'month',year:2024,value:2}).end,'2024-02-29');
 assert.equal(calendar.uiNaturalPeriodRange({mode:'quarter',year:2024,value:1}).end,'2024-03-31');
 assert.equal(calendar.uiNaturalPeriodRange({mode:'year',year:2026,value:1},'2026-10-10').end,'2026-10-10');
 assert.equal(calendar.uiNaturalPeriodRange({mode:'year',year:2027,value:1},'2026-10-10'),null);
 assert.equal(calendar.uiNaturalPeriodRange({mode:'day',start:'2026-10-10',end:'2026-10-01'}),null);
 assert.match(calendar.uiPeriodMonthMarkup(2024,2,{start:null,end:null},null),/data-natural-day="2024-02-29"/);
 assert.doesNotMatch(calendar.uiPeriodMonthMarkup(2025,2,{start:null,end:null},null),/data-natural-day="2025-02-29"/);
 await page.locator('a[href="#projects"]').click();
 const eventChart=page.locator('#pp-overview .pp-events'),dateButton=eventChart.locator('[data-pp-event-period]'),picker=page.locator('#pp-event-date-popover');
 const departmentOptions=eventChart.locator('.pp-card-head .pp-dept-options button[data-pp-event-department]');
 assert.deepEqual(await departmentOptions.allTextContents(),['全部','产品中心','品质中心','研发中心','采购部']);
 assert.equal(await eventChart.locator('.pp-card-tools [data-pp-event-period]').count(),1,'日期位于分组切换栏');
 assert.equal(await departmentOptions.filter({hasText:'全部'}).getAttribute('aria-pressed'),'true');
 const snap=()=>page.evaluate(()=>projectRiskEventsAudit());
 assert.deepEqual(await page.locator('#pp-overview>.pp-card h3').allTextContents(),['进行中项目分布','红黄灯项目数（按卡点部门）','未关闭风险数','新增与闭环风险']);
 const blockerDepartment=name=>page.locator('[data-pp-blocker-department="'+name+'"]');
 const productCenter=blockerDepartment('产品中心'),qualityCenter=blockerDepartment('品质中心');
 assert.equal(await productCenter.getAttribute('aria-pressed'),'true','卡点项目表默认选中产品中心');
 await qualityCenter.click();
 assert.equal(await qualityCenter.getAttribute('aria-pressed'),'true');
 await page.locator('[data-pp-reset]').click();
 assert.equal(await productCenter.getAttribute('aria-pressed'),'true','重置后恢复产品中心');
 assert.deepEqual(await eventChart.locator('thead th').allTextContents(),['项目类型','新增','闭环']);
 assert.equal(await eventChart.locator('.pp-track').count(),0);
 const verifyCounts=async(start,end,department,dimension)=>{
  const result=await snap();assert.deepEqual(result.range,{start,end});assert.equal(result.state.department,department);
  const items=await eventChart.locator('[data-pp-event-group]').evaluateAll(nodes=>nodes.map(n=>({key:n.dataset.ppEventGroup,new:n.querySelector('[data-pp-event-count=new]').textContent,closed:n.querySelector('[data-pp-event-count=closed]').textContent})));
  const byLight=events=>['红灯','黄灯'].map(light=>events.filter(({risk})=>risk.light===light).length).join(' / ');
  assert.deepEqual(items,result.groups.map(group=>({key:group.key,new:byLight(group.new),closed:byLight(group.closed)})));
  for(const group of result.groups)for(const [kind,field] of [['new','recordedAt'],['closed','closedAt']])for(const {project,risk} of group[kind]){
   assert.equal(project[dimension],group.key);
   const date=risk[field].slice(0,10);assert(date>=start&&date<=end);
   assert(department==='全部'||[risk.department].flat().includes(department));
  }
  return result.groups.reduce((sum,group)=>sum+group.new.length+group.closed.length,0);
 };
 assert.equal(await dateButton.innerText(),'10/10');
 await verifyCounts('2026-10-10','2026-10-10','全部','type');
 const usesRiskColors=await eventChart.locator('[data-pp-event-count]').evaluateAll(cells=>{
  const expected=['red','orange'].map(tone=>getComputedStyle(document.querySelector('#pp-overview .pp-departments .pp-risk-counts button.'+tone)).color);
  const separatorColor=getComputedStyle(document.querySelector('#pp-overview .pp-departments .pp-risk-counts>span')).color;
  return cells.every(cell=>{
   const [red,separator,yellow]=cell.children;
   return getComputedStyle(red).color===expected[0]&&getComputedStyle(yellow).color===expected[1]&&getComputedStyle(separator).color===separatorColor;
  });
 });
 assert(usesRiskColors,'新增和闭环的红黄灯数字沿用未关闭风险数的颜色');
 const otherNodes=page.locator('.pp-distribution,.pp-blocker-departments,.pp-departments,#pp-table-scroll');
 await otherNodes.evaluateAll(nodes=>nodes.forEach(node=>node.eventProbe=true));
 await dateButton.click();assert.equal(await picker.locator('.risk-calendar-month').count(),2);
 assert(await picker.locator('[data-range-date="2026-10-11"]').first().isDisabled());
 await picker.locator('[data-range-date="2026-10-01"]:not(:disabled)').click();
 await verifyCounts('2026-10-10','2026-10-10','全部','type');
 await picker.locator('[data-range-date="2026-10-05"]:not(:disabled)').click();
 assert.match(await dateButton.getAttribute('title'),/^(2026-10-01|26\/10\/01) 至 (2026-10-05|26\/10\/05)$/);
 assert(await verifyCounts('2026-10-01','2026-10-05','全部','type')>0);
 const counts=eventChart.locator('[data-pp-event-count] :is(.red,.orange)');
 assert(await counts.evaluateAll(nodes=>nodes.every(node=>node.tagName==='SPAN'&&node.tabIndex===-1)),'风险数字仅作展示');
 await counts.filter({hasText:/^[1-9]\d*$/}).first().click();
 assert(await page.locator('#overlay').isHidden(),'点击风险数字不打开抽屉');
 const quality=eventChart.locator('button[data-pp-event-department="品质中心"]');
 await quality.press('Enter');
 assert.equal(await quality.getAttribute('aria-pressed'),'true');
 assert(await quality.evaluate(button=>button===document.activeElement),'切换部门后保留键盘焦点');
 await verifyCounts('2026-10-01','2026-10-05','品质中心','type');
 assert(await otherNodes.evaluateAll(nodes=>nodes.every(node=>node.eventProbe)),'日期和责任部门只更新风险事件表');
 await eventChart.locator('[data-pp-event-dimension=category]').click();
 assert.equal(await page.locator('#pp-overview .pp-tabs [aria-pressed="true"]').count(),4);
 for(const attribute of ['data-pp-distribution','data-pp-blocker-dimension','data-pp-dept-dimension','data-pp-event-dimension'])assert.equal(await page.locator('['+attribute+'=category]').getAttribute('aria-pressed'),'true');
 assert.deepEqual(await eventChart.locator('thead th').allTextContents(),['链群','新增','闭环']);
 await verifyCounts('2026-10-01','2026-10-05','品质中心','category');
 await page.locator('[data-pp-category-tab="清洁"]').click();
 assert((await snap()).rows.every(project=>project.category==='清洁'));
 await page.locator('[data-pp-category-tab="all"]').click();
 await dateButton.click();await picker.locator('[data-range-preset="7"]').click();
 await verifyCounts('2026-10-04','2026-10-10','品质中心','category');
 for(const width of [1920,1440,1280,1024,390,320]){
  await page.setViewportSize({width,height:1080});
  const cards=await page.locator('#pp-overview>.pp-card').evaluateAll(es=>es.map(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,overflow:el.scrollWidth-el.clientWidth}}));
  assert.equal(cards.length,4);assert(cards.every(card=>card.overflow<=1&&card.right<=width+1),'概览不溢出 '+width);
  const [first,blockers,risk,events]=cards;
  if(width>760)assert(Math.abs(first.width-blockers.width)<1&&Math.abs(first.top-blockers.top)<1&&Math.abs(risk.top-events.top)<1&&risk.top>=blockers.bottom,'两组图表各占一行，左右等宽');
  else assert(blockers.top>=first.bottom&&risk.top>=blockers.bottom&&events.top>=risk.bottom,'窄屏四个面板依次纵向展示');
  const departmentLayout=await page.locator('.pp-blocker-departments .pp-dept-options').evaluate(options=>{
   const buttons=[...options.children].map(button=>button.getBoundingClientRect());
   const title=options.previousElementSibling.getBoundingClientRect(),row=options.getBoundingClientRect();
   return {oneRow:buttons.every(button=>Math.abs(button.top-buttons[0].top)<1),
    besideTitle:title.top<row.bottom&&row.top<title.bottom,allVisible:options.scrollWidth<=options.clientWidth+1};
  });
  assert(departmentLayout.oneRow,'卡点部门筛选保持单行 '+width);
  if(width>=1280)assert(departmentLayout.allVisible,'部门筛选完整展示 '+width);
  if(width>=1920)assert(departmentLayout.besideTitle,'宽屏部门筛选与标题同排 '+width);
  const tables=page.locator('#pp-overview :is(.pp-blocker-table-wrap,.pp-event-table-wrap)');
  assert(await tables.evaluateAll(wraps=>wraps.every(wrap=>{
   const table=wrap.querySelector('table');
   const headings=[...table.tHead.rows[0].cells],cells=[...table.tBodies[0].rows[0].cells];
   const headStyle=getComputedStyle(headings[1]),bodyStyle=getComputedStyle(cells[1]);
   return wrap.scrollWidth<=wrap.clientWidth+1&&getComputedStyle(wrap).borderTopWidth==='0px'&&
    headStyle.backgroundColor==='rgba(0, 0, 0, 0)'&&bodyStyle.borderBottomColor==='rgb(232, 238, 247)'&&
    getComputedStyle(cells[0]).textAlign==='left'&&[...headings.slice(1),...cells.slice(1)].every(cell=>getComputedStyle(cell).textAlign==='center');
  })),'两张表透底、用细横线分行，数值居中且各列完整显示 '+width);
  assert(await dateButton.locator(':scope>span').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'所选范围完整显示 '+width);
  assert(await eventChart.evaluate(chart=>{
   const date=chart.querySelector('.pp-card-tools [data-pp-event-period]').getBoundingClientRect();
   const tabs=chart.querySelector('.pp-card-tools .pp-tabs').getBoundingClientRect();
   const option=chart.querySelector('.pp-dept-options button');
   const reference=document.querySelector('.pp-departments .pp-dept-options button');
   const style=getComputedStyle(option),leftStyle=getComputedStyle(reference);
   return date.left>=tabs.right&&date.top<tabs.bottom&&
    ['height','paddingLeft','paddingRight','borderTopLeftRadius','fontSize'].every(key=>style[key]===leftStyle[key]);
  }),'日期在维度页签右侧，部门按钮沿用左侧样式 '+width);
  const charts=await page.locator('#pp-overview .pp-chart-body').evaluateAll(nodes=>nodes.map(body=>{
   const label=[...body.querySelectorAll('.pp-bar-label')].find(el=>el.textContent==='个护&健康');
   const text=document.createRange();text.selectNodeContents(label);
   return {height:body.getBoundingClientRect().height,lines:text.getClientRects().length,fits:text.getBoundingClientRect().right<=label.nextElementSibling.getBoundingClientRect().left};
  }));
  assert(charts.every(chart=>chart.height===192&&chart.lines===1&&chart.fits),'链群标签单行展示，图表按四行收口 '+width);
 }
 await page.setViewportSize({width:1920,height:1080});
 const gap=await page.locator('#pp-layout').evaluate(layout=>layout.querySelector('.pp-main-table').getBoundingClientRect().top-layout.querySelector('#pp-overview').getBoundingClientRect().bottom);
 assert(gap>=0&&gap<=28,'概览和项目明细之间留白紧凑');
 await dateButton.click();await picker.locator('[data-range-preset=today]').click();
 await verifyCounts('2026-10-10','2026-10-10','品质中心','category');
 console.log('通过：风险新增与闭环日期、部门归属与去重、图表分组联动、日期独立和六档宽度。');
}
