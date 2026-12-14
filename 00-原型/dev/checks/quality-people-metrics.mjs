import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const pqmStages=['标准制定','审厂','功能手板评审','T0阶段评审','T1阶段评审','安规认证','封样评审','首单复盘'];
const labStages=['竞品测试','自研-功能手板','自选-功能手板','自研-T0','自研-T1','自研-封样','自选-封样'];

function verifyMetricModels(){
 const ctx=vm.createContext({window:{},qcIncludesChain:(_,chain)=>chain==='清洁',ppDate:date=>date,
  qcUsesDecember:()=>false,qcDecemberRows:rows=>rows,qcPqmCutoff:'2026-11-30',qcLabSnapshotDate:'2026-11-25',
  ppRiskLights:['红灯','黄灯'],qcPqmTaskNames:[],pcProjectRiskMetrics:[],qcPqmDevelopmentTypes:['自研开发','自选开发','产品迭代']});
 for(const file of ['project-panorama/10-risk-events-model.js','quality-center/02-metric-definitions.js','quality-center/02-pqm-metrics.js',
  'quality-center/02-lab-metrics.js','quality-center/02-lab-special-model.js','quality-center/02-system-values.js','quality-center/02-sqe-records.js',
  'quality-center/02-sqe-metrics.js','quality-center/02-pqe-data.js','quality-center/02-pqe-metrics.js'])
  vm.runInContext(fs.readFileSync(new URL('../../src/modules/'+file,import.meta.url),'utf8'),ctx);
 const start='2026-11-01',end='2026-11-30';
 const range=[start,end],due='2026-11-20';
 const actualDates=['2026-10-31',start,end,'2026-12-01',''];
 ctx.qcPqmTaskNames=['审厂'];
 const tasks=actualDates.map((actual,index)=>({name:'审厂',category:'清洁',quality:'甲',type:'自研开发',
  plannedStart:start,due,actual,status:index===2?'进行中':'已完成'}));
 ctx.qcPqmSources=()=>({tasks,projects:[],launches:[],accounts:[]});
 const [{total,completed},{numerator,denominator}]=ctx.qcPqmValues({name:'甲'},range);
 assert.deepEqual([total,completed,numerator,denominator],[5,4,2,5],'PQM 已完成数按任务状态计数，缺实际结束日期时不计入按时完成数');
 const task=tasks[0];
 ctx.qcPqmSources=()=>({projects:[],launches:[],accounts:[],tasks:[
  {...task,plannedStart:'2026-10-29',due:start,actual:start},
  {...task,plannedStart:'2026-10-31',due:end,actual:end},
  {...task,plannedStart:end,due:'2026-12-01',actual:end}
 ]});
 const [endingThisMonth,onTime]=ctx.qcPqmValues({name:'甲'},range);
 assert.deepEqual([endingThisMonth.total,endingThisMonth.completed,onTime.numerator,onTime.denominator],
  [2,2,2,2],'PQM 新品开发按计划结束日期归期，含两端日期');
 const samples=actualDates.map((tested,index)=>({kind:0,owner:'甲',category:'清洁',source:'竞品',due,tested,status:index===1?'进行中':'已完成'}));
 const prototypes=samples.map(row=>({...row,kind:1,source:'自研',stage:'手板样机',estimate:end,result:'合格'}));
 prototypes.push({...prototypes[2],result:''});
 const orders=actualDates.map(done=>({kind:3,owner:'甲',category:'清洁',month:'11月',done,result:'合格'}));
 ctx.chains=['清洁','环境'];
 ctx.filterCatalog={normalizeChain:value=>value};
 ctx.qcLbPlanDate=row=>row.month==='11月'?end:'';
 const fault={kind:4,owner:'甲',category:'清洁',done:'2026-11-25',result:'OK'};
 ctx.qcLbSource=()=>[...samples,...prototypes,...orders,fault,...[{result:'NG'},{result:''},{done:'2026-11-26'},{done:'2026-10-31'},{owner:'乙'},{category:'环境'}]
  .map(fields=>({...fault,...fields}))];
 const model=vm.runInContext('qcLabMetrics',ctx);
 const lab=model.values({name:'甲',chain:'清洁'},range);
 assert.deepEqual([lab[0].total,lab[0].completed,lab[1].numerator],[2,1,0],'竞品按测试日期归期，完成看状态');
 assert.deepEqual([lab[2].total,lab[2].completed,lab[3].numerator],[3,2,2],'样机按测试日期归期，按时比较预计完成日期');
 assert.deepEqual([lab[4].numerator,lab[4].denominator],[1,2],'样机合格率分母包含未填测试结果的已测试任务');
 assert.deepEqual([lab[20].total,lab[20].completed,lab[21].numerator,lab[22].denominator],[5,4,2,2],'拍单已测试数和合格率使用各自口径');
 assert.deepEqual([lab[24],lab[25]?.numerator,lab[25]?.denominator],[3,1,3],'市场问题机按记录类目归链，合格率分母为全部已测试');
 const [planControlled,systemOnTime]=ctx.qcSystemCompletionValues(tasks,'due','actual');
 assert.deepEqual([planControlled,systemOnTime.numerator,systemOnTime.denominator],['5 / 4',2,5],'体系指标按计划归期，实际完成时间非空即计入完成');
 const auditRates=period=>Array.from(ctx.qcSqeValues({name:'裴龙飞'},period).filter((_,index)=>index%3===2),ctx.qcMetricPercent);
 assert.deepEqual(auditRates(range),['83.3%','75%','75%'],'三类验厂通过率的分母均为已审数');
 assert.deepEqual(auditRates([end,end]),['—','—','—'],'待审不计入分母，无已审记录时显示破折号');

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
 const account={cycle:'新品',category:'清洁',pqmPqe:'甲',verifiedAt:start,totalInvestment:900,saved:100,gain:240};
 const accounts=[account,{...account,verifiedAt:end,totalInvestment:500,saved:0,gain:-500},
  ...[{cycle:'老品'},{pqmPqe:'乙'},{category:'环境'},{verifiedAt:null},{verifiedAt:'2026-12-01'}].map(change=>({...account,...change}))];
 assert.deepEqual(Array.from(ctx.qcAccountValues({name:'甲'},accounts,[start,end],'新品'),v=>v.amount),[1400,-260]);
 assert.deepEqual(Array.from(ctx.qcAccountValues({name:'甲'},accounts,[start,end],'老品'),v=>v.amount),[900,240]);
 const file={id:'A',filename:'明驰 2026-11-30 周复盘会议纪要.docx',uploadedAt:'2026-12-01'};
 const minutes=ctx.qcPqeMinutes([file,{...file,id:'B'},...['明驰 2026-11-31','未知 2026-11-30','明驰 2026-12-01']
  .map(prefix=>({...file,filename:prefix+' 周复盘会议纪要.docx'}))],[start,'2026-11-30']);
 assert.deepEqual(Array.from(minutes,m=>m.id),['B','A'],'同厂同日多份分别计数，按会议日期归期');
}

