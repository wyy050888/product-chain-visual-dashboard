function qcSystemOnTime(document){
 return Boolean(document.controlled)&&document.controlled<=document.due;
}

function qcSystemRevisionValues(documents){
 const onTime=documents.filter(qcSystemOnTime).length;
 const actual=documents.filter(row=>row.controlled).length;
 return [`${actual} / ${documents.length}`,onTime,qcMetricRatio(onTime,documents.length)];
}

function qcSystemAuditValues(names,[start,end],mode,findings){
 const valid=findings.filter(row=>!['取消','已取消'].includes(row.verification));
 const current=valid.filter(row=>names.has(row.owner)&&qcPqmWithin(row.date,[start,end]));
 const covered=new Set(current.map(row=>row.category).filter(category=>qcSystemAuditCategories.includes(category)));
 const months={month:1,quarter:3,year:12}[mode];
 const previous=[dateRangeMonthShift(start.slice(0,7),-months)+'-01',shiftDate(start,-1)];
 const issueKey=row=>JSON.stringify([row.category,row.problem]);
 const comparable=row=>row.category&&row.problem;
 const priorIssues=new Set(valid.filter(row=>comparable(row)&&qcPqmWithin(row.date,previous)).map(issueKey));
 const repeated=current.filter(row=>comparable(row)&&priorIssues.has(issueKey(row))).length;
 return [qcMetricRatio(covered.size,qcSystemAuditCategories.length),current.length,
  qcMetricRatio(current.filter(row=>row.verification==='闭环').length,current.length),qcMetricRatio(repeated,current.length)];
}

function qcSystemTrainingValues(courses){
 const total=field=>courses.reduce((sum,row)=>sum+row[field],0);
 const attended=total('attended'),expected=total('expected');
 return [courses.length,...qcSystemTrainingDimensions.map(dimension=>courses.filter(row=>row.dimension===dimension).length),
  expected?qcMetricRatio(attended,expected):'',attended?qcMetricRatio(total('passed'),attended):''];
}

function qcSystemValues(people,range){
 const names=new Set(people.map(person=>person.name));
 const documents=qcSystemDemo.documents.filter(row=>names.has(row.owner)&&!['取消','已取消'].includes(row.status));
 const due=documents.filter(row=>qcPqmWithin(row.due,range));
 const archive=documents.filter(row=>qcPqmWithin(row.controlled,range));
 const standards=due.filter(row=>row.level==='企业标准');
 const courses=qcSystemDemo.courses.filter(row=>names.has(row.lecturer)&&qcPqmWithin(row.date,range));
 return [...qcSystemRevisionValues(due.filter(row=>row.level==='流程')),
  ...qcSystemRevisionValues(due.filter(row=>row.level==='SOP'||row.level==='表单')),
  ...qcSystemDocumentLevels.map(level=>archive.filter(row=>row.level===level).length),
  ...qcSystemAuditValues(names,range,qcPeopleState.mode,qcSystemDemo.findings),
  standards.length,qcMetricRatio(standards.filter(qcSystemOnTime).length,standards.length),
  ...qcSystemTrainingValues(courses)];
}
