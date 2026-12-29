import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

async function verifyWorkbookExamples(){
 const model=await readFile(new URL('../../src/modules/quality-center/04-correction-model.js',import.meta.url),'utf8');
 const finance=runInNewContext(model+'\nqcCorrectionFinance');
 // 《产品整改收益核算》截图第 4–6 行，工厂分摊不进入 R、W 列公式。
 for(const [price,unitCostBefore,unitCost,share,after,drop,totalOutput,totalInvestment,gain] of [
  [160,80,3,100/3,25,3.90625,32000000,16600000,168437.50],
  [399,156,8,75,25,3.40396562,79800000,32800000,750136.16],
  [699,238,10,30,33,2.23703637,139800000,49600000,-4723806.81]
 ]){
  const row={price,unitCostBefore,unitCost,platformRate:0.02,quantity:200000,started:'2026-01-01',
   closed:'2026-01-31',before:32,trend:[after+3],unreceivedRates:[2,3]};
  for(const factoryShare of [0,share,100]){
   const f=finance({...row,factoryCost:unitCost*factoryShare/100},'2026-01-01','2026-01-31');
   assert(Math.abs(f.factoryShare-factoryShare)<1e-8);
   assert.deepEqual([f.unitInput,f.sales],[unitCost,200000]);
   assert(Math.abs(f.unitGain-gain/f.sales)<1e-7,'单品盈亏按未舍入的总盈亏除以销量计算');
   assert(Math.abs(f.breakEven-drop)<1e-8,'盈亏线直接显示 R 列降幅');
   assert.deepEqual([f.totalOutput,f.totalInvestment,f.gain],[totalOutput,totalInvestment,gain]);
  }
  assert.equal(finance({...row,unitCostBefore:price*0.98},'2026-01-01','2026-01-31').breakEven,null);
  const zero=finance({...row,quantity:0,unitCost:0},'2026-01-01','2026-01-31');
  assert.equal(zero.unitGain,null);
  assert.deepEqual([zero.totalOutput,zero.totalInvestment,zero.gain,zero.factoryShare],[0,0,0,null]);
  for(const missing of [{price:null},{quantity:null},{platformRate:null},{unreceivedRates:[]}]){
   const result=finance({...row,...missing},'2026-01-01','2026-01-31');
   assert.equal(result.gain,null);
   assert.equal(result.unitGain,null);
  }
 }
}
async function verifyAmountFonts(grid){
 const rows=await grid.evaluate(table=>{
  const indexes=['totalInvestment','totalOutput','gain']
   .map(key=>table.querySelector('[data-qc-cost-sort="'+key+'"]').closest('th').cellIndex);
  const size=el=>getComputedStyle(el).fontSize;
  return [...table.tBodies[0].rows].filter(row=>row.cells.length>1).map(row=>{
   const [investment,output,gain]=indexes.map(index=>row.cells[index]);
   return [size(investment),size(output),size(gain.firstElementChild)];
  });
 });
 assert(rows.length>0,'应有带收益的样本可供字号检查');
 for(const [investment,output,gain] of rows)assert.deepEqual([output,gain],[investment,investment],'产出、盈亏与总投入字号一致');
}
export async function qualityCostColumns(page){
 await verifyWorkbookExamples();
 await page.clock.setFixedTime(new Date('2026-12-03T04:00:00Z'));
 await page.reload();
 await page.locator('a[href="#matrix"]').click();
 await page.locator('#matrix [data-time-mode="quarter"]').click();
 const salesChannels=await page.evaluate(()=>dashboardKeyProductsSnapshot().rows.map(p=>[p.spuCode,p.primaryChannel]));
 const channels=new Map(salesChannels);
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
  assert.equal(await section.locator('.qc-cost-list-heading h3').innerText(),`整改收益明细（${total}个）`);
  return [total,effective,ineffective];
 }
 const section=page.locator('#qc-cost-benefit');
 const quarters=['25Q1','25Q2','25Q3','25Q4','26Q1','26Q2','26Q3','26Q4'];
 const months=['25/11','25/12','26/01','26/02','26/03','26/04','26/05','26/06','26/07','26/08','26/09','26/10','26/11'];
 async function verifyTrendAxis(labels,range){
  const charts=section.locator('.qc-cost-chart');
  assert.equal(await charts.count(),2);
  for(const chart of await charts.all()){
   assert.deepEqual(await chart.locator('.qc-trend-x').allTextContents(),labels);
   assert.equal(await chart.locator('.qc-trend-tip strong').last().textContent(),range);
   assert.equal(await chart.locator('.qc-trend-heading small').innerText(),range);
  }
 }
 await verifyTrendAxis(quarters,'26/10/01 — 26/12/03');
 assert.deepEqual(await section.locator('.qc-cost-chart').last().locator('.qc-trend-tip').last().locator('b').allTextContents(),['8 项','5 项','62.5%']);
 assert.deepEqual(await verifyCounts(section),[8,5,3]);
 assert.equal(await section.locator('[data-qc-cost-start-value],#qc-cost-start-panel').count(),0);
 assert.equal(await section.locator('[data-qc-cost-reset]').count(),0);
 const owner=section.locator('[data-qc-cost-owner]');
 assert(await owner.isVisible());
 assert.equal(await owner.getAttribute('type'),'search');
 assert.equal(await owner.getAttribute('list'),null);
 assert.equal(await owner.getAttribute('autocomplete'),'off');
 assert.equal(await section.locator('.qc-cost-list-tools datalist').count(),0);
 await owner.fill('王明洋');
 const owners=section.locator('.qc-cost-table tbody td:nth-last-child(2)');
 assert(await owners.count()&&(await owners.allInnerTexts()).every(name=>name==='王明洋'));
 await owner.fill('');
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
 assert.match(await sourceTip.innerText(),/产品规划[\s\S]*运营罗盘/);
 const closureChart=section.locator('.qc-cost-chart').last();
 assert.deepEqual(await closureChart.locator('.qc-trend-legend > *').allTextContents(),['整改完成','整改闭环','整改闭环率']);
 assert.equal(await closureChart.locator('.qc-trend-unit span').innerText(),'闭环率');
 assert.equal(await closureChart.locator('.qc-trend-legend > span').getAttribute('title'),'整改闭环率 = 整改闭环数 ÷ 整改完成数 × 100%');
 for(const [label,count] of [['整改完成',8],['整改闭环',5]]){
  const metric=closureChart.getByRole('button',{name:'查看'+label+'明细',exact:true});
  await metric.click();
  assert.equal(await section.locator('.qc-cost-list-heading h3').innerText(),label+'明细（'+count+'个）');
  assert.equal(await section.locator('.qc-cost-product').count(),count);
  await metric.click();
 }
 const closureHelp=section.getByRole('button',{name:'查看整改完成与闭环数据来源'});
 await closureHelp.focus();
 assert.equal(await sourceTip.locator('.ip-overview-rule-summary').textContent(),'按整改完成日期统计《产品整改收益核算 （PQM&PQE）》中的项目，其中整改有效的计入闭环数。');
 const ledger=sourceTip.getByRole('link',{name:'《产品整改收益核算 （PQM&PQE）》'});
 assert.equal(await ledger.getAttribute('href'),'https://alidocs.dingtalk.com/i/nodes/Amq4vjg890Z9O2g5ID5MznbDJ3kdP0wQ');
 await ledger.hover();
 await ledger.click({trial:true});
 await page.keyboard.press('Escape');
 await sourceTip.waitFor({state:'hidden'});
 const grid=page.locator('#qc-cost-details table'),host=grid.locator('..');
 const firstProduct=grid.locator('tbody .qc-cost-product-name').first();
 assert.equal(await firstProduct.innerText(),'康佳破壁豆浆机0801S');
 const firstChannel=channels.get('KJ-CF-PBJ-0801S');
 assert(firstChannel,'产品管理中应有同一 SPU 的主销渠道');
 assert.deepEqual(await grid.locator('tbody tr').first().locator('.qc-cost-product-name + .rp-platform-mark').evaluateAll(marks=>marks.map(mark=>mark.alt)),[firstChannel]);
 assert.equal(await grid.locator('.project-channel-logos').count(),0,'不展示项目渠道');
 const columns=await grid.locator('thead th').allTextContents();
 const gainIndex=columns.indexOf('总盈亏');
 assert.deepEqual(columns,['产品名称','整改投入日期','改前已收退','改后已收退','浮动','盈亏线','单量','单品投入','总投入','总产出','单品盈亏','总盈亏','工厂承担比例','品质问题根因','整改方案简述','品质','操作']);
 assert(await grid.locator('tbody tr').evaluateAll(rows=>rows.every(row=>row.cells.length===17&&row.cells[15].textContent!=='—'&&row.cells[16].textContent==='查看')));
 const formulas={
  盈亏线:'改善新增单件成本 ÷［售价 ×（1 − 平台费率）− 原始单件成本］',
  单品投入:'改善新增单件成本',
  总投入:'单量 ×（原始单件成本 + 改善新增单件成本）',
  总产出:'单量 × 产品售价',
  单品盈亏:'总盈亏 ÷ 销量',
  总盈亏:'（总产出 − 总投入）×（改前已收退率 − 盈亏线 − 改后已收退率）'
 };
 const rules=Object.keys(formulas);
 const formulaTip=page.locator('#metric-tooltip:not(.metric-rule-card)');
 const helps=grid.locator('thead .metric-help');
 assert.equal(await helps.count(),rules.length);
 for(const [index,label] of rules.entries()){
  const help=helps.nth(index);
  assert.equal(await help.getAttribute('aria-label'),'查看'+label+'指标口径');
  await page.mouse.move(0,0);
  await help.evaluate(el=>{
   el.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
   return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
  await help.hover();
  await formulaTip.waitFor();
  assert.equal(await formulaTip.textContent(),label+' = '+formulas[label]);
  assert.equal(await formulaTip.locator('h4,ol,li,.ip-overview-rule-summary').count(),0);
  assert(await formulaTip.evaluate(el=>el.scrollWidth<=el.clientWidth&&el.scrollHeight<=el.clientHeight));
  await page.keyboard.press('Escape');
  await formulaTip.waitFor({state:'hidden'});
 }
 await host.evaluate(el=>{el.scrollLeft=0});
 const amount=text=>parseFloat(text.replaceAll(',',''));
 assert.equal(await grid.locator('tbody tr').first().locator('td').nth(columns.indexOf('总投入')).innerText(),'128,800.00 元');
 assert.equal(await grid.locator('tbody tr').first().locator('td').nth(columns.indexOf('单品投入')).innerText(),'0.00 元');
 const cards=section.locator('.qc-cost-summary');
 assert.deepEqual(await cards.locator('dt').allTextContents(),['整改立项','整改总产出','整改总盈亏']);
 const currentFigures=()=>grid.locator('tbody tr').evaluateAll((rows,columns)=>rows.map(row=>{
  const cells=Object.fromEntries(columns.map((key,i)=>[key,row.cells[i].textContent]));
  return {...cells,mark:row.querySelector('.qc-gain-mark')?.textContent,
   tone:row.cells[columns.indexOf('总盈亏')].firstElementChild.className};
 }),columns);
 const verifyCards=async rows=>{
  let totalOutput=0,profit=0;
  const cents=v=>Math.round(amount(v)*100);
  for(const r of rows){
   const n=amount(r.单量),input=cents(r.总投入),output=cents(r.总产出),gain=cents(r.总盈亏);
   totalOutput+=output;profit+=gain;
   assert.equal(Math.round((amount(r.改后已收退)-amount(r.改前已收退))*100),cents(r.浮动));
   for(const unit of [r.单品投入,r.单品盈亏])assert.match(unit,/^-?[\d,]+\.\d{2} 元$/);
   assert(Math.abs(cents(r.单品盈亏)*n-gain)<=(n+1)/2,'单品盈亏与总盈亏各自保留两位小数');
   assert.match(r.盈亏线,/^-?\d+\.\d{2}%$/);
   const rate=(amount(r.改前已收退)-amount(r.盈亏线)-amount(r.改后已收退))/100;
   assert(Math.abs(gain-(output-input)*rate)<=Math.abs(output-input)*0.00005+0.5,'允许盈亏线显示时四舍五入');
   assert.equal(r.mark,gain>0?'✓':gain<0?'×':undefined);
   assert.equal(r.tone,gain>0?'green':gain<0?'red':'muted');
  }
  const totals=await cards.locator('dd').allTextContents();
  const split=(await cards.locator('.qc-count-split b').allTextContents()).map(amount);
  assert.equal(amount(totals[0]),split[0]+split[1]);
  if(await cards.locator('dt').first().textContent()==='整改立项'){
   const tip=await section.locator('.qc-cost-chart').first().locator('.qc-trend-point').last().getAttribute('aria-label');
   assert(tip.includes('实际立项 '+amount(totals[0])+' 项'));
  }else{
   assert.equal(amount(totals[0]),rows.length);
   assert.deepEqual(split,['普通整改','专项整改'].map(kind=>rows.filter(row=>row.产品名称.includes(kind)).length));
  }
  const wan=value=>(value/1e6).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})+' 万元';
  assert.deepEqual(totals.slice(1),[totalOutput,profit].map(wan));
 };
 const figures=await currentFigures();
 assert.equal(figures[0].单量,'2,300');
 assert.equal(figures[0].盈亏线,'0.00%');
 assert.equal(figures[0].总产出,'273,700.00 元');
 assert.equal(amount(figures[0].总盈亏),579.60);
 assert.equal(figures[0].工厂承担比例,'—');
 assert(figures.some(r=>r.总投入==='255,900.00 元'&&r.工厂承担比例==='100.00%'));
 assert(figures.some(r=>r.盈亏线==='5.86%'&&amount(r.改前已收退)<5.86),'降幅超过改前已收退率时仍展示 R 列数值');
 await verifyCards(figures);
 await section.locator('[data-qc-cost-status="整改无效"]').click();
 assert.deepEqual((await currentFigures()).map(r=>r.总盈亏),figures.filter(r=>amount(r.总盈亏)<=0).map(r=>r.总盈亏));
 await verifyCards(await currentFigures());
 await section.locator('[data-qc-cost-status=""]').click();
 const gainSort=grid.locator('[data-qc-cost-sort="gain"]');
 for(const [direction,sign] of [['asc',1],['desc',-1]]){
  await gainSort.click();
  assert.equal(await gainSort.getAttribute('data-direction'),direction);
  const values=(await currentFigures()).map(row=>amount(row.总盈亏));
  assert.deepEqual(values,[...values].sort((a,b)=>sign*(a-b)),'按总盈亏排序');
 }
 await grid.locator('[data-qc-cost-sort="investedAt"]').click();
 const period=section.locator('.qc-cost-time');
 await period.getByRole('button',{name:'年',exact:true}).click();
 await verifyTrendAxis(['2025年','2026年'],'26/01/01 — 26/12/03');
 await period.getByRole('button',{name:'月',exact:true}).click();
 await period.locator('[data-qc-cost-value]').selectOption('10');
 await verifyTrendAxis(months.slice(0,12),'26/10/01 — 26/10/31');
 await period.locator('[data-qc-cost-value]').selectOption('11');
 await verifyTrendAxis(months.slice(1),'26/11/01 — 26/11/30');
 const later=grid.getByRole('row').filter({hasText:'创维循环扇机械款Q517'});
 assert.equal(await later.locator(`td:nth-child(${gainIndex+1})`).textContent(),'-872.02 元×','11 月只核算续批 450 件，工厂分摊不影响总盈亏');
 const vacuum=grid.getByRole('row').filter({hasText:'康佳无线吸尘器基础款1911JC'});
 assert(amount(await vacuum.locator(`td:nth-child(${gainIndex+1})`).innerText())<0,'跨月结论对应的首批成本一并计入闭环月');
 await period.getByRole('button',{name:'季',exact:true}).click();
 await verifyTrendAxis(quarters,'26/10/01 — 26/12/03');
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
   const marks=[...name.parentElement.querySelectorAll('.rp-platform-mark')];
   return marks.length<=1&&marks.every(mark=>{
    const r=mark.getBoundingClientRect();
    return r.height===16&&r.left>=cell.left&&r.right<=cell.right&&nameBoxes.every(box=>
     r.left>=box.right||r.right<=box.left||r.top>=box.bottom||r.bottom<=box.top);
   });
  }));
  assert(layouts.length>0&&layouts.every(Boolean),'主销渠道图标最多一个，统一为 16px 高，与产品名分开且留在同一列');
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
