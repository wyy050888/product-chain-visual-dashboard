const qcLabSampleCategories=[
 ['自研-功能手板','自研','手板样机'],['自选-功能手板','自选','手板样机'],
 ['自研-T0','自研','T0样机'],['自研-T1','自研','T1样机'],
 ['自研-封样','自研','封样测试'],['自选-封样','自选','封样测试'],['竞品','竞品','']
];

function qcLabProgress(tasks,end,onTime){
 const completed=tasks.filter(row=>row.tested&&row.tested<=end);
 return qcMetricProgress(tasks.length,completed.length,completed.filter(onTime).length);
}

function qcLabShopValues(name,range,inRange){
 const orders=qcLabDemo.orders.filter(row=>row.engineer===name);
 const startMonth=range[0].slice(0,7),endMonth=range[1].slice(0,7);
 const planned=orders.filter(row=>row.plannedMonth>=startMonth&&row.plannedMonth<=endMonth);
 const progress=qcLabProgress(planned,range[1],row=>row.tested.slice(0,7)===row.plannedMonth);
 const actual=orders.filter(row=>inRange(row.tested));
 const passed=actual.filter(row=>row.conclusion==='合格').length;

 const defects=qcLabDemo.defects.filter(row=>row.engineer===name&&inRange(row.closeDate));
 return [...progress,qcMetricRatio(passed,actual.length),qcLabClosedRate(defects)];
}

function qcLabClosedRate(rows){
 return qcMetricRatio(rows.filter(row=>['OK','NG'].includes(row.confirmation)).length,rows.length);
}

const qcLabSampleHelp={
 summary:'按时完成率 = 按时完成任务数 ÷ 任务总数 × 100%（数据源：《实验室综合管理台账》）',
 emphasis:'《实验室综合管理台账》',href:'https://alidocs.dingtalk.com/i/nodes/9bN7RYPWdMPDxkleckYMpZ4MVZd1wyK0?iframeQuery=entrance%3Ddata%26sheetId%3DIXi6p1P%26viewId%3DLLkDnqA',
 items:[
  ['任务总数','统计测试日期在所选期间内的台账行数。自研品、自选品按产品阶段区分手板样机、T0 样机、T1 样机和封样测试，竞品测试台账按行计数。'],
  ['按时完成任务数','上述记录中，测试日期 ≤ 计划完成日期的行数。']
 ]
};

const qcLabDailyLedger={emphasis:'《实验室每日工作明细》',href:'https://www.kdocs.cn/l/crBOKGzVmq1w'};
const qcLabShopHelp={
 ...qcLabDailyLedger,
 summary:'数据源为《实验室每日工作明细》。',
 items:[
  ['拍单测试','按时完成率 = 本期按时完成数 ÷ 本期计划数 × 100%\n本期计划数 = 计划拍单月份 ∈ 所选期间的行数\n本期按时完成数 = 本期计划记录中，拍单测试日期 ∈ 计划拍单月份的行数'],
  ['拍单测试达标率','达标率 = 本期合格数 ÷ 本期测试数 × 100%\n本期测试数 = 拍单测试日期 ∈ 所选期间的行数\n本期合格数 = 上述记录中，测试结论 =「合格」的行数'],
  ['缺陷闭环率','闭环率 = 已闭环缺陷数 ÷ 缺陷总数 × 100%\n缺陷总数 = 闭环日期 ∈ 所选期间的行数\n已闭环缺陷数 = 上述记录中，改善效果确认为 OK 或 NG 的行数'],
  ['重复缺陷闭环率（链群）','重复缺陷闭环率 = 已闭环重复缺陷数 ÷ 重复缺陷总数 × 100%\n按闭环日期筛选，同一主要不良现象出现 ≥ 2 次时，该现象的全部记录按所属链群计数。\n其中改善效果确认为 OK 或 NG 的记录计入已闭环数。']
 ]
};

function qcLabRepeatChainRates(range){
 const visible=chains.filter(chain=>qcIncludesChain('people-metrics',chain));
 const rows=qcLabDemo.defects.filter(r=>visible.includes(r.chain)&&qcPqmWithin(r.closeDate,range));
 const freq=new Map();
 for(const {symptom} of rows)if(symptom)freq.set(symptom,(freq.get(symptom)||0)+1);
 const repeated=rows.filter(r=>freq.get(r.symptom)>=2);
 return new Map(visible.map(chain=>[chain,qcLabClosedRate(repeated.filter(r=>r.chain===chain))]));
}

const qcLabMetrics={
 groups:[
  ...qcLabSampleCategories.map(([label])=>({
   section:'样机测试',label,columns:qcMetricProgressColumns,hideGroupHelp:true,
   sectionHelp:qcLabSampleHelp,help:qcLabSampleHelp
  })),
  ...qcLabShopHelp.items.map(([label])=>({
   section:'店铺拍单测试',label,columns:label==='拍单测试'?qcMetricProgressColumns:[label],
   chainRates:label==='重复缺陷闭环率（链群）'?qcLabRepeatChainRates:undefined,
   sectionHelp:qcLabShopHelp,hideGroupHelp:true,help:qcLabShopHelp
  })),
  {standalone:true,label:'市场不良品故障分析完成件数',columns:['市场不良品故障分析完成件数'],
   help:{...qcLabDailyLedger,summary:'《实验室每日工作明细》的「实验室故障样机拆机分析台账」中，不良分析日期 ∈ 所选时段的记录每行计 1 件。'}}
 ],
 values(person,range){
  const inRange=date=>Boolean(date)&&date>=range[0]&&date<=range[1];
  const samples=qcLabDemo.samples.filter(row=>row.tester===person.name&&inRange(row.planned));
  const sampleValues=qcLabSampleCategories.flatMap(([,source,stage])=>{
   const tasks=samples.filter(row=>row.source===source&&(!stage||row.stage===stage));
   return qcLabProgress(tasks,range[1],row=>row.tested<=row.planned);
  });
  const analyses=qcLabDemo.analyses.filter(row=>row.analyst===person.name&&inRange(row.analysisDate));
  return [...sampleValues,...qcLabShopValues(person.name,range,inRange),analyses.length];
 }
};
