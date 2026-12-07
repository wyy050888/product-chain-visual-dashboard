const qcLabSampleCategories=[
 ['竞品','竞品',''],
 ['自研-功能手板','自研','手板样机'],['自选-功能手板','自选','手板样机'],
 ['自研-T0','自研','T0样机'],['自研-T1','自研','T1样机'],
 ['自研-封样','自研','封样测试'],['自选-封样','自选','封样测试']
];
const qcLabProgressColumns=['总任务 / 已测试','按时完成率'];

function qcLabSamplePassRate(completed){
 const judged=completed.filter(row=>['合格','不合格'].includes(row.result));
 return qcMetricRatio(judged.filter(row=>row.result==='合格').length,judged.length);
}

function qcLabShopValues(name,range,inRange){
 const orders=qcLabDemo.orders.filter(row=>row.engineer===name).map(row=>qcUsesDecember(range)?{
  ...qcDecemberRecord(row,['tested']),plannedMonth:qcDecember.month,onTime:row.tested.slice(0,7)===row.plannedMonth
 }:row);
 const startMonth=range[0].slice(0,7),endMonth=range[1].slice(0,7);
 const planned=orders.filter(row=>row.plannedMonth>=startMonth&&row.plannedMonth<=endMonth);
 const completed=planned.filter(row=>inRange(row.tested));
 const onTime=completed.filter(row=>row.onTime??(row.tested.slice(0,7)===row.plannedMonth)).length;
 const progress=qcMetricProgress(planned.length,completed.length,onTime);
 const actual=orders.filter(row=>inRange(row.tested));
 const passed=actual.filter(row=>row.conclusion==='合格').length;

 const defects=qcDecemberRows(qcLabDemo.defects,['closeDate'],range).filter(row=>row.engineer===name&&inRange(row.closeDate));
 return [...progress,qcMetricRatio(passed,actual.length),qcLabClosedRate(defects)];
}

function qcLabClosedRate(rows){
 return qcMetricRatio(rows.filter(row=>['OK','NG'].includes(row.confirmation)).length,rows.length);
}

const qcLabTestHelp={
 summary:'按时完成率 = 按时完成任务数 ÷ 总任务数 × 100%\n数据源：《实验室综合管理台账》',
 emphasis:'《实验室综合管理台账》',href:'https://alidocs.dingtalk.com/i/nodes/9bN7RYPWdMPDxkleckYMpZ4MVZd1wyK0?iframeQuery=entrance%3Ddata%26sheetId%3DIXi6p1P%26viewId%3DLLkDnqA'
};
const qcLabTestCounts=[
 '总任务数 = 计划完成日期 ∈ 筛选日期的任务数',
 '已测试数 = 总任务中测试日期 ∈ 筛选日期的任务数'
].join('\n');
const qcLabTestOnTime='按时完成任务数 = 已测试中测试日期 ≤ 计划完成日期的任务数';
const qcLabSampleHelp={
 ...qcLabTestHelp,
 items:[
  [qcLabProgressColumns[0],qcLabTestCounts+'\n按样机阶段统计'],
  ['按时完成率',qcLabTestOnTime],
  ['合格率','合格率 = 合格数 ÷ 有判定的已测试任务数 × 100%\n有判定 = 合格或不合格；无判定显示「—」']
 ]
};
const qcLabCompetitorHelp={
 ...qcLabTestHelp,
 items:[
  [qcLabProgressColumns[0],qcLabTestCounts+'\n竞品测试台账每行计 1 项'],
  ['按时完成率',qcLabTestOnTime]
 ]
};

