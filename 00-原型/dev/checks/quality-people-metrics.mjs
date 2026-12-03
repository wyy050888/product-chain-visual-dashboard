import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const pqmStages=['标准制定','审厂','功能手板评审','T0阶段评审','T1阶段评审','安规认证','封样评审','首单复盘'];
const labStages=['自研-功能手板','自选-功能手板','自研-T0','自研-T1','自研-封样','自选-封样','竞品'];

function verifyRiskOwners(){
 const ctx=vm.createContext({window:{},qcIncludesChain:(_,chain)=>chain==='清洁',ppDate:date=>date,
  ppRiskLights:['红灯','黄灯'],qcPqmTaskNames:[],pcProjectRiskMetrics:[],qcPqmDevelopmentTypes:['自研开发','自选开发','产品迭代']});
 for(const file of ['project-panorama/10-risk-events-model.js','quality-center/02-metric-definitions.js','quality-center/02-pqm-metrics.js','quality-center/02-sqe-records.js','quality-center/02-pqe-data.js','quality-center/02-pqe-metrics.js'])
  vm.runInContext(fs.readFileSync(new URL('../../src/modules/'+file,import.meta.url),'utf8'),ctx);
 const start='2026-11-01',end='2026-11-30';
 const types=['自研开发','自选开发','产品迭代','品质整改','研发创新','自选开发','产品迭代'];
 const rows=types.map((type,id)=>{
  const light=type==='品质整改'?'黄灯':'红灯';
  return {id,type,light,quality:id===5?null:'甲',manager:'乙',category:id===6?'环境':'清洁',
   started:start,lightFrom:start,ledger:[{light,recordedAt:start,closedAt:end}]};
 });
 for(const [name,expected] of [['甲',[3,0]],['乙',[0,1]]]){
  const results=ctx.qcPqmRiskValues({name},rows,[start,end]);
  for(const {lights} of results)assert.deepEqual([...lights],expected);
 }
 const account={cycle:'新品',category:'清洁',pqmPqe:'甲',verifiedAt:start,income:1200,cost:900,netIncome:240};
 const accounts=[account,{...account,verifiedAt:end,income:0,cost:500,netIncome:-500},
  ...[{cycle:'老品'},{pqmPqe:'乙'},{category:'环境'},{verifiedAt:null},{verifiedAt:'2026-12-01'}].map(change=>({...account,...change}))];
 assert.deepEqual(Array.from(ctx.qcAccountValues({name:'甲'},accounts,[start,end],'新品'),v=>v.amount),[1200,1400,-260]);
 const file={id:'A',filename:'明驰 2026-11-30 周复盘会议纪要.docx',uploadedAt:'2026-12-01'};
 const minutes=ctx.qcPqeMinutes([file,{...file,id:'B'},...['明驰 2026-11-31','未知 2026-11-30','明驰 2026-12-01']
  .map(prefix=>({...file,filename:prefix+' 周复盘会议纪要.docx'}))],[start,'2026-11-30']);
 assert.deepEqual(Array.from(minutes,m=>m.id),['B','A'],'同厂同日多份分别计数，按会议日期归期');
}

async function verifyRiskTips(panel,month,end){
 const dates=`26/${month}/01-26/${month}/${end}`;
 for(const [label,text] of [
  ['项目红/黄灯数',`统计截至 ${month}/${end} 23:59:59 仍在进行的红灯项目数。黄灯、绿灯项目同理。`],
  ['新增红/黄灯风险数',`统计 ${dates} 新增的红灯/黄灯风险数`],
  ['闭环红/黄灯风险数',`统计 ${dates} 闭环的红灯/黄灯风险数`]
 ]){
  const icon=panel.getByRole('button',{name:label+'说明',exact:true});
  await icon.evaluate(async el=>{
   el.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
   await new Promise(requestAnimationFrame);
  });
  await icon.hover();
  const tip=panel.page().locator('#metric-tooltip');
  await tip.waitFor({state:'visible'});
  assert.equal(await tip.innerText(),text);
  assert.equal(await tip.evaluate(node=>node.classList.contains('metric-rule-card')),false);
  await icon.press('Escape');
 }
}

async function metricValues(panel,name,chain){
 let row=panel.locator('.qc-metrics-table tbody tr').filter({has:panel.page().getByRole('rowheader',{name,exact:true})});
 if(chain)row=row.filter({has:panel.page().getByRole('cell',{name:chain,exact:true})});
 return (await row.locator('td:not(.qc-fixed-chain)').allTextContents()).map(value=>value.trim());
}

