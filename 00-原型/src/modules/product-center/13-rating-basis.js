const pcRatingDimensions=['提交（20分）','匹配（40分）','闭环（40分）'];
const pcRatingRules=[
 {scope:'按当周排班核对日报，小周 5 个应交日，大周 6 个应交日。',deduction:'按时提交不扣分，迟交每次扣 1 分，漏交每次扣 3.33 分。',calculation:'从 20 分起扣，整周未交记 0 分。'},
 {scope:'逐条核对日报、周报中的工作与本人季度绩效指标的匹配情况。',deduction:'每条工作未命中指标扣 1 分，缺少量化描述再扣 1 分。',calculation:'按 1–10 分评估，再乘以 4。所有工作均未命中指标时，评估分最高为 5 分。'},
 {scope:'逐项核对上期承诺与本期实际进展。',deduction:'逾期未说明原因或未报备变更时扣分，无故搁置加重扣分。已同步风险并说明合理原因的，暂不扣分。',calculation:'按 1–10 分评估，再乘以 4。'}
];
const pcLegacyRatingRubric=pcRatingRules.map((rule,i)=>({...rule,key:['submission','match','closure'][i],
 heading:pcRatingDimensions[i],weight:[20,40,40][i]}));
const pcRatingRound=n=>Math.round(n*100)/100;
const pcRatingPart=(points,note,records=[])=>({points,note,records});
function pcSubmissionPart(days){
 if(![5,6].includes(days?.length)||days.some(d=>!['按时','迟交','漏交'].includes(d.status)))return pcRatingPart(null,'缺少当周完整的个人日报提交记录');
 const missing=days.filter(d=>d.status==='漏交').length,late=days.filter(d=>d.status==='迟交').length;
 return pcRatingPart(missing===days.length?0:pcRatingRound(20-missing*3.33-late),'漏交 '+missing+' 次，迟交 '+late+' 次',days.map(d=>d.date+' · '+d.status));
}
function pcPersonSubmissionDays(person,ledger,week){
 if(!ledger?.complete)return;
 const personId=person.personId||person.name;
 const due=ledger.expected.filter(r=>(r.personId===personId||r.name===person.name)&&!r.exempt&&r.workDate>=week&&r.workDate<=shiftDate(week,6));
 if(![5,6].includes(due.length)||new Set(due.map(r=>r.workDate)).size!==due.length)return;
 const asOf=Date.parse(ledger.asOf);
 if(!Number.isFinite(asOf)||due.some(r=>Date.parse(gdReportDeadline(r.workDate))>asOf))return;
 return due.map(r=>{
  const received=ledger.submissions.filter(s=>s.personId===r.personId&&s.workDate===r.workDate)
   .map(s=>Date.parse(s.submittedAt)).filter(t=>t<=asOf);
  return {date:r.workDate,status:!received.length?'漏交':Math.min(...received)<=Date.parse(gdReportDeadline(r.workDate))?'按时':'迟交'};
 });
}
function pcRatingWorkMatch(person,profile,book){
 if(!profile)return pcRatingPart(null,book?'未匹配到本人的当期绩效指标':'待导入本季度绩效表');
 const source=book.file+' · '+profile.sheet;
 const work=[...new Set([...(person.dailyWork||[]),...(person.work||[])].map(item=>item.text).filter(Boolean))];
 if(!work.length)return pcRatingPart(null,'缺少当期工作记录',[source]);
 const segmenter=new Intl.Segmenter('zh',{granularity:'word'});
 const common=new Set(['指标','管理','工作','目标','情况','完成','目标值','定义','考核','进行','按期','相关','及时','统计','结果','部门','数量','是否','达到','通过','报告','实际','产品','要求','周期','及时率']);
 const terms=text=>[...segmenter.segment(text)].map(s=>s.segment).filter(s=>s.length>=2&&/\p{L}/u.test(s)&&!common.has(s));
 const tags=profile.items.map(item=>({item,terms:new Set(terms(item.name)),definition:new Set(terms(item.definition))}));
 let deductions=0,hits=0;
 const records=work.map(text=>{
  const words=[...new Set(terms(text))];
  const match=tags.map(tag=>({item:tag.item,strength:text.includes(tag.item.name)?100:words.reduce((sum,word)=>sum+(tag.terms.has(word)?2:tag.definition.has(word)?1:0),0)}))
   .sort((a,b)=>b.strength-a.strength)[0];
  const hit=match?.strength>=2;
  const quantified=/\d+(?:\.\d+)?\s*(?:[%％个件台批套款次份项单条天家万台]|小时|分钟)/.test(text);
  if(hit)hits++;else deductions++;
  if(!quantified)deductions++;
  return text+' → '+(hit?match.item.name+'（'+profile.sheet+' 第 '+match.item.row+' 行，目标 '+(match.item.target||'—')+'）':'未命中核心指标，扣 1 分')+(quantified?'':'；无量化描述，扣 1 分');
 });
 const grade=Math.max(1,Math.min(hits?10:5,10-deductions));
 return pcRatingPart(grade*4,'原型试算 '+grade+' × 4，命中 '+hits+' / '+work.length+' 条',[source,...records]);
}
function pcClosurePart(commitments){
 if(!commitments?.length||commitments.some(c=>!['按期闭环','风险已报备','逾期无说明','无故搁置'].includes(c.status)))
  return pcRatingPart(null,'待核对上期承诺与当期进展',commitments?.map(c=>c.text)||[]);
 // 闭环扣分幅度在原表中未量化，仅供原型试算。
 const deduction=commitments.reduce((sum,c)=>sum+(c.status==='无故搁置'?2:c.status==='逾期无说明'?1:0),0);
 const grade=Math.max(1,10-deduction);
 return pcRatingPart(grade*4,'原型试算 '+grade+' × 4（逾期无说明扣 1，无故搁置扣 2）',commitments.map(c=>c.text+' · '+c.status));
}
function pcPriorCommitments(plans,person){
 const notes=[...(person.dailyWork||[]),...(person.work||[]),...(person.deviations||[])];
 return plans?.map(plan=>{
  const codes=plan.text.match(/[A-Z]+[- ]?\d+[A-Z0-9-]*/gi)||[];
  const record=notes.find(n=>n.commitmentId&&n.commitmentId===plan.id||n.text.includes(plan.text));
  const related=record||notes.find(n=>codes.some(code=>n.text.includes(code)));
  // 型号相同可能涉及不同承诺，仅作为复核线索；明确关联才参与试算。
  let status=record?.closureStatus||plan.status;
  if(record&&!status){
   if(/无故搁置|无理由未启动/.test(record.text))status='无故搁置';
   else if(/逾期无说明|延期未报备/.test(record.text))status='逾期无说明';
   else if(/已报备.{0,12}(原因|风险)|因.{2,30}(已同步|已报备)/.test(record.text))status='风险已报备';
   else if(/(?:按期|按时|如期)(?:完成|闭环|交付)/.test(record.text))status='按期闭环';
  }
  return {text:plan.text+(related?' → '+related.text:''),status};
 });
}
function pcHistoricalPart(mark){
 const text=String(mark||'').replace(/（满分）$/,'');
 const found=text.match(/^(\d+(?:\.\d+)?)\/(?:20|40)(?:｜(.*))?$/);
 return pcRatingPart(found?Number(found[1]):null,found?(found[2]||''):text,mark?['第43周人员评分与扣分明细 · '+text]:[]);
}
function pcRatingAdvice(parts,deviations=[]){
 const actions=new Set();
 const suggestions=['按应交日期逐日核对日报，补齐缺交记录并设置提交提醒。','在工作总结中写明对应的季度指标、实际产出和完成数量。','逐项核对上期承诺，记录完成结果；逾期事项补充原因和新的完成日期。'];
 parts.forEach(({points},i)=>{
  if(Number.isFinite(points)&&points<[20,40,40][i])actions.add(suggestions[i]);
 });
 const byKind={omission:'将遗漏事项列入下次检查清单，明确负责人和截止日期。',blocker:'与协作方确认待解决的问题、下一步交付物和反馈时间。',solution:'为待解决的问题补充处理方案和验证方式。','focus-shift':'核对任务优先级，协调关键任务所需的人手和时间。'};
 for(const item of deviations)if(byKind[item.kind])actions.add(byKind[item.kind]);
 return [...actions].map(text=>({text}));
}
function pcRatedWeek(context,report,previous){
 const week=report.monday,date=shiftDate(week,3),book=pcKpiBook(context.department,pcKpiQuarter(date));
 const roster=context.peopleForWeek(report),people=context.weeklyAssessment?.people(week,roster)||roster;
 const prior=new Map((previous?context.peopleForWeek(previous):[]).map(p=>[p.name,p]));
 return people.map(person=>{
  const historic=person.marks?.map(pcHistoricalPart);
  const parts=[
   historic?.[0]||pcSubmissionPart(person.submissionDays||pcPersonSubmissionDays(person,context.ledger?.(week),week)),
   book||!historic?pcRatingWorkMatch(person,pcKpiProfile(book,person,date),book):historic[1],
   historic?.[2]||pcClosurePart(person.commitments||pcPriorCommitments(prior.get(person.name)?.plans,person))
  ];
  const score=parts.every(p=>p.points!==null)?pcRatingRound(parts.reduce((sum,p)=>sum+p.points,0)):null;
  return {...person,parts,score,advice:pcRatingAdvice(parts,person.deviations)};
 });
}
function pcCollectRatingPeople(weeks,keyOf=person=>person.name){
 const people=new Map();
 for(const {report,rows} of weeks)for(const row of rows){
  const key=keyOf(row);
  let p=people.get(key);
  if(!p){p={personId:row.personId,name:row.name,role:row.role,weeks:[],work:[],plans:[],deviations:[]};people.set(key,p)}
  p.weeks.push({week:report.weekLabel||report.monday,row});
  for(const key of ['work','plans','deviations'])for(const item of row[key]||[])p[key].push({...item,text:(report.weekLabel||report.monday)+' · '+item.text});
 }
 return [...people.values()];
}
function pcRatedMonth(weeks){
 return pcCollectRatingPeople(weeks).map(p=>{
  const complete=p.weeks.filter(w=>w.row.score!==null);
  const parts=pcRatingDimensions.map((_,i)=>{
   const known=(complete.length?complete:p.weeks).filter(w=>w.row.parts[i].points!==null);
   return pcRatingPart(known.length?pcRatingRound(known.reduce((s,w)=>s+w.row.parts[i].points,0)/known.length):null,
    known.length?'已计 '+known.length+' 周':'依据不足',p.weeks.flatMap(w=>[w.week+' · '+(w.row.parts[i].points??'—')+' 分 '+w.row.parts[i].note,...w.row.parts[i].records]));
  });
  const advice=[...new Set(p.weeks.flatMap(w=>w.row.advice.map(item=>item.text)))].map(text=>({text}));
  return {...p,parts,advice,score:complete.length?pcRatingRound(complete.reduce((s,w)=>s+w.row.score,0)/complete.length):null};
 });
}
