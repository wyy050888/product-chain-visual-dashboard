// 截图指标字典。缺少明确台账时保留空值；不同维度的比率由分子、分母重算。
const pcProjectTypes=[['自研开发','自研'],['自选开发','自选'],['产品迭代','迭代']];
const pcProjectRiskMetrics=[['lights','项目红 / 黄灯数'],['newLights','新增红 / 黄灯风险数'],['closedLights','闭环红 / 黄灯风险数']];
const pcProjectTypeMetrics=[
 [
  {key:'selfStarted',label:'自研立项数',count:'started',index:0},
  {key:'selectedStarted',label:'自选立项数',count:'started',index:1},
  {key:'iterationStarted',label:'迭代立项数',count:'started',index:2}
 ],[
  {key:'selfLaunched',label:'自研上品数',count:'launched',index:0},
  {key:'selectedLaunched',label:'自选上品数',count:'launched',index:1},
  {key:'iterationLaunched',label:'迭代上品数',count:'launched',index:2}
 ]
];
const pcLaunchFilesTimelinessFormula='及时项目数 ÷ 已完成筹备项目数 × 100%';
const pcPlanningReports=[
 ['market','市场分析报告',null,'份'],
 ['competitor','竞品分析报告',null,'份'],
 ['linePlanning','产品线规划',null,'份'],
];
const pcPlanningMaterials=[
 ['training','销售推广次数',null,'次'],
 ['definition','产品定义报告',null,'份'],
 ['materials','产品培训资料',null,'份'],
 ['launchFiles','产品上市资料',null,'份'],
];
const pcLaunchTimeliness=['timeliness','上市资料提供及时率',pcLaunchFilesTimelinessFormula,'percent'];
const pcOperationsMetrics=[
 ['successMeeting','新品销售分析会',null,'次'],
 ['afterSalesMeeting','产品品质分析会',null,'次'],
 ['keyProductMeeting','产品项目协同会',null,'次'],
 ['brandMeeting','品牌方协同会',null,'次']
];
const pcArchiveMetricRules={
 archive:{
  emphasis:'产品档案更新完成率',
  summary:'产品档案更新完成率 = 已关联档案项目数 ÷ 已完成封样评审项目数 × 100%',
  items:[
   ['封样评审与档案关联',[
    '取项目管理中已完成的「封样评审」任务，按实际结束日期筛选',
    '分子取上述项目中已在产品档案库关联的项目',
    '按项目产品经理、一级类目归属'
   ].join('\n')]
  ]
 },
 samples:{
  emphasis:'直播间样机提供及时率',
  summary:'直播间样机提供及时率 = 及时到样单数 ÷ 考核单数 × 100%',
  items:[
   ['考核单数',[
    '取 OA「大货前样机申请」中的特制样机（产品展示有特殊要求）',
    '审核通过且评论含「已到样」或「已验收」，每单计一次',
    '按产品经理岗位的审批人、审批类目归属'
   ].join('\n')],
   ['及时到样单数',[
    '从评论提取计划和实际到样日期，统一日期格式',
    '按实际到样日期筛选',
    '实际到样日期 − 计划到样日期 ≤ 2 天，提前也算及时'
   ].join('\n')]
  ]
 }
};
const pcKnowledgeFileAttribution=['人员与链群','按文件创建人关联人员，按文件名解析链群。'];
function pcTargetResult(actual,target){
 if(!Number.isFinite(actual)||!Number.isFinite(target))return 'empty';
 return actual>=target?'met':'below';
}
const pcMetricGroupRules={
 launch:{
  summary:'',
  items:[
   ['新品销售成功率','成功产品简称数 ÷ 纳入考核的产品简称数。沿用销售成功判定与特批结果。'],
   ['新品上线及时率','按时交付项目数 ÷ 应上市项目数。项目内应交付任务均须在允许延期范围内完成。'],
   ['新品成本达成率','全部版本均达标的项目数 ÷ 已上市自研、自选项目数。缺少报价或目标的项目不计入达标数。'],
   ['人员归属','销售按产品负责人，上市和成本按项目产品经理。无法唯一归属的记录只计入部门。']
  ]
 },
 projects:data=>({
  summary:'立项数合计为自研、自选、迭代和创新之和，上品数合计为自研和自选之和。立项达成率 = 实际立项数 ÷ 目标立项数 × 100%。',
  items:[
   ['迭代上品数',`实际 ${data.iterationLaunched??'—'} / 目标 ${data.targets.iterationLaunched??'—'}，目标沿用人员计划。`,
    {warningText:pcTargetResult(data.iterationLaunched,data.targets.iterationLaunched)==='below'?String(data.iterationLaunched):''}],
   ['统计范围','创新立项按项目立项日期和产品经理统计，其余立项、上品取人员台账。下市 SKU 数取产品规划下市记录，未明确负责人的记录仅计入部门。'],
   ['目标来源','自研和自选的立项、上品目标，以及迭代立项、创新立项和下市目标，均来自「产品规划」。'],
   ['个人目标','立项、上品按链群月度计划分配，下市目标在链群内按人均分。季度和年度逐月合计。周视图对照所在月目标。']
  ]
 }),
 planning:{
  summary:'资料来源　产品中心知识库「产品资料相关」',
  emphasis:'产品资料相关',
  href:'https://alidocs.dingtalk.com/i/nodes/Exel2BLV5zgqON4pt7LXgkw5Jgk9rpMq',
  items:[
   ['资料及推广统计','报告、资料、规划按份，销售推广按次\n人员取文件创建人，链群由文件名解析']
  ]
 },
 system:{
  summary:[...Object.values(pcArchiveMetricRules).map(rule=>rule.summary),`上市资料提供及时率 = ${pcLaunchFilesTimelinessFormula}`].join('\n'),
  items:[...Object.values(pcArchiveMetricRules).flatMap(rule=>rule.items),
   ['已完成筹备项目数',[
    '取运营罗盘「项目管理」中的自研、自选、产品迭代项目',
    '「上市筹备」已完成，按任务实际结束日期筛选',
    '按项目产品经理、一级类目归属'
   ].join('\n')],
   ['及时项目数',[
    '任务实际结束日期在基准日期前 60 至 30 天',
    '基准日期依次取实际完成日期、延期完成日期、计划完成日期'
   ].join('\n')]
  ]
 },
 operations:{
  summary:'会议纪要取自产品中心知识库「产品相关会议纪要」。',
  emphasis:'产品相关会议纪要',
  href:'https://alidocs.dingtalk.com/i/nodes/Amq4vjg890Z9O2g5IY2a4bRXJ3kdP0wQ',
  items:[
   ['会议范围','按次统计'+pcOperationsMetrics.map(([,label])=>label).join('、')+'。'],
   pcKnowledgeFileAttribution
  ]
 }
};
const pcMetricGroups={
 launch:{label:'新品表现',rows:[[['salesSuccess','新品销售成功率','成功'],['onTimeLaunch','新品上线及时率','按时'],['costPass','新品成本达成率','达标']]]},
 projects:{label:'产品规划',rows:[
  [['selfStarted','自研立项数'],['selectedStarted','自选立项数'],['totalStarted','立项数合计']],
  [['selfLaunched','自研上品数'],['selectedLaunched','自选上品数'],['totalLaunched','上品数合计']],
  [['iterationStarted','迭代立项数'],['delisted','下市 SKU 数']]
 ]},
 risk:{label:'项目风险',rows:[pcProjectRiskMetrics]},
 planning:{label:'竞品分析与产品企划',rows:[pcPlanningReports,pcPlanningMaterials]},
 system:{label:'资料与样机交付',rows:[[
  ...Object.entries(pcArchiveMetricRules).map(([key,rule])=>[key,rule.emphasis,rule.summary,'percent']),pcLaunchTimeliness
 ]]},
 operations:{label:'会议管理',rows:[pcOperationsMetrics]}
};
const pcPeopleState={view:'metrics',mode:'quarter',date:DATA_CUTOFF,chain:null};
function pcPeoplePeriod(mode=pcPeopleState.mode,date=pcPeopleState.date){
 const month=+date.slice(5,7);
 return {mode,year:+date.slice(0,4),value:mode==='month'?month:mode==='quarter'?Math.ceil(month/3):1};
}
function pcPeopleRange(mode=pcPeopleState.mode,date=pcPeopleState.date){
 if(mode==='week'){
  const [start]=dateRangePreset('week',date),nominalEnd=shiftDate(start,6);
  return {start,end:nominalEnd<DATA_CUTOFF?nominalEnd:DATA_CUTOFF};
 }
 const {start,cutoff:end}=bounds(pcPeoplePeriod(mode,date));
 return {start,end};
}
function pcMetricPeriod({start,end}){return {mode:'day',start,end,year:+end.slice(0,4),value:+end.slice(5,7)}}
function pcWithin(value,start,end){return !!ppDate(value)&&value>=start&&value<=end}
function pcWithModulePeriod(module,period,read){
 const old=localPeriods[module];localPeriods[module]=period;
 try{return withPeriod(module,read)}finally{if(old)localPeriods[module]=old;else delete localPeriods[module]}
}
function pcRoster(chain){
 const roster=new Map();
 for(const category of filterCatalog.chains){
  for(const name of pcMetricManagerNames(category)){
   if(!roster.has(name))roster.set(name,[]);
   roster.get(name).push(category);
  }
 }
 // 按链群收窄名单前，先判断个人总目标能否唯一归属。
 return [...roster].flatMap(([name,assigned])=>{
  if(chain===null)return [{name,chains:assigned}];
  if(!assigned.includes(chains[chain]))return [];
  return [{name,chains:[chains[chain]],sharedPlan:assigned.length>1}];
 });
}
// 企划演示台账。只在所选期间纳入记录，及时率按分子、分母汇总。
const pcPlanningSamples=[
 {name:'张泽昆',chain:'环境',date:'2026-11-09',market:8,definition:5,competitor:6,materials:4,launchFiles:5,onTime:5,launches:6,training:4,linePlanning:2},
 {name:'潘东跃',chain:'清洁',date:'2026-11-11',market:7,definition:4,competitor:5,materials:3,launchFiles:4,onTime:3,launches:4,training:3,linePlanning:2},
 {name:'侯佳莉',chain:'厨电',date:'2026-11-10',market:6,definition:4,competitor:4,materials:5,launchFiles:3,onTime:2,launches:3,training:5,linePlanning:1},
 {name:'姚栋',chain:'环境',date:'2026-11-13',market:5,definition:3,competitor:4,materials:3,launchFiles:4,onTime:4,launches:4,training:2,linePlanning:2},
 {name:'孟森祥',chain:'清洁',date:'2026-11-12',market:4,definition:5,competitor:7,materials:2,launchFiles:3,onTime:3,launches:4,training:2,linePlanning:1},
 {name:'张晓阳',chain:'环境',date:'2026-11-16',market:3,definition:2,competitor:5,materials:2,launchFiles:3,onTime:2,launches:3,training:1,linePlanning:1},
 {name:'刘萱',chain:'厨电',date:'2026-11-17',market:2,definition:1,competitor:1,materials:2,launchFiles:2,onTime:1,launches:2,training:3,linePlanning:0},
 {name:'梁勋进',date:'2026-11-18',market:1,definition:2,competitor:0,materials:0,launchFiles:1,onTime:1,launches:1,training:1,linePlanning:3},
 {name:'李亦姮',date:'2026-11-19',market:0,definition:1,competitor:2,materials:3,launchFiles:4,onTime:3,launches:4,training:0,linePlanning:0}
];
const pcPlanningCountKeys=[...pcPlanningReports,...pcPlanningMaterials].map(([key])=>key);
const pcArchiveSamples=[
 {name:'张泽昆',chain:'环境',date:'2026-11-09',sampleOnTime:5,sampleRequests:6},
 {name:'潘东跃',chain:'清洁',date:'2026-11-11',sampleOnTime:7,sampleRequests:8},
 {name:'侯佳莉',chain:'厨电',date:'2026-11-10',sampleOnTime:5,sampleRequests:5},
 {name:'孟森祥',chain:'厨电',date:'2026-11-12',sampleOnTime:3,sampleRequests:4},
 {name:'张晓阳',chain:'环境',date:'2026-11-16',sampleOnTime:2,sampleRequests:3},
 {name:'姚栋',chain:'个护&健康',date:'2026-11-13',sampleOnTime:4,sampleRequests:5},
 {name:'刘萱',chain:'厨电',date:'2026-11-17',sampleOnTime:1,sampleRequests:2},
 {name:'梁勋进',date:'2026-11-18',sampleOnTime:1,sampleRequests:1},
 {name:'李亦姮',date:'2026-11-19',sampleOnTime:1,sampleRequests:2}
];
const pcOperationsSamples=[
 {name:'张泽昆',chain:'环境',date:'2026-11-09',successMeeting:3,afterSalesMeeting:2,keyProductMeeting:4,brandMeeting:3},
 {name:'潘东跃',chain:'清洁',date:'2026-11-11',successMeeting:2,afterSalesMeeting:3,keyProductMeeting:4,brandMeeting:3},
 {name:'侯佳莉',chain:'厨电',date:'2026-11-10',successMeeting:2,afterSalesMeeting:2,keyProductMeeting:2,brandMeeting:3},
 {name:'姚栋',chain:'个护&健康',date:'2026-11-13',successMeeting:3,afterSalesMeeting:1,keyProductMeeting:3,brandMeeting:4},
 {name:'孟森祥',chain:'清洁',date:'2026-11-12',successMeeting:2,afterSalesMeeting:3,keyProductMeeting:3,brandMeeting:2},
 {name:'张晓阳',chain:'环境',date:'2026-11-16',successMeeting:1,afterSalesMeeting:2,keyProductMeeting:2,brandMeeting:2},
 {name:'刘萱',chain:'清洁',date:'2026-11-17',successMeeting:2,afterSalesMeeting:1,keyProductMeeting:2,brandMeeting:3},
 {name:'梁勋进',date:'2026-11-18',successMeeting:1,afterSalesMeeting:2,keyProductMeeting:2,brandMeeting:1},
 {name:'李亦姮',date:'2026-11-19',successMeeting:0,afterSalesMeeting:1,keyProductMeeting:1,brandMeeting:0}
];
// 人员与部门共用加总规则，保留分子分母，缺失记录不计为 0。
function pcMetricSums(records,keys){
 return Object.fromEntries(keys.map(key=>{
  const counts=records.map(row=>row[key]).filter(Number.isFinite);
  return [key,counts.length?targetSum(counts):null];
 }));
}
function pcPlanningTotals(records){
 const totals=pcMetricSums(records,[...pcPlanningCountKeys,'onTime','launches']);
 return {...totals,timeliness:msRatio(totals.onTime,totals.launches)};
}
function pcSampleTimelinessTotals(records){
 const totals=pcMetricSums(records,['sampleOnTime','sampleRequests']);
 return {...totals,samples:msRatio(totals.sampleOnTime,totals.sampleRequests)};
}
function pcOperationsTotals(records){
 return pcMetricSums(records,pcOperationsMetrics.map(([key])=>key));
}

