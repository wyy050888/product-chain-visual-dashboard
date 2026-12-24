const pcProductRatingRubric=[
 {key:'submission',label:'日报提交合规',weight:20,
  scope:'按应交工作日核对员工日报的提交时间。',
  ruleLines:['① 按时提交，得 20 分。','② 迟交（超过规定提交时间），一次性扣 2 分。','③ 当日未提交，一次扣 4 分。'],
  charges:{按时:0,迟交:2,漏交:4},pending:'待核对应交日报及提交记录',
  advice:'按应交日期核对日报，设置提交提醒。'},
 {key:'disclosure',label:'风险事项主动披露',weight:30,
  scope:'以系统风险预警为基准，核对日报是否写明风险现状、卡点和协同需求。',
  ruleLines:['① 全部预警风险如实披露，得 30 分。','② 存在系统预警事项，日报未提及、隐瞒不报，每条风险扣 10 分，扣完为止。','③ 只写标题，不写风险现状，每条扣 5 分。'],
  charges:{已披露:0,只写标题:5,未披露:10},pending:'待交叉核对日报与系统预警',
  advice:'逐项在日报中写明预警现状、卡点和协同需求。'},
 {key:'tracking',label:'事项跟进过程透明',weight:25,
  scope:'核对预警事项与分配的关键工作，确认日报记录了动作、进度及协同对接。',
  ruleLines:['① 事项均写清进度、动作和协同，得 25 分。','② 有事项只写结果、无过程跟进描述，每条扣 5 分。','③ 完全没有跟进信息，或一句话带过，每条扣 10 分。'],
  charges:{已说明过程:0,只有结果:5,无跟进信息:10},pending:'待交叉核对日报与关键事项',
  advice:'补充跟进动作、当前进度和协同对接记录。'},
 {key:'closure',label:'任务按期闭环',weight:25,
  scope:'按系统任务计划节点核对预警事项与关键工作。',
  ruleLines:['① 按期闭环，得 25 分。','② 到节点未闭环，同时写明原因和补救计划，每条扣 5 分。','③ 到节点未闭环、无任何说明，每条扣 10 分，扣完为止。'],
  charges:{按期闭环:0,逾期有说明:5,逾期无说明:10},pending:'待核对任务节点与逾期说明',
  advice:'按计划节点闭环，逾期时补充原因和补救计划。'}
];
const pcProductRatingBands=[
 {label:'优秀',min:90,range:'90 分及以上',tone:'green'},
 {label:'良好',min:80,range:'80 分至不足 90 分',tone:'blue'},
 {label:'待提升',min:70,range:'70 分至不足 80 分',tone:'orange'},
 {label:'较差',min:0,range:'低于 70 分',tone:'red'}
];

function pcScoreProductPart(rule,records){
 // 缺少核对依据与已核对且无扣分事项的含义不同。
 if(!Array.isArray(records))return pcRatingPart(null,rule.pending);
 const checked=new Map();
 for(const record of records){
  if(!record?.id||!Object.hasOwn(rule.charges,record.status))return pcRatingPart(null,rule.pending);
  if(checked.has(record.id)&&checked.get(record.id).status!==record.status)return pcRatingPart(null,rule.pending);
  checked.set(record.id,record);
 }
 let deducted=0;
 const details=[];
 for(const {id,status,text} of checked.values()){
  const charge=rule.charges[status];
  deducted+=charge;
  if(charge)details.push((text||id)+' · '+status+'，扣 '+charge+' 分');
 }
 const applied=Math.min(rule.weight,deducted);
 return pcRatingPart(rule.weight-applied,applied?'扣 '+applied+' 分':'',details);
}

function pcScoreProductEvidence(evidence={}){
 const parts=pcProductRatingRubric.map(rule=>pcScoreProductPart(rule,evidence[rule.key]));
 const score=parts.every(part=>part.points!==null)?parts.reduce((sum,part)=>sum+part.points,0):null;
 return {parts,score};
}

function pcProductReportEvidence(context,person,range){
 const days=[];
 const now=Date.now();
 for(let monday=dateRangeWeek(range.start).start;monday<=range.end;monday=shiftDate(monday,7)){
  const ledger=context.ledger?.(monday);
  const start=range.start>monday?range.start:monday;
  const sunday=shiftDate(monday,6),end=range.end<sunday?range.end:sunday;
  const asOf=Date.parse(ledger?.asOf);
  const cutoff=Math.min(now,Date.parse(gdReportDeadline(end)));
  if(!ledger?.complete||!Number.isFinite(asOf)||asOf<cutoff)return;
  const due=ledger.expected.filter(row=>!row.exempt&&row.workDate>=start&&row.workDate<=end&&
   (person.personId?row.personId===person.personId:row.name===person.name));
  for(const row of due){
   const deadline=Date.parse(gdReportDeadline(row.workDate));
   if(deadline>cutoff)continue;
   const first=Math.min(...ledger.submissions.filter(item=>item.personId===row.personId&&item.workDate===row.workDate)
    .map(item=>Date.parse(item.submittedAt)).filter(time=>time<=asOf&&time<=now));
   days.push({id:row.workDate,status:first===Infinity?'漏交':first<=deadline?'按时':'迟交'});
  }
 }
 return days;
}

function pcProductRatedPeople(context,selected,range,mode){
 const weeks=selected.map(report=>({report,rows:context.peopleForWeek(report)}));
 const reportPeople=mode==='month'?pcCollectRatingPeople(weeks,person=>person.personId||person.name):weeks[0]?.rows||[];
 const reports=new Map(reportPeople.map(person=>[person.personId||person.name,person]));
 const people=mode==='month'&&context.monthlyRoster?context.monthlyRoster().map(person=>({...reports.get(person.personId||person.name),...person})):reportPeople;
 const examples=mode==='month'&&context.monthlyRoster&&pcMonthlyExampleAvailable(range)?pcMonthlySharedScores():null;
 const department=examples&&pcKpiDepartments[context.department];
 return people.map(person=>{
  // 业务证据由上游按人员及期间提供，基于日报与系统清单逐项归类并标注唯一 ID。
  const evidence=context.evidenceForPerson?.(person,range);
  const submission=evidence?.submission??pcProductReportEvidence(context,person,range);
  if(examples&&!evidence&&!submission)return pcMonthlyRatingExample(person,range,context.department,examples.get(department+'|'+person.name));
  const {parts,score}=pcScoreProductEvidence({...evidence,submission});
  const advice=pcProductRatingRubric.flatMap((rule,i)=>parts[i].points!==null&&parts[i].points<rule.weight?[{text:rule.advice}]:[]);
  return {...person,parts,score,advice};
 });
}

function pcProductRatingRoster(){
 const roster=new Map();
 for(const {personId,name,role,chains=[]} of Object.values(pcPeopleWeeklyReports).flat()){
  const key=personId??name,previous=roster.get(key);
  roster.set(key,{personId,name,role,chains:[...new Set([...(previous?.chains||[]),...chains])]});
 }
 return [...roster.values()];
}

const pcProductRatingScoring={rubric:pcProductRatingRubric,bands:pcProductRatingBands,people:pcProductRatedPeople};
