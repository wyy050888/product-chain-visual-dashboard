const qcLabSampleCategories=[
 ['竞品','竞品',''],
 ['自研-功能手板','自研','手板样机'],['自选-功能手板','自选','手板样机'],
 ['自研-T0','自研','T0样机'],['自研-T1','自研','T1样机'],
 ['自研-封样','自研','封样测试'],['自选-封样','自选','封样测试']
];
const qcLabProgressColumns=['总任务 / 已测试','按时完成率'];

function qcLabSamplePassRate(completed){
 return qcMetricRatio(completed.filter(row=>row.result==='合格').length,completed.length);
}

function qcLabMetricRecords(range){
 const [startMonth,endMonth]=range.map(date=>date.slice(0,7));
 const inRange=date=>qcPqmWithin(date,range);
 return qcLbSource().filter(row=>!row.demo).flatMap(row=>{
  const category=String(row.category??'').trim();
  const chain=filterCatalog.normalizeChain(['个护','健康'].includes(category)?category+'类':category)??'待核';
  if(!qcIncludesChain('people-metrics',chain,'lab'))return [];
  if(row.kind===3){
   const plannedMonth=qcLbPlanDate(row).slice(0,7);
   const planned=plannedMonth>=startMonth&&plannedMonth<=endMonth;
   const tested=qcLbOrderTestedInRange(row,range),closed=inRange(row.closed);
   return planned||tested||closed?[{...row,chain,section:'店铺拍单测试',plannedMonth,planned,tested,closed}]:[];
  }
  if(row.kind===4)return inRange(row.done)&&row.done<=qcLabSnapshotDate
   ?[{...row,chain,section:'市场问题机分析'}]:[];
  if(!inRange(row.tested))return [];
  const stage=qcLbStage(row);
  return stage?[{...row,chain,stage,section:row.kind===0?'竞品测试':'新品测试'}]:[];
 });
}

function qcLabShopValues(orders){
 const planned=orders.filter(row=>row.planned);
 const completed=planned.filter(row=>row.done);
 const onTime=completed.filter(row=>row.done.slice(0,7)===row.plannedMonth).length;
 const progress=qcMetricProgress(planned.length,completed.length,onTime);
 const actual=orders.filter(row=>row.tested);
 const passed=actual.filter(row=>row.result==='合格').length;
 return [...progress,qcMetricRatio(passed,actual.length),qcLabClosedRate(orders.filter(row=>row.closed))];
}

function qcLabClosedRate(rows){
 return qcMetricRatio(rows.filter(row=>['OK','NG'].includes(row.confirmation)).length,rows.length);
}

const qcLabTestHelp={
 summary:'按时完成率 = 按时完成任务数 ÷ 总任务数 × 100%\n数据源：《实验室竞品测试记录》',
 emphasis:'《实验室竞品测试记录》',href:'https://alidocs.dingtalk.com/i/nodes/vNG4YZ7JnPpZyRelIQOEBdr1W2LD0oRE'
};
const qcLabTestCount='总任务数 = 测试日期 ∈ 筛选日期的行数';
const qcLabSampleLinks=[
 ['《实验室自研品测试记录》','https://alidocs.dingtalk.com/i/nodes/9bN7RYPWdMPDxklec69yxnAYVZd1wyK0'],
 ['《实验室自选品测试台帐》','https://alidocs.dingtalk.com/i/nodes/LeBq413JAwOay0zYcLdYyoPXWDOnGvpb']
];
const qcLabSampleSource={emphasis:qcLabSampleLinks.map(([label])=>label).join(' / '),href:qcLabSampleLinks};
const qcLabSampleHelp={
 ...qcLabSampleSource,
 summary:qcLabTestHelp.summary.replace(qcLabTestHelp.emphasis,qcLabSampleSource.emphasis),
 items:[
  [qcLabProgressColumns[0],qcLabTestCount+'，按自研／自选及样机阶段统计\n已测试数 = 总任务中「产品测试状态 = 已完成」的行数'],
  ['按时完成率','按时完成任务数 = 已测试中「测试日期 ≤ 预计完成日期」的行数'],
  ['合格率','合格率 = 合格数 ÷ 已测试数 × 100%']
 ]
};
const qcLabCompetitorHelp={
 ...qcLabTestHelp,
 items:[
  [qcLabProgressColumns[0],qcLabTestCount+'\n已测试数 = 总任务中满足「测试状态 = 已完成」的任务数'],
  ['按时完成率','按时完成任务数 = 已测试中「测试日期 ≤ 计划完成日期」的行数']
 ]
};