const qcLabDailyLedger={emphasis:'《实验室每日工作明细》',href:'https://www.kdocs.cn/l/crBOKGzVmq1w'};
const qcLabAnalysisMetric='市场问题机分析完成数';
const qcLabRepeatClosureLabel='重复缺陷闭环率';
const qcLabShopHelp={
 ...qcLabDailyLedger,
 summary:'数据源为《实验室每日工作明细》。',
 items:[
  ['拍单测试','按时完成率 = 按时完成数 ÷ 计划数 × 100%\n计划数：计划拍单月份 ∈ 筛选日期覆盖月份\n已测试数：本期计划中，测试日期 ∈ 筛选日期\n按时完成数：已测试中，测试月份 = 计划拍单月份'],
  ['测试合格率','测试合格率 = 合格数 ÷ 测试数 × 100%\n测试数：拍单测试日期 ∈ 筛选日期\n合格数：上述记录中，测试结论 =「合格」'],
  ['缺陷闭环率','缺陷闭环率 = 已闭环缺陷数 ÷ 缺陷总数 × 100%\n缺陷总数：闭环日期 ∈ 筛选日期\n已闭环缺陷数：上述记录中，改善效果确认为 OK 或 NG'],
  [qcLabRepeatClosureLabel,'重复缺陷闭环率 = 已闭环重复缺陷数 ÷ 重复缺陷总数 × 100%\n重复缺陷：筛选范围内同一主要不良现象出现 ≥ 2 次，按链群计数\n已闭环：改善效果确认为 OK 或 NG']
 ]
};

function qcLabRepeatChainRates(range){
 const visible=chains.filter(chain=>qcIncludesChain('people-metrics',chain));
 const rows=qcDecemberRows(qcLabDemo.defects,['closeDate'],range).filter(r=>visible.includes(r.chain)&&qcPqmWithin(r.closeDate,range));
 const freq=new Map();
 for(const {symptom} of rows)if(symptom)freq.set(symptom,(freq.get(symptom)||0)+1);
 const repeated=rows.filter(r=>freq.get(r.symptom)>=2);
 return new Map(visible.map(chain=>[chain,qcLabClosedRate(repeated.filter(r=>r.chain===chain))]));
}

const qcLabMetrics={
 groups:[
  ...qcLabSampleCategories.map(([label,source])=>source==='竞品'
   ?{standalone:true,label:'竞品测试',columns:qcLabProgressColumns,summaryLayout:'cardsByColumn',help:qcLabCompetitorHelp}
   :{section:'样机测试',label,columns:[...qcLabProgressColumns,'合格率'],summaryLayout:'taskChart',hideGroupHelp:true,sectionHelp:qcLabSampleHelp,help:qcLabSampleHelp}),
  ...[
   {label:'拍单测试',columns:[...qcLabProgressColumns,'测试合格率'],columnsOnly:true},
   {label:'缺陷闭环率',columns:['缺陷闭环率']},
   {label:qcLabRepeatClosureLabel,columns:[qcLabRepeatClosureLabel],chainRates:qcLabRepeatChainRates}
  ].map(group=>({
   ...group,section:'店铺拍单测试',summaryLayout:'cardsByColumn',
   sectionHelp:qcLabShopHelp,hideGroupHelp:true,help:qcLabShopHelp
  })),
  {standalone:true,label:'市场问题机分析',columns:['已测试','测试合格率'],summaryLayout:'cardsByColumn',
   help:{...qcLabDailyLedger,
    summary:'测试合格率 = OK 数 ÷（OK 数 + NG 数）× 100%\n数据源：《实验室每日工作明细》· 实验室故障样品拆机分析台账',
    items:[['已测试','不良分析日期 ∈ 筛选日期，且不晚于数据快照日期\n按分析人统计，每条记录计 1 件'],
     ['测试合格率','按测试结果统计 OK 数和 NG 数，无 OK 或 NG 判定时显示「—」']]}}
 ],
 values(person,range){
  const inRange=date=>qcPqmWithin(date,range);
  const samples=qcDecemberRows(qcLabDemo.samples,['planned','tested'],range).filter(row=>row.tester===person.name&&inRange(row.planned));
  const sampleValues=qcLabSampleCategories.flatMap(([,source,stage])=>{
   const tasks=samples.filter(row=>row.source===source&&(!stage||row.stage===stage));
   const completed=tasks.filter(row=>inRange(row.tested));
   const progress=qcMetricProgress(tasks.length,completed.length,completed.filter(row=>row.tested<=row.planned).length);
   return source==='竞品'?progress:[...progress,qcLabSamplePassRate(completed)];
  });
  const {tested,ok,ng}=qcLbFaultTestResults(qcLbSource(range).filter(row=>row.owner===person.name),range);
  return [...sampleValues,...qcLabShopValues(person.name,range,inRange),tested.length,qcMetricRatio(ok.length,ok.length+ng.length)];
 }
};
