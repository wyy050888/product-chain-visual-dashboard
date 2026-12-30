function qcPqeHeader(label,summaryTone,help){
 return {label,columns:[label],section:'老品品质',goalKey:'topReturn',summaryTone,help};
}
const qcPqeSalesLimit=50;
const qcPqeGroups=[
 qcPqeHeader(`销售量Top${qcPqeSalesLimit} 老品退货率目标达成率`,'blue',{
  summary:`销售量Top${qcPqeSalesLimit} 老品退货率目标达成率 = 达标 SPU 数 ÷ 入选 SPU 数 × 100%`,
  items:[
   ['入选老品',`取上市超过 90 天、本期有销量的 SPU，按全公司销量取前 ${qcPqeSalesLimit} 个，不足时取实际数量。`],
   ['统计范围','按链群、人员筛选后，整体统计所有入选 SPU，含未分级老品。S 级、A 级达成率分别按本级达标数 ÷ 本级入选数 × 100% 计算。'],
   ['达标老品','本期全公司总退货率 ≤ 该产品目标即达标。']
  ]
 }),
 ...qcCorrectionMetrics('老品'),
 ...qcProjectRiskGroups('仅统计老品整改项目')
];
const qcPqeMeetingHelp={
  summary:'复盘次数 = 按上传人统计有效纪要份数\n数据源：《供应链品质会议》',
  emphasis:'《供应链品质会议》',href:'https://alidocs.dingtalk.com/i/nodes/pGBa2Lm8aGe4PMzNCz4Ll46zVgN7R35y',
  items:[
   ['有效纪要','会议日期 ∈ 筛选日期\n按「工厂名称 + 会议日期 + 周复盘会议纪要」识别核心整机工厂\n每份有效纪要计 1 次'],
   ['会议待办','每家供应商取本期最新一份有效纪要的待办']
  ]
};

function qcPqeTopSpus(products,range){
 const oldestEligible=shiftDate(range[1],-90);
 const ranked=[];
 for(const {owner,category,grade,launch,target,spus} of products){
  for(const spu of spus){
   const listed=spu.launch??launch;
   if(!listed||listed>=oldestEligible)continue;
   const totals=qcPqmSalesTotals(spu.sales,range);
   if(totals.sold>0)ranked.push({id:spu.id,owner,category,grade,sold:totals.sold,attained:qcPqmAttained(totals,target)});
  }
 }
 return ranked.sort((a,b)=>b.sold-a.sold||a.id.localeCompare(b.id)).slice(0,qcPqeSalesLimit);
}

function qcPqeReturnRates(selected){
 const rate=rows=>qcMetricRatio(rows.filter(row=>row.attained).length,rows.length);
 const byGrade=Object.fromEntries(['S','A'].map(grade=>[grade,rate(selected.filter(row=>row.grade===grade))]));
 return {...rate(selected),byGrade};
}

function qcPqeMinutes(files,range){
 const records=[];
 for(const file of files){
  const match=file.filename.match(/^(.+?)[\s_+-]+(\d{4}-\d{2}-\d{2})[\s_+-]+周复盘会议纪要(?:[（(]\d+[）)])?(?:\.[^.]+)?$/);
  if(!match||!qcCoreSupplierNames.includes(match[1])||!qcPqmWithin(match[2],range))continue;
  const parsed=new Date(match[2]+'T00:00:00Z');
  if(Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==match[2])continue;
  records.push({...file,factory:match[1],date:match[2]});
 }
 return records.sort((a,b)=>b.date.localeCompare(a.date)||b.uploadedAt.localeCompare(a.uploadedAt)||b.id.localeCompare(a.id));
}
// 老品项目可以跨链群分配。只补充本岗位获授权且实际有项目的链群。
function qcPqeMetricRoster(people,projects){
 return people.map(person=>{
  const labels=new Set(qcMetricChainAssignments.filter(([,names])=>names.includes(person.name)).flatMap(([labels])=>labels));
  for(const row of projects)if(row.type==='old'&&row.owner===person.name)labels.add(row.category==='厨房'?'厨电':row.category);
  return [[...labels].filter(chain=>qcIncludesChain('people-metrics',chain,'pqe')),[person]];
 }).filter(([labels])=>labels.length);
}
function qcPqeValues(person,range,corrections){
 const {products,projects}=qcPqeSources(range);
 const selected=qcPqmVisible(person,'owner',qcPqeTopSpus(products,range));
 const managed=qcPqmVisible(person,'manager',projects).filter(p=>p.type==='品质整改'&&p.lifecycle==='大于90天老品');
 return [qcPqeReturnRates(selected),...qcCorrectionValues(person,'老品',range,corrections),...qcProjectRiskValues(managed,range)];
}
const qcPqeMetrics={groups:qcPqeGroups,values:qcPqeValues,records:qcCorrectionSource,roster:qcPqeMetricRoster};
