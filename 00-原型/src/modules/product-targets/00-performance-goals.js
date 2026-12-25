// 数量目标按季度维护，全年逐季汇总。同一指标四个季度共用比较符。
const performanceGroups={
 structurePlan:['上新产品结构目标',Object.entries({S:4,A:8,B:12,C:8}).map(([k,v])=>[k,k+'级（个）',v])],
 id:['ID设计师',[
  ['freeze','人均 ID 冻结数量（个）',2],['saving','设计优化降本（万元）',[50,90,90,80],2]
 ]],
 structure:['结构工程师',[
  ['starts','新品立项数（个）',3],['sales','转化销售专利数（项）',1],['plans','迭代升级方案（个）',3],
  ['utility','实用新型专利（项）',4],['invention','发明专利（项）',1],['reports','竞品拆机报告（份）',3]
 ]],
 electronics:['电子工程师',[
  ['starts','电子硬件创新立项数（个）',1],['sales','转化销售专利数（项）',1],
  ['迭代升级方案','迭代升级方案（份）',1],['竞品拆机报告','竞品拆机报告（份）',1]
 ]],
 grants:['专利申报目标',[['0','发明专利（件）',4],['1','实用新型专利（件）',8],['2','外观设计专利（件）',24]]]
};
function targetSign(op){
 return brcOperators.find(([key])=>key===op)?.[1]??'≥';
}
function goalPrefix(op){return !op||op==='gte'?'':targetSign(op)+' '}
function goalMissed(actual,target,op='gte'){
 if(!Number.isFinite(actual)||!Number.isFinite(target))return false;
 // 只消除浮点尾差，保留未四舍五入的实际值参与判定。
 const same=Math.abs(actual-target)<=Number.EPSILON*4*Math.max(1,Math.abs(actual),Math.abs(target));
 return !brcTestCondition({op,a:target},same?target:actual);
}
function performancePlan(role,year){
 const saved=ptRead('performance/'+role+'/'+year,{});
 return Object.fromEntries(performanceGroups[role][1].map(([key,,base])=>{
  const initial=role==='grants'?[+year===2026?base:null]:Array.isArray(base)?base:Array(4).fill(base);
  const {values=[],op='gte'}=saved[key]||{};
  const counts=initial.map((fallback,i)=>Number.isFinite(values[i])?values[i]:fallback);
  const annual=counts.every(Number.isFinite)?counts.reduce((a,b)=>a+b,0):null;
  return [key,{op,counts,annual}];
 }));
}
function performanceGoals(role,mode,start){
 const plan=performancePlan(role,start.slice(0,4));
 const quarter=Math.ceil(Number(start.slice(5,7))/3);
 const values={},ops={};
 for(const [key,row] of Object.entries(plan)){
  values[key]=mode==='year'?row.annual:mode==='quarter'?row.counts[quarter-1]:null;
  ops[key]=row.op;
 }
 return {values,ops};
}

// 单项经营目标沿用原数值存储，按年度附加比较条件。
function annualOp(year,key){
 return ptRead('operators/'+year,{})[key]??(key.startsWith('violation.')?'lte':'gte');
}
function annualSelect(year,key,title){
 return targetOperatorSelect(title,annualOp(year,key),`data-annual-op="${key}"`);
}
function persistAnnualOp(input,year,message){
 const path='operators/'+year,key=input.dataset.annualOp;
 try{ptWrite(path,{...ptRead(path,{}),[key]:input.value})}
 catch{
  input.value=annualOp(year,key);message.classList.add('red');message.hidden=false;
  message.textContent='条件保存失败，请检查浏览器存储空间';return false;
 }
 message.classList.remove('red');message.textContent='已自动保存';return true;
}
