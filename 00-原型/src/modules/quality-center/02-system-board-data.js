const qcSysSections=[['risk','风险预警'],['management','人员管理'],['system-docs','文件受控'],['system-audit','内审稽核'],['system-standards','企业标准'],['system-training','品质培训']];
const qcSysRiskPermissions=['violation','store-risk'];
const qcSysDefaults={date:qcDecember.asOf,asOf:qcDecember.asOf};
const qcSysFindings=[
 ...qcSysSourceFindings.map(cells=>{
  const [,date,chain,title,severity,owner,problem]=cells;
  const verification=cells[13].trim(),category=chain.trim().replace(/链$/,'');
  const match=problem.trim()?null:qcSystemAuditClassifications.find(([prefix])=>title.startsWith(prefix));
  return {cells,date,category,title,severity,owner,problem:match?.[1]??problem,verification};
 }),
 ...qcSystemDemo.findings.filter(r=>r.verification!=='取消').map(r=>({...r,title:r.problem,demo:true})),
 ...qcSystemAuditPrototypeHistory
];
const qcSysSum=(rows,field)=>rows.reduce((n,r)=>n+(Number(r[field])||0),0);
const qcSysUnique=items=>[...new Set(items.filter(Boolean))];
function qcSysList(rows,band,status,values){
 return rows.map(r=>qcLbRow(r,band(r),status(r),values(r)));
}
function qcSysBreakdown(title,entries,bands,states,action='band'){
 return {title,labels:states,rows:qcLbTotals(entries,'band',states,bands),action};
}
