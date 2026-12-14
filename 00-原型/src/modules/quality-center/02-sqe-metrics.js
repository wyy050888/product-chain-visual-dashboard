const qcSqeAuditColumns=['已审数','未审数','通过率'];
const qcSqeWholeAuditSection='新供应商验厂（整机）';
const qcSqeFactoryPassRate='（审厂结果 =「审核通过」的记录数）÷ 已审数 × 100%';
const qcSqeFactoryReviewStates=['已审数 = 审核通过数 + 审核不通过数','未审数 = 待审记录数'].join('\n');

function qcSqeAuditSource(kind,summary){
 const sheet=`《${kind}供应商审核清单》`;
 return {summary:`${summary}\n数据源：${sheet}`,emphasis:sheet,href:'https://www.kdocs.cn/l/chpiY3OJgMdV'};
}

function qcSqeFactoryAuditHelp(kind){
 return {...qcSqeAuditSource(kind,'通过率 = '+qcSqeFactoryPassRate),items:[
  ['统计范围',`提需日期 ∈ 筛选日期\n按品质审核人统计${kind}工厂验厂记录`],
  ['已审与未审',qcSqeFactoryReviewStates]
 ]};
}

function qcSqeAuditValues(rows){
 const passed=rows.filter(row=>row.auditResult==='审核通过').length;
 const rejected=rows.filter(row=>row.auditResult==='审核不通过').length;
 const pending=rows.filter(row=>row.auditResult==='待审').length;
 const reviewed=passed+rejected;
 return [reviewed,pending,qcMetricRatio(passed,reviewed)];
}

function qcSqeValues(person,range){
 const sheets=qcSqeReviewSheets[person.name];
 const inRange=row=>row.requestedOn>=range[0]&&row.requestedOn<=range[1];
 const whole=qcDecemberRows(sheets?.whole||[],['requestedOn'],range).filter(inRange);
 const component=qcDecemberRows(sheets?.component||[],['requestedOn'],range).filter(inRange);
 const reviewed=whole.filter(row=>row.redLine.trim()).length;
 const qualified=whole.filter(row=>row.redLine==='符合').length;
 return [
  reviewed,whole.length-reviewed,qcMetricRatio(qualified,reviewed),
  ...qcSqeAuditValues(whole),...qcSqeAuditValues(component)
 ];
}

const qcSqeMetrics={
 groups:[
  {section:qcSqeWholeAuditSection,label:'基线审核',columns:qcSqeAuditColumns,summaryLayout:'fillGroup',hideGroupHelp:true,
   sectionHelp:{...qcSqeAuditSource('整机','提需日期 ∈ 筛选日期\n按品质审核人统计整机供应商验厂记录'),items:[
    ['基线审核',[
     '已审数 = 已填写红线审核结论的记录数',
     '未审数 = 未填写红线审核结论的记录数',
     '通过率 =（红线审核结论 =「符合」的记录数）÷ 已审数 × 100%'
    ].join('\n')],
    ['品牌方审核（整机工厂）',qcSqeFactoryReviewStates+'\n通过率 = '+qcSqeFactoryPassRate]
   ]}},
  {section:qcSqeWholeAuditSection,label:'品牌方审核（整机工厂）',columns:qcSqeAuditColumns,summaryLayout:'fillGroup',hideGroupHelp:true},
  {section:'新供应商验厂（零部件）',label:'供应商审核（零部件工厂）',columns:qcSqeAuditColumns,summaryLayout:'cardsByColumn',hideGroupHelp:true,
   sectionHelp:qcSqeFactoryAuditHelp('零部件')}
 ],
 values:qcSqeValues
};
