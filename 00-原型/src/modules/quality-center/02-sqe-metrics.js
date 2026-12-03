const qcSqeAuditColumns=['已审数','未审数','通过率'];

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
   help:[
    '按品质审核人统计所选时段内提需的整机供应商记录。',
    '已审数＝已填写红线审核结论的记录数。',
    '未审数＝未填写红线审核结论的记录数。',
    '通过率＝红线审核结论为「符合」的记录数 ÷（已审数＋未审数）× 100%。'
   ]},
  ...['整机','零部件'].map(kind=>({label:`新供应商验厂（${kind}工厂）`,columns:qcSqeAuditColumns,
   help:[
    `按品质审核人统计所选时段内提需的${kind}工厂验厂记录。`,
    '已审数＝审核通过数＋审核不通过数。',
    '未审数＝待审数。',
    '通过率＝审核通过数 ÷（已审数＋未审数）× 100%。'
   ]}))
 ],
 values:qcSqeValues
};
