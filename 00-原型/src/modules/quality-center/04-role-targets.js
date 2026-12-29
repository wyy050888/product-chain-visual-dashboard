// 以所选统计周期的截止年份读取岗位标准，空值恢复原型默认值。
const qcRoleGoals=[
 ['pqm','first','新品品质成功率',100],['pqm','day90','新品退货目标达成率',100],
 ['pqm','newOrdinary','新品普通整改闭环率',100],['pqm','newSpecial','新品专项整改闭环率',100],
 ['pqe','topReturn','销售量Top50 老品退货率目标达成率',100],
 ['pqe','oldOrdinary','老品普通整改闭环率',100],['pqe','oldSpecial','老品专项整改闭环率',100],
 ...qcSqeSuppliers.flatMap(({sheet,label,redLine,final})=>[
  ['sqe',redLine,label+'供应商 · 红线审核通过率',50],
  ['sqe',final,label+'供应商 · 终审通过率',60],
  ...(sheet==='whole'?[['sqe','wholeEliminated',label+'供应商 · 淘汰数量',3,'家']]:[])
 ]),
 ['体系工程师','controlled','管理文件实际受控数',null,'份']
];
const qcEliminationCycles=['Q1','Q2','Q3','Q4','年度'];
const qcCycleGoalKey=(key,cycle)=>key+(cycle==='年度'?'':cycle);
const qcEliminationKey=cycle=>qcCycleGoalKey('wholeEliminated',cycle);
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
 const values=Object.fromEntries(qcRoleGoals.map(([,key,,fallback])=>[key,saved[key]??fallback]));
 for(const cycle of qcEliminationCycles){
  const key=qcEliminationKey(cycle);
  values[key]??=saved[key]??null;
  if(cycle!=='年度')values['controlled'+cycle]=saved['controlled'+cycle]??39;
 }
 return values;
}
function qcRoleTargetTable(year){
 const values=qcRoleStandards(year);
 const rows=qcRoleGoals.map(([role,key,label,,unit='%'],index)=>{
  const count=qcRoleGoals.filter(item=>item[0]===role).length;
  const heading=qcRoleGoals[index-1]?.[0]===role?'':`<th scope="rowgroup" rowspan="${count}">${role.toUpperCase()}</th>`;
  const field=(id,cycle='')=>{
   const name=role.toUpperCase()+label+(cycle?' '+cycle:'')+'（'+unit+'）';
   return ptInput(name,values[id],`data-qc-role-goal="${id}"${cycle?'':' max="100"'}`,cycle?0:2,unit);
  };
  const goal=unit!=='%'?`<div class="qc-elimination-cycles">${qcEliminationCycles.map(cycle=>
   `<label><span>${cycle}</span>${field(qcCycleGoalKey(key,cycle),cycle)}</label>`).join('')}</div>`:field(key);
  return `<tr>${heading}<td>${label}</td><td>${goal}</td></tr>`;
 }).join('');
 return ptTable('岗位达标标准',['岗位','指标','目标'],rows)+
  '<p class="pt-message" role="status"></p>';
}
function qcApplyRoleTargets(groups,role,range){
 if(!['pqm','pqe','sqe'].includes(role))return groups;
 const rules=qcRoleStandards(range[1].slice(0,4));
 return groups.map(group=>{
  if(!group.goalKey)return group;
  const updated={...group,targetPercent:rules[group.goalKey],targetOp:'gte'};
  if(group.auditSupplier)updated.sectionHelp=qcSqeAuditHelp(group.auditSupplier,rules,range[1].slice(0,4));
  return updated;
 });
}
function qcUpdateRoleTarget(input){
 const key=input.dataset.qcRoleGoal,year=$('#qc-target-year').value;
 const message=$('#qc-role-target-panel .pt-message');
 message.textContent='';
 const fail=msg=>{input.setAttribute('aria-invalid','true');qcTargetFeedback(msg)};
 if(!input.validity.valid)return fail(input.step==='1'?'数量须为非负整数':'目标须在 0 至 100 之间，最多两位小数');
 const values=qcSavedRoleTargets(year);
 if(input.value==='')delete values[key];else values[key]=input.valueAsNumber;
 try{ptWrite('quality/'+year,values)}catch{return fail('保存失败，请检查浏览器存储空间')}
 input.value=qcRoleStandards(year)[key]??'';input.removeAttribute('aria-invalid');qcTargetFeedback('');
 message.textContent='已自动保存';
 qualityEntryView?.qcPaintPeople?.(true);
}
