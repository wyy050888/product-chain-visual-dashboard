// PQM 和 PQE 共用的诊断范围，以事项或任务的业务链群为准。
function qcChainTask({task}){
 const chains=qcAccess.departments.tasks?.[qcDiagnosisDepartment(task.department)];
 return chains===null||Boolean(chains?.includes(gdLedgerChain(task.gdCategory)));
}

function qcChainDeviationRows(rows){
 const grants=qcAccess.departments.deviation||{};
 return rows.flatMap(row=>{
  const matches=department=>{
   const chains=grants[department];
   return chains===null||Boolean(chains&&row.categories?.some(chain=>chains.includes(filterCatalog.normalizeChain(chain))));
  };
  const department=qcDiagnosisDepartment(row.department);
  const participants=row.participants?.filter(p=>matches(qcDiagnosisDepartment(p.department)));
  if(!participants?.length){
   // 未指派到人的偏差仍按事项的责任部门归类。
   return !row.participants?.length&&matches(department)?[{...row,participants:[],people:[],department,departments:[department]}]:[];
  }
  const departments=[...new Set(participants.map(p=>qcDiagnosisDepartment(p.department)))];
  return [{...row,participants,people:[...new Set(participants.map(p=>p.assignee).filter(Boolean))],department:departments.includes(department)?department:departments[0],departments,
   suggestion:participants.map(p=>p.assignee+'：'+p.action).join('\n')}];
 });
}

function qcRoleDiagnosisRows(rows,permission){
 if(permission==='deviation')return qcChainDeviationRows(rows);
 const grants=qcAccess.departments[permission]||{};
 const responsible=rows.filter(row=>Object.hasOwn(grants,qcDiagnosisDepartment(row.department))&&
  (row.keyType!=='high-risk'||qcRiskKinds().includes(row.riskBoardKind)));
 return qcScopedDiagnosisRows(responsible,grants);
}
