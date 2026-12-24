// 钉钉 2026-11-05 组织快照，研发中心子树剔除项目部，按用户去重。只保留姓名和岗位。
const rdNamesByJob={
 id:['姜宝坤','胡惠敏','梁义滨','晋泽超','罗法强','林若枫'],'id-lead':['张文韬'],
 structure:['王友青','唐小飞','何志雄','熊亚军','郭林洋','许教聪','曹智惟','孙瑞','王辉杰','朱万宸'],
 electronics:['熊鸿强'],hardware:['古昌林','王雄'],patent:['孟珂玮'],
 dqe:['马良','李开放'],mold:['叶洪辉'],
 director:['孟刚'],'product-director':['张金辉'],bom:['陈婷婷']
};
const rdRoster=rdJobTitles.flatMap(([group,role,position])=>rdNamesByJob[group].map(name=>({
 id:'research-center:'+name,name,role,group,position,kpiRole:rdRoles.find(([key])=>key===position)?.[1]
})));
// 以下项目、附件及台账均为原型示例。链群权限只读取后台配置。
const rdProducts=['净化风扇','洗地机','空气炸锅','高速吹风机'];
const rdIdFreezeStage='ID冻结+专利申请';
const rdIdQuarterTarget=2;
const rdIdCostTargets=[50,90,90,80]; // 季度目标，单位万元
function rdIdCostPerformance(mode,date){
 // 只取研发中心授权的二级分类。实际沿用降本台账的确认时间，目标独立于部门总目标。
 const item=ccStandardMetric('research','设计优化降本');
 if(!qcCan('cost')||!ccDashboardMetrics().some(metric=>metric.id===item?.id))return null;
 const period=pcPeoplePeriod(mode,date);
 const {actual}=ccTotals([item],period,mode,false);
 const goal=mode==='year'?rdIdCostTargets.reduce((sum,n)=>sum+n,0):
  mode==='quarter'?rdIdCostTargets[period.value-1]:null;
 return {actual,target:goal==null?null:goal*1000000};
}
// ID 冻结台账样例。每行是已冻结方案的编号、负责人和冻结日期，含未关联项目的方案。
const rdIdFreezeLedger=[
 ['ID-26001','姜宝坤','2026-01-12'],['ID-26002','胡惠敏','2026-01-16'],
 ['ID-26003','梁义滨','2026-02-06'],['ID-26004','晋泽超','2026-02-26'],
 ['ID-26005','张文韬','2026-03-05'],['ID-26006','罗法强','2026-03-12'],
 ['ID-26007','林若枫','2026-03-17'],['ID-26008','姜宝坤','2026-03-24'],
 ['ID-26009','晋泽超','2026-04-09'],['ID-26010','胡惠敏','2026-04-21'],
 ['ID-26011','张文韬','2026-05-06'],['ID-26012','梁义滨','2026-05-15'],
 ['ID-26013','林若枫','2026-05-21'],['ID-26014','罗法强','2026-06-04'],
 ['ID-26015','姜宝坤','2026-06-17'],['ID-26016','胡惠敏','2026-06-23'],
 ['ID-26017','林若枫','2026-07-03'],['ID-26018','胡惠敏','2026-07-16'],
 ['ID-26019','罗法强','2026-07-27'],['ID-26020','张文韬','2026-08-06'],
 ['ID-26021','梁义滨','2026-08-17'],['ID-26022','晋泽超','2026-08-26'],
 ['ID-26023','姜宝坤','2026-09-08'],['ID-26024','梁义滨','2026-09-17'],
 ['ID-26025','晋泽超','2026-09-21'],['ID-26026','林若枫','2026-09-24'],
 ['ID-26027','姜宝坤','2026-10-12'],['ID-26028','胡惠敏','2026-10-15'],
 ['ID-26029','晋泽超','2026-10-21'],['ID-26030','林若枫','2026-10-28'],
 ['ID-26031','梁义滨','2026-11-03'],['ID-26032','张文韬','2026-11-10'],
 ['ID-26033','罗法强','2026-11-13'],['ID-26034','胡惠敏','2026-11-20'],
 ['ID-26035','姜宝坤','2026-11-26'],['ID-26036','晋泽超','2026-12-01'],
 ['ID-26037','姜宝坤','2026-12-09']
];
function rdIdFreezeCounts(rows,range,ledger=rdIdFreezeLedger){
 // 与岗位花名册共用链群和人员权限，零产出人员仍计入目标。
 const people=new Map(rows.map(({person})=>[person.name,0])),seen=new Set();
 for(const [code,owner,date] of ledger){
  if(!code||seen.has(code)||!people.has(owner)||!qcPqmWithin(date,range))continue;
  seen.add(code);
  people.set(owner,people.get(owner)+1);
 }
 return {people,total:seen.size};
}
const rdAttachments={
 id:[
  ['产品立项评审','ID预研'],
  ['ID外观设计','产品2D设计稿','CMF初版'],
  ['ID 3D设计及评审','产品外观设计效果图&七视图','外观3D图','CMF（含丝印图）','ID设计评审问题清单（结构可行性&成本&安规）','ID外观整改方案','包装尺寸及成本评估'],
  ['ID外观手板评审','外观评审表','产品ID修改方案'],
  [rdIdFreezeStage,'最终版外观3D图','CMF（含丝印图）终稿','产品渲染七视图','ID渲染效果图','UI及UE交互逻辑']
 ],
 structure:[
  ['产品立项评审','技术可实现性分析报告-研发部','竞品分析报告-研发部'],
  ['创新模块预研','创新预研方案及测试报告','创新模块3D结构图初稿','创新模块初版BOM'],
  ['结构堆叠设计','产品结构堆叠图'],
  ['结构设计','3D结构图初稿','结构设计评审问题清单'],
  ['功能手板打样及评审测试','品牌方测试报告','功能手板问题整改清单-研发部','研发BOM成本清单','实用新型专利申请表'],
  ['投模评审','产品六视图（含配件）','产品报价明细表','模具清单','结构3D图','产品可制造性评估DFM'],
  ['投模决策','ID渲染效果图','模具3D图'],
  ['T0试模评审','T0评审问题清单'],['T1试产评审','试产问题清单']
 ]
};
const rdInnovative={
 id:[['外观风格定位','ID渲染效果图']],
 structure:[['创新需求与痛点收集','创新需求清单'],['竞品深度拆解','竞品分析报告-研发部'],['技术可行性评审','技术可实现性分析报告-研发部'],['结构堆叠设计','创新模块3D结构图初稿'],['创新难点预研','创新预研方案及测试报告']]
};
const rdMoldFiles=['产品可制造性评估DFM','模具3D图'];
const rdLedger={
 electronics:['迭代升级方案','竞品拆机报告','实用新型专利','设计质量工程'],
 patent:['外观专利排查报告','结构专利排查报告','专利申请数','专利受理数','专利授权数','专利应用数'],
 dqe:['测试报告数','问题清单数'],mold:['工艺优化报告','模具验收报告']
};
const rdQuality={
 id:[['设计评审一次性通过率','首评通过'],['返工次数'],['按期交付率','按期交付']],
 structure:[['结构评审一次性通过率','首评通过'],['开模返工次数'],['评审问题闭环率','已闭环']],
 electronics:[['硬件测试一次通过率','首测通过'],['EMC/安规问题数'],['评审问题闭环率','已闭环']],
 patent:[],dqe:[['测试问题按时闭环率','按时闭环']],
 mold:[['模具一次试模合格率','首次合格'],['模具验收一次通过率','首次通过'],['DFM问题闭环率','已闭环']]
};
const rdRiskKinds=['当前卡点项目','新增风险','已闭环风险'];
const rdCollaboration={'包装尺寸及成本评估':'结构工程师'};
// 立项评审只统计 ID 和结构的交付文件，不计入两个岗位的主责任务。
const rdIdSelfStages=rdAttachments.id.map(([stage])=>stage);
const rdTaskStages={
 id:{自研:rdIdSelfStages.filter(stage=>stage!=='产品立项评审'),创新研发:rdInnovative.id.map(([stage])=>stage)},
 structure:{
  自研:['创新模块预研','结构堆叠设计','结构设计','功能手板打样及评审测试','投模评审','投模决策','T0试模评审'],
  创新研发:['创新需求与痛点收集','竞品深度拆解','技术可行性评审','结构堆叠设计','创新难点预研']
 }
};

