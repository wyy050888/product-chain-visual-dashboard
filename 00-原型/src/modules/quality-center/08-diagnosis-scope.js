// PQM 和 PQE 共用的诊断范围，以事项或任务的业务链群为准。
function qcChainTask({task},profile){
 return gdLedgerChain(task.gdCategory)===profile.chain&&qcDiagnosisDepartment(task.department)==='品质中心';
}

function qcChainDeviationRows(rows,{chain}){
 const department='品质中心';
 return rows.flatMap(row=>{
  if(!row.categories?.includes(chain))return [];
  // 保留本链品质中心成员的行动及原始依据，不按当前模拟人员裁剪。
  const participants=row.participants?.filter(p=>qcDiagnosisDepartment(p.department)===department);
  if(!participants?.length){
   // 未指派到人的偏差仍按事项的责任部门归类。
   return !row.participants?.length&&qcDiagnosisDepartment(row.department)===department?[{...row,participants:[],people:[],department,departments:[department]}]:[];
  }
  return [{...row,participants,people:[...new Set(participants.map(p=>p.assignee).filter(Boolean))],department,departments:[department],
   suggestion:participants.map(p=>p.assignee+'：'+p.action).join('\n')}];
 });
}

function qcRoleDiagnosisRows(rows,permission){
 if(permission==='deviation')return qcChainDeviationRows(rows,qcAccess.profile);
 // 部门归属取自事项主责。来源或协同人员属于品质中心，不能让其他部门的卡点入榜。
 const responsible=rows.filter(row=>qcDiagnosisDepartment(row.department)==='品质中心'&&
  (row.keyType!=='high-risk'||qcRiskKinds().includes(row.riskBoardKind)));
 return qcScopedDiagnosisRows(responsible,qcAccess.departments[permission]);
}
