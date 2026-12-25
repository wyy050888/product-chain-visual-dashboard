// 以所选统计周期的截止年份读取岗位标准，空值恢复原型默认值。
const qcRoleGoals=[
 ['pqm','first','首批品质成功率',100],['pqm','day90','上市90天退货率达成率',70],
 ['pqm','newOrdinary','新品普通整改闭环率',100],['pqm','newSpecial','新品专项整改闭环率',100],
 ['pqe','oldOrdinary','老品普通整改闭环率',100],['pqe','oldSpecial','老品专项整改闭环率',100],
 ...qcSqeSuppliers.flatMap(({sheet,label,redLine,final})=>[
  ['sqe',redLine,label+'供应商 · 红线审核通过率',50],
  ['sqe',final,label+'供应商 · 终审通过率',60],
  ['sqe',sheet+'Eliminated',label+'供应商 · 年度淘汰数量',3,'家']
 ])
];
function qcSavedRoleTargets(year){
 // 原年度共用值沿用到两类供应商，首次保存后分别维护、恢复默认。
 const {redLine,final,...saved}=ptRead('quality/'+year,{});
 for(const supplier of qcSqeSuppliers){
  if(redLine!=null)saved[supplier.redLine]??=redLine;
  if(final!=null)saved[supplier.final]??=final;
 }
 return saved;
}
function qcRoleStandards(year){
 const saved=qcSavedRoleTargets(year);
 return Object.fromEntries(qcRoleGoals.map(([,key,,fallback])=>[key,saved[key]??fallback]));
}
function qcRoleTargetTable(year){
 const values=qcRoleStandards(year);
 const rows=qcRoleGoals.map(([role,key,label,,unit='%'],index)=>{
  const countGoal=unit==='家';
  const count=qcRoleGoals.filter(item=>item[0]===role).length;
  const heading=qcRoleGoals[index-1]?.[0]===role?'':`<th scope="rowgroup" rowspan="${count}">${role.toUpperCase()}</th>`;
  const input=annualSelect(year,key,role.toUpperCase()+label)+ptInput(role.toUpperCase()+label+'（'+unit+'）',values[key],`data-qc-role-goal="${key}"${countGoal?'':' max="100"'}`,countGoal?0:2);
  return `<tr>${heading}<td>${label}</td><td>${input}<span class="qc-goal-unit">${unit}</span></td></tr>`;
 }).join('');
 return ptTable('岗位达标标准',['岗位','指标','目标'],rows)+
  '<p class="pt-message" role="status">清空恢复默认标准。</p>';
}
function qcApplyRoleTargets(groups,role,range){
 if(!['pqm','pqe','sqe'].includes(role))return groups;
 const rules=qcRoleStandards(range[1].slice(0,4));
 return groups.map(group=>{
  if(!group.goalKey)return group;
  const updated={...group,targetPercent:rules[group.goalKey],targetOp:annualOp(range[1].slice(0,4),group.goalKey)};
  if(group.auditSupplier)updated.sectionHelp=qcSqeAuditHelp(group.auditSupplier,rules,range[1].slice(0,4));
  return updated;
 });
}
function qcUpdateRoleTarget(input){
 const key=input.dataset.qcRoleGoal,year=$('#qc-target-year').value;
 const message=$('#qc-role-target-panel .pt-message');
 message.textContent='';
 const fail=msg=>{input.setAttribute('aria-invalid','true');qcTargetFeedback(msg)};
 if(!input.validity.valid)return fail(input.step==='1'?'年度淘汰数量须为非负整数':'目标须在 0 至 100 之间，最多两位小数');
 const values=qcSavedRoleTargets(year);
 if(input.value==='')delete values[key];else values[key]=input.valueAsNumber;
 try{ptWrite('quality/'+year,values)}catch{return fail('保存失败，请检查浏览器存储空间')}
 input.value=qcRoleStandards(year)[key];input.removeAttribute('aria-invalid');qcTargetFeedback('');
 message.textContent='已自动保存';
 qualityEntryView?.qcPaintPeople?.(true);
}