// 交付台账示例。各人每季度未完成数按交付项目录排列，分摊到月份后再按所选期间汇总。
const rdDeliveryItems={
 electronics:rdLedger.electronics,patent:rdLedger.patent.slice(0,2),
 dqe:rdLedger.dqe,mold:[...rdMoldFiles,...rdLedger.mold]
};
const rdPendingSamples={
 孟珂玮:[2,3],马良:[2,1],李开放:[1,1],叶洪辉:[1,0,2,1]
};
function rdMarkDeliveries(files,person,month){
 const labels=rdDeliveryItems[person.position];
 const offset=(Number(month.slice(-2))-1)%3;
 for(const item of files){
  const index=labels.indexOf(item.file);
  if(index<0)continue; // 专利管理的流程事件不计入排查报告。
  const pending=rdPendingSamples[person.name]?.[index]??0;
  item.completed=item.qty-Math.min(item.qty,Math.floor((pending+offset)/3));
 }
}
// 独立的任务台账样例，每项主责任务只有一条记录。附件数量和非必填项均不影响完成状态。
function rdTaskRows(person,period,seed){
 const tasks=[];
 const date=day=>period.month+'-'+String(day).padStart(2,'0');
 for(const [type,stages] of Object.entries(rdTaskStages[person.position])){
  for(const [i,stage] of stages.entries()){
   // 沿用完整环节序号，避免调整主责范围后其他环节的示例数据变化。
   const stageIndex=person.position==='id'&&type==='自研'?rdIdSelfStages.indexOf(stage):i;
   const n=seed+stageIndex*7+type.length;
   // ID 每人每环节每月最多一项，保留未安排、未完成和逾期的情况。
   const count=person.position==='id'?Number(n%4!==2):1+n%4;
   for(let j=0;j<count;j++){
    const day=2+(n+j*7)%25;
    const planned=date(day);
    if(planned<period.start||planned>period.end)continue;
    const actual=date(day+((n+j)%4===0?1:-1));
    const completed=(n+j)%6!==0&&actual<=period.asOf;
    tasks.push({type,stage,planned,completed,actual:completed?actual:null});
   }
  }
 }
 return tasks;
}
function rdTaskProgress(tasks,stage,type){
 const rows=stage?tasks.filter(t=>t.stage===stage&&t.type===type):tasks;
 const done=rows.filter(t=>t.completed);
 const onTime=done.filter(t=>t.actual&&t.actual<=t.planned).length;
 return [{total:rows.length,completed:done.length},qcMetricRatio(onTime,rows.length)];
}
function rdPeopleFor(permission){
 const {groups}=smReadChainMemberships();
 const scopes=qcAccess.positionScopes[permission]??{};
 return rdRoster.flatMap(person=>{
  const key=permission==='rating'?person.group:person.position;
  if(!key||!Object.hasOwn(scopes,key))return [];
  const linked=smMembershipChains.filter(chain=>smChainMembers(groups,'研发中心',chain).includes(person.id));
  const chains=qcMembershipProductChains(linked).filter(chain=>qcIncludesChain(permission,chain,key));
  return scopes[key]===null||chains.length?[{...person,chains}]:[];
 });
}
function rdAttachmentRows(position,period,c){
 const rows=[],role=position==='mold'?'structure':position;
 for(const [type,source] of [['自研',rdAttachments],['创新研发',rdInnovative]]){
  for(const [index,[stage,...files]] of (source[role]||[]).entries()){
   const project=rdProducts[c%rdProducts.length]+' '+(type==='自研'?'S':'R')+(index+1)+'-'+period.month;
   files.forEach((file,i)=>{
    const shared=rdMoldFiles.includes(file);
    if(position==='mold'&&!shared)return;
    const n=period.seed+index*3+c+i;
    if(position==='id'?(n+index+type.length)%3!==0:n%6===1)return;
    const partner=shared?(position==='mold'?'结构工程师':'模具工艺工程师'):rdCollaboration[file];
    rows.push({stage,file,project,type,partner,source:'任务附件',qty:1});
   });
  }
 }
 return rows;
}
function rdMetricRow(person,period){
 const role=person.position,c=Array.from(person.name).reduce((sum,ch)=>sum+ch.codePointAt(0),0);
 const n=period.seed+c*5;
 const electronic=role==='electronics';
 const files=electronic?rdElectronicsDeliveries(person.name,period):rdAttachmentRows(role,period,c);
 for(const [i,file] of (electronic?[]:rdLedger[role]||[]).entries()){
  const source=role==='patent'?['任务附件','任务附件','钉钉 OA · FK04','风控台账','风控台账','专利应用台账'][i]:'台账';
  const qty=(n+3*i)%9+1;
  files.push({file,stage:file,qty,source,type:file==='专利申请数'?'审批通过':'台账'});
 }
 const quality=rdQuality[role].map(([label,pass],i)=>{
  if(!pass)return {label,value:electronic?Number(n%4===0):role==='id'?Number(n%3===0):n%5,unit:label.endsWith('次数')?'次':'个'};
  if(electronic){
   const total=1+(n+i)%3;
   return {label,pass,total,value:total-Number((n+i)%5===0)};
  }
  if(role==='id'){
   const total=(i===0?2:4)+(n+i)%3;
   return {label,pass,total,value:total-Number((n+i)%2===0)};
  }
  const total=(i===0?6:12)+(n+3*i)%9;
  return {label,pass,total,value:total-(n+i*2)%(i===0?4:3)};
 });
 // 存量看阻塞任务负责人，新增与闭环按责任链主统计，两组不作差。
 const risks=rdInnovative[role]?rdRiskKinds.map((label,i)=>role==='id'
  ?{label,red:Number((n+2*i)%7===0),yellow:Number((n+i)%4===0)}
  :{label,red:(n+2*i)%3,yellow:(n+i)%4}):[];
 if(!electronic&&rdDeliveryItems[role])rdMarkDeliveries(files,person,period.month);
 const tasks=rdTaskStages[role]?rdTaskRows(person,period,n):[];
 return {person,tasks,files:files.map(file=>({...file,month:period.month})),quality,risks};
}
function rdCombine(rows){
 const sum=(read)=>rows.reduce((s,row)=>s+read(row),0);
 return {tasks:rows.flatMap(row=>row.tasks),files:rows.flatMap(row=>row.files.map(file=>({...file,person:row.person}))),
  quality:rows[0].quality.map((q,i)=>({...q,value:sum(row=>row.quality[i].value),total:q.pass?sum(row=>row.quality[i].total):null})),
  risks:rows[0].risks.map((q,i)=>({...q,red:sum(row=>row.risks[i].red),yellow:sum(row=>row.risks[i].yellow)}))};
}
function rdValue(q){return q.pass?(q.total?(100*q.value/q.total).toFixed(1)+'%':'—'):q.value+q.unit}
function rdCount(files){return files.reduce((s,f)=>s+f.qty,0)}

// 月份间累加交付和事件。卡点项目是期末存量，比例在合计分子分母后计算。
function rdPeriodRows(role,[start,end],chain,person){
 const months=[],asOf=dashboardSyncDate();
 for(let month=start.slice(0,7);month<=end.slice(0,7);month=riskMonthShift(month,1)){
  months.push({month,start,end,asOf,seed:Math.floor(Date.parse(month+'-01')/86400000)});
 }
 if(!months.length)return [];
 return rdPeopleFor('people-metrics').filter(p=>p.position===role&&(!chain||p.chains.includes(chain))&&(!person||p.name===person)).map(p=>{
  const rows=months.map(period=>rdMetricRow(p,period)),data=rdCombine(rows);
  if(data.risks.length)data.risks[0]=rows.at(-1).risks[0];
  return {person:p,...data};
 });
}
