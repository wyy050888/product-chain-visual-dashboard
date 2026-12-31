import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {checkQualityDetails} from './quality-detail-drawers.mjs';

const pqmStages=['标准制定','审厂','功能手板评审','T0阶段评审','T1阶段评审','安规认证','封样评审','首单复盘'];
const labStages=['竞品测试','自研-功能手板','自选-功能手板','自研-T0','自研-T1','自研-封样','自选-封样'];

function verifyMetricModels(){
 const ctx=vm.createContext({window:{},qcIncludesChain:(_,chain)=>chain==='清洁',ppDate:date=>date,
  qcUsesDecember:()=>false,qcDecemberRows:rows=>rows,qcPqmCutoff:'2026-11-30',qcDecember:{asOf:'2026-12-03'},qcLabSnapshotDate:'2026-11-25',
  ppRiskLights:['红灯','黄灯'],qcPqmTaskNames:[],pcProjectRiskMetrics:[],qcPqmDevelopmentTypes:['自研开发','自选开发','产品迭代']});
 for(const file of ['project-panorama/10-risk-events-model.js','quality-center/02-metric-definitions.js','quality-center/02-pqm-metrics.js',
  'quality-center/02-lab-metrics.js','quality-center/02-lab-special-model.js','quality-center/02-system-values.js','quality-center/02-sqe-records.js',
  'quality-center/02-sqe-metrics.js','quality-center/02-sqe-eliminations.js','quality-center/02-sqe-assessment.js','quality-center/02-system-records.js',
  'quality-center/02-system-metrics.js','new-products/01-first-launch.js','key-products/35-product-statistics.js','quality-center/02-pqe-data.js','quality-center/04-correction-model.js','quality-center/02-pqe-metrics.js'])
  vm.runInContext(fs.readFileSync(new URL('../../src/modules/'+file,import.meta.url),'utf8'),ctx);
 const start='2026-11-01',end='2026-11-30';
 const range=[start,end],due='2026-11-20';
 const q4=['2026-10-01','2026-12-17'];
 const person={name:'窦辉身',chain:'清洁',group:'pqm'};
 ctx.filterCatalog={normalizeChain:s=>s};
 const [,normal,,invested,profit]=ctx.qcCorrectionValues(person,'新品',q4);
 const detail=ctx.qcCorrectionScope('新品普通整改','清洁',q4,{owner:person.name}).rows;
 assert.deepEqual(Array.from(detail,p=>p.id),['n06']);
 assert.deepEqual([normal.numerator,normal.denominator,invested.amount,profit.amount],[1,1,255900,5723.09]);
 const sample=detail[0];
 const initiated=['S','A','A'].map((projectGrade,i)=>({...sample,projectGrade,id:'p'+i,started:start,
  correctionType:i===2?'新品专项整改':'新品普通整改'}));
 const [ledgerSplit,,,splitCost,splitGain]=ctx.qcCorrectionValues(person,'新品',q4,initiated);
 assert.deepEqual({...ledgerSplit.gradeCounts},{S:1,A:2},'按整改项目等级拆分同一产品的不同立项');
 assert.deepEqual({...ledgerSplit.byKind},{普通整改:2,专项整改:1});
 for(const metric of [splitCost,splitGain]){
  assert.equal(metric.byKind.普通整改,2*metric.byKind.专项整改);
  assert.equal(Math.round(metric.amount*100),Math.round((metric.byKind.普通整改+metric.byKind.专项整改)*100));
 }
 for(const cycle of ['新品','老品']){
  const project={...sample,id:'a',started:'2026-10-25',correctionType:cycle+'普通整改',closureDue:start,closed:start};
  const pending={...project,started:start,closed:null};
  const [ledger,ordinary,special]=ctx.qcCorrectionValues(person,cycle,range,[
   project,{...project,id:'b',trend:[20]},{...project,id:'c',closureDue:end,closed:'2026-12-01'},
   {...pending,id:'d',closureDue:due},{...pending,id:'e',closureDue:'2026-12-01'},{...pending,id:'f',closureDue:null}
  ]);
  assert.equal(ledger.count,3,'立项数独立按立项日期统计');
  assert.deepEqual([ordinary.numerator,ordinary.denominator],[1,4],'按计划闭环日归期，含逾期和失败，排除未到期及无计划日期的项目');
  assert.equal(special.denominator,0);
 }
 const actualDates=['2026-10-31',start,end,'2026-12-01',''];
 ctx.qcPqmReturnRows=()=>[];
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
 const auditRates=(period,chain='环境')=>Array.from(ctx.qcSqeValues({name:'裴龙飞',group:'sqe',chain},period).filter(v=>v?.denominator!==undefined),ctx.qcMetricPercent);
 assert.deepEqual(auditRates(range),['—','—','—','—'],'仅授权清洁时不能统计环境的提需');
 const includesChain=ctx.qcIncludesChain;
 ctx.qcIncludesChain=(_,chain)=>chain==='环境';
 assert.deepEqual(auditRates(range),['50%','100%','50%','100%'],'只计算环境链群的提需和终审');
 ctx.qcIncludesChain=()=>true;
 assert.deepEqual(auditRates(range,''),['62.5%','60%','83.3%','60%'],'红线以全部提需为分母，终审以红线符合数为分母');
 assert.deepEqual(auditRates([end,end]),['0%','—','0%','—'],'红线待审计入提需，无红线符合时终审显示破折号');
 ctx.qcIncludesChain=includesChain;
 assert.deepEqual(Array.from(ctx.qcSqeAssessmentRows('2026',[{name:'裴龙飞'}]),row=>row[0]),['净界','川洋']);
 Object.assign(ctx,{qcPeopleState:{mode:'month'},qcSysFileRows:[],shiftDate:ctx.ppEventDateOffset,dateRangeMonthShift:()=>'2026-10'});
 const systemBlock=chain=>Array.from(ctx.qcSystemValues([{name:'冯一丹'}],range,chain).slice(6),v=>v?.count??(v?.denominator!=null?ctx.qcMetricPercent(v):v));
 assert.deepEqual(systemBlock(''),[1,'100%','100%','1 / 1','100%'],'仅汇总授权的清洁链群稽查和企标记录');
 assert.deepEqual(systemBlock('环境'),[0,'—','—','0 / 0','—'],'不能通过选择其他链群扩大授权范围');
 const eliminated=(dates,rows)=>Array.from(ctx.qcSqeEliminationStats(dates,{wholeEliminated:3},rows),
  row=>[row.annual,row.period,row.goal]);
 assert.deepEqual(eliminated(q4),[[0,0,null],[0,0,3],[0,0,null]],'两家签批中的供应商只有申请日期，未计入淘汰');
 const approved=[{factory:'甲',type:'整机',appliedOn:'2026-10-29',eliminatedOn:'2026-11-05'}];
 assert.deepEqual(eliminated(['2026-10-01','2026-10-31'],approved)[0],[0,0,null]);
 assert.deepEqual(eliminated(range,approved)[0],[1,1,null]);
 assert.deepEqual(eliminated(['2026-12-01','2026-12-18'],approved)[0],[1,0,null]);
 assert.deepEqual(eliminated(['2027-01-01','2027-02-28'])[0],[0,0,null]);
 const exit=(factory,eliminatedOn)=>({factory,type:'零部件',eliminatedOn});
 assert.deepEqual(eliminated(range,[exit('甲',start),exit('甲',end),exit('乙',end),exit('丙',''),exit('丁','2026-12-01')])[2],[2,2,null]);
 const split=ctx.qcSqeAuditValues([{redLine:'符合',juliang:'审核通过',brand:'审核通过',finalResult:'待审'},{redLine:'  '}]);
 assert.deepEqual([split[3].numerator,split[3].denominator,split[6].numerator,split[6].denominator],[1,2,0,1],'最终结果独立于聚量和品牌方终审');

 const types=['自研开发','自选开发','产品迭代','品质整改','创新研发','自选开发','产品迭代'];
 const rows=types.map((type,id)=>{
  const light=type==='品质整改'?'黄灯':'红灯';
  return {id,type,light,quality:id===5?null:'甲',manager:'乙',category:id===6?'环境':'清洁',
   started:start,lightFrom:start,ledger:[{light,recordedAt:start,closedAt:end}]};
 });
 for(const [name,expected] of [['甲',[3,0]],['乙',[0,1]]]){
  const results=ctx.qcPqmRiskValues({name},rows,[start,end]);
  for(const {lights} of results)assert.deepEqual([...lights],expected);
 }
 const old={type:'品质整改',lifecycle:'大于90天老品',category:'清洁',manager:'甲',light:'红灯',started:'2026-10-01',lightFrom:'2026-10-01',
  ledger:[{light:'黄灯',recordedAt:'2026-10-25',closedAt:start},{light:'红灯',recordedAt:end}]};
 const projects=[{},{light:'黄灯',completed:end,started:start},{type:'自研开发'},{lifecycle:'90天内新品'},{lifecycle:null},{manager:'乙'},{category:'环境'}]
  .map((fields,id)=>({...old,id,...fields}));
 ctx.shiftDate=ctx.ppEventDateOffset;
 const review=passed=>({returnAssessment:{passed}});
 assert.deepEqual({...ctx.qcPqmReturnRatio([review(true),review(false)])},{numerator:1,denominator:2});
 assert.deepEqual({...ctx.qcPqmReturnRatio([])},{numerator:0,denominator:0});
 const spu=(id,netSales,productType='老品',returnRate=6,target=6)=>({
  p:{spuId:id,category:'清洁'},identity:{target},productType,facts:{netSales,returnRate}
 });
 const rankedProducts=Array.from({length:51},(_,i)=>spu(String(i),i+1));
 const top=ctx.qcPqeTopSpus([...rankedProducts,spu('新品',100,'新品')]);
 assert.deepEqual([top.length,top[0].facts.netSales,top.at(-1).facts.netSales],[50,51,2],'先排除新品，按净销量取前 50 个 SPU');
 const testSpus=[spu('b',90,'老品',7),spu('a',90),spu('c',0),spu('d',10,'老品',0,null)];
 Object.assign(ctx,{qcPeopleState:{mode:'month'},kpmPeriodSpus:()=>testSpus,pfCategory:p=>p.category,
  kpmGradeAssessment:(_,date,platform,mode)=>{
   assert.deepEqual([date,platform,mode],[end,'all','month']);
   return {level:null};
  },upReturnTargets:({product})=>({returnTarget:product.target})});
 const pqeRecords=ctx.qcPqeMetricRecords(range);
 assert.deepEqual(Array.from(pqeRecords.top,row=>[row.id,row.attained]),[['a',true],['b',false],['d',false]],
  '无净销量不入选，同销量按 SPU 排序，实际值等于目标时达标，缺目标不判达标');
 const emptyGrade=ctx.qcPqeReturnRates(pqeRecords.top).byGrade.S;
 assert.equal(ctx.qcMetricPercent(emptyGrade),'—','未分级老品计入整体，无入选老品的等级不显示 0%');
 ctx.qcPqeSources=()=>({projects});
 const pqeLights=ctx.qcPqeValues({name:'甲'},range,pqeRecords).slice(-3);
 assert.deepEqual(Array.from(pqeLights,v=>[...v.lights]),[[1,0],[2,0],[0,2]],'PQE 仅统计本人授权链群的老品整改，按期末和事件日期分别统计');
 const [,november,,cost,gain]=ctx.qcCorrectionValues(person,'新品',range);
 assert.deepEqual([november.numerator,november.denominator,cost.amount,gain.amount],[1,1,255900,5723.09]);
 assert.equal(ctx.qcCorrectionValues({...person,name:'其他'},'新品',range)[4].amount,0);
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
  ['整改总投入','单项总投入 = 单量 ×（原始单件成本 + 改善新增单件成本）'],
  ['整改总盈亏','Σ 所选项目「总盈亏」']
 ]){
  const button=panel.getByRole('button',{name:'查看'+label+'指标口径',exact:true});
  await button.evaluate(el=>el.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
  await button.hover();
  await tip.waitFor();
  assert.equal(await tip.locator('h4').innerText(),'计算规则');
  assert((await tip.locator('.ip-overview-rule-summary').innerText()).includes(formula));
  assert.equal(await tip.getByRole('link',{name:'《产品整改收益核算 （PQM&PQE）》'}).getAttribute('href'),'https://alidocs.dingtalk.com/i/nodes/Amq4vjg890Z9O2g5ID5MznbDJ3kdP0wQ');
  assert.deepEqual(await tip.locator('li h5').allTextContents(),['统计范围','人员关联']);
  assert.equal(await tip.locator('li p').first().innerText(),'周期 =「'+cycle+'」');
  assert.match(await tip.locator('li p').last().innerText(),/PQM\/PQE/);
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
    (label!=='内审稽查'||!cell.matches('[scope="colgroup"][colspan="3"]')))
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
 assert.equal(await range.locator('[data-qc-period-mode="quarter"]').getAttribute('aria-pressed'),'true');
 assert.equal(await range.locator('[data-qc-period-value]').inputValue(),'4');
 await range.locator('[data-qc-period-mode="month"]').click();
 await range.locator('[data-qc-period-value]').selectOption('11');
 assert.deepEqual(await section.locator('.qc-role-toolbar [role="tab"]').allTextContents(),
  ['全部','PQM','PQE','SQE','实验室工程师','体系工程师']);
 const refresh=section.locator('.pc-people-toolbar').getByRole('button',{name:'刷新数据源',exact:true});
 assert(await refresh.isVisible());
 await section.locator('[data-qc-metric-all]').click();
 assert.equal(await section.locator('.qc-role-overview:visible').count(),5);
 assert.deepEqual(await section.locator('[data-qc-metric-panel]:visible').evaluateAll(panels=>panels.map(panel=>panel.dataset.qcMetricPanel)),
  ['pqm','pqe','sqe','lab','system']);
 const labOverview=section.locator('#qc-role-lab-summary');
 assert.equal(await labOverview.getByText('重复缺陷闭环率（按链群）',{exact:true}).count(),0);
 assert.equal(await labOverview.locator('[data-qc-card-section="店铺拍单测试"]').getByText('重复缺陷闭环率',{exact:true}).count(),1);
 assert.equal(await section.locator('[data-qc-role-person]:visible').count(),0);
 const chainFilter=section.locator('.qc-overview-chains');
 const selectChain=name=>chainFilter.getByRole('button',{name,exact:true}).click();
 const summaryRoles=()=>section.locator('[data-qc-metric-panel]:visible').evaluateAll(nodes=>nodes.map(n=>n.dataset.qcMetricPanel));
 assert.deepEqual(await chainFilter.locator('button').allTextContents(),['全部','清洁','厨电','环境','个护&健康']);
 const pqmSummary=section.locator('#qc-role-pqm-summary');
 const launchAll=await pqmSummary.locator('.overview').innerText();
 const exits=section.locator('#qc-role-sqe-summary .qc-sqe-exits');
 assert.deepEqual(await exits.locator('.qc-exit-count').allTextContents(),Array(3).fill('0 家'));
 assert.equal(await exits.locator('.qc-exit-count .target-missed').count(),0,'月度不套用季度或年度淘汰目标');
 assert.deepEqual(await exits.locator('.qc-exit-item small').allTextContents(),Array(3).fill('年累计 0 家'));
 await selectChain('厨电');
 assert.equal(await exits.count(),0,'清单未标注链群，不重复显示岗位总额');
 assert.deepEqual(await summaryRoles(),['pqm','pqe','sqe','lab','system']);
 const checkChainSections=async (audit,standard,bases)=>{
  const sections=section.locator('#qc-role-system-summary [data-qc-card-section]');
  assert.deepEqual(await sections.evaluateAll(nodes=>nodes.map(n=>n.dataset.qcCardSection)),['内审稽查','企标文件']);
  assert.deepEqual(await sections.first().locator('dd').allTextContents(),audit);
  assert.deepEqual(await sections.last().locator('dd').allTextContents(),standard);
  const sqe=section.locator('#qc-role-sqe-summary');
  assert.deepEqual(await sqe.locator('.qc-audit-basis>span').allTextContents(),bases);
  assert.equal(await sqe.locator('.qc-audit-table tbody tr').count(),6);
 };
 await checkChainSections(['1 项','0%','0%'],['1 / 0','0%'],['通过 1 / 提需 2','最终通过 1 / 红线符合 1','通过 1 / 提需 1','最终通过 0 / 红线符合 1']);
 const returnsMetric=pqmSummary.locator('[data-pc-metric="returns"] .figure [data-qc-quality-detail]');
 assert.equal(await returnsMetric.innerText(),'—');
 assert.notEqual(await pqmSummary.locator('.overview').innerText(),launchAll);
 await returnsMetric.click();
 const chainDrawer=page.locator('#dialogbody .qc-quality-detail');
 assert.equal(await chainDrawer.locator('[data-qcd-filter=chain][aria-pressed=true]').getAttribute('value'),'厨电');
 assert.equal(await chainDrawer.locator('[data-qcd-state="全部"] span').innerText(),'0');
 await page.keyboard.press('Escape');
 await chainDrawer.waitFor({state:'hidden'});
 await checkQualityDetails(page,pqmSummary.locator('.fix tbody tr').first(),[['closure','新品','普通整改']]);
 await selectChain('清洁');
 assert.deepEqual(await summaryRoles(),['pqm','pqe','sqe','lab','system']);
 await checkChainSections(['1 项','100%','100%'],['1 / 1','100%'],['通过 2 / 提需 2','最终通过 0 / 红线符合 2','通过 2 / 提需 2','最终通过 1 / 红线符合 2']);
 await selectChain('环境');
 assert.deepEqual(await summaryRoles(),['pqm','pqe','sqe','lab','system']);
 await checkChainSections(['1 项','100%','0%'],['1 / 1','0%'],['通过 1 / 提需 2','最终通过 1 / 红线符合 1','通过 1 / 提需 2','最终通过 1 / 红线符合 1']);
 await selectChain('个护&健康');
 await checkChainSections(['1 项','0%','0%'],['0 / 0','—'],['通过 1 / 提需 2','最终通过 1 / 红线符合 1','通过 1 / 提需 1','最终通过 1 / 红线符合 1']);
 await selectChain('全部');
 assert.equal(await pqmSummary.locator('.overview').innerText(),launchAll);
 assert.equal(await summaryRoles().then(roles=>roles.length),5);
 const auditColumns=['已审数','通过数','待审数'];
 const checkAuditCards=async scope=>{
  const cards=scope.locator('.qc-audit-stats:visible');
  assert.deepEqual(await cards.locator('.qc-audit-heading>span:first-child').allTextContents(),
   ['整机','零部件'].flatMap(kind=>['红线审核通过率',kind+'终审通过率']));
  assert.deepEqual(await cards.locator('small').allTextContents(),['目标 50%','目标 60%','目标 50%','目标 60%']);
  assert.deepEqual(await cards.locator('.qc-audit-heading .green').allTextContents(),['62.5%','60%','83.3%','60%']);
  assert.deepEqual(await cards.locator('.qc-audit-basis>span').allTextContents(),
   ['通过 5 / 提需 8','最终通过 3 / 红线符合 5','通过 5 / 提需 6','最终通过 3 / 红线符合 5']);
  const tables=scope.locator('.qc-audit-table:visible');
  assert.deepEqual(await tables.locator('thead th').allTextContents(),Array(2).fill(['审核环节',...auditColumns]).flat());
  assert.deepEqual(await tables.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(cell=>cell.textContent))),
   [['红线审核','6','5','2'],['聚量终审','5','5','0'],['品牌方终审','4','3','1'],
    ['红线审核','5','5','1'],['聚量终审','4','3','1'],['品牌方终审','3','3','0']]);
  assert(await cards.evaluateAll(nodes=>nodes.every(node=>node.scrollWidth<=node.clientWidth+1)),'审核指标不得溢出');
 };
 await checkAuditCards(section.locator('#qc-role-sqe-summary'));
 const productCounts=async scope=>{
  const nodes=scope.locator('.rates :is([data-pc-metric=first],[data-pc-metric=returns]) .qnote em,.fix tbody td:nth-child(3)');
  return (await nodes.allTextContents()).map(text=>text.match(/\d+/g).map(Number).reverse());
 };
 for(const role of ['pqm','pqe','lab','sqe','system']){
  await section.locator(`[data-qc-metric="${role}"]`).click();
  assert.equal(await chainFilter.isVisible(),['pqm','pqe'].includes(role));
  const panel=section.locator(`#qc-metric-${role}`);
  assert(await panel.locator('.qc-role-overview').isVisible());
  assert.equal(await panel.locator('.qc-role-overview > .qc-card-groups').count(),role==='lab'?1:0,'实验室汇总沿用人员卡布局');
  for(const card of await panel.locator('[data-qc-role-person]').all()){
   const tabs=card.locator('[data-qc-card-chain]');
   if(await card.locator('[data-qc-card-chain-panel]').count()===1){
    assert.equal(await tabs.count(),0,'单链群无切换入口');
   }else{
    assert.equal(await tabs.first().innerText(),'全部');
    assert.equal(await tabs.first().getAttribute('aria-pressed'),'true');
    assert.equal(await card.locator('[data-qc-card-chain-panel]:visible').count(),1);
   }
  }
  assert(await panel.locator('[data-qc-role-person]:visible').count()>0,role+' 显示人员卡');
  if(role==='pqm'||role==='pqe'){
   const layouts=await panel.locator('.qc-focus:visible').evaluateAll(cards=>cards.map(card=>{
    const origin=card.getBoundingClientRect();
    return Array.from(card.querySelectorAll('h4,.deck,.oldbody,.fixTop,.qc-card-risks dl'),section=>{
     const r=section.getBoundingClientRect();
     return [section.tagName,Math.round(r.left-origin.left),Math.round(r.top-origin.top),Math.round(r.width),Math.round(r.height)];
    });
   }));
   assert.equal(layouts.length,1+await panel.locator('[data-qc-role-person]').count());
   for(const layout of layouts.slice(1))assert.deepEqual(layout,layouts[0],role+' 个人卡与岗位汇总分区对齐');
   for(const card of await panel.locator('[data-qc-role-person]').all()){
    const owner=await card.getAttribute('data-qc-role-person');
    for(const group of await card.locator('[data-qc-card-chain-panel]').all()){
     assert.equal(await group.locator('.qc-focus.'+role).count(),1);
     assert.equal(await group.locator('[data-qc-ledger-person]').getAttribute('data-qc-ledger-person'),owner);
     assert.ok(await group.locator('[data-qc-quality-detail]').evaluateAll((nodes,name)=>nodes.every(n=>n.dataset.owner===name),owner));
    }
   }
  }
  if(role==='lab'){
   const layouts=await panel.locator('.qc-card-groups:visible').evaluateAll(groups=>groups.map(group=>{
    const origin=group.getBoundingClientRect();
    return Object.fromEntries([...group.children].map(section=>{
     const rect=section.querySelector('h4').getBoundingClientRect();
     return [section.dataset.qcCardSection,[Math.round(rect.left-origin.left),Math.round(rect.top-origin.top)]];
    }));
   }));
   assert.deepEqual(await labOverview.locator('.qc-stage-table thead th').allTextContents(),['环节','总任务','已测试','按时完成率','合格率']);
   assert.deepEqual(await labOverview.locator('.qc-stage-table tbody th').allTextContents(),
    ['自研-功能手板','自选-功能手板','自研-T0','自研-T1','自研-封样','自选-封样']);
   assert.deepEqual(await labOverview.locator('[data-qc-card-section]').evaluateAll(nodes=>nodes.map(node=>node.dataset.qcCardSection)),
    ['竞品测试','新品测试','店铺拍单测试','市场问题机分析']);
   assert.deepEqual(await panel.locator('.qc-person-groups:visible .qc-stage-table').first().locator('thead th').allTextContents(),['环节','总任务','已测试','按时完成率','合格率']);
   // 部分人员只负责部分测试，缺少的分区不留空位。
   const fullCards=layouts.filter(layout=>Object.keys(layout).length===4);
   assert(fullCards.length>1);
   assert(fullCards[0]['新品测试'][0]<fullCards[0]['竞品测试'][0]);
   for(const layout of fullCards)assert.deepEqual(layout,fullCards[0],'实验室岗位汇总和人员卡各区标题对齐');
   const labCard=panel.locator('[data-qc-role-person="韩强强"]');
   const labTabs=labCard.locator('[data-qc-card-chain]');
   const shop='[data-qc-card-section="店铺拍单测试"]';
   const shopLabels=await labOverview.locator(shop+' dt>span').allTextContents();
   const personalShops=panel.locator('.qc-person-groups '+shop);
   assert(await personalShops.count()>0);
   for(const labels of await personalShops.evaluateAll(nodes=>nodes.map(node=>
    [...node.querySelectorAll('dt>span')].map(label=>label.textContent)))){
    assert.deepEqual(labels,shopLabels,'个人全部与单链群均保留重复缺陷闭环率');
   }
   const counts=await labCard.locator('[data-qc-card-chain-panel]').evaluateAll(panels=>panels.map(p=>
    [...p.querySelectorAll('.qc-stage-table tbody tr')].reduce((n,row)=>n+Number(row.cells[1].textContent),0)));
   assert(counts.length>=3);
   assert.equal(counts[0],counts.slice(1).reduce((a,b)=>a+b,0),'全部合计本人各链群测试任务');
   await labTabs.nth(1).click();
   assert.equal(await labCard.locator('[data-qc-card-chain-panel]:visible').getAttribute('data-qc-card-chain-panel'),'1');
   await labTabs.first().click();
   assert.equal(await labCard.locator('[data-qc-card-chain-panel]:visible').getAttribute('data-qc-card-chain-panel'),'0');
  }
  if(role==='system'){
   for(const card of [panel.locator('.qc-role-overview'),panel.locator('[data-qc-role-person="冯一丹"]')]){
    const stats=card.locator('[data-qc-card-section="内审稽查"]');
    assert.deepEqual(await stats.locator('dt').allTextContents(),['体系核查不符','不符整改关闭率','不符整改复发率']);
    assert.deepEqual(await stats.locator('dd').allTextContents(),['4 项','50%','25%']);
   }
  }
  if(role==='sqe'){
   assert.equal(await panel.locator('.qc-sqe-exits:visible').count(),1);
   assert(await exits.isVisible());
   const exitHelp=exits.getByRole('button',{name:'查看淘汰供应商统计口径'});
   await exitHelp.hover();
   const exitTip=page.locator('#metric-tooltip.metric-rule-card');
   await exitTip.waitFor();
   assert.equal(await exitTip.getByRole('link',{name:'《供应商审核表-淘汰表》',exact:true}).getAttribute('href'),'https://alidocs.dingtalk.com/i/nodes/R4GpnMqJzGOgPAMZCnGXk9dk8Ke0xjE3');
   assert.match(await exitTip.innerText(),/按「淘汰日期」统计.*「申请日期」.*不计入/);
   await exitHelp.press('Escape');
   await checkAuditCards(panel.locator('.qc-role-overview'));
   await checkAuditCards(panel.locator('[data-qc-role-person="裴龙飞"]'));
  }
  if(role==='pqe'){
   const amounts='.fixTop>div:nth-last-child(-n+2) strong';
   const money=panel.locator('.qc-role-overview .fixTop>div:nth-last-child(-n+2) strong');
   assert.deepEqual(await money.allTextContents(),['98.67 万元','2.37 万元']);
   const yang=panel.locator('[data-qc-role-person="杨绪平"]');
   const personalMoney=yang.locator('.qc-person-groups:visible '+amounts);
   assert.deepEqual(await personalMoney.allTextContents(),['96.37 万元','2.46 万元']);
   await yang.getByRole('button',{name:'清洁',exact:true}).click();
   assert.deepEqual(await personalMoney.allTextContents(),['78.07 万元','2.38 万元']);
   await yang.getByRole('button',{name:'全部',exact:true}).click();
   await checkQualityDetails(page,panel.locator('[data-qc-role-person="杨绪平"] .qc-person-groups:visible'),[['closure','老品','普通整改'],['closure','老品','专项整改']]);
   assert.deepEqual(await productCounts(panel.locator('.qc-role-overview')),[[1,1],[3,1]]);
   assert.deepEqual(await productCounts(panel.locator('[data-qc-role-person="杨绪平"] .qc-person-groups:visible')),[[1,1],[2,1]]);
   assert.deepEqual(await productCounts(panel.locator('[data-qc-role-person="王志振"] .qc-person-groups:visible')),[[0,0],[1,0]]);
   for(const card of await panel.locator('.qc-focus:visible').all()){
    assert.match(await card.locator('.fix').innerText(),/闭环率目标 100%/);
    assert.deepEqual(await card.locator('.fix tbody td:first-child').evaluateAll(nodes=>nodes.map(n=>n.firstChild.textContent.trim())),['普通整改','专项整改']);
   }
   const gradeRows=scope=>scope.locator('.qc-focus .oldbody tbody tr').evaluateAll(rows=>
    rows.map(row=>[...row.cells].map(cell=>cell.textContent.trim())));
   // 2026 年 11 月公司在售老品不足 50，个人汇总含其负责的全部链群。
   const checkOld=async(scope,counts,percent,grades)=>{
    assert.deepEqual((await scope.locator('.oldscore').textContent()).match(/\d+/g).slice(0,2),counts);
    assert.equal(await scope.locator('.ring strong').innerText(),percent);
    assert.deepEqual(await gradeRows(scope),grades);
   };
   await checkOld(panel.locator('.qc-role-overview'),['3','27'],'11.1%',[['S级','11','3','27.3%'],['A级','9','0','0%']]);
   await checkOld(yang.locator('.qc-person-groups:visible'),['1','4'],'25%',[['S级','3','1','33.3%'],['A级','1','0','0%']]);
   await checkOld(panel.locator('[data-qc-role-person="王志振"] .qc-person-groups:visible'),['2','23'],'8.7%',[['S级','8','2','25%'],['A级','8','0','0%']]);
   const risks=panel.locator('.qc-role-overview .qc-card-risks');
   assert.equal(await risks.locator('small').textContent(),'仅统计老品整改项目');
   assert.equal(await risks.locator('dd').count(),3);
   for(const card of await panel.locator('[data-qc-role-person] .qc-person-groups:visible').all())assert.equal(await card.locator('.qc-card-risks dd').count(),3);
  }
 }
 await section.locator('[data-qc-metric="pqm"]').click();
 const pqmOverview=section.locator('#qc-role-pqm-summary');
 const launch=pqmOverview.locator('.overview');
 assert.match(await launch.locator('h4').first().innerText(),/新品表现/);
 const labels=['新品GSV','新品利润率','新品销售成功率','新品上线及时率'];
 assert.deepEqual(await launch.locator('h5').evaluateAll(ns=>ns.map(n=>n.firstChild.textContent.replaceAll(' ',''))),[...labels,'新品品质成功率','新品退货目标达成率']);
 await selectChain('厨电');
 assert.deepEqual(await section.locator('#qc-metric-pqm [data-qc-role-person]').evaluateAll(nodes=>nodes.map(n=>n.dataset.qcRolePerson)),['王明洋']);
 assert.deepEqual(await section.locator('#qc-metric-pqm .overview').evaluateAll(nodes=>nodes.map(n=>n.dataset.scope)),['厨电','厨电']);
 await selectChain('全部');
 assert.equal(await pqmOverview.locator('.overview').innerText(),launchAll);
 const breakdown=pqmOverview.locator('.fix');
 const count=Number(await breakdown.locator('[data-drill-value]').first().textContent());
 const splitCounts=await breakdown.locator('.grades strong,tbody td:nth-child(2) b').evaluateAll(ns=>ns.map(n=>parseInt(n.textContent)));
 assert.equal(splitCounts.length,4);
 assert.equal(Number(splitCounts[0])+Number(splitCounts[1]),count);
 assert.equal(Number(splitCounts[2])+Number(splitCounts[3]),count);
 assert.equal(await breakdown.locator('.fixTop>div:nth-last-child(-n+2) strong,tbody td:nth-last-child(-n+2)').count(),6);
 assert.deepEqual(await pqmOverview.locator('[data-qc-card-section]').evaluateAll(nodes=>nodes.map(node=>node.dataset.qcCardSection)),['新品品质','新品开发','项目管理']);
 assert.deepEqual(await pqmOverview.locator('.qc-stage-table thead th').allTextContents(),['环节','总任务','已完成','按时完成率']);
 assert.equal(await pqmOverview.locator('.qc-stage-table tbody tr').count(),8);
 assert.equal(await pqmOverview.locator('.rates .figure [data-qc-quality-detail],.fix [data-qc-quality-detail],.fix [data-qc-ledger-cycle],.fixTop .qc-money-unit').count(),7);
 assert.deepEqual(await productCounts(pqmOverview),[[12,7],[21,13],[2,1],[2,1]],'闭环率统计当期应闭环项目，含上月立项的普通整改');
 assert.deepEqual(await pqmOverview.locator('.rates :is([data-pc-metric=first],[data-pc-metric=returns]) .qnote span').allTextContents(),['目标 100%','目标 100%']);
 assert.match(await breakdown.innerText(),/闭环率目标 100%/);
 assert.deepEqual(await pqmOverview.locator('.figure.red [data-qc-quality-detail] [data-drill-value],.fix .red [data-drill-value]').allTextContents(),['58.3%','61.9%','50%','50%']);
 await checkQualityDetails(page,pqmOverview,[['first'],['returns'],['closure','新品','普通整改'],['closure','新品','专项整改']]);
 const anchors=section.getByRole('navigation',{name:'岗位人员指标导航'});
 await anchors.getByRole('link',{name:'王明洋',exact:true}).click();
 const person=section.locator('[data-qc-role-person="王明洋"]');
 assert.equal(await anchors.getByRole('link',{name:'王明洋',exact:true}).getAttribute('aria-current'),'location');
 assert(await person.evaluate(node=>document.activeElement===node));
 assert.deepEqual(await person.locator('[data-qc-card-chain]').allTextContents(),['全部','厨电','个护&健康']);
 const combined=person.locator('.qc-person-groups:visible');
 assert.deepEqual(await combined.locator('.overview h5').allTextContents(),await launch.locator('h5').allTextContents());
 assert.equal(await combined.locator('.overview').getAttribute('data-scope'),'厨电|个护&健康');
 assert.deepEqual(await productCounts(combined),[[4,2],[6,2],[0,0],[1,0]]);
 assert.equal(await combined.locator('.figure [data-qc-quality-detail="returns"]').innerText(),'33.3%','厨电无在池新品，个护 2/6');
 assert.deepEqual(await combined.locator('.qc-stage-table tbody tr').first().locator('td').allTextContents(),['4','4','75%']);
 await checkQualityDetails(page,combined,[['first'],['returns'],['closure','新品','普通整改'],['closure','新品','专项整改']]);
 await person.getByRole('button',{name:'厨电',exact:true}).click();
 assert.equal(await combined.locator('.overview').getAttribute('data-scope'),'厨电');
 assert.equal(await combined.locator('[data-pc-metric=first] .figure:not(.red) [data-drill-value]').innerText(),'100%','个人品质达标时和汇总使用同一状态');
 await person.getByRole('button',{name:'个护&健康',exact:true}).click();
 assert.equal(await person.getByRole('button',{name:'个护&健康',exact:true}).getAttribute('aria-pressed'),'true');
 assert.deepEqual((await productCounts(person.locator('.qc-person-groups:visible'))).slice(0,2),[[2,0],[6,2]]);
 assert.equal(await combined.locator('.figure [data-qc-person-value],.fix [data-qc-person-value],.fix [data-qc-ledger-cycle],.fixTop .qc-money-unit').count(),7);
 assert.deepEqual(await combined.locator('.rates :is([data-pc-metric=first],[data-pc-metric=returns]) .qnote span').allTextContents(),['目标 100%','目标 100%']);
 assert.match(await combined.locator('.fix').innerText(),/闭环率目标 100%/);
 assert.deepEqual(await combined.locator('.figure.red [data-qc-quality-detail] [data-drill-value],.fix .red [data-drill-value]').allTextContents(),['0%','33.3%','0%']);
 assert.equal(await combined.locator('.fix tbody tr').first().locator('.muted').textContent(),'—','没有到期的普通整改不显示百分比');
 assert.equal(await section.getByRole('button',{name:'人员对比表',exact:true}).count(),0);
 await refresh.click();
 assert(await section.locator('#qc-role-pqm-summary').isVisible());
 assert(await anchors.isVisible());
 assert.equal(await section.locator('[data-qc-role-comparison]:visible').count(),0);
 // 表格不再有页面入口，以下单独验证表格组件的取数、滚动与列宽。
 const mountComparisonFixture=()=>page.addStyleTag({content:`
  #qc-management [data-qc-role-cards],#qc-management .qc-role-anchors{display:none!important}
  #qc-management [data-qc-role-comparison]{display:block!important}
 `});
 await mountComparisonFixture();
 await section.locator('[data-qc-metric-all]').click();
 const populatedRoles=await section.locator('[data-qc-metric-panel]:visible:has(.qc-metrics-table)').evaluateAll(
  panels=>panels.map(panel=>panel.dataset.qcMetricPanel).sort());
 assert.deepEqual(populatedRoles,['lab','pqe','pqm','sqe','system'],'全部岗位应展示指标表');
 await section.locator('[data-qc-metric="pqm"]').click();
 const scrolling=await section.evaluate(async host=>{
  const toolbar=host.querySelector('.qc-role-toolbar');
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
 assert(scrolling.deltas[0]<scrolling.distance&&Math.abs(scrolling.deltas[1]-scrolling.distance)<2,'岗位栏吸顶，指标表头随页面滚动');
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
  assert.equal(await panel.locator('.qc-metrics-table thead [data-nsp-kpi="新品退货目标达成率"]').count(),key==='pqm'?1:0);
  assert.equal(await panel.locator('.qc-metrics-table thead .metric-help:not([data-qc-rule],[data-nsp-kpi])').count(),['pqm','pqe'].includes(key)?3:0);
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
 const originalPqm=await pqm.locator('.qc-metrics-table').first().elementHandle();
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
 const singleHeads=pqm.locator('.qc-metrics-table thead tr:first-child th[scope="col"]:not(.qc-fixed-person,.qc-fixed-chain)');
 assert.deepEqual((await singleHeads.allTextContents()).map(text=>text.trim()),['新品品质成功率','新品退货目标达成率','新品整改立项数','普通整改闭环率','专项整改闭环率','整改总投入','整改总盈亏','项目红 / 黄灯数','新增红 / 黄灯风险数','闭环红 / 黄灯风险数']);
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
 const help=pqm.getByRole('button',{name:'查看新品品质成功率指标口径',exact:true});
 await help.evaluate(button=>button.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
 await help.hover();
 const tooltip=page.locator('#metric-tooltip');
 await tooltip.waitFor({state:'visible'});
 assert.match(await tooltip.innerText(),/应复盘新品数/);
 await help.press('Escape');
 const reviewHelp=pqm.getByRole('button',{name:'查看新品退货目标达成率指标口径',exact:true});
 await reviewHelp.hover();
 await tooltip.waitFor({state:'visible'});
 assert.match(await tooltip.innerText(),/达标新品数 ÷ 纳入考核的新品数.*按本季 GSV.*全平台合计最高的 SPU.*主销平台实际总退 ≤ 该平台目标总退/s);
 await reviewHelp.press('Escape');
 const pqmNovember=await metricValues(pqm,'王明洋','厨电');
 const personalCare=await metricValues(pqm,'王明洋','个护&健康');
 assert.equal(pqmNovember.length,26);
 assert.deepEqual(pqmNovember.slice(-3),['4 / 2','4 / 4','3 / 4']);
 assert.deepEqual(personalCare.slice(-3),['1 / 2','3 / 4','3 / 4']);
 for(let index=0;index<8;index++)taskResult(pqmNovember,index);
 assert.deepEqual(taskResult(pqmNovember,0),['2','2','50%']);
 assert.deepEqual(taskResult(personalCare,0),['2','2','100%']);
 assert.deepEqual(taskResult(pqmNovember,4),['2','2','50%']);
 assert.deepEqual(pqmNovember.slice(16,21),['100%','—','0 个','—','—']);
 assert.deepEqual(personalCare.slice(16,21),['0%','33.3%','1 个','—','0%']);
 const total=await metricValues(pqm,'汇总');
 const moneyRows=await pqm.getByRole('region',{name:'新品品质',exact:true}).locator('tbody:not(.pc-data-total) tr').evaluateAll(rows=>
  rows.map(row=>Array.from(row.querySelectorAll('td:not(.qc-fixed-chain)')).slice(-2).map(cell=>cell.textContent.trim())));
 for(const [i,cell] of total.slice(21,23).entries()){
  const yuan=s=>Number(s.replaceAll(',','').replace(/ 元$/,''));
  assert.match(cell,/^-?[\d,]+\.\d{2} 元$/);
  assert.equal(Math.round(yuan(cell)*100),moneyRows.reduce((sum,row)=>sum+Math.round(yuan(row[i])*100),0));
 }
 assert.deepEqual(taskResult(total,0),['11','10','63.6%']);
 assert.deepEqual(total.slice(-3),['17 / 16','23 / 23','23 / 23']);
 await verifyLedger(page,pqm,'2026-11-01','2026-11-30','汇总');
 await verifyLedger(page,pqm,'2026-11-01','2026-11-30');
 await verifyLedger(page,pqm,'2026-11-01','2026-11-30','窦辉身','清洁');

 const lab=await role('lab');
 assert.deepEqual(await lab.locator('.qc-metrics-scroll').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label'))),['竞品测试','新品测试','店铺拍单测试','市场问题机分析']);
 const competitorTable=lab.getByRole('region',{name:'竞品测试',exact:true});
 assert.deepEqual(await competitorTable.locator('thead th:not(.qc-fixed-person,.qc-fixed-chain)').allTextContents(),['总任务 / 已测试','按时完成率']);
 assert.deepEqual(await lab.getByRole('group',{name:'竞品测试汇总',exact:true}).locator('h4').allTextContents(),['总任务 / 已测试','按时完成率']);
 const sampleTable=lab.getByRole('region',{name:'新品测试',exact:true});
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
 const sampleHelp=lab.locator('.qc-metric-block-title').getByRole('button',{name:'查看新品测试指标口径',exact:true});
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
 assert.deepEqual(await tooltip.locator('a').evaluateAll(nodes=>nodes.map(a=>[a.textContent,a.href,a.target])),[
  ['《实验室自研品测试记录》','https://alidocs.dingtalk.com/i/nodes/9bN7RYPWdMPDxklec69yxnAYVZd1wyK0','_blank'],
  ['《实验室自选品测试台帐》','https://alidocs.dingtalk.com/i/nodes/LeBq413JAwOay0zYcLdYyoPXWDOnGvpb','_blank']
 ]);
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
  '按时完成率 = 计划月内完成测试数 ÷ 本期计划拍单数 × 100%',
  '按计划拍单月份纳入，有拍单测试日期即计为已测试。'
 ]);
 assert.match(await tooltip.locator('li p').nth(1).innerText(),/按实际测试日期统计.*测试合格数 ÷ 本期完成测试数/);
 assert.match(await tooltip.locator('li p').last().innerText(),/闭环日期在筛选期内[\s\S]*仅按链群统计/);
 const shopLedger=tooltip.getByRole('link',{name:'《实验室拍单测试记录》',exact:true});
 assert.equal(await shopLedger.getAttribute('href'),'https://alidocs.dingtalk.com/i/nodes/pYLaezmVNeGpmELki5eg9DMPWrMqPxX6');
 await shopHelp.press('Escape');
 assert.deepEqual(taskResult(await metricValues(competitorTable,'屈晨晨','厨电'),0),['3','3','100%']);
 assert.deepEqual(taskResult(await metricValues(competitorTable,'屈晨晨','个护&健康'),0),['8','8','87.5%']);
 assert.deepEqual((await metricValues(sampleTable,'屈晨晨','清洁')).slice(0,3),['1 / 1','100%','0%']);
 assert.deepEqual((await metricValues(lab,'汇总')).slice(-2),['83','30.1%']);
 const sqe=await role('sqe');
 assert.deepEqual((await sqe.locator('.qc-metric-block-title h3').allTextContents()).map(label=>label.trim()),['新供应商验厂（整机）','新供应商验厂（零部件）','核心整机供应商月度考核']);
 for(const kind of ['整机','零部件']){
  const title='新供应商验厂（'+kind+'）';
  const audit=sqe.getByRole('region',{name:title,exact:true});
  assert.equal(await audit.locator('thead tr').count(),2);
  assert.deepEqual((await audit.locator('thead th[scope="colgroup"]').allTextContents()).map(label=>label.trim()),
   ['红线审核',kind+'终审','聚量终审','品牌方终审']);
  assert.deepEqual((await audit.locator('thead tr:last-child th').allTextContents()).map(label=>label.trim()),
   [...auditColumns,'通过率','红线符合数','最终通过数','通过率',...auditColumns,...auditColumns]);
  assert.equal(await audit.locator('thead .metric-help').count(),0);
  const help=sqe.locator('.qc-metric-block-title').getByRole('button',{name:'查看'+title+'指标口径',exact:true});
  await help.hover();
  const tip=page.locator('#metric-tooltip.metric-rule-card');
  await tip.waitFor();
  assert.deepEqual(await tip.locator('li h5').allTextContents(),['红线审核','聚量终审、品牌方终审',kind+'终审']);
  assert.match(await tip.innerText(),/红线符合数 ÷ 提需数.*目标 50%[\s\S]*最终通过数 ÷ 红线符合数.*目标 60%/);
  assert.equal(await tip.getByRole('link',{name:kind==='整机'?'《供应商审核-整机审核表》':'《供应商审核-零部件审核表》'}).getAttribute('href'),kind==='整机'?'https://alidocs.dingtalk.com/i/nodes/wva2dxOW4YkqOjK3IL24kZQmVbkz3BRL':'https://alidocs.dingtalk.com/i/nodes/Exel2BLV5zgqON4ptqOvPdENJgk9rpMq');
  await help.press('Escape');
 }
 assert.deepEqual(await metricValues(sqe,'汇总'),[
  '6','5','2','62.5%','5','3','60%','5','5','0','4','3','1',
  '5','5','1','83.3%','5','3','60%','4','3','1','3','3','0']);
 assert.deepEqual((await metricValues(sqe,'裴龙飞','环境')).slice(0,7),['1','1','1','50%','1','1','100%']);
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
 assert.deepEqual(await metricValues(sqe,'汇总'),[
  '2','2','0','100%','2','1','50%','1','1','1','1','1','0',
  '1','1','0','100%','1','0','0%','1','0','0','0','0','0']);
 assert.deepEqual((await metricValues(sqe,'裴龙飞','清洁')).slice(0,7),['1','1','0','100%','1','0','0%']);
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
 assert.deepEqual(groupLabels.map(s=>s.trim()),['管理文件','内审稽查','企标文件','品质培训']);
 const revision=system.getByRole('region',{name:'管理文件',exact:true});
 assert.deepEqual((await revision.locator('th[scope="colgroup"]').allTextContents()).map(label=>label.trim()),['文件修订落地','受控分类归档数']);
 assert.equal(await revision.locator('thead .metric-help').count(),0);
 const revisionHelp=system.locator('.qc-metric-block-title').getByRole('button',{name:'查看管理文件指标口径',exact:true});
 await revisionHelp.hover();
 const revisionTip=page.locator('#metric-tooltip.metric-rule-card');
 await revisionTip.waitFor();
 assert.deepEqual(await revisionTip.locator('li h5').allTextContents(),['文件修订落地','受控分类归档数']);
 assert.match(await revisionTip.innerText(),/按时受控数 ÷ 计划数/);
 assert.match(await revisionTip.innerText(),/已记录受控时间即计为已受控/);
 await revisionHelp.press('Escape');
 const completionColumns=['计划数 / 已受控','按时完成率'];
 assert.deepEqual(await revision.locator('thead tr:last-child th').allTextContents(),[...completionColumns,'流程','SOP','表单','制度']);
 const standard=system.getByRole('region',{name:'企标文件',exact:true});
 assert.deepEqual(await standard.locator('thead th').allTextContents(),['人员',...completionColumns]);
 assert.equal(await system.getByRole('region',{name:'品质培训',exact:true}).count(),0);
 const training=system.getByRole('group',{name:'品质培训汇总',exact:true});
 assert.deepEqual(await training.locator('h4').allTextContents(),['计划数 / 已培训','按时完成率']);
 const auditMetrics=['体系核查不符','不符整改关闭率','不符整改复发率'];
 const audit=system.getByRole('region',{name:'内审稽查',exact:true});
 assert.equal(await audit.locator('thead tr').count(),2);
 assert.equal(await audit.locator('thead th[scope="colgroup"][colspan="3"]').innerText(),'内审稽查');
 assert.equal(await audit.locator('thead .qc-fixed-person').getAttribute('rowspan'),'2');
 assert.deepEqual(await audit.locator('thead tr:last-child th').allTextContents(),auditMetrics);
 assert.deepEqual(await system.getByRole('group',{name:'内审稽查汇总',exact:true}).locator('h4').allTextContents(),auditMetrics);
 const novemberSystem=['8 / 6','50%','4','2','1','0',
  '4 项','50%','25%','3 / 2','33.3%','5 / 4','60%'];
 assert.deepEqual(await metricValues(system,'冯一丹'),novemberSystem.slice(0,-2));
 assert.deepEqual(await metricValues(system,'汇总'),novemberSystem);
 await range.getByRole('button',{name:'季',exact:true}).click();
 await value.selectOption('3');
 const q3=await metricValues(system,'汇总');
 assert.deepEqual(q3.slice(0,6),['0 / 0','—','0','0','0','0']);
 assert.deepEqual(q3.slice(-2),['0 / 0','—']);
 await value.selectOption('4');
 const q4=await metricValues(system,'汇总');
 assert.equal(q4[6],'5 项');
 assert.equal(q4[8],'20%','第四季度五条记录中有一条在第三季度有同类目同问题分类记录');
 await range.getByRole('button',{name:'年',exact:true}).click();
 const annual=await metricValues(system,'汇总');
 assert.deepEqual(annual.slice(0,2),['9 / 7','44.4%']);
 assert.equal(annual[8],'16.7%','年度与上一自然年比较');
 assert.deepEqual(annual.slice(-2),['6 / 5','66.7%'],'同名培训分别计数，延期和未开展培训不计入按时完成数');
 const pqe=await role('pqe');
 const idlePqm=await pqm.locator('.qc-metrics-table').first().elementHandle();
 const originalPqe=await pqe.locator('.qc-metrics-table').first().elementHandle();
 await refresh.click();
 assert.equal(await originalPqe.evaluate(table=>table.isConnected),false);
 assert(await idlePqm.evaluate(table=>table.isConnected),'切换岗位后刷新应保留其他岗位的结果');
 assert.equal(await value.count(),0,'切换岗位后沿用年度范围');
 const yearTotals=await metricValues(pqe,'汇总');
 assert.equal(yearTotals[1],'19 个','按老品整改清单中的实际立项日期统计');
 const summaryMeetings=pqe.locator('[data-qc-minutes-person="汇总"] b');
 assert(Number(await summaryMeetings.textContent())>15);
 await range.getByRole('button',{name:'季',exact:true}).click();
 await value.selectOption('3');
 const q3Pqe=await metricValues(pqe,'汇总');
 assert.equal(q3Pqe[1],'2 个','第三季度包含七、八月各一项老品整改');
 assert.equal(await summaryMeetings.textContent(),'6');
 await verifyLedger(page,pqe,'2026-07-01','2026-09-30','汇总','','老品');
 await value.selectOption('4');
 assert.equal((await metricValues(pqe,'汇总'))[1],'11 个','第四季度只计有立项日期的老品项目');
 await range.getByRole('button',{name:'月',exact:true}).click();
 await value.selectOption('11');
 assert.equal(await pqe.locator('.qc-metrics-table').count(),2);
 const oldProduct=pqe.getByRole('region',{name:'老品品质',exact:true});
 const meetings=pqe.getByRole('group',{name:'复盘次数',exact:true});
 assert.deepEqual((await oldProduct.locator('thead tr:last-child th:not(.qc-fixed-person,.qc-fixed-chain)').allTextContents()).map(s=>s.trim()),
  ['销售量Top50 老品退货率目标达成率','老品整改立项数','普通整改闭环率','专项整改闭环率','整改总投入','整改总盈亏']);
 await verifyAccountTips(pqe,'老品');
 assert.deepEqual(await metricValues(pqe,'杨绪平','清洁'),['0%','1 个','—','50%','780,660.00 元','23,765.02 元','2 / 1','8 / 7','7 / 7']);
 assert.equal((await metricValues(pqe,'王志振','环境'))[0],'6.3%');
 assert.deepEqual(await metricValues(pqe,'汇总'),['11.1%','3 个','100%','33.3%','986,695.00 元','23,724.49 元','3 / 3','16 / 15','15 / 14']);
 await verifyRiskTips(pqe,'11','30');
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
 await mountComparisonFixture();
 await project.locator('table.ui-table-widths').waitFor();
 assert.deepEqual(await fixedWidths(),expectedWidths,'旧列宽偏好不能改变人员与链群的列宽');
 assert.equal(await metricWidth(),resizedWidth,'已保存的指标列宽仍然有效');
 await page.setViewportSize({width:720,height:viewport.height});
 assert.deepEqual(await fixedWidths(),expectedWidths.map(()=>[78,104]),'窄屏仍采用同一人员与链群列宽');
 await page.setViewportSize(viewport);
}