async function verifySupplierCards(cards){
 const layout=await cards.evaluateAll(nodes=>{
  const card=nodes[0],label=card.querySelector('label'),text=label.querySelector('span'),original=text.textContent;
  try{
   text.textContent='核对各批次退货原因，补充复测结果和完成时间。'.repeat(12);
   const inputRect=label.querySelector('input').getBoundingClientRect(),textRect=text.getBoundingClientRect();
   const lines=document.createRange();
   lines.selectNodeContents(text);
   const rects=nodes.map(node=>node.getBoundingClientRect());
   return {
    wrapped:lines.getClientRects().length>2,
    alignedToFirstLine:Math.abs(inputRect.top+inputRect.height/2-textRect.top-parseFloat(getComputedStyle(text).lineHeight)/2)<1,
    contained:text.scrollHeight<=text.clientHeight+1 && textRect.bottom<=rects[0].bottom,
    rows:rects.map(r=>[r.left,r.top,r.right,r.bottom]),
    metadataAtRight:nodes.every(node=>{
     const title=node.querySelector('h4').getBoundingClientRect(),meta=node.querySelector('.qc-pqe-task-source').getBoundingClientRect();
     return meta.left>=title.right-1 && meta.bottom>title.top && meta.top<title.bottom;
    })
   };
  }finally{text.textContent=original}
 });
 assert(layout.wrapped && layout.contained,'长待办按可用宽度完整换行');
 assert(layout.alignedToFirstLine,'复选框与待办第一行文字垂直居中');
 assert(layout.metadataAtRight,'供应商名与右侧日期、上传人在卡片顶部同排显示');
 const [first,,,fourth]=layout.rows;
 assert(fourth[1]>=first[3],'桌面六家供应商分两排');
 for(const [i,rect] of layout.rows.entries()){
  const row=layout.rows[i-i%3];
  assert.equal(rect[1],row[1]);assert.equal(rect[3],row[3],'同排卡片等高');
  assert.equal(rect[0],layout.rows[i%3][0]);
  if(i%3)assert(rect[0]>=layout.rows[i-1][2]);
 }
}

async function verifyTaskGroups(panel,labels,count){
 const table=panel.locator('.qc-metrics-table');
 assert.equal(await table.locator('thead th[scope="col"]:not(.qc-fixed-person,.qc-fixed-chain)').count(),count);
 const groups=(await table.locator('thead tr:nth-child(2) th').allTextContents()).map(text=>text.trim());
 assert.deepEqual(groups.slice(0,labels.length),labels);
 const cells=(await table.locator('thead tr:last-child th').allTextContents()).map(text=>text.replace(/\s/g,''));
 const wrapped=await table.locator('thead tr:last-child th').evaluateAll(heads=>heads.filter(head=>{
  const range=document.createRange();
  range.selectNodeContents(head.firstChild);
  return range.getClientRects().length!==1||head.scrollWidth>head.clientWidth+1;
 }).map(head=>head.textContent.trim()));
 assert.deepEqual(wrapped,[],'子指标列名应完整显示在一行');
 for(let index=0;index<labels.length;index++){
  assert.deepEqual(cells.slice(index*2,index*2+2),['总任务/已完成','按时完成率'],labels[index]);
 }
}

async function verifyHeaderLayout(panel,role){
 const layout=await panel.locator('.qc-metrics-table').evaluate(table=>{
  const rows=[...table.tHead.rows];
  const misaligned=[...rows[0].cells].filter(cell=>!['left','start'].includes(getComputedStyle(cell).textAlign));
  const summary=table.tBodies[0].rows[0];
  return {
   misaligned:misaligned.map(cell=>cell.textContent.trim()),
   heights:rows.map(row=>row.getBoundingClientRect().height),
   summaryHeight:summary.getBoundingClientRect().height,
   valuesCentered:[...summary.querySelectorAll('td:not(.qc-fixed-chain)')].every(cell=>getComputedStyle(cell).textAlign==='center')
  };
 });
 assert.deepEqual(layout.misaligned,[],role+' 首行所有列名与分组标题应左对齐');
 for(const [index,height] of layout.heights.entries()){
  assert(Math.abs(height-38)<1,`${role} 第 ${index+1} 层表头高 ${height}px，预期 38px`);
 }
 assert(Math.abs(layout.summaryHeight-50)<1&&layout.valuesCentered,role+' 汇总行高应为 50px，指标值应居中');
}

