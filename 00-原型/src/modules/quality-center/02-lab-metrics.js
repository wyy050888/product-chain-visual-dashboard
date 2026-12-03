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
 const progress=qcLabProgress(planned,range[1],row=>row.tested.slice(0,7)<=row.plannedMonth);
 const actual=orders.filter(row=>inRange(row.tested));
 const passed=actual.filter(row=>row.conclusion==='合格').length;

 const defects=qcLabDemo.defects.filter(row=>row.engineer===name&&inRange(row.closeDate));
 const frequency=new Map();
 for(const {symptom} of defects){
  if(symptom)frequency.set(symptom,(frequency.get(symptom)||0)+1);
 }
 const repeated=defects.filter(row=>frequency.get(row.symptom)>=2);
 const closedRate=rows=>qcMetricRatio(rows.filter(row=>row.confirmation==='OK'||row.confirmation==='NG').length,rows.length);
 return [...progress,qcMetricRatio(passed,actual.length),closedRate(defects),closedRate(repeated)];
}

const qcLabSampleHelp=[
 '总任务数＝该测试人计划完成日期在所选时段内的任务数，按表中测试类别分别统计。',
 '已完成数＝上述任务中，截至所选时段末已完成测试的任务数。',
 '按时完成率＝测试日期不晚于计划完成日期的任务数 ÷ 总任务数 × 100%。总任务数包含未完成任务。'
];

const qcLabMetrics={
 groups:[
  ...qcLabSampleCategories.map(([label])=>({
   section:'样机测试',label,columns:qcMetricProgressColumns,hideGroupHelp:true,
   sectionHelp:qcLabSampleHelp,help:qcLabSampleHelp
  })),
  {section:'店铺拍单测试',label:'拍单测试完成',columns:qcMetricProgressColumns,
   help:[
    '总任务数＝该拍单工程师在所选时段内计划完成的测试任务数。',
    '已完成数＝上述任务中，截至所选时段末已完成测试的任务数。',
    '按时完成率＝在各自计划月末前（含当天）完成的任务数 ÷ 总任务数 × 100%。总任务数包含未完成任务。'
   ]},
  {section:'店铺拍单测试',label:'拍单测试达标率',columns:['拍单测试达标率'],
   help:[
    '按拍单工程师统计，测试日期在所选时段内。',
    '达标率＝测试结论为「合格」的任务数 ÷ 实际完成测试的任务数 × 100%。'
   ]},
  {section:'店铺拍单测试',label:'缺陷闭环率',columns:['缺陷闭环率'],
   help:[
    '按拍单工程师统计，闭环日期在所选时段内。',
    '闭环率＝改善效果确认为「OK」或「NG」的缺陷记录数 ÷ 缺陷记录总数 × 100%。'
   ]},
  {section:'店铺拍单测试',label:'重复缺陷闭环率',columns:['重复缺陷闭环率'],
   help:[
    '按拍单工程师和闭环日期筛选。同一主要不良现象在所选时段内出现至少 2 次，相关记录均计入重复缺陷。',
    '闭环率＝改善效果确认为「OK」或「NG」的重复缺陷记录数 ÷ 重复缺陷记录总数 × 100%。'
   ]},
  {standalone:true,label:'市场不良品故障分析完成件数',columns:['市场不良品故障分析完成件数'],
   help:[
    '按分析人统计，以不良分析日期为准。',
    '完成件数＝所选时段内的故障分析记录数，每条计 1 件。'
   ]}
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