const pcPlanningTargetKeys=pcPlanningReports.map(([key])=>key);
function pcPlanningTargets(period,chain){
 if(period.mode==='week')return null;
 const roster=ptRoster(),selected=chain===null?null:chains[chain];
 const quarters=period.mode==='year'?[1,2,3,4]:[period.mode==='quarter'?period.value:Math.ceil(period.value/3)];
 const plans=quarters.map(q=>ptPlanningQuarter(period.year,q,roster));
 const targets=new Map(),totals=pcPlanningTargetKeys.map(()=>0);
 // 先按固定人员、链群顺序分摊到月，再取筛选范围。切换链群不改变余数分配。
 function monthly(count,i){
  if(period.mode!=='month'||!Number.isFinite(count))return count;
  const before=totals[i];
  totals[i]+=count;
  return ltMonthValue(totals[i],period.value)-ltMonthValue(before,period.value);
 }
 for(const {name,chains:assigned} of roster){
  const values=pcPlanningTargetKeys.map((key,i)=>{
   const counts=plans.map(({plans,legacy})=>{
    const parts=assigned.map(c=>monthly(plans[c][name][i],i));
    // 尚未按链群重填的旧个人目标仅在全部视图计一次。
    if(assigned.length>1&&!parts.some(Number.isFinite)){
     const previous=monthly(legacy[name]?.[i],i);
     return selected===null?previous:null;
    }
    return selected===null?ptSum(parts):parts[assigned.indexOf(selected)];
   });
   return [key,ptSum(counts)];
  });
  targets.set(name,Object.fromEntries(values));
 }
 return targets;
}
function pcPlanningPersonValues(person,chain,range,targets){
 const records=pcPersonnelRecords(pcPlanningSamples,[person],chain,range);
 const sample=pcDecemberPeopleSamples[person.name];
 if(sample&&person.chains.includes(sample.chain)&&pcWithin(pcDecemberSampleDate,range.start,range.end))records.push(sample.planning);
 const result=pcPlanningTotals(records);
 if(targets)result.targets=targets.get(person.name)??Object.fromEntries(pcPlanningTargetKeys.map(key=>[key,null]));
 return result;
}
function pcDepartmentMetrics(members,chain,period){
 const projects=pcProjectPersonalValues({started:[0,0,0],launched:[0,0,0],lights:[0,0],newLights:[0,0],closedLights:[0,0]});
 for(const member of members)pcSumProjectMetrics(projects,member.projects);
 projects.targets=pcDepartmentProjectTargets(members);
 const planning=pcPlanningTotals(members.map(row=>row.planning));
 const targets=members.map(row=>row.planning.targets);
 if(targets.length&&targets.every(Boolean)){
  planning.targets=pcMetricSums(targets,pcPlanningTargetKeys);
 }
 const archives=members.map(row=>row.system);
 const reviewed=targetSum(archives.map(row=>row.reviewed)),missing=archives.flatMap(row=>row.missing);
 return {
  projects,risk:projects,planning,
  system:{...pcSampleTimelinessTotals(archives),name:'汇总',chain:chain===null?'全部':chains[chain],
   reviewed,missing,archive:msRatio(reviewed-missing.length,reviewed)},
  operations:pcOperationsTotals(members.map(row=>row.operations))
 };
}
// 未标明链群的记录只计入全部，不能因同一人跨链群而重复统计。
function pcPersonnelRecords(entries,roster,chain,range){
 const names=new Set(roster.map(person=>person.name));
 return entries.filter(row=>names.has(row.name)&&(chain===null||row.chain===chains[chain])&&pcWithin(row.date,range.start,range.end));
}
function pcProjectMetricRows(range){
 const period=pcMetricPeriod(range);
 // 指标按链群汇总。项目全景的部门范围仅用于项目全景。
 return pcWithModulePeriod('projects',period,()=>pcProjectRows(period));
}
const pcProjectTypeCounts=records=>pcProjectTypes.map(([type])=>records.filter(row=>ppProjectType(row.type)===type).length);
const pcProjectCountable=row=>!['已取消','已暂停','已暂停/取消'].includes(row.projectState);
function pcMetricChains(scope=pcChain()){return scope===null?filterCatalog.chains:[chains[scope]]}