async function verifyHeaderDividers(panel){
 const missing=await panel.locator('.qc-metrics-scroll').evaluate(scroll=>{
  const head=scroll.querySelector('thead'),cells=[...head.querySelectorAll('th:not(.qc-fixed-person,.qc-fixed-chain)')];
  const issues=[],original=scroll.scrollLeft;
  for(const offset of [0,scroll.scrollWidth-scroll.clientWidth]){
   scroll.scrollLeft=offset;
   for(const merged of cells.filter(cell=>cell.rowSpan>1||cell.scope==='colgroup')){
    const left=merged.getBoundingClientRect().left;
    // 同一分组起点的所有表头层级应共用一条连续的竖线。
    for(const cell of cells.filter(cell=>Math.abs(cell.getBoundingClientRect().left-left)<0.5)){
     const style=getComputedStyle(cell);
     if(style.borderInlineStartStyle!=='solid'||style.borderInlineStartWidth!=='1px')issues.push(cell.textContent.trim());
    }
   }
  }
  scroll.scrollLeft=original;
  return issues;
 });
 assert.deepEqual(missing,[],'合并表头的分界线应贯穿各层');
}

async function verifyLabHeadingInset(panel){
 const page=panel.page(),scroll=panel.locator('.qc-metrics-scroll');
 const title=panel.locator('.qc-metric-section-label').filter({hasText:'样机测试'});
 const handle=panel.locator('thead .qc-fixed-chain [data-ui-column-handle]');
 const measure=()=>title.evaluate(async label=>{
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const group=label.closest('th').getBoundingClientRect();
  const chain=label.closest('thead').querySelector('.qc-fixed-chain').getBoundingClientRect();
  const text=document.createRange();text.selectNodeContents(label.firstChild);
  return {inset:text.getBoundingClientRect().left-Math.max(group.left,chain.right),chainWidth:chain.width};
 });
 const check=(inset,step)=>assert(Math.abs(inset-16)<=1,step+'：样机测试标题左间距为 '+inset+'px，预期 16px');
 const original=await scroll.evaluate(el=>el.scrollLeft);
 await page.keyboard.press('Escape');
 try{
  await handle.scrollIntoViewIfNeeded();
  await scroll.evaluate(el=>{el.scrollLeft=0});
  check((await measure()).inset,'初始位置');
  await scroll.evaluate(el=>{el.scrollLeft=160});
  assert(await scroll.evaluate(el=>el.scrollLeft>0),'实验室指标表应能横向滚动');
  const before=await measure();check(before.inset,'横向滚动后');
  const box=await handle.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  try{
   await page.mouse.move(x+48,y,{steps:4});
   const after=await measure();
   assert(Math.abs(after.chainWidth-before.chainWidth-48)<2,'链群冻结列应实际增宽 48px');
   check(after.inset,'拖宽冻结列后');
  }finally{
   await page.keyboard.press('Escape');
   await page.mouse.up();
  }
 }finally{await scroll.evaluate((el,left)=>{el.scrollLeft=left},original)}
}

function taskResult(values,index){
 const [counts,rate]=values.slice(index*2,index*2+2);
 const parts=counts.split(' / ');
 assert.equal(parts.length,2,'总任务和已完成在同一格');
 const [total,completed]=parts;
 assert.match(total,/^\d+$/);
 assert.match(completed,/^\d+$/);
 assert(Number(completed)<=Number(total));
 if(Number(total))assert.match(rate,/^\d+(?:\.\d+)?%$/);
 else assert.equal(rate,'—');
 return [total,completed,rate];
}

async function verifyLedger(page,panel,start,end,name='王明洋',chain='厨电'){
 const button=panel.locator('[data-qc-ledger-person="'+name+'"][data-qc-ledger-chain="'+(name==='汇总'?'':chain)+'"]');
 assert.match(await button.innerText(),/^\d+ 个$/);
 await button.click();
 assert(await page.locator('#overlay').isHidden());
 const toast=page.locator('#toast');
 assert(await toast.isVisible());
 const text=await toast.innerText();
 assert(text.startsWith('跳转至项目列表-表格式\n筛选项：\n项目状态 = 全部\n项目类型 = 品质整改-新品专项整改、新品普通整改'));
 const shortDate=date=>date.slice(2).replaceAll('-','/');
 assert(text.includes('立项日期 = '+shortDate(start)+' 至 '+shortDate(end)),text);
 if(name!=='汇总')assert(text.includes('链群 = '+chain)&&text.includes('项目经理 = '+name));
 assert(text.includes('多选：新品专项整改、新品普通整改、老品专项整改、老品普通整改'));
 assert(text.includes('在原有搜索项后增加「立项日期」日期范围筛选器'));
}

