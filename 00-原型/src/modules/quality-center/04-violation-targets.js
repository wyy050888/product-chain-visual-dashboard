const qcViolationTargetPrefix='quality-violation-target-v1:';
const qcViolationTargetFields=[['frozen','资金冻结'],['offShelf','链接下架']];
const qcViolationDefaultTarget=12;
const qcViolationTargetKey=(year,metric)=>qcViolationTargetPrefix+year+':'+metric;

function qcAnnualViolationTarget(year,metric){
 try{
  const raw=localStorage.getItem(qcViolationTargetKey(year,metric));
  if(raw===null&&qcViolationTargetFields.some(([key])=>key===metric))return qcViolationDefaultTarget;
  const count=Number(raw);
  return /^\d+$/.test(raw??'')&&Number.isSafeInteger(count)?count:null;
 }catch{return null}
}

function qcSaveViolationTarget(year,metric,value){
 const text=value.trim(),count=Number(text);
 if(text&&(!/^\d+$/.test(text)||!Number.isSafeInteger(count)))return '目标次数请输入非负整数';
 try{
  // 空字符串记录明确清空，区别于首次读取的默认值。
  localStorage.setItem(qcViolationTargetKey(year,metric),text?String(count):'');
 }catch{return '保存失败，请检查浏览器存储后重试'}
 return '';
}
