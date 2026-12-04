const qcLabSnapshotDate='2026-12-03';
const qcLabKinds=['竞品测试','研发样机','封样验证','拍单抽检','故障分析','其他样机'];
const qcLabManufacturerKey=(id,product,model,stage)=>JSON.stringify([id,product,model,stage]);
const qcLabManufacturers=new Map(qcLabManufacturerRows.map(([id,product,model,stage,manufacturer])=>
 [qcLabManufacturerKey(id,product,model,stage),manufacturer]));
function qcLabSampleRows(rows,source){
 return rows.map(([id,owner,category,product,model,due,estimate,tested,status,result,stage,comparison,issue,detail])=>{
  const kind=source==='竞品'?0:stage==='封样测试'?2:['手板样机','T0样机','T1样机'].includes(stage)?1:5;
  const manufacturer=qcLabManufacturers.get(qcLabManufacturerKey(id,product,model,stage))||'';
  return {id,owner,category,product,model,due,estimate,tested,status,result,stage,comparison,issue,source,kind,manufacturer,detail,done:status==='已完成'?tested:''};
 });
}
const qcLabLedger=[
 ...qcLabSampleRows(qcLabCompetitorRows,'竞品'),...qcLabSampleRows(qcLabInhouseRows,'自研'),...qcLabSampleRows(qcLabSelectedRows,'自选'),
 ...qcLabOrdersRows.map(([id,owner,category,product,platform,month,done,result,issue,partner,confirmation,closed,detail])=>({id,owner,category,product,platform,month,done,result,issue,partner,confirmation,closed,detail,kind:3})),
 ...qcLabReturnsRows.map(([id,owner,category,product,factory,collected,received,done,result,issue,partner,confirmation,closed,detail])=>({id,owner,category,product,factory,collected,received,done,result,issue,partner,confirmation,closed,detail,kind:4}))
];
function qcLabClassify(rows,[start,end]){
 const at=end<qcLabSnapshotDate?end:qcLabSnapshotDate;
 const inside=d=>Boolean(d&&d>=start&&d<=at);
 const completed=rows.filter(r=>inside(r.done)),due=rows.filter(r=>inside(r.due));
 const late=rows.filter(r=>r.due&&r.due<at&&(!r.done||r.done>at));
 const openOrders=rows.filter(r=>r.kind===3&&r.result==='不合格'&&r.done&&r.done<=at&&(!r.closed||r.closed>at));
 const pendingReturns=rows.filter(r=>r.kind===4&&r.received&&r.received<=at&&(!r.done||r.done>at));
 const seal=completed.filter(r=>r.kind===2&&r.result==='不合格');
 return {at,completed,due,onTime:due.filter(r=>r.done&&r.done<=r.due),late,openOrders,pendingReturns,seal};
}
