function qcSystemCompletionCounts(plans,plannedField,actualField){
 const completed=plans.filter(row=>row[actualField]);
 const onTime=completed.filter(row=>row[actualField]<=row[plannedField]).length;
 return {completed:completed.length,onTime};
}

function qcSystemCompletionValues(plans,plannedField,actualField){
 const {completed,onTime}=qcSystemCompletionCounts(plans,plannedField,actualField);
 return [`${plans.length} / ${completed}`,qcMetricRatio(onTime,plans.length)];
}

const qcSystemCancelled=status=>['取消','已取消'].includes(status);
const qcSystemAuditClosed=status=>['闭环','已闭环'].includes(status);

function qcSystemTrainingPeriod(range){
 const isoDate=/^\d{4}-\d{2}-\d{2}$/;
 const asNumber=value=>value.trim()===''?NaN:Number(value);
 const ledger=qcSysSourceTraining.map(row=>({
  dimension:row[1],planned:row[6].trim(),date:row[12].trim(),
  expected:asNumber(row[13]),attended:asNumber(row[14]),passed:asNumber(row[15])
 })).filter(row=>isoDate.test(row.planned)||isoDate.test(row.date));
 const sessions=qcDecemberRows(ledger.length?ledger:qcSystemDemo.courses,['planned','date'],range)
  .filter(row=>!qcSystemCancelled(row.status));
 return {
  courses:sessions.filter(row=>isoDate.test(row.date)&&qcLbIn(row.date,range)),
  plans:sessions.filter(row=>isoDate.test(row.planned)&&qcLbIn(row.planned,range))
 };
}

// 周视图的复发率按周结束日所在自然月与上一自然月比较。
const qcSystemAuditRepeatRange=(range,mode)=>mode==='week'?qcLbPeriod('month',range[1]):range;
function qcSystemAuditValues(names,range,mode,findings){
 const valid=findings.filter(row=>!qcSystemCancelled(row.verification));
 const selected=period=>valid.filter(row=>names.has(row.owner)&&qcPqmWithin(row.date,period));
 const current=selected(range);
 const repeatRange=qcSystemAuditRepeatRange(range,mode),repeatStart=repeatRange[0];
 const repeatBase=repeatRange===range?current:selected(repeatRange);
 const months={quarter:3,year:12}[mode]??1;
 const previous=[dateRangeMonthShift(repeatStart.slice(0,7),-months)+'-01',shiftDate(repeatStart,-1)];
 const issueKey=row=>JSON.stringify([row.category,row.problem]);
 const comparable=row=>row.category&&row.problem;
 const priorIssues=new Set(valid.filter(row=>comparable(row)&&qcPqmWithin(row.date,previous)).map(issueKey));
 const repeated=repeatBase.filter(row=>comparable(row)&&priorIssues.has(issueKey(row))).length;
 return [{count:current.length,unit:'项'},
  qcMetricRatio(current.filter(row=>qcSystemAuditClosed(row.verification)).length,current.length),qcMetricRatio(repeated,repeatBase.length)];
}

function qcSystemValues(people,range,chain=''){
 const inScope=row=>qcPqmVisibleChain({group:'system',chain},
  ['个护','健康'].includes(row.category)?'个护&健康':row.category);
 const names=new Set(people.map(person=>person.name));
 const policies=qcSysFileRows.filter(row=>row[2].trim()==='制度').map(row=>({
  level:'制度',owner:row[8].trim(),status:row[10].trim(),due:row[17],controlled:row[19]
 }));
 const documents=qcDecemberRows([...qcSystemDemo.documents,...policies],['due','controlled'],range)
  .filter(row=>names.has(row.owner)&&!qcSystemCancelled(row.status));
 const due=documents.filter(row=>qcPqmWithin(row.due,range));
 const archive=documents.filter(row=>qcPqmWithin(row.controlled,range));
 const standards=due.filter(row=>row.level==='企业标准'&&inScope(row));
 const findings=qcUsesDecember(range)?[...qcDecemberAuditHistory(qcSystemDemo.findings),...qcDecemberRows(qcSystemDemo.findings,['date'],range)]:qcSystemDemo.findings;
 return [...qcSystemCompletionValues(due.filter(row=>qcSystemDocumentLevels.includes(row.level)),'due','controlled'),
  ...qcSystemDocumentLevels.map(level=>archive.filter(row=>row.level===level).length),
  ...qcSystemAuditValues(names,range,qcPeopleState.mode,findings.filter(inScope)),
  ...qcSystemCompletionValues(standards,'due','controlled')];
}
