function qcSystemCompletionValues(plans,range,plannedField,actualField){
 const completed=plans.filter(row=>qcPqmWithin(row[actualField],range));
 const onTime=completed.filter(row=>row[actualField]<=row[plannedField]).length;
 return [`${plans.length} / ${completed.length}`,qcMetricRatio(onTime,plans.length)];
}

// 周视图的复发率按周结束日所在自然月与上一自然月比较。
const qcSystemAuditRepeatRange=(range,mode)=>mode==='week'?qcLbPeriod('month',range[1]):range;
function qcSystemAuditValues(names,range,mode,findings){
 const valid=findings.filter(row=>!['取消','已取消'].includes(row.verification));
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
 return [current.length,
  qcMetricRatio(current.filter(row=>row.verification==='闭环').length,current.length),qcMetricRatio(repeated,repeatBase.length)];
}

function qcSystemValues(people,range){
 const names=new Set(people.map(person=>person.name));
 const policies=qcSysFileRows.filter(row=>row[2].trim()==='制度').map(row=>({
  level:'制度',owner:row[8].trim(),status:row[10].trim(),due:row[17],controlled:row[19]
 }));
 const documents=qcDecemberRows([...qcSystemDemo.documents,...policies],['due','controlled'],range)
  .filter(row=>names.has(row.owner)&&!['取消','已取消'].includes(row.status));
 const due=documents.filter(row=>qcPqmWithin(row.due,range));
 const archive=documents.filter(row=>qcPqmWithin(row.controlled,range));
 const standards=due.filter(row=>row.level==='企业标准');
 const courses=qcDecemberRows(qcSystemDemo.courses,['planned','date'],range)
  .filter(row=>names.has(row.lecturer)&&!['取消','已取消'].includes(row.status)&&qcPqmWithin(row.planned,range));
 const findings=qcUsesDecember(range)?[...qcDecemberAuditHistory(qcSystemDemo.findings),...qcDecemberRows(qcSystemDemo.findings,['date'],range)]:qcSystemDemo.findings;
 return [...qcSystemCompletionValues(due.filter(row=>qcSystemDocumentLevels.includes(row.level)),range,'due','controlled'),
  ...qcSystemDocumentLevels.map(level=>archive.filter(row=>row.level===level).length),
  ...qcSystemAuditValues(names,range,qcPeopleState.mode,findings),
  ...qcSystemCompletionValues(standards,range,'due','controlled'),
  ...qcSystemCompletionValues(courses,range,'planned','date')];
}
