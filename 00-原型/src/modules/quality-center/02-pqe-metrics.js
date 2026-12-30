const qcPqeSalesLimit=50;
const qcPqeReturnLabel=`销售量Top${qcPqeSalesLimit} 老品退货率目标达成率`;
const qcPqeReturnRule=[
 '达标 SPU 数 ÷ 入选 SPU 数 × 100%',
 ['入选老品',`截至统计日的非新品，按本期全公司去退后销量取前 ${qcPqeSalesLimit} 个，不足时取实际数量。`],
 ['统计范围','入选后按链群、人员筛选，整体包含未分级老品。'],
 ['等级判定','按所选月、季、年首日至统计截止日的累计 GSV，依据对应周期的分级标准判定。'],
 ['分级达成率','本级达标 SPU 数 ÷ 本级入选 SPU 数 × 100%。'],
 ['达标条件','本期全公司实际总退 ≤ 该产品目标总退。']
];
const qcPqeGroups=[
 {label:qcPqeReturnLabel,columns:[qcPqeReturnLabel],section:'老品品质',goalKey:'topReturn',summaryTone:'blue'},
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

function qcPqeTopSpus(rows){
 return rows.filter(row=>row.productType==='老品'&&kpmHasSales(row.facts))
  .sort((a,b)=>b.facts.netSales-a.facts.netSales||String(a.p.spuId).localeCompare(String(b.p.spuId)))
  .slice(0,qcPqeSalesLimit);
}

// 先取公司榜，再由岗位和个人按负责链群分摊，筛选后不补位。
function qcPqeMetricRecords(range){
 const [start,end]=range;
 const top=qcPqeTopSpus(kpmPeriodSpus({start,end},'all')).map(({p,identity,facts})=>{
  const grade=kpmGradeAssessment(identity,end,'all',qcPeopleState.mode).level;
  const {returnTarget}=upReturnTargets({product:identity},{platform:'all',start,end});
  const attained=Number.isFinite(facts.returnRate)&&Number.isFinite(returnTarget)&&facts.returnRate<=returnTarget;
  return {id:p.spuId,category:pfCategory(p),grade,attained};
 });
 return {corrections:qcCorrectionSource(range),top};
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
function qcPqeMetricRoster(people,{corrections}){
 return people.map(person=>{
  const labels=new Set(qcMetricChainAssignments.filter(([,names])=>names.includes(person.name)).flatMap(([labels])=>labels));
  for(const row of corrections)if(row.type==='old'&&row.owner===person.name)labels.add(row.category==='厨房'?'厨电':row.category);
  return [[...labels].filter(chain=>qcIncludesChain('people-metrics',chain,'pqe')),[person]];
 }).filter(([labels])=>labels.length);
}
function qcPqeValues(person,range,{corrections,top}){
 const {projects}=qcPqeSources(range);
 const selected=top.filter(row=>qcPqmVisibleChain(person,row.category));
 const managed=qcPqmVisible(person,'manager',projects).filter(p=>p.type==='品质整改'&&p.lifecycle==='大于90天老品');
 return [qcPqeReturnRates(selected),...qcCorrectionValues(person,'老品',range,corrections),...qcProjectRiskValues(managed,range)];
}
const qcPqeMetrics={groups:qcPqeGroups,values:qcPqeValues,records:qcPqeMetricRecords,roster:qcPqeMetricRoster};
