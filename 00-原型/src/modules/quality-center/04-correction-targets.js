const qcCorrectionTargetPrefix='quality-correction-target-v1:';
const qcCorrectionTargetFields=[['totalOutput','整改总产出'],['gain','整改总盈亏']];
const qcCorrectionTargetKey=(year,metric)=>qcCorrectionTargetPrefix+year+':'+metric;
const qcCorrectionTargetSamples={2026:{totalOutput:300_000_000,gain:2_000_000_000}};

function qcAnnualCorrectionTarget(year,metric){
 const sample=qcCorrectionTargetSamples[year]?.[metric]??null;
 try{
  const raw=localStorage.getItem(qcCorrectionTargetKey(year,metric));
  if(raw===null)return sample;
  if(raw==='')return null;
  const cents=Number(raw);
  return Number.isSafeInteger(cents)&&Math.abs(cents)<=999999999999&&(metric!=='totalOutput'||cents>=0)?cents:null;
 }catch{return sample}
}

function qcSaveCorrectionTarget(year,metric,value){
 const amount=value.trim();
 const cents=Math.round(Number(amount)*100);
 const valid=!amount||/^-?(?:\d{1,10}(?:\.\d{1,2})?|\.\d{1,2})$/.test(amount);
 if(!valid||metric==='totalOutput'&&cents<0)return metric==='totalOutput'?'请输入非负金额，最多两位小数':'请输入有效金额，最多两位小数';
 try{
  const key=qcCorrectionTargetKey(year,metric);
  // 空字符串表示用户清空目标，避免再次回填该年度的演示值。
  localStorage.setItem(key,amount?String(cents):'');
 }catch{return '保存失败，请检查浏览器存储后重试'}
 return '';
}

function qcCorrectionPeriodTarget(period,metric){
 const annual=qcAnnualCorrectionTarget(period.year,metric);
 if(annual===null)return null;
 const divisor={year:1,quarter:4,month:12}[period.mode];
 return Math.sign(annual)*Math.round(Math.abs(annual)/divisor);
}
