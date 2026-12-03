const qcSqeAuditColumns=['已审数','未审数','通过率'];

function qcSqeAuditSource(kind,formula){
 const sheet=`《${kind}供应商审核清单》`;
 return {summary:`${formula}（数据源：${sheet}）`,emphasis:sheet,href:'https://www.kdocs.cn/l/chpiY3OJgMdV'};
}

function qcSqeAuditValues(rows){
 const passed=rows.filter(row=>row.auditResult==='审核通过').length;
 const rejected=rows.filter(row=>row.auditResult==='审核不通过').length;
 const pending=rows.filter(row=>row.auditResult==='待审').length;
 return [passed+rejected,pending,qcMetricRatio(passed,passed+rejected+pending)];
}

function qcSqeValues(person,range){
 const sheets=qcSqeReviewSheets[person.name];
 const inRange=row=>row.requestedOn>=range[0]&&row.requestedOn<=range[1];
 const whole=(sheets?.whole||[]).filter(inRange);
 const component=(sheets?.component||[]).filter(inRange);
 const reviewed=whole.filter(row=>row.redLine.trim()).length;
 const qualified=whole.filter(row=>row.redLine==='符合').length;
 return [
  reviewed,whole.length-reviewed,qcMetricRatio(qualified,whole.length),
  ...qcSqeAuditValues(whole),...qcSqeAuditValues(component)
 ];
}

const qcSqeMetrics={
 groups:[
  {label:'采购提需初审',columns:qcSqeAuditColumns,
   help:{...qcSqeAuditSource('整机','通过率 =（红线审核结论 =「符合」的记录数）÷（已审数 + 未审数）× 100%'),items:[
    ['统计范围','按品质审核人统计本期提需的整机供应商记录。'],
    ['已审与未审','已填写红线审核结论的计入已审数，未填写的计入未审数。']
   ]}},
  ...['整机','零部件'].map(kind=>({label:`新供应商验厂（${kind}工厂）`,columns:qcSqeAuditColumns,
   help:{...qcSqeAuditSource(kind,'通过率 =（审厂结果 =「审核通过」的记录数）÷（已审数 + 未审数）× 100%'),items:[
    ['统计范围',`按品质审核人统计本期提需的${kind}工厂验厂记录。`],
    ['已审与未审','审核通过和不通过的均计入已审数，待审记录计入未审数。']
   ]}}))
 ],
 values:qcSqeValues
};
