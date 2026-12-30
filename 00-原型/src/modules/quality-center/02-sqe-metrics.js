const qcSqeSuppliers=[
 {sheet:'whole',label:'整机',redLine:'wholeRedLine',final:'wholeFinal'},
 {sheet:'component',label:'零部件',redLine:'componentRedLine',final:'componentFinal'}
];
const qcSqeAuditCounts=['已审数','通过数','待审数'];

const qcSupplierRedLineFormula='红线符合数 ÷ 提需数 × 100%';
const qcSupplierFinalFormula='最终通过数 ÷ 红线符合数 × 100%';

function qcSqeAuditHelp({label:kind,redLine,final},rules,year){
 const sheet=kind==='整机'?'《供应商审核-整机审核表》':'《供应商审核-零部件审核表》';
 return {
  summary:`按提需日期统计，可按品质审核人和所属链群查看。\n数据源：${sheet}`,
  emphasis:sheet,href:kind==='整机'?'https://alidocs.dingtalk.com/i/nodes/wva2dxOW4YkqOjK3IL24kZQmVbkz3BRL':'https://alidocs.dingtalk.com/i/nodes/Exel2BLV5zgqON4ptqOvPdENJgk9rpMq',
  items:[
   ['红线审核',`${qcSupplierRedLineFormula}，目标 ${rules[redLine]}%。提需数含待审，有结论即计为已审。`],
   ['聚量终审、品牌方终审','各自统计通过、不通过和待审数。已审数 = 通过数 + 不通过数。'],
   [kind+'终审',`${qcSupplierFinalFormula}，目标 ${rules[final]}%。按最终审核结果计数。`]
  ]
 };
}

function qcSqeReviewCounts(rows,field){
 const count=result=>rows.filter(row=>row[field]===result).length;
 const passed=count('审核通过');
 return [passed+count('审核不通过'),passed,count('待审')];
}

function qcSqeAuditValues(rows){
 const reviewed=rows.filter(row=>row.redLine?.trim()).length;
 const qualified=rows.filter(row=>row.redLine?.trim()==='符合').length;
 const passed=rows.filter(row=>row.finalResult==='审核通过').length;
 return [
  reviewed,qualified,rows.length-reviewed,qcMetricRatio(qualified,rows.length),
  qualified,passed,qcMetricRatio(passed,qualified),
  ...qcSqeReviewCounts(rows,'juliang'),...qcSqeReviewCounts(rows,'brand')
 ];
}

function qcSqeValues(person,range){
 const sheets=qcSqeReviewSheets[person.name];
 return qcSqeSuppliers.flatMap(({sheet:key})=>{
  const rows=qcDecemberRows(sheets?.[key]||[],['requestedOn'],range);
  return qcSqeAuditValues(rows.filter(row=>qcPqmWithin(row.requestedOn,range)&&qcPqmVisibleChain(person,row.category)));
 });
}

function qcSqeAuditGroups(supplier){
 const {label:kind,redLine,final}=supplier;
 const section=`新供应商验厂（${kind}）`;
 const group=(label,columns=qcSqeAuditCounts)=>({section,label,columns,summaryLayout:'audit',hideGroupHelp:true});
 return [
  {...group('红线审核',[...qcSqeAuditCounts,'通过率']),auditSupplier:supplier,goalKey:redLine},
  {...group(kind+'终审',['红线符合数','最终通过数','通过率']),goalKey:final},
  group('聚量终审'),group('品牌方终审')
 ];
}

const qcSqeMetrics={
 groups:qcSqeSuppliers.flatMap(qcSqeAuditGroups),
 roster(people){
  return chains.filter(chain=>qcIncludesChain('people-metrics',chain,'sqe')).map(chain=>[
   [chain],people.filter(person=>Object.values(qcSqeReviewSheets[person.name]??{}).some(rows=>
    rows.some(row=>qcPqmVisibleChain({...person,chain},row.category))))
  ]);
 },
 values:qcSqeValues
};