const qcLabOrderLedger={emphasis:'《实验室拍单测试记录》',href:'https://alidocs.dingtalk.com/i/nodes/pYLaezmVNeGpmELki5eg9DMPWrMqPxX6'};
const qcLabFaultLedger={emphasis:'《实验室故障样机分析测试记录》',href:'https://alidocs.dingtalk.com/i/nodes/ndMj49yWjXYdqaP2C9kMyj2MJ3pmz5aA'};
const qcLabAnalysisMetric='市场问题机分析完成数';
const qcLabRepeatClosureLabel='重复缺陷闭环率';
const qcLabShopHelp={
 ...qcLabOrderLedger,
 summary:'数据源：'+qcLabOrderLedger.emphasis,
 items:[
  ['总任务 / 已测试','按时完成率 = 按时完成数 ÷ 总任务数 × 100%\n总任务数 = 计划拍单月份 ∈ 筛选月份的行数\n已测试数 = 总任务中「拍单测试日期不为空」的行数\n按时完成数 = 已测试中「拍单测试日期 ∈ 计划拍单月份」的行数'],
  ['合格率','合格率 = 合格数 ÷ 拍单测试完成数 × 100%\n拍单测试完成数 = 测试日期在筛选期内的记录数\n合格数 = 其中测试结论为「合格」的记录数'],
  ['缺陷闭环率','已闭环数 ÷ 缺陷总数 × 100%\n按闭环日期筛选，改善效果确认为 OK 或 NG 即闭环'],
  [qcLabRepeatClosureLabel,'已闭环重复缺陷数 ÷ 重复缺陷总数 × 100%\n闭环日期在筛选期内，同一主要不良现象 ≥ 2 条，仅按链群统计']
 ]
};

function qcLabRepeatChainRates(range,records=qcLabMetricRecords(range)){
 const rows=records.filter(row=>row.kind===3&&row.closed);
 const freq=new Map();
 for(const {symptom} of rows)if(symptom)freq.set(symptom,(freq.get(symptom)||0)+1);
 const repeated=rows.filter(r=>freq.get(r.symptom)>=2);
 return new Map([...new Set(rows.map(row=>row.chain))].map(chain=>[chain,qcLabClosedRate(repeated.filter(r=>r.chain===chain))]));
}

function qcLabMetricRoster(people,records,section,chainColumns){
 const byChain=new Map();
 for(const row of records){
  if(row.section!==section)continue;
  if(!byChain.has(row.chain))byChain.set(row.chain,new Set());
  byChain.get(row.chain).add(row.owner);
 }
 return [...chains,'待核'].map(chain=>{
  const members=people.filter(person=>byChain.get(chain)?.has(person.name));
  if(!members.length&&[...chainColumns.values()].some(rates=>rates.get(chain)?.denominator))members.push({name:'—'});
  return [[chain],members];
 });
}

const qcLabMetrics={
 groups:[
  ...qcLabSampleCategories.map(([label,source])=>source==='竞品'
   ?{standalone:true,label:'竞品测试',columns:qcLabProgressColumns,summaryLayout:'cardsByColumn',help:qcLabCompetitorHelp}
   :{section:'新品测试',label,columns:[...qcLabProgressColumns,'合格率'],summaryLayout:'taskChart',hideGroupHelp:true,sectionHelp:qcLabSampleHelp,help:qcLabSampleHelp}),
  ...[
   {label:'拍单测试',columns:[...qcLabProgressColumns,'合格率'],columnsOnly:true},
   {label:'缺陷闭环率',columns:['缺陷闭环率']},
   {label:qcLabRepeatClosureLabel,columns:[qcLabRepeatClosureLabel],chainRates:qcLabRepeatChainRates}
  ].map(group=>({
   ...group,section:'店铺拍单测试',summaryLayout:'cardsByColumn',
   sectionHelp:qcLabShopHelp,hideGroupHelp:true,help:qcLabShopHelp
  })),
  {standalone:true,label:'市场问题机分析',columns:['已测试','合格率'],summaryLayout:'cardsByColumn',
   help:{...qcLabFaultLedger,
    summary:'数据源：'+qcLabFaultLedger.emphasis,
    items:[['已测试','已测试数 = 不良分析日期 ∈ 筛选日期的行数'],
     ['合格率','已测试中「NGOK异常 = OK」的行数 ÷ 已测试数 × 100%']]}}
 ],
 records:qcLabMetricRecords,
 roster:qcLabMetricRoster,
 values(person,range,records=qcLabMetricRecords(range)){
  const rows=records.filter(row=>row.owner===person.name&&row.chain===person.chain);
  const sampleValues=qcLabSampleCategories.flatMap(([stage,source])=>{
   const tasks=rows.filter(row=>row.stage===stage);
   const completed=tasks.filter(row=>row.status==='已完成');
   const deadline=source==='竞品'?'due':'estimate';
   const onTime=completed.filter(row=>row[deadline]&&row.tested<=row[deadline]).length;
   const progress=qcMetricProgress(tasks.length,completed.length,onTime);
   return source==='竞品'?progress:[...progress,qcLabSamplePassRate(completed)];
  });
  const analyzed=rows.filter(row=>row.kind===4);
  const passed=analyzed.filter(row=>String(row.result??'').trim().toUpperCase()==='OK').length;
  return [...sampleValues,...qcLabShopValues(rows.filter(row=>row.kind===3)),analyzed.length,qcMetricRatio(passed,analyzed.length)];
 }
};
