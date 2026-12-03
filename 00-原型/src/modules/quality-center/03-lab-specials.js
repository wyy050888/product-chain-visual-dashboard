const qcLbKpi=(label,value,unit='')=>[label,value,unit];
const qcLbGroup=(field,label,options)=>({field,label,options});
const qcLbRow=(r,band,status,values)=>({r,band,status,owner:r.owner,values,source:r.demo?'演示':'台账'});
const qcLbTotals=(items,group,labels,values)=>values.map(v=>[v,labels.map(s=>items.filter(x=>x.band===v&&x.status===s).length)]);
const qcLbSampleVerdicts=['合格','不合格'];
const qcLbSampleChain=category=>['个护','健康'].includes(category)?'个护&健康':category;
function qcLbSampleResultChart(completed,field,label,current,groupOf){
 const unassigned='未登记',groups=new Map();
 for(const row of completed){
  const group=groupOf(row)||unassigned;
  if(!groups.has(group))groups.set(group,[]);
  groups.get(group).push(row);
 }
 const keys=[...groups.keys()].sort((a,b)=>
  Number(a===unassigned)-Number(b===unassigned)||groups.get(b).length-groups.get(a).length||a.localeCompare(b,'zh-CN'));
 const options=[['all','全部'+label],...keys.map(key=>[key,key])];
 const selected=options.some(([key])=>key===current)?current:keys[0]||'all';
 const counts=new Map(qcLbStages.map(stage=>[stage,[0,0]]));
 for(const row of selected==='all'?completed:groups.get(selected)){
  counts.get(qcLbStage(row))[qcLbSampleVerdicts.indexOf(row.result)]++;
 }
 return {
  title:label+'各阶段测试结果',labels:qcLbSampleVerdicts,palette:[0,2],readOnly:true,
  rows:completed.length?[...counts]:[],empty:'本期暂无合格或不合格记录',
  selector:{field,label,selected,options,disabled:!completed.length}
 };
}
function qcLbSamples(rows,range,resultScope,stage){
 const at=qcLbAsOf(range[1]),scope=rows.filter(r=>qcLbStage(r)),due=scope.filter(r=>qcLbIn(r.due,range)),done=scope.filter(r=>qcLbIn(r.done,range)),open=r=>r.due&&r.due<=at&&(!r.done||r.done>at);
 const unfinished=scope.filter(open);
 const judged=done.filter(r=>qcLbSampleVerdicts.includes(r.result));
 const progress=scope.filter(r=>qcLbIn(r.due,range)||open(r)).map(r=>({band:qcLbStage(r),status:qcLbStatus(r,r.due,at)}));
 const columns=qcLbSampleLedgerColumns(stage);
 const entries=unfinished.map(r=>{
  const band=qcLbStage(r);
  const values=qcLbLedgerValues(columns,{...r,...r.detail,id:r.demo?'':r.id,stage:r.stage||r.source,
   tested:r.tested<=at?r.tested:'',result:r.done>at?'':r.result,status:'未完成'});
  return qcLbRow(r,band,'未完成',values);
 });
 return {cards:[['本期到期',due.length,'项'],[qcLbOnTime,due.filter(r=>qcLbStatus(r,r.due,at)===qcLbOnTime).length,'项'],['期末未完成',unfinished.length,'项'],['本期测试不合格',judged.filter(r=>r.result==='不合格').length,'项']],
 charts:[
  {title:'各阶段测试进度',sub:'本期到期及往期未完成',labels:qcLbStates,rows:qcLbTotals(progress,'band',qcLbStates,qcLbStages),action:'band',fullWidth:true},
  qcLbSampleResultChart(judged,'chain','产品链',resultScope.chain,r=>qcLbSampleChain(r.category)),
  qcLbSampleResultChart(judged,'supplier','供应商',resultScope.supplier,r=>r.manufacturer)
 ],
 headers:columns.map(([label])=>label),entries,
 filters:[qcLbGroup('band','阶段',qcLbStages)],search:'搜索产品 / 型号 / 测试编号 / 测试人',title:'未完成样机测试清单'};
}
function qcLbPhenChart(rows){
 const p=qcLbPhenCounts(rows);
 return {title:'主要不良现象占比',sub:'已登记 '+p.filled+' 条 · 未填写 '+p.missing+' 条',labels:['现象占比'],rows:p.entries.map(([n,v])=>[n,[v],v+' 次 · '+qcLbRatio(v,p.total)]),action:'symptom',percentBase:p.total,empty:rows.length?'主要不良现象未填写':'本期无不良记录'};
}
function qcLbOrders(rows,all,range,mode,person){
 const orders=rows.filter(r=>r.kind===3),plan=qcLbPlan(orders,range,mode),actual=orders.filter(r=>qcLbIn(r.done,range)),bad=actual.filter(r=>r.result==='不合格');
 const status=r=>mode==='week'&&!r.planDay?'仅月计划':qcLbStatus(r,qcLbPlanDate(r,mode),qcLabSnapshotDate),good=actual.filter(r=>r.result==='合格');
 const platform=r=>r.platform||'未登记';
 const planEntries=plan.map(r=>({band:platform(r),status:status(r)}));
 const entries=plan.filter(r=>status(r)==='未完成').map(r=>qcLbRow(r,platform(r),'未完成',
  qcLbLedgerValues(qcLbOrderLedgerColumns,{...r,...r.detail,id:r.demo?'':r.id})));
 const platforms=[...new Set(planEntries.map(x=>x.band))].sort(),closed=qcLbClosure(orders,range,qcLbChain(person),all);
 const p=qcLbPhenCounts(bad),repeated=p.entries.filter(x=>x[1]>=2);
 return {cards:[[qcLbOnTime+'率',qcLbRatio(plan.filter(r=>status(r)===qcLbOnTime).length,plan.length)],['拍单测试达标率',qcLbRatio(good.length,actual.length)],['缺陷闭环率',qcMetricPercent(closed[0])],['重复缺陷闭环率（链群）',qcMetricPercent(closed[1])]],
 charts:[{title:'拍单测试进度',sub:mode==='week'?'按计划测试日':'按计划拍单月份',labels:qcLbStates,rows:qcLbTotals(planEntries,'band',qcLbStates,platforms),action:'band'},
 {...qcLbPhenChart(bad),sub:'',readOnly:true},{title:'重复缺陷',sub:'同一现象涉及至少 2 单',labels:['不合格记录数'],rows:repeated.map(([k,n])=>[k,[n]]),readOnly:true}],
 headers:qcLbOrderLedgerColumns.map(([label])=>label),entries,
 filters:[qcLbGroup('band','拍单平台',platforms)],search:'搜索产品 / 拍单平台 / 拍单工程师',title:'未完成派单测试清单'};
}
function qcLbFaults(rows,all,range){
 const faults=rows.filter(r=>r.kind===4),at=qcLbAsOf(range[1]),done=faults.filter(r=>qcLbIn(r.done,range)),received=faults.filter(r=>qcLbIn(r.received,range)),pending=faults.filter(r=>r.received&&r.received<=at&&(!r.done||r.done>at));
 const entries=[...new Set([...pending,...done])].map(r=>{const waiting=pending.includes(r),s=waiting?'待分析':'已分析';
 return qcLbRow(r,r.category||qcLbChain(r.owner),s,[r.demo?'':r.id,r.product,r.demo?'':r.factory,r.received,waiting?'':r.done,r.owner,s,waiting?'':r.result,waiting?'':r.symptom])});
 const cats=[...new Set(entries.map(x=>x.band))].sort(),bad=done.filter(r=>r.result==='NG');
 return {cards:[['本期到样',received.length,'件'],['市场不良品故障分析完成件数',done.length,'件'],['判定 NG',bad.length,'件'],['期末待分析',pending.length,'件']],
 charts:[qcLbPhenChart(bad),{title:'各品类分析进度',sub:'本期已分析及期末待分析',labels:['已分析','待分析'],rows:qcLbTotals(entries,'band',['已分析','待分析'],cats),action:'band'}],
 headers:['分析编号','机型','工厂','到样日期','分析日期','分析人','状态','分析判定','主要不良现象'],entries,
 filters:[qcLbGroup('band','品类',cats),qcLbGroup('status','状态',['待分析','已分析'])],search:'搜索机型 / 分析编号 / 不良现象 / 分析人',title:'故障样品分析清单'};
}