async function verifyRiskTips(panel,month,end){
 const dates=`26/${month}/01-26/${month}/${end}`;
 for(const [label,text] of [
  ['项目红 / 黄灯数',`统计截至 ${month}/${end} 23:59:59 仍在进行的红灯项目数。黄灯、绿灯项目同理。`],
  ['新增红 / 黄灯风险数',`统计 ${dates} 新增的红灯 / 黄灯风险数`],
  ['闭环红 / 黄灯风险数',`统计 ${dates} 闭环的红灯 / 黄灯风险数`]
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
 if(name==='汇总')return (await panel.locator('.qc-metric-summary [data-qc-summary-value]').allTextContents()).map(value=>value.trim());
 const bodies=chain?`tbody[data-qc-metric-chain="${chain}"]`:'tbody';
 const row=panel.locator('.qc-metrics-table '+bodies+' tr').filter({has:panel.page().getByRole('rowheader',{name,exact:true})});
 return (await row.locator('td:not(.qc-fixed-chain)').allTextContents()).map(value=>value.trim());
}

async function verifyAccountTips(panel,cycle){
 const tip=panel.page().locator('#metric-tooltip.metric-rule-card');
 for(const [label,formula] of [
  ['整改总投入','单项总投入 = 单台增加成本 × 销量（含工厂承担部分）'],
  ['实际盈亏','Σ 所选项目「整改盈亏」']
 ]){
  const button=panel.getByRole('button',{name:'查看'+label+'指标口径',exact:true});
  await button.evaluate(el=>el.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
  await button.hover();
  await tip.waitFor();
  assert.equal(await tip.locator('h4').innerText(),'计算规则');
  assert((await tip.locator('.ip-overview-rule-summary').innerText()).includes(formula));
  assert.equal(await tip.getByRole('link',{name:'《整改核算收益清单》'}).getAttribute('href'),'https://www.kdocs.cn/l/coMNYIj785V5');
  assert.deepEqual(await tip.locator('li h5').allTextContents(),['统计范围','人员关联']);
  assert.match(await tip.innerText(),new RegExp('验证完成月份 ∈ 筛选日期覆盖月份[\\s\\S]*'+cycle+'[\\s\\S]*PQM/PQE'));
  await button.press('Escape');
 }
}

async function verifySupplierCards(cards){
 const layout=await cards.evaluateAll(nodes=>{
  const card=nodes[0],label=card.querySelector('label'),text=label.querySelector('span'),description=text.firstChild,original=description.data;
  try{
   description.data='核对各批次退货原因，补充复测结果和完成时间。'.repeat(18);
   const inputRect=label.querySelector('input').getBoundingClientRect(),textRect=text.getBoundingClientRect();
   const lines=document.createRange();
   lines.selectNodeContents(text);
   const rects=nodes.map(node=>node.getBoundingClientRect());
   return {
    wrapped:lines.getClientRects().length>2,
    alignedToFirstLine:Math.abs(inputRect.top+inputRect.height/2-textRect.top-parseFloat(getComputedStyle(text).lineHeight)/2)<1,
    contained:text.scrollHeight<=text.clientHeight+1&&card.querySelector('.qc-pqe-task-list').scrollHeight>card.querySelector('.qc-pqe-task-list').clientHeight,
    rows:rects.map(r=>[r.left,r.top,r.right,r.bottom]),
    deadlinesAtRight:nodes.every(node=>[...node.querySelectorAll('.qc-pqe-task label')].every(row=>{
     const title=row.querySelector('.qc-pqe-task-title').getBoundingClientRect();
     const date=row.querySelector('.qc-pqe-task-deadline').getBoundingClientRect();
     return date.left>=title.right&&Math.abs(date.right-row.getBoundingClientRect().right)<1&&Math.abs(date.top-title.top)<1;
    })),
    metadataAtRight:nodes.every(node=>{
     const title=node.querySelector('h4').getBoundingClientRect(),meta=node.querySelector('.qc-pqe-task-source').getBoundingClientRect();
     return meta.left>=title.right-1 && meta.bottom>title.top && meta.top<title.bottom;
    })
   };
  }finally{description.data=original}
 });
 assert(layout.wrapped && layout.contained,'长待办在卡片内换行并可滚动查看');
 assert(layout.alignedToFirstLine,'复选框与待办第一行文字垂直居中');
 assert(layout.metadataAtRight,'供应商名与右侧日期、上传人在卡片顶部同排显示');
 assert(layout.deadlinesAtRight,'待办日期在每行右侧对齐');
 const [first,,,fourth]=layout.rows;
 assert(fourth[1]>=first[3],'桌面每行展示三家供应商');
 for(const [i,rect] of layout.rows.entries()){
  const row=layout.rows[i-i%3];
  assert.equal(rect[1],row[1]);assert.equal(rect[3],row[3],'同排卡片等高');
  assert.equal(rect[0],layout.rows[i%3][0]);
  assert(rect[3]-rect[1]<=220,'供应商卡片不超过 220px');
  if(i%3)assert(rect[0]>=layout.rows[i-1][2]);
 }
}

async function verifyTaskGroups(table,labels,{qualified=false,progressLabel='总任务/已完成'}={}){
 const groups=(await table.locator('thead tr:not(.qc-metric-sections) th[scope="colgroup"]').allTextContents()).map(text=>text.trim());
 assert.deepEqual(groups,labels);
 const cells=(await table.locator('thead tr:last-child th').allTextContents()).map(text=>text.replace(/\s/g,''));
 const wrapped=await table.locator('thead tr:last-child th').evaluateAll(heads=>heads.filter(head=>{
  const range=document.createRange();
  range.selectNodeContents(head.firstChild);
  return range.getClientRects().length!==1||head.scrollWidth>head.clientWidth+1;
 }).map(head=>head.textContent.trim()));
 assert.deepEqual(wrapped,[],'子指标列名应完整显示在一行');
 let offset=0;
 for(let index=0;index<labels.length;index++){
  const expected=[progressLabel,'按时完成率',...(qualified?['合格率']:[])];
  assert.deepEqual(cells.slice(offset,offset+expected.length),expected,labels[index]);
  offset+=expected.length;
 }
}

async function verifyHeaderLayout(panel,role){
 const layouts=await panel.locator('.qc-metrics-table').evaluateAll(tables=>tables.map(table=>{
  const rows=[...table.tHead.rows];
  const cells=Array.from(table.tHead.querySelectorAll('th'));
  const fixedWidths=cells.filter(cell=>cell.matches('.qc-fixed-person,.qc-fixed-chain')).map(cell=>cell.getBoundingClientRect().width);
  const misaligned=cells.filter(cell=>{
   const alignment=getComputedStyle(cell).textAlign;
   return cell.matches('.qc-fixed-person,.qc-fixed-chain')?!['left','start'].includes(alignment):alignment!=='center';
  });
  const clipped=cells.filter(cell=>cell.scrollWidth>cell.clientWidth+1);
  const firstPerson=table.tBodies[0].rows[0];
  return {
   misaligned:misaligned.map(cell=>cell.textContent.trim()),
   clipped:clipped.map(cell=>cell.textContent.trim()),
   fixedWidths,
   heights:rows.map(row=>row.getBoundingClientRect().height),
   detailHeight:firstPerson.getBoundingClientRect().height,
   valuesCentered:[...firstPerson.querySelectorAll('td:not(.qc-fixed-chain)')].every(cell=>getComputedStyle(cell).textAlign==='center')
  };
 }));
 for(const layout of layouts){
  assert.deepEqual(layout.misaligned,[],role+' 指标表头与数值居中，人员和链群左对齐');
  assert.deepEqual(layout.clipped,[],role+' 列名应完整显示');
  assert.deepEqual(layout.fixedWidths,layouts[0].fixedWidths,role+' 各表人员和链群列宽应一致');
  for(const [index,height] of layout.heights.entries()){
   assert(Math.abs(height-38)<1,`${role} 第 ${index+1} 层表头高 ${height}px，预期 38px`);
  }
  assert(Math.abs(layout.detailHeight-50)<1&&layout.valuesCentered,role+' 明细行高应为 50px，指标值应居中');
 }
}

async function verifyHeaderDividers(panel){
 const missing=await panel.locator('.qc-metrics-scroll').evaluateAll(scrolls=>scrolls.flatMap(scroll=>{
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
 }));
 assert.deepEqual(missing,[],'合并表头的分界线应贯穿各层');
}

async function verifyMetricTitles(panel){
 const titles=await panel.locator('.qc-metric-block:has(.qc-metrics-scroll)').evaluateAll(blocks=>blocks.map(block=>{
  const title=block.querySelector('.qc-metric-block-title h3');
  const grid=block.querySelector('.qc-metrics-scroll');
  const label=grid.getAttribute('aria-label');
  return {
   label,
   above:title.getBoundingClientRect().bottom<=grid.getBoundingClientRect().top,
   matching:title.textContent.trim()===label,
   duplicate:[...grid.querySelectorAll('thead th')].some(cell=>cell.textContent.trim()===label&&
    (label!=='内审稽核'||!cell.matches('[scope="colgroup"][colspan="3"]')))
  };
 }));
 assert(titles.length&&titles.every(({above,matching,duplicate})=>above&&matching&&!duplicate),JSON.stringify(titles));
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

async function verifyLedger(page,panel,start,end,name='王明洋',chain='厨电',cycle='新品'){
 const scope=name==='汇总'?name:`${name} · ${chain}`;
 const button=panel.getByRole('button',{name:`查看${scope}的${cycle}整改立项数跳转说明`,exact:true});
 assert.match(await button.innerText(),/^\d+ 个$/);
 await button.click();
 assert(await page.locator('#overlay').isHidden());
 const toast=page.locator('#toast');
 assert(await toast.isVisible());
 const text=await toast.innerText();
 assert(text.startsWith(`跳转至项目列表-表格式\n筛选项：\n项目状态 = 全部\n项目类型 = 品质整改-${cycle}专项整改、${cycle}普通整改`));
 const shortDate=date=>date.slice(2).replaceAll('-','/');
 assert(text.includes('立项日期 = '+shortDate(start)+' 至 '+shortDate(end)),text);
 if(name!=='汇总')assert(text.includes('链群 = '+chain)&&text.includes('项目经理 = '+name));
 else assert.doesNotMatch(text,/链群 =|项目经理 =/);
 assert(text.includes('多选：新品专项整改、新品普通整改、老品专项整改、老品普通整改'));
 assert(text.includes('在原有搜索项后增加「立项日期」日期范围筛选器'));
}

export async function qualityPeopleMetrics(page){
 verifyMetricModels();
 await page.clock.setFixedTime(new Date('2026-12-01T04:00:00Z'));
 await page.goto(new URL('品质中心.html',page.url()).href);
 await page.locator('.jumpnav a[href="#qc-management"]').click();
 const section=page.locator('#qc-management'),range=section.locator('[data-qc-period-picker]');
 assert.equal(await section.getByRole('button',{name:'刷新数据源',exact:true}).count(),0);
 await section.locator('[data-qc-people-view="metrics"]').click();
 const refresh=section.locator('.pc-people-toolbar').getByRole('button',{name:'刷新数据源',exact:true});
 assert(await refresh.isVisible());
 await section.locator('[data-qc-metric-all]').click();
 const populatedRoles=await section.locator('[data-qc-metric-panel]:visible:has(.qc-metrics-table)').evaluateAll(
  panels=>panels.map(panel=>panel.dataset.qcMetricPanel).sort());
 assert.deepEqual(populatedRoles,['lab','pqe','pqm','sqe','system'],'全部岗位应展示指标表');
 await section.locator('[data-qc-metric="pqm"]').click();
 const scrolling=await section.evaluate(async host=>{
  const toolbar=host.querySelector('#qc-people-metrics .pc-people-toolbar');
  const head=host.querySelector('#qc-metric-pqm .qc-metrics-table thead');
  const original=window.scrollY;
  const positions=()=>[toolbar,head].map(element=>element.getBoundingClientRect().top);
  const settle=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const before=positions();
  window.scrollBy({top:before[1]-60,behavior:'instant'});
  await settle();
  const distance=window.scrollY-original;
  const after=positions();
  window.scrollTo({top:original,behavior:'instant'});
  await settle();
  return {distance,deltas:before.map((top,index)=>top-after[index])};
 });
 assert(scrolling.distance>100,'滚动应将第一张表的表头带到模块标题上方');
 assert(scrolling.deltas.every(delta=>Math.abs(delta-scrolling.distance)<2),'岗位栏和指标表头应随页面纵向滚动');
 const checkedTables=new Set();
 const role=async key=>{
  await section.locator('[data-qc-metric="'+key+'"]').click();
  const panel=section.locator('#qc-metric-'+key);
  assert(await panel.isVisible());
  if(!checkedTables.has(key)){
   await verifyHeaderLayout(panel,key);
   await verifyHeaderDividers(panel);
   await verifyMetricTitles(panel);
   assert.equal(await panel.locator('.qc-metrics-table .pc-data-total').count(),0);
   for(const block of await panel.locator('.qc-metric-block:has(.qc-metrics-scroll)').all()){
    const summary=block.locator('.qc-metric-summary:has(+ .qc-metrics-scroll)');
    assert(await summary.isVisible(),key+' 各板块应在明细上方展示汇总卡片');
    assert.equal(await summary.locator('[data-qc-summary-value]').count(),
     await block.locator('col.qc-metric-column').count(),key+' 卡片保留各组的全部汇总值');
   }
   checkedTables.add(key);
  }
  if(key==='system'){
   assert.equal(await panel.locator('.qc-fixed-chain,.qc-chain-width').count(),0);
   assert.equal(await panel.getByRole('columnheader',{name:'链群'}).count(),0);
  }else{
   const chains=await panel.locator('.qc-metrics-table tbody[data-qc-metric-chain]').evaluateAll(groups=>groups.map(group=>{
    const cells=group.querySelectorAll('th.qc-fixed-chain[scope="rowgroup"]');
    return {chain:group.dataset.qcMetricChain,text:cells[0]?.textContent,count:cells.length,span:cells[0]?.rowSpan,rows:group.rows.length};
   }));
   assert(chains.length&&chains.every(({chain,text,count,span,rows})=>
    ['清洁','厨电','环境','个护&健康'].includes(chain)&&text===chain&&count===1&&span===rows),key+' 同一链群的人员行共用一个链群单元格');
  }
  assert.equal(await panel.locator('.qc-metrics-table thead .metric-help:not([data-qc-rule])').count(),key==='pqm'?3:0);
  const cards=await panel.locator('.qc-metric-block .qc-metric-block-title [data-qc-rule],.qc-metrics-table thead [data-qc-rule]').evaluateAll(buttons=>buttons.map(button=>{
   button.click();
   const tooltip=document.querySelector('#metric-tooltip');
   const items=button.dataset.qcRule;
   const count=items?JSON.parse(items).length:0;
   return !tooltip.hidden&&tooltip.querySelector('h4')?.textContent==='计算规则'
    &&tooltip.querySelector('.ip-overview-rule-summary')?.textContent===button.dataset.metricRule
    &&tooltip.querySelectorAll('.ip-overview-rule-index').length===count
    &&Boolean(tooltip.querySelector('ol'))===Boolean(count)
    &&!tooltip.querySelector('.ip-overview-rule-steps .metric-rule-formula-name')
    &&[...tooltip.querySelectorAll('.ip-overview-rule-steps h5')].every(
     title=>getComputedStyle(title).color===getComputedStyle(tooltip.querySelector('h4')).color
    );
  }));
  assert(cards.length&&cards.every(Boolean),key+' 的计算规则应完整显示，下方指标采用普通文字颜色');
  await page.keyboard.press('Escape');
  return panel;
 };
 const pqm=await role('pqm');
 assert.deepEqual(await pqm.locator('.qc-metrics-scroll').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label'))),['新品开发','新品品质','项目管理']);
 const originalPqm=await pqm.locator('table').first().elementHandle();
 const peer=await page.locator('#new .sectionhead').elementHandle();
 await refresh.click();
 assert.equal(await originalPqm.evaluate(table=>table.isConnected),false,'部门刷新应重新计算当前岗位');
 assert(await peer.evaluate(header=>header.isConnected),'部门刷新应保留其他模块');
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
 const development=pqm.getByRole('region',{name:'新品开发',exact:true});
 await verifyTaskGroups(development,pqmStages);
 const developmentHelp=pqm.getByRole('button',{name:'查看新品开发指标口径',exact:true});
 await developmentHelp.evaluate(async button=>{
  button.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
  await new Promise(requestAnimationFrame);
 });
 await page.mouse.move(0,0);
 await developmentHelp.hover();
 const developmentTip=page.locator('#metric-tooltip.metric-rule-card');
 await developmentTip.waitFor();
 assert.match(await developmentTip.locator('.ip-overview-rule-summary').innerText(),/^按时完成率 = 按时完成任务数 ÷ 总任务数 × 100%$/);
 assert.deepEqual((await developmentTip.locator('li p').first().innerText()).split('\n'),[
  '总任务数 = 计划结束日期 ∈ 筛选日期的任务数',
  '已完成数 = 总任务中满足「任务状态 = 已完成」的任务数',
  '按时完成任务数 = 已完成中实际结束日期 ≤ 计划结束日期的任务数'
 ]);
 await developmentHelp.press('Escape');
 const singleHeads=pqm.locator('thead tr:first-child th[scope="col"]:not(.qc-fixed-person,.qc-fixed-chain)');
 assert.deepEqual((await singleHeads.allTextContents()).map(text=>text.trim()),['首批品质成功率','上市90天退货率达成率','新品整改立项数','普通整改闭环率','专项整改闭环率','整改总投入','实际盈亏','项目红 / 黄灯数','新增红 / 黄灯风险数','闭环红 / 黄灯风险数']);
 await verifyAccountTips(pqm,'新品');
 assert(await singleHeads.evaluateAll(heads=>heads.every(head=>{
  const range=document.createRange();
  range.selectNodeContents(head.firstChild);
  const lines=range.getClientRects(),icon=head.querySelector('.metric-help').getBoundingClientRect();
  return lines.length===1&&icon.top<lines[0].bottom&&icon.bottom>lines[0].top&&icon.right<=head.getBoundingClientRect().right;
 })), '指标名称与问号须在同一行且完整显示');
 const stages=development.locator('thead tr:first-child th[data-metric-help-disabled]');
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
 assert.equal(pqmNovember.length,26);
 assert.deepEqual(pqmNovember.slice(-3),['4 / 2','4 / 4','3 / 4']);
 assert.deepEqual(personalCare.slice(-3),['1 / 2','3 / 4','3 / 4']);
 for(let index=0;index<8;index++)taskResult(pqmNovember,index);
 assert.deepEqual(taskResult(pqmNovember,0),['2','2','50%']);
 assert.deepEqual(taskResult(personalCare,0),['2','2','100%']);
 assert.deepEqual(taskResult(pqmNovember,4),['2','2','50%']);
 assert.deepEqual(pqmNovember.slice(16,21),['100%','50%','2 个','0%','0%']);
 assert.deepEqual(personalCare.slice(16,21),['0%','0%','2 个','100%','0%']);
 const total=await metricValues(pqm,'汇总');
 const moneyRows=await pqm.getByRole('region',{name:'新品品质',exact:true}).locator('tbody:not(.pc-data-total) tr').evaluateAll(rows=>
  rows.map(row=>Array.from(row.querySelectorAll('td:not(.qc-fixed-chain)')).slice(-2).map(cell=>cell.textContent.trim())));
 for(const [i,cell] of total.slice(21,23).entries()){
  const yuan=s=>Number(s.replaceAll(',','').replace(/ 元$/,''));
  assert.match(cell,/^-?[\d,]+ 元$/);
  assert.equal(yuan(cell),moneyRows.reduce((sum,row)=>sum+yuan(row[i]),0));
 }
 assert.deepEqual(taskResult(total,0),['11','10','63.6%']);
 assert.deepEqual(total.slice(-3),['17 / 16','23 / 23','23 / 23']);
 await verifyLedger(page,pqm,'2026-11-01','2026-11-30','汇总');
 await verifyLedger(page,pqm,'2026-11-01','2026-11-30');
 await verifyLedger(page,pqm,'2026-11-01','2026-11-30','窦辉身','清洁');

 const lab=await role('lab');
 assert.deepEqual(await lab.locator('.qc-metrics-scroll').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label'))),['竞品测试','样机测试','店铺拍单测试','市场问题机分析']);
 const competitorTable=lab.getByRole('region',{name:'竞品测试',exact:true});
 assert.deepEqual(await competitorTable.locator('thead th:not(.qc-fixed-person,.qc-fixed-chain)').allTextContents(),['总任务 / 已测试','按时完成率']);
 assert.deepEqual(await lab.getByRole('group',{name:'竞品测试汇总',exact:true}).locator('h4').allTextContents(),['总任务 / 已测试','按时完成率']);
 const sampleTable=lab.getByRole('region',{name:'样机测试',exact:true});
 await verifyTaskGroups(sampleTable,labStages.slice(1),{qualified:true,progressLabel:'总任务/已测试'});
 assert.deepEqual(await lab.locator('.qc-development-legend span').allTextContents(),['总任务','已测试','按时完成率','合格率']);
 const shopTable=lab.getByRole('region',{name:'店铺拍单测试',exact:true});
 const shopColumns=['总任务 / 已测试','按时完成率','合格率','缺陷闭环率','重复缺陷闭环率'];
 assert.equal(await shopTable.locator('thead tr').count(),1);
 assert.deepEqual(await shopTable.locator('thead th').allTextContents(),['人员','链群',...shopColumns]);
 assert.deepEqual(await lab.getByRole('group',{name:'店铺拍单测试汇总',exact:true}).locator('h4').allTextContents(),shopColumns);
 const competitorHelp=lab.locator('.qc-metric-block-title').getByRole('button',{name:'查看竞品测试指标口径',exact:true});
 await competitorHelp.evaluate(async button=>{
  button.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
  await new Promise(requestAnimationFrame);
 });
 await page.mouse.move(0,0);
 await competitorHelp.hover();
 await tooltip.waitFor({state:'visible'});
 assert.deepEqual(await tooltip.locator('li h5').allTextContents(),['总任务 / 已测试','按时完成率']);
 assert.deepEqual((await tooltip.locator('li p').first().innerText()).split('\n'),[
  '总任务数 = 测试日期 ∈ 筛选日期的行数',
  '已测试数 = 总任务中满足「测试状态 = 已完成」的任务数'
 ]);
 assert.equal(await tooltip.locator('.ip-overview-rule-summary .metric-rule-formula-name').innerText(),'按时完成率');
 await competitorHelp.press('Escape');
 const analysis=lab.getByRole('region',{name:'市场问题机分析',exact:true});
 const analysisHeader=analysis.locator('thead th:not(.qc-fixed-person,.qc-fixed-chain)');
 assert.deepEqual(await analysisHeader.allTextContents(),['已测试','合格率']);
 assert.equal(await lab.locator('.qc-metric-block-title').getByRole('button',{name:'查看市场问题机分析指标口径'}).count(),1);
 for(const [name,chain,tested,passRate] of [['韩强强','清洁','20','25%'],['韩强强','环境','4','50%'],['屈晨晨','厨电','11','18.2%']]){
  assert.deepEqual(await metricValues(analysis,name,chain),[tested,passRate]);
 }
 const sampleHeaders=sampleTable.locator('thead tr:first-child th[data-metric-help-disabled]');
 const shopMetrics=['总任务 / 已测试','合格率','缺陷闭环率','重复缺陷闭环率'];
 assert.deepEqual(await sampleHeaders.allTextContents(),labStages.slice(1));
 const sampleHelp=lab.locator('.qc-metric-block-title').getByRole('button',{name:'查看样机测试指标口径',exact:true});
 await sampleHelp.evaluate(async button=>{
  button.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
  await new Promise(requestAnimationFrame);
 });
 await page.mouse.move(0,0);
 await sampleHelp.hover();
 await tooltip.waitFor({state:'visible'});
 assert.match(await tooltip.innerText(),/测试日期 ∈ 筛选日期/);
 assert.match(await tooltip.innerText(),/产品测试状态 = 已完成/);
 assert.match(await tooltip.innerText(),/测试日期 ≤ 预计完成日期/);
 assert.equal(await tooltip.locator('li p').last().innerText(),'合格率 = 合格数 ÷ 已测试数 × 100%');
 const sampleLedger=tooltip.getByRole('link',{name:'《实验室综合管理台账》',exact:true});
 assert.equal(await sampleLedger.getAttribute('href'),'https://alidocs.dingtalk.com/i/nodes/9bN7RYPWdMPDxkleckYMpZ4MVZd1wyK0?iframeQuery=entrance%3Ddata%26sheetId%3DIXi6p1P%26viewId%3DLLkDnqA');
 assert.equal(await sampleLedger.getAttribute('target'),'_blank');
 await sampleHelp.press('Escape');
 assert.equal(await sampleHeaders.locator('.metric-help,[data-metric-rule]').count(),0);
 const shopHelp=lab.locator('.qc-metric-block-title').getByRole('button',{name:'查看店铺拍单测试指标口径',exact:true});
 await shopHelp.evaluate(async button=>{
  button.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
  await new Promise(requestAnimationFrame);
 });
 await page.mouse.move(0,0);
 await shopHelp.hover();
 await tooltip.waitFor({state:'visible'});
 assert.deepEqual(await tooltip.locator('li h5').allTextContents(),shopMetrics);
 assert.deepEqual((await tooltip.locator('li p').first().innerText()).split('\n'),[
  '按时完成率 = 按时完成数 ÷ 总任务数 × 100%',
  '总任务数 = 计划拍单月份 ∈ 筛选月份的行数',
  '已测试数 = 总任务中「拍单测试日期不为空」的行数',
  '按时完成数 = 已测试中「拍单测试日期 ∈ 计划拍单月份」的行数'
 ]);
 assert.match(await tooltip.locator('li p').nth(1).innerText(),/拍单测试完成数 = 测试日期在筛选期内的记录数/);
 assert.match(await tooltip.locator('li p').last().innerText(),/闭环日期在筛选期内[\s\S]*仅按链群统计/);
 const shopLedger=tooltip.getByRole('link',{name:'《实验室每日工作明细》',exact:true});
 assert.equal(await shopLedger.getAttribute('href'),'https://www.kdocs.cn/l/crBOKGzVmq1w');
 await shopHelp.press('Escape');
 assert.deepEqual(taskResult(await metricValues(competitorTable,'屈晨晨','厨电'),0),['3','3','100%']);
 assert.deepEqual(taskResult(await metricValues(competitorTable,'屈晨晨','个护&健康'),0),['8','8','87.5%']);
 assert.deepEqual((await metricValues(sampleTable,'屈晨晨','清洁')).slice(0,3),['1 / 1','100%','0%']);
 assert.deepEqual((await metricValues(lab,'汇总')).slice(-2),['83','30.1%']);
 const sqe=await role('sqe');
 assert.deepEqual((await sqe.locator('.qc-metric-block-title h3').allTextContents()).map(label=>label.trim()),['新供应商验厂（整机）','新供应商验厂（零部件）','核心整机供应商月度考核']);
 const wholeAudit=sqe.getByRole('region',{name:'新供应商验厂（整机）',exact:true});
 assert.equal(await wholeAudit.locator('thead tr').count(),2);
 assert.deepEqual((await wholeAudit.locator('thead th[scope="colgroup"]').allTextContents()).map(label=>label.trim()),['基线审核','品牌方审核（整机工厂）']);
 assert.deepEqual((await wholeAudit.locator('thead tr:last-child th').allTextContents()).map(label=>label.trim()),['已审数','未审数','通过率','已审数','未审数','通过率']);
 assert.equal(await wholeAudit.locator('thead .metric-help').count(),0);
 const wholeHelp=sqe.locator('.qc-metric-block-title').getByRole('button',{name:'查看新供应商验厂（整机）指标口径',exact:true});
 await wholeHelp.hover();
 const wholeTip=page.locator('#metric-tooltip.metric-rule-card');
 await wholeTip.waitFor();
 assert.deepEqual(await wholeTip.locator('li h5').allTextContents(),['基线审核','品牌方审核（整机工厂）']);
 const rulesByAudit=await wholeTip.locator('li p').allInnerTexts();
 assert.deepEqual(rulesByAudit.map(rule=>rule.split('\n').map(line=>line.slice(0,3))),
  [['已审数','未审数','通过率'],['已审数','未审数','通过率']]);
 assert(rulesByAudit.every(rule=>rule.endsWith('÷ 已审数 × 100%')));
 assert.match(await wholeTip.innerText(),/红线审核结论 =「符合」[\s\S]*审厂结果 =「审核通过」/);
 assert.equal(await wholeTip.getByRole('link',{name:'《整机供应商审核清单》'}).getAttribute('href'),'https://www.kdocs.cn/l/chpiY3OJgMdV');
 await wholeHelp.press('Escape');
 const componentAudit=sqe.getByRole('region',{name:'新供应商验厂（零部件）',exact:true});
 assert.equal(await componentAudit.locator('thead tr').count(),2);
 const componentGroup=componentAudit.locator('thead th[scope="colgroup"]');
 assert.equal((await componentGroup.innerText()).trim(),'供应商审核（零部件工厂）');
 assert.equal(await componentGroup.getAttribute('colspan'),'3');
 assert.deepEqual((await componentAudit.locator('thead tr:last-child th').allTextContents()).map(label=>label.trim()),['已审数','未审数','通过率']);
 const componentHelp=sqe.locator('.qc-metric-block-title').getByRole('button',{name:'查看新供应商验厂（零部件）指标口径',exact:true});
 await componentHelp.hover();
 await wholeTip.waitFor();
 assert.match(await wholeTip.locator('.ip-overview-rule-summary').innerText(),/÷ 已审数 × 100%/);
 await componentHelp.press('Escape');
 assert.deepEqual(await metricValues(sqe,'裴龙飞'),['6','2','83.3%','4','4','75%','4','2','75%']);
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
 assert.deepEqual(await metricValues(sqe,'裴龙飞'),['2','0','100%','1','1','100%','1','0','0%']);
 assert.deepEqual(await metricValues(sqe,'汇总'),await metricValues(sqe,'裴龙飞'));
 assert.equal(await chart.locator('tbody .qc-sqe-focus').first().innerText(),'—');
 assert.match(await chart.innerText(),/2026年10月等级分布[\s\S]*当月暂无考核记录/);
 await role('lab');
 assert.deepEqual(taskResult(await metricValues(shopTable,'屈晨晨','厨电'),0),['9','9','100%']);
 assert.deepEqual(await metricValues(analysis,'屈晨晨','个护&健康'),['8','12.5%']);
 await role('pqm');
 const pqmOctober=await metricValues(pqm,'王明洋','厨电');
 await verifyRiskTips(pqm,'10','31');
 for(let index=0;index<8;index++)taskResult(pqmOctober,index);
 assert.notDeepEqual(pqmOctober.slice(0,16),pqmNovember.slice(0,16));
 await verifyLedger(page,pqm,'2026-10-01','2026-10-31');
 const system=await role('system');
 assert(await range.isVisible());
 await value.selectOption('11');
 const groupLabels=await system.locator('.qc-metric-block-title h3').allTextContents();
 assert.deepEqual(groupLabels.map(s=>s.trim()),['文件修订','内审稽核','企业标准','品质培训']);
 const revision=system.getByRole('region',{name:'文件修订',exact:true});
 assert.deepEqual((await revision.locator('th[scope="colgroup"]').allTextContents()).map(label=>label.trim()),['文件修订落地','受控分类归档数']);
 assert.equal(await revision.locator('thead .metric-help').count(),0);
 const revisionHelp=system.locator('.qc-metric-block-title').getByRole('button',{name:'查看文件修订指标口径',exact:true});
 await revisionHelp.hover();
 const revisionTip=page.locator('#metric-tooltip.metric-rule-card');
 await revisionTip.waitFor();
 assert.deepEqual(await revisionTip.locator('li h5').allTextContents(),['文件修订落地','受控分类归档数']);
 assert.match(await revisionTip.innerText(),/按时受控数 ÷ 计划数/);
 assert.match(await revisionTip.innerText(),/本期计划中有文件受控时间/);
 await revisionHelp.press('Escape');
 const completionColumns=['计划数 / 已受控','按时完成率'];
 assert.deepEqual(await revision.locator('thead tr:last-child th').allTextContents(),[...completionColumns,'流程','SOP','表单','制度']);
 const standard=system.getByRole('region',{name:'企业标准',exact:true});
 assert.deepEqual(await standard.locator('thead th').allTextContents(),['人员',...completionColumns]);
 assert.equal(await system.getByRole('region',{name:'品质培训',exact:true}).count(),0);
 const training=system.getByRole('group',{name:'品质培训汇总',exact:true});
 assert.deepEqual(await training.locator('h4').allTextContents(),['计划数 / 已培训','按时完成率']);
 const auditMetrics=['体系核查不符合项总量','不符合项整改关闭率','不符合项复发率'];
 const audit=system.getByRole('region',{name:'内审稽核',exact:true});
 assert.equal(await audit.locator('thead tr').count(),2);
 assert.equal(await audit.locator('thead th[scope="colgroup"][colspan="3"]').innerText(),'内审稽核');
 assert.equal(await audit.locator('thead .qc-fixed-person').getAttribute('rowspan'),'2');
 assert.deepEqual(await audit.locator('thead tr:last-child th').allTextContents(),auditMetrics);
 assert.deepEqual(await system.getByRole('group',{name:'内审稽核汇总',exact:true}).locator('h4').allTextContents(),auditMetrics);
 const novemberSystem=['8 / 6','50%','4','2','1','0',
  '4','50%','25%','3 / 2','33.3%','5 / 4','60%'];
 assert.deepEqual(await metricValues(system,'冯一丹'),novemberSystem.slice(0,-2));
 assert.deepEqual(await metricValues(system,'汇总'),novemberSystem);
 await range.getByRole('button',{name:'季',exact:true}).click();
 await value.selectOption('3');
 const q3=await metricValues(system,'汇总');
 assert.deepEqual(q3.slice(0,6),['0 / 0','—','0','0','0','0']);
 assert.deepEqual(q3.slice(-2),['0 / 0','—']);
 await value.selectOption('4');
 const q4=await metricValues(system,'汇总');
 assert.equal(q4[8],'20%','第四季度五条记录中有一条在第三季度有同类目同问题分类记录');
 await range.getByRole('button',{name:'年',exact:true}).click();
 const annual=await metricValues(system,'汇总');
 assert.deepEqual(annual.slice(0,2),['9 / 7','44.4%']);
 assert.equal(annual[8],'16.7%','年度与上一自然年比较');
 assert.deepEqual(annual.slice(-2),['6 / 5','66.7%'],'同名培训分别计数，延期和未开展培训不计入按时完成数');
 const pqe=await role('pqe');
 const idlePqm=await pqm.locator('table').first().elementHandle();
 const originalPqe=await pqe.locator('.qc-metrics-table').first().elementHandle();
 await refresh.click();
 assert.equal(await originalPqe.evaluate(table=>table.isConnected),false);
 assert(await idlePqm.evaluate(table=>table.isConnected),'切换岗位后刷新应保留其他岗位的结果');
 assert.equal(await value.count(),0,'切换岗位后沿用年度范围');
 const yearTotals=await metricValues(pqe,'汇总');
 assert.equal(yearTotals[1],'51 个','全年累计 9、10、11 月立项，12 月无立项');
 const summaryMeetings=pqe.locator('[data-qc-minutes-person="汇总"] b');
 assert(Number(await summaryMeetings.textContent())>15);
 await range.getByRole('button',{name:'季',exact:true}).click();
 await value.selectOption('3');
 const q3Pqe=await metricValues(pqe,'汇总');
 assert.equal(q3Pqe[1],'9 个','第三季度只有 9 月有立项');
 assert.equal(await summaryMeetings.textContent(),'6');
 await verifyLedger(page,pqe,'2026-07-01','2026-09-30','汇总','','老品');
 await value.selectOption('4');
 assert.equal((await metricValues(pqe,'汇总'))[1],'42 个','第四季度累计 10、11 月立项，12 月无立项');
 await range.getByRole('button',{name:'月',exact:true}).click();
 await value.selectOption('11');
 assert.equal(await pqe.locator('.qc-metrics-table').count(),1);
 const oldProduct=pqe.getByRole('region',{name:'老品品质',exact:true});
 const meetings=pqe.getByRole('group',{name:'复盘次数',exact:true});
 assert.deepEqual((await oldProduct.locator('thead tr:last-child th:not(.qc-fixed-person,.qc-fixed-chain)').allTextContents()).map(s=>s.trim()),
  ['销售量Top30 老品退货率达标率','老品整改立项数','普通整改闭环率','专项整改闭环率','整改总投入','实际盈亏']);
 await verifyAccountTips(pqe,'老品');
 assert.deepEqual(await metricValues(pqe,'杨绪平'),['95.5%','15 个','100%','80%','10,780 元','19,810 元']);
 assert.deepEqual(await metricValues(pqe,'汇总'),['93.3%','31 个','94.1%','85.7%','22,780 元','39,120 元']);
 const counts=meetings.locator('[data-qc-minutes-person]');
 assert.deepEqual(await counts.evaluateAll(buttons=>buttons.map(button=>[
  button.querySelector('span').textContent,button.querySelector('.rp-platform-count').textContent
 ])),[['全部','15'],['杨绪平','7'],['王志振','8']]);
 assert.deepEqual(await counts.locator('.rp-platform-count').evaluateAll(badges=>badges.map(badge=>getComputedStyle(badge).backgroundColor)),
  ['rgb(25, 107, 214)','rgb(238, 242, 247)','rgb(238, 242, 247)']);
 await verifyLedger(page,pqe,'2026-11-01','2026-11-30','杨绪平','清洁','老品');
 await verifyLedger(page,pqe,'2026-11-01','2026-11-30','王志振','环境','老品');
 const taskRegion=pqe.locator('#qc-pqe-supplier-tasks'),cards=taskRegion.locator('.qc-pqe-tasks > *');
 const tasks=taskRegion.locator('[data-qc-meeting-task]');
 const selectPerson=name=>meetings.locator(`[data-qc-minutes-person="${name}"]`).click();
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
 const mingtaiTasks=cards.filter({has:page.getByRole('heading',{name:'明泰',exact:true})}).locator('.qc-pqe-task-list');
 assert.equal(await mingtaiTasks.locator('.qc-pqe-task').count(),8);
 assert.deepEqual(await mingtaiTasks.evaluate(list=>{
  const header=list.previousElementSibling;
  const top=header.getBoundingClientRect().top;
  const last=list.lastElementChild;
  const visible=()=>last.getBoundingClientRect().bottom<=list.getBoundingClientRect().bottom+1;
  const clipped=!visible();
  list.scrollTop=list.scrollHeight;
  const result={clipped,reached:list.scrollTop>0&&visible(),headerFixed:header.getBoundingClientRect().top===top};
  list.scrollTop=0;
  return result;
 }),{clipped:true,reached:true,headerFixed:true});
 assert.equal(await cards.locator('.qc-pqe-task dl').count(),0);
 const deadlines=await cards.locator('.qc-pqe-task-deadline').evaluateAll(items=>items.map(item=>({
  displayed:item.textContent.trim(),
  date:item.querySelector('time').textContent.trim(),
  dueAt:item.querySelector('time').dateTime,
  meetingDate:item.closest('article').querySelector('header time').dateTime
 })));
 assert.equal(deadlines.length,await tasks.count());
 for(const {displayed,date,dueAt,meetingDate} of deadlines){
  assert.equal(displayed,date);
  assert(dueAt>meetingDate,'样例完成时限晚于会议日期');
 }
 const scroll=taskRegion.getByRole('region',{name:'供应商待办列表'});
 assert.deepEqual(await scroll.evaluate(host=>{
  const extra=host.children[1].cloneNode(true);
  host.append(extra);
  try{
   const hostBottom=()=>host.getBoundingClientRect().top+host.clientHeight;
   const visible=[...host.children].filter(card=>card.getBoundingClientRect().bottom<=hostBottom()+1).length;
   const clipped=extra.getBoundingClientRect().bottom>hostBottom();
   host.scrollTop=host.scrollHeight;
   return {visible,clipped,reached:host.scrollTop>0&&extra.getBoundingClientRect().bottom<=hostBottom()+1};
  }finally{extra.remove();host.scrollTop=0}
 }),{visible:6,clipped:true,reached:true});
 const meetingHeading=taskRegion.locator('header').first();
 const meetingHelp=meetingHeading.getByRole('button',{name:'查看复盘次数指标口径',exact:true});
 assert(await meetingHeading.evaluate(el=>{
  const [title,counts]=[...el.children].map(child=>child.getBoundingClientRect());
  return title.right<=counts.left&&counts.top<title.bottom&&Math.abs(counts.right-el.getBoundingClientRect().right)<1;
 }),'复盘次数筛选应在待办标题栏最右侧');
 assert(await taskRegion.evaluate(section=>{
  const parent=section.parentElement.getBoundingClientRect(), list=section.querySelector('.qc-pqe-tasks').getBoundingClientRect();
  return Math.abs(parent.left-list.left)<1&&Math.abs(parent.right-list.right)<1;
 }),'待办应占满原图表和待办的宽度');
 await meetingHelp.evaluate(async button=>{
  button.scrollIntoView({block:'center',behavior:'instant'});
  await new Promise(requestAnimationFrame);
 });
 await page.mouse.move(0,0);
 await meetingHelp.hover();
 await tooltip.waitFor({state:'visible'});
 assert.match(await tooltip.innerText(),/会议日期 ∈ 筛选日期/);
 await meetingHelp.press('Escape');
 const viewport=page.viewportSize();
 await page.setViewportSize({width:500,height:viewport.height});
 assert(await meetingHeading.evaluate(header=>{
  const right=header.getBoundingClientRect().right;
  return [...header.querySelectorAll('button')].every(button=>button.getBoundingClientRect().right<=right+1);
 }),'窄屏复盘次数应自动换行');
 await page.setViewportSize(viewport);
 const summaryTasks=await taskIds();
 assert(await tasks.first().isVisible());
 await selectPerson('杨绪平');
 assert.equal(await counts.nth(1).getAttribute('aria-pressed'),'true');
 assert.equal(await counts.nth(1).locator('b').evaluate(badge=>getComputedStyle(badge).backgroundColor),'rgb(25, 107, 214)');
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

 await role('pqm');
 const project=pqm.getByRole('region',{name:'项目管理',exact:true});
 const fixedWidths=()=>pqm.locator('.qc-metrics-table').evaluateAll(tables=>tables.map(table=>
  [...table.querySelectorAll('thead .qc-fixed-person,thead .qc-fixed-chain')].map(cell=>cell.getBoundingClientRect().width)));
 const expectedWidths=await fixedWidths();
 assert.equal(await project.locator('thead :is(.qc-fixed-person,.qc-fixed-chain) [data-ui-column-handle]').count(),0);
 const metric=project.locator('thead th').last();
 const metricWidth=()=>metric.evaluate(cell=>cell.getBoundingClientRect().width);
 const beforeResize=await metricWidth();
 await metric.locator('[data-ui-column-handle]').press('ArrowRight');
 const resizedWidth=await metricWidth();
 assert(Math.abs(resizedWidth-beforeResize-8)<1,'指标列仍可调宽');
 assert.deepEqual(await fixedWidths(),expectedWidths);
 await page.evaluate(()=>{
  const storageKey='dashboard-column-widths-v1';
  const saved=JSON.parse(localStorage.getItem(storageKey));
  const projectKey=Object.keys(saved).find(key=>key.includes('qc-metric-pqm'));
  saved[projectKey].splice(0,2,282,380);
  localStorage.setItem(storageKey,JSON.stringify(saved));
 });
 await page.reload();
 await page.locator('.jumpnav a[href="#qc-management"]').click();
 await section.locator('[data-qc-people-view="metrics"]').click();
 await project.locator('table.ui-table-widths').waitFor();
 assert.deepEqual(await fixedWidths(),expectedWidths,'旧列宽偏好不能改变人员与链群的列宽');
 assert.equal(await metricWidth(),resizedWidth,'已保存的指标列宽仍然有效');
 await page.setViewportSize({width:720,height:viewport.height});
 assert.deepEqual(await fixedWidths(),expectedWidths.map(()=>[78,104]),'窄屏仍采用同一人员与链群列宽');
 await page.setViewportSize(viewport);
}