export async function qualityPeopleMetrics(page){
 verifyRiskOwners();
 await page.clock.setFixedTime(new Date('2026-12-01T04:00:00Z'));
 await page.goto(new URL('品质中心.html',page.url()).href);
 await page.locator('.jumpnav a[href="#qc-management"]').click();
 const section=page.locator('#qc-management'),range=section.locator('[data-qc-period-picker]');
 await section.locator('[data-qc-people-view="metrics"]').click();
 const checkedTables=new Set();
 const role=async key=>{
  await section.locator('[data-qc-metric="'+key+'"]').click();
  const panel=section.locator('#qc-metric-'+key);
  assert(await panel.isVisible());
  if(!checkedTables.has(key)){
   await verifyHeaderLayout(panel,key);
   await verifyHeaderDividers(panel);
   const total=panel.locator('.qc-metrics-table .pc-data-total');
   const summaryColor=await total.locator('.qc-fixed-person').evaluate(cell=>getComputedStyle(cell).backgroundColor);
   await total.locator(key==='system'?'.qc-fixed-person':'.qc-fixed-chain').hover();
   assert(await total.locator('th,td').evaluateAll((cells,color)=>cells.every(cell=>getComputedStyle(cell).backgroundColor===color),summaryColor),key+' 汇总行悬浮时各列底色应一致');
   checkedTables.add(key);
  }
  assert.equal(await panel.locator('tbody').first().locator('.qc-fixed-person').innerText(),'汇总');
  if(key==='system'){
   assert.equal(await panel.locator('.qc-fixed-chain,.qc-chain-width').count(),0);
   assert.equal(await panel.getByRole('columnheader',{name:'链群'}).count(),0);
  }else{
   assert.equal(await panel.locator('tbody').first().locator('.qc-fixed-chain').innerText(),'全部');
   const chains=await panel.locator('tbody:not(.pc-data-total) .qc-fixed-chain').allInnerTexts();
   assert(chains.length&&chains.every(chain=>chain.split('\n').every(name=>['清洁','厨电','环境','个护&健康'].includes(name))));
  }
  assert.equal(await panel.locator('.qc-metrics-table thead .metric-help:not([data-qc-rule])').count(),key==='pqm'?3:0);
  const cards=await panel.locator('.qc-metrics-table thead [data-qc-rule]').evaluateAll(buttons=>buttons.map(button=>{
   button.click();
   const tooltip=document.querySelector('#metric-tooltip');
   const items=button.dataset.qcRule;
   const count=items?JSON.parse(items).length:0;
   return !tooltip.hidden&&tooltip.querySelector('h4')?.textContent==='计算规则'
    &&tooltip.querySelector('.ip-overview-rule-summary')?.textContent===button.dataset.metricRule
    &&tooltip.querySelectorAll('.ip-overview-rule-index').length===count
    &&Boolean(tooltip.querySelector('ol'))===Boolean(count);
  }));
  assert(cards.length&&cards.every(Boolean),key+' 的每个指标问号应显示计算规则，简单指标只显示一句说明');
  await page.keyboard.press('Escape');
  return panel;
 };
 const pqm=await role('pqm');
 assert(await range.evaluate(host=>{
  const title=host.parentElement.querySelector('.titlegroup')?.getBoundingClientRect();
  const picker=host.getBoundingClientRect();
  return host.parentElement.matches('.sectionhead')&&title&&picker.left>=title.right&&picker.top<title.bottom&&picker.bottom>title.top;
 }));
 assert.equal(await section.getByText('示例数据',{exact:true}).count(),0);
 const modes=range.locator('[data-qc-period-mode]'),year=range.getByRole('combobox',{name:'人员指标年份'}),value=range.locator('[data-qc-period-value]');
 assert.deepEqual(await modes.allTextContents(),['月','季','年']);
 assert.match(await year.innerText(),/2026/);
 assert.equal(await value.inputValue(),'11');
 await verifyRiskTips(pqm,'11','30');
 await verifyTaskGroups(pqm,pqmStages,27);
 const singleHeads=pqm.locator('thead tr:nth-child(2) th[rowspan="2"]');
 assert.deepEqual((await singleHeads.allTextContents()).map(text=>text.trim()),['首批品质成功率','上市90天退货率达成率','立项数','普通整改闭环率','专项整改闭环率','改进总收益','改进总投入','改进项目净收益','项目红/黄灯数','新增红/黄灯风险数','闭环红/黄灯风险数']);
 assert(await singleHeads.evaluateAll(heads=>heads.every(head=>{
  const range=document.createRange();
  range.selectNodeContents(head.firstChild);
  const lines=range.getClientRects(),icon=head.querySelector('.metric-help').getBoundingClientRect();
  return lines.length===1&&icon.top<lines[0].bottom&&icon.bottom>lines[0].top&&icon.right<=head.getBoundingClientRect().right;
 })), '指标名称与问号须在同一行且完整显示');
 const stages=pqm.locator('thead tr:nth-child(2) th[data-metric-help-disabled]');
 assert.deepEqual(await stages.allTextContents(),pqmStages);
 assert.equal(await stages.locator('.metric-help,[data-metric-rule]').count(),0);
 const help=pqm.getByRole('button',{name:'查看首批品质成功率指标口径',exact:true});
 await help.evaluate(button=>button.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
 await help.hover();
 const tooltip=page.locator('#metric-tooltip');
 await tooltip.waitFor({state:'visible'});
 assert.match(await tooltip.innerText(),/应复盘新品数/);
 await help.press('Escape');
 const pqmNovember=await metricValues(pqm,'王明洋','厨电');
 const personalCare=await metricValues(pqm,'王明洋','个护&健康');
 assert.equal(pqmNovember.length,27);
 assert.deepEqual(pqmNovember.slice(-3),['4 / 2','4 / 4','3 / 4']);
 assert.deepEqual(personalCare.slice(-3),['1 / 2','3 / 4','3 / 4']);
 for(let index=0;index<8;index++)taskResult(pqmNovember,index);
 assert.deepEqual(taskResult(pqmNovember,0),['2','2','50%']);
 assert.deepEqual(taskResult(personalCare,0),['2','2','100%']);
 assert.deepEqual(taskResult(pqmNovember,4),['2','1','0%']);
 assert.deepEqual(pqmNovember.slice(16,21),['100%','50%','2 个','0%','0%']);
 assert.deepEqual(personalCare.slice(16,21),['0%','0%','2 个','100%','0%']);
 const total=await metricValues(pqm,'汇总');
 const moneyRows=await pqm.locator('tbody:not(.pc-data-total) tr').evaluateAll(rows=>
  rows.map(row=>Array.from(row.querySelectorAll('td:not(.qc-fixed-chain)')).slice(21,24).map(cell=>cell.textContent.trim())));
 for(const [i,cell] of total.slice(21,24).entries()){
  const yuan=s=>Number(s.replaceAll(',','').replace(/ 元$/,''));
  assert.match(cell,/^-?[\d,]+ 元$/);
  assert.equal(yuan(cell),moneyRows.reduce((sum,row)=>sum+yuan(row[i]),0));
 }
 assert.deepEqual(taskResult(total,0),['12','8','41.7%']);
 assert.deepEqual(total.slice(-3),['17 / 16','23 / 23','23 / 23']);
 await verifyLedger(page,pqm,'2026-11-01','2026-11-30','汇总');
 await verifyLedger(page,pqm,'2026-11-01','2026-11-30');

 const lab=await role('lab');
 await verifyLabHeadingInset(lab);
 await verifyTaskGroups(lab,[...labStages,'拍单测试'],20);
 const analysisHeader=lab.locator('thead th[rowspan="3"]').filter({hasText:'市场不良品故障分析完成件数'});
 assert.equal(await analysisHeader.getByRole('button',{name:'查看市场不良品故障分析完成件数指标口径'}).count(),1);
 const sampleHeaders=lab.locator('.qc-metrics-table thead tr:nth-child(2) th[data-metric-help-disabled]');
 const shopMetrics=['拍单测试','拍单测试达标率','缺陷闭环率','重复缺陷闭环率（链群）'];
 assert.deepEqual(await sampleHeaders.allTextContents(),[...labStages,...shopMetrics]);
 const sampleHelp=lab.locator('.qc-metric-section-label').getByRole('button',{name:'查看样机测试指标口径',exact:true});
 await sampleHelp.hover();
 await tooltip.waitFor({state:'visible'});
 assert.match(await tooltip.innerText(),/测试日期在所选期间内的台账行数/);
 assert.match(await tooltip.innerText(),/测试日期 ≤ 计划完成日期/);
 const sampleLedger=tooltip.getByRole('link',{name:'《实验室综合管理台账》',exact:true});
 assert.equal(await sampleLedger.getAttribute('href'),'https://alidocs.dingtalk.com/i/nodes/9bN7RYPWdMPDxkleckYMpZ4MVZd1wyK0?iframeQuery=entrance%3Ddata%26sheetId%3DIXi6p1P%26viewId%3DLLkDnqA');
 assert.equal(await sampleLedger.getAttribute('target'),'_blank');
 await sampleHelp.press('Escape');
 assert.equal(await sampleHeaders.locator('.metric-help,[data-metric-rule]').count(),0);
 const shopHelp=lab.locator('.qc-metric-section-label').getByRole('button',{name:'查看店铺拍单测试指标口径',exact:true});
 await shopHelp.evaluate(async button=>{
  button.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
  await new Promise(requestAnimationFrame);
 });
 await shopHelp.hover();
 await tooltip.waitFor({state:'visible'});
 assert.deepEqual(await tooltip.locator('li h5').allTextContents(),shopMetrics);
 const shopLedger=tooltip.getByRole('link',{name:'《实验室每日工作明细》',exact:true});
 assert.equal(await shopLedger.getAttribute('href'),'https://www.kdocs.cn/l/crBOKGzVmq1w');
 await shopHelp.press('Escape');
 const november=await metricValues(lab,'屈晨晨');
 assert.deepEqual(taskResult(november,0),['1','1','100%']);
 assert.deepEqual(taskResult(november,7),['2','2','100%']);
 assert.deepEqual(november.slice(16),['66.7%','66.7%','50%','2']);
 assert.equal(await lab.locator('table').count(),1);
 assert.equal((await metricValues(lab,'汇总'))[18],'80%');
 const sqe=await role('sqe');
 assert.equal(await sqe.locator('.qc-metrics-table thead tr').count(),2);
 assert.deepEqual(await sqe.locator('.qc-metrics-table thead tr:first-child th').allTextContents().then(labels=>labels.map(label=>label.trim())),['人员','链群','采购提需初审','新供应商验厂（整机工厂）','新供应商验厂（零部件工厂）']);
 assert.equal(await sqe.locator('.qc-metrics-table thead tr:last-child th').count(),9);
 assert.deepEqual(await metricValues(sqe,'裴龙飞'),['6','2','62.5%','4','4','37.5%','4','2','50%']);
 assert.deepEqual(await metricValues(sqe,'汇总'),await metricValues(sqe,'裴龙飞'));
 const chart=sqe.locator('.qc-sqe-grades');
 const sqeSuppliers=await chart.getByRole('rowheader').allTextContents();
 assert.equal((await chart.getByRole('heading').innerText()).trim(),'核心整机供应商月度考核');
 assert.equal(await chart.locator('thead th').count(),13);
 assert.equal(await chart.locator('thead [aria-current]').innerText(),'11月');
 assert.deepEqual(await chart.locator('.qc-sqe-stat').allTextContents(),['A级1 家','B级3 家','C级1 家','D级1 家']);
 assert.deepEqual(await chart.locator('tbody .qc-sqe-focus').allTextContents(),['92.5 分 A级','82.4 分 B级','76.8 分 C级','89.2 分 B级','64.5 分 D级','86.6 分 B级']);
 for(const month of [8,9,11]){
  const positions=await chart.locator(`tbody tr td:nth-child(${month+1}) .qc-sqe-result`).evaluateAll(results=>results.map(result=>{
   const score=document.createRange();
   score.selectNodeContents(result.firstElementChild);
   const badge=result.lastElementChild.getBoundingClientRect();
   return [score.getBoundingClientRect().right,badge.left,badge.right];
  }));
  assert.equal(positions.length,6);
  assert(positions.every(edges=>edges.every((edge,i)=>Math.abs(edge-positions[0][i])<1)),`${month}月评分和等级应分别对齐`);
 }
 const search=chart.getByRole('searchbox');
 await search.fill('净界');
 assert.equal(await chart.getByRole('rowheader').count(),1);
 assert.equal(await chart.locator('tbody td').nth(7).textContent(),'80.44 分 B级');
 await search.fill('无此供应商');
 assert.equal(await chart.locator('td.empty').innerText(),'未找到匹配的供应商');
 await search.fill('');

 await range.getByRole('button',{name:'季',exact:true}).click();
 assert.equal(await value.inputValue(),'4');
 await value.selectOption('3');
 assert.equal(await chart.locator('thead [aria-current]').innerText(),'9月');
 await range.getByRole('button',{name:'年',exact:true}).click();
 assert.equal(await value.count(),0);
 await year.click();await range.locator('[data-ui-year-value="2025"]').click();
 assert.match(await chart.innerText(),/2025年12月等级分布/);
 await year.click();await range.locator('[data-ui-year-value="2026"]').click();
 await range.getByRole('button',{name:'月',exact:true}).click();
 await value.selectOption('10');
 assert.deepEqual(await metricValues(sqe,'裴龙飞'),['2','0','100%','1','1','50%','1','0','0%']);
 assert.deepEqual(await metricValues(sqe,'汇总'),await metricValues(sqe,'裴龙飞'));
 assert.equal(await chart.locator('tbody .qc-sqe-focus').first().innerText(),'—');
 assert.match(await chart.innerText(),/2026年10月等级分布[\s\S]*当月暂无考核记录/);
 await role('lab');
 const october=await metricValues(lab,'屈晨晨');
 assert.deepEqual(taskResult(october,0),['2','1','50%']);
 assert.deepEqual(taskResult(october,7),['2','1','50%']);
 assert.deepEqual(october.slice(16),['100%','100%','100%','1']);
 assert.equal((await metricValues(lab,'汇总'))[18],'100%');
 await role('pqm');
 const pqmOctober=await metricValues(pqm,'王明洋','厨电');
 await verifyRiskTips(pqm,'10','31');
 for(let index=0;index<8;index++)taskResult(pqmOctober,index);
 assert.notDeepEqual(pqmOctober.slice(0,16),pqmNovember.slice(0,16));
 await verifyLedger(page,pqm,'2026-10-01','2026-10-31');
 const system=await role('system');
 assert(await range.isVisible());
 await value.selectOption('11');
 const groupLabels=await system.locator('thead th[scope="colgroup"]').allTextContents();
 assert.deepEqual(groupLabels.map(s=>s.trim()),['流程修订落地','配套 SOP / 表单修订落地','受控分类归档数量','内审稽核','企业标准','品质培训']);
 const revisionColumns=['实际/计划数','按时受控数','按时完成率'];
 const systemColumns=await system.locator('thead tr:last-child th').allTextContents();
 assert.deepEqual(systemColumns.slice(0,6).map(text=>text.trim()),[...revisionColumns,...revisionColumns]);
 const novemberSystem=['3 / 4','2','50%','3 / 4','2','50%','4','2','1',
  '80%','4','50%','25%','3','33.3%','4','2','1','1','90.9%','87.5%'];
 assert.deepEqual(await metricValues(system,'冯一丹'),novemberSystem);
 assert.deepEqual(await metricValues(system,'汇总'),novemberSystem);
 await range.getByRole('button',{name:'季',exact:true}).click();
 await value.selectOption('3');
 const q3=await metricValues(system,'汇总');
 assert.deepEqual(q3.slice(0,6),['0 / 0','0','—','0 / 0','0','—']);
 assert.equal(q3[9],'20%');
 assert.equal(q3.at(-1),'');
 await value.selectOption('4');
 const q4=await metricValues(system,'汇总');
 assert.equal(q4[9],'80%','同一类目跨月只计一次，季度分母固定为 5');
 assert.equal(q4[12],'20%','第四季度五条记录中有一条在第三季度有同类目同问题分类记录');
 await range.getByRole('button',{name:'年',exact:true}).click();
 const annual=await metricValues(system,'汇总');
 assert.deepEqual(annual.slice(0,6),['4 / 5','2','40%','3 / 4','2','50%']);
 assert.equal(annual[9],'80%');
 assert.equal(annual[12],'16.7%','年度与上一自然年比较');
 assert.equal(annual[15],'5','同名课程每条实际培训记录分别计数');
 const pqe=await role('pqe');
 assert.equal(await value.count(),0,'切换岗位后沿用年度范围');
 const yearTotals=await metricValues(pqe,'汇总');
 assert.equal(yearTotals[1],'51','全年累计 9、10、11 月立项，12 月无立项');
 assert(Number(yearTotals[7])>15);
 await range.getByRole('button',{name:'季',exact:true}).click();
 await value.selectOption('3');
 const q3Pqe=await metricValues(pqe,'汇总');
 assert.equal(q3Pqe[1],'9','第三季度只有 9 月有立项');
 assert.equal(q3Pqe[7],'6');
 await value.selectOption('4');
 assert.equal((await metricValues(pqe,'汇总'))[1],'42','第四季度累计 10、11 月立项，12 月无立项');
 await range.getByRole('button',{name:'月',exact:true}).click();
 await value.selectOption('11');
 const pqeTable=pqe.locator('.qc-metrics-table');
 const singles=pqeTable.locator('thead tr:first-child th[scope="col"]:not(.qc-fixed-person,.qc-fixed-chain)');
 assert.deepEqual((await singles.allTextContents()).map(s=>s.trim()),['销售量Top30 老品退货率达标率','核心整机供应商质量复盘会议记录']);
 assert.deepEqual((await pqeTable.locator('thead tr:last-child th').allTextContents()).map(s=>s.trim()),
  ['立项数','普通立项闭环率','专项立项闭环率','改进总收益','改进总投入','改进项目净收益']);
 assert.deepEqual(await metricValues(pqe,'杨绪平'),['95.5%','15','100%','80%','30,590 元','10,780 元','19,810 元','7']);
 assert.deepEqual(await metricValues(pqe,'汇总'),['93.3%','31','94.1%','85.7%','61,900 元','22,780 元','39,120 元','15']);
 const taskRegion=pqe.locator('#qc-pqe-supplier-tasks'),cards=taskRegion.locator('.qc-pqe-tasks > *');
 const tasks=taskRegion.locator('[data-qc-meeting-task]');
 const selectPerson=name=>pqeTable.locator(`[data-qc-minutes-person="${name}"]`).click();
 const taskIds=()=>tasks.evaluateAll(nodes=>nodes.map(node=>node.dataset.qcMeetingTask).sort());
 const supplierNames=()=>cards.locator('h4').allTextContents();
 assert.equal(await taskRegion.locator('h3').innerText(),'核心整机供应商质量复盘待办');
 assert.equal(await taskRegion.locator('details,summary,a[download]').count(),0);
 assert.doesNotMatch(await taskRegion.innerText(),/全部人员|每家供应商展示本期最新纪要|会议纪要/);
 assert.equal(await cards.count(),6);
 assert.deepEqual(await supplierNames(),sqeSuppliers,'PQE 待办覆盖 SQE 看板的六家供应商');
 for(const meta of await cards.locator('.qc-pqe-task-source').allTextContents())assert.match(meta,/26[-/]11[-/]\d{2}[\s\S]*(杨绪平|王志振)/);
 const latestRecords={'明驰':'0-6','明泰':'0-4','净界':'1-6','睿盛':'0-5','昆凌':'1-7','川洋':'1-5'};
 for(const [name,record] of Object.entries(latestRecords)){
  const card=cards.filter({has:page.getByRole('heading',{name,exact:true})});
  const ids=await card.locator('input').evaluateAll(inputs=>inputs.map(input=>input.dataset.qcMeetingTask));
  assert(ids.length>0 && ids.every(id=>id.startsWith('minutes-2026-11-'+record+'-')),name+' 只展示本期最新记录的待办');
 }
 await verifySupplierCards(cards);
 const summaryTasks=await taskIds();
 assert(await tasks.first().isVisible());
 await selectPerson('杨绪平');
 assert(await page.locator('#overlay').isHidden());
 assert.deepEqual(await supplierNames(),['明驰','明泰','睿盛']);
 const yangTasks=await taskIds();
 const task=pqe.locator(`[data-qc-meeting-task="${yangTasks[0]}"]`);
 await task.check();
 await selectPerson('王志振');
 assert.deepEqual(await supplierNames(),['净界','昆凌','川洋']);
 const wangTasks=await taskIds();
 await selectPerson('汇总');
 assert.deepEqual(await taskIds(),summaryTasks);
 assert.deepEqual([...yangTasks,...wangTasks].sort(),summaryTasks);
 assert(await task.isChecked(),'同一待办在汇总与个人范围共享闭环状态');
 await value.selectOption('10');
 assert.deepEqual(await supplierNames(),sqeSuppliers);
 assert((await taskIds()).every(id=>id.startsWith('minutes-2026-10-')));
 await value.selectOption('11');
 assert(await task.isChecked());
 await task.uncheck();
 await value.selectOption('8');
 assert.equal(await tasks.count(),0);
 assert.match(await taskRegion.innerText(),/本期暂无供应商复盘待办/);
}
