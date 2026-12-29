const ltStorageKey='lifecycle-quarter-targets-v1';
// 迭代上品只有链群目标，没有独立的生命周期阶段。使用稳定键，避免改变旧表行号。
const ltIterationLaunch={id:'iteration-launch',name:'迭代上品'};
const ltPlanConfig=plan=>plan===ltIterationLaunch.id?ltIterationLaunch:ltPlans[plan];
const ltBrandPlanIndexes=ltPlans.flatMap(({stage},index)=>stage===ltQualityStage?[]:[index]);
const ltEditorPlans=ltBrandPlanIndexes.flatMap(i=>ltPlans[i].id==='selected-launch'?[i,ltIterationLaunch.id]:[i]);
function ltLegacyIterationValue(year,category,q){
 try{
  const rows=JSON.parse(localStorage.getItem('product-chain-targets-v1/chain-iteration/'+year)||'{}');
  const value=rows[ltCategories[category]]?.[q??4];
  return ltNumeric(value)?value:null;
 }catch{return null}
}
const ltClone=value=>JSON.parse(JSON.stringify(value));
const ltNumeric=value=>Number.isSafeInteger(value)&&value>=0&&value<=199998;
const ltTargetLimit=(category,brand='',plan)=>!brand&&(category===3||plan===ltIterationLaunch.id)?199998:99999;
const ltValidCell=(value,category=0,brand='',plan)=>ltNumeric(value)&&value<=ltTargetLimit(category,brand,plan);
const ltConfigured=ltNumeric;
const ltSupportsBrand=(category,brand,plan)=>Boolean(ltCategories[category]&&typeof brand==='string'&&brand.trim()&&ltPlans[plan]&&ltPlans[plan].stage!==ltQualityStage);
const ltPreviousCorrectionStart=9;
const ltPreviousPlanCount=ltPreviousCorrectionStart+ltCorrectionPlans.length;
const ltPlanRowCount=length=>length===ltPlans.length||length===ltPreviousPlanCount;
const ltValidGrid=(grid,size=4)=>Array.isArray(grid)&&grid.length===size&&grid.every((row,c)=>Array.isArray(row)&&ltPlanRowCount(row.length)&&row.every(q=>Array.isArray(q)&&q.length===4&&q.every(value=>ltValidCell(value,size===4?c:0)||value===null||value==='none'||value==='draft')));
const ltEmptyGrid=()=>ltCategories.map(()=>ltPlans.map(p=>Array(4).fill(null)));
function ltReadTargetRows(rows,read=(plan,quarter)=>ltNumeric(rows[plan]?.[quarter])?rows[plan][quarter]:null,parts){
 // 十一行原型缓存按季度沿用已配置的普通/专项，否则沿用改名前的两行样例。
 const preferred=rows.length===ltPreviousPlanCount&&Array.from({length:4},(_,quarter)=>ltCorrectionPlans.some((_,index)=>{
  const plan=ltPreviousCorrectionStart+index;
  return (parts?.[plan]?.[quarter]??[rows[plan]?.[quarter]]).some(ltConfigured);
 }));
 return ltPlans.map((plan,index)=>{
  const correction=ltCorrectionPlans.indexOf(plan);
  return Array.from({length:4},(_,quarter)=>read(preferred?.[quarter]&&correction>=0?ltPreviousCorrectionStart+correction:index,quarter));
 });
}
function ltReadBrandTargets(data){
 return Object.fromEntries(ltCategories.flatMap((_,category)=>{
  const entries=Object.entries(data?.[category]??{}).filter(([brand,rows])=>brand.trim()&&Array.isArray(rows)).map(([brand,rows])=>{
   const values=ltReadTargetRows(rows,(plan,quarter)=>ltValidCell(rows[plan]?.[quarter])?rows[plan][quarter]:null);
   return [brand,values.map((row,plan)=>ltSupportsBrand(category,brand,plan)?row:Array(4).fill(null))];
  });
  return entries.length?[[category,Object.fromEntries(entries)]]:[];
 }));
}
// 旧五类目标按环境、清洁、厨电、个护&健康迁移；保留合并前拆分，历史月份及未配置状态不漂移。
function ltReadChainYear(data){
 if(ltValidGrid(data?.values)){
  const parts=data.mergedParts,mergedRows=data.values[3];
  const validParts=Array.isArray(parts)&&ltPlanRowCount(parts.length)?Array.from({length:parts.length},(_,p)=>Array.from({length:4},(_,i)=>{
   const pair=parts[p]?.[i];
   const target=mergedRows[p]?.[i];
   return Array.isArray(pair)&&pair.length===2&&pair.every(v=>v===null||ltNumeric(v))&&ltAggregate(pair).value===(ltNumeric(target)?target:null)?[...pair]:null;
  })):null;
  const values=data.values.map((rows,category)=>ltReadTargetRows(rows,undefined,category===3?validParts:null));
  const mergedParts=validParts?ltReadTargetRows(mergedRows,(plan,quarter)=>validParts[plan]?.[quarter]??null,validParts):null;
  return {values,...(mergedParts?{mergedParts}:{})};
 }
 if(!ltValidGrid(data?.values,5))return null;
 const old=data.values.map(rows=>ltReadTargetRows(rows)),mergedParts=old[2].map((q,p)=>q.map((v,i)=>[v,old[3][p][i]]));
 return {values:[old[0],old[1],old[4],mergedParts.map(q=>q.map(pair=>ltAggregate(pair).value))],mergedParts};
}
// 已保存的年份包含整张表，仅替换仍沿用旧默认值的计划，保留手填和导入的目标。
function ltApplyGoals2026(data){
 const old=ltReadChainYear({values:ltLegacy2026});
 ltPlans.forEach(({id},plan)=>{
  const goal=ltGoals2026[id];
  if(!goal||!data.values.every((rows,c)=>rows[plan].every((v,q)=>v===old.values[c][plan][q])))return;
  const weights=old.values.map(rows=>ltAggregate(rows[plan]).value);
  const quarters=ltSplitGoals(weights,goal.quarter??goal.annual/4,4);
  data.values.forEach((rows,c)=>{rows[plan]=quarters[c]});
  if(data.mergedParts)data.mergedParts[plan]=Array(4).fill(null);
  if(goal.quarter!=null)data.innovationAnnual=ltSplitGoals(weights,goal.annual,1).flat();
 });
 return data;
}
const ltReference2026=ltApplyGoals2026(ltReadChainYear({values:ltLegacy2026}));
let ltStore={version:4,history:[],years:{2026:{...ltClone(ltReference2026),revision:0,updatedAt:null}}},ltStorageSnapshot=null;
try{
 ltStorageSnapshot=localStorage.getItem(ltStorageKey);
 const saved=JSON.parse(ltStorageSnapshot||'null');
 if(Array.isArray(saved?.history))ltStore.history=saved.history.filter(row=>row&&['manual','import','import-error'].includes(row.kind)&&Array.isArray(row.changes)&&Array.isArray(row.errors));
 if([1,2,3,4].includes(saved?.version)&&saved.years)for(const [year,data] of Object.entries(saved.years)){
  const migrated=ltReadChainYear(data);
  if(/^\d{4}$/.test(year)&&+year>=2025&&migrated){
   if(Array.isArray(data.innovationAnnual)&&data.innovationAnnual.length===ltCategories.length){
    migrated.innovationAnnual=data.innovationAnnual.map((value,c)=>ltValidCell(value,c)?value:null);
   }else if(year==='2026')ltApplyGoals2026(migrated);
   const brandValues=ltReadBrandTargets(data.brandValues);
   if(data.periodGoals)migrated.periodGoals=data.periodGoals;
   ltStore.years[year]={...migrated,...(Object.keys(brandValues).length?{brandValues}:{}),revision:Number.isSafeInteger(data.revision)?data.revision:0,updatedAt:typeof data.updatedAt==='string'?data.updatedAt:null};
  }
 }
}catch(_){/* 损坏的缓存不覆盖参考样例。 */}
const ltYearValues=year=>ltStore.years[year]?.values||ltEmptyGrid();
function ltBrandsFor(year,category){
 const saved=ltStore.years[year]?.brandValues?.[category]??{};
 return [...new Set([...ltSampleCategoryBrands[category],...ltDefaultBrands,...Object.keys(saved)])];
}
function ltTargetRows(year,category,brand=''){
 if(!brand)return ltYearValues(year)[category];
 const saved=ltStore.years[year]?.brandValues?.[category]??{};
 if(Object.hasOwn(saved,brand))return saved[brand];
 return year===2026?ltSampleBrandTargets(category,brand):ltPlans.map(()=>Array(4).fill(null));
}
// 零目标参与分摊；空目标保留null，不能分摊成三个0。
function ltYearPart(annual,period){
 if(!Number.isSafeInteger(annual))return null;
 if(period.mode==='year')return annual;
 if(!['quarter','month'].includes(period.mode))return null;
 const q=period.mode==='quarter'?period.value:Math.ceil(period.value/3);
 const quarter=Math.floor(annual/4)+Number(q<=annual%4);
 return period.mode==='quarter'?quarter:ltMonthValue(quarter,period.value);
}
function ltMonthValue(value,month){if(!ltConfigured(value))return null;const offset=(month-1)%3;return Math.floor(value/3)+(offset<value%3?1:0)}
function ltAggregate(values){
 const known=values.filter(ltConfigured);
 const state=known.length&&known.length===values.length?'complete':known.length?'partial':'missing';
 return {value:state==='complete'?known.reduce((a,b)=>a+b,0):null,state,label:state==='complete'?'':state==='partial'?'目标不完整':'未配置'};
}
// 自研、自选已由计划区分。保留原键末尾空位，继续读取已保存的目标。
function ltScopeKey(category,plan,brand=''){
 return JSON.stringify([category,ltPlanConfig(plan).id,brand,'']);
}
function ltPlanValue(year,category,plan,q,brand='',data=ltStore.years[year]){
 const {stage}=ltPlanConfig(plan);
 const key=ltScopeKey(category,plan,brand);
 const saved=data?.periodGoals?.[key];
 if(Object.hasOwn(saved??{},q??'annual'))return saved[q??'annual'];
 // 显式清空同样覆盖旧配置，禁止旧目标回填。
 if(plan===ltIterationLaunch.id)return brand?null:ltLegacyIterationValue(year,category,q);
 if(stage===ltQualityStage){
  if(category!==-1||brand)return null;
  if(q===null)return +year===2026?(ltPlans[plan].kind==='普通'?36:24):null;
  return ltYearPart(ltPlanValue(year,-1,plan,null,'',data),{mode:'quarter',value:q+1});
 }
 if(q!==null)return ltTargetRows(year,category,brand)[plan][q];
 if(stage===ltInnovationStage&&!brand&&data?.innovationAnnual)return data.innovationAnnual[category];
 if(+year!==2026)return null;
 const seed=brand?ltSampleBrandTargets(category,brand):ltReference2026.values[category];
 return ltAggregate(seed[plan]).value;
}
function ltPlanPeriod(year,category,plan,period,annual=false,brand=''){
 const byYear=annual||period.mode==='year',month=period.mode==='month';
 const q=byYear?null:month?Math.floor((period.value-1)/3):period.value-1;
 const value=ltPlanValue(year,category,plan,q,brand);
 return !byYear&&month?ltMonthValue(value,period.value):value;
}
function ltTargetFor(stage,categories,period,annual=false,grid=ltYearValues(period.year),kind=''){
 const plans=ltPlans.flatMap((p,i)=>p.stage===stage&&(!kind||p.kind===kind)?[i]:[]);
 if(stage===ltQualityStage){
  if(!ltCategories.every((_,i)=>categories.includes(i)))return ltAggregate([]);
  return ltAggregate(plans.map(i=>ltPlanPeriod(period.year,-1,i,period,annual)));
 }
 if(annual||period.mode==='year')return ltAggregate(categories.flatMap(c=>plans.map(i=>ltPlanPeriod(period.year,c,i,period,annual))));
 return ltPeriodTarget(stage,categories,period,annual,(category,plan,quarter)=>{
  const parts=category===3&&grid===ltYearValues(period.year)?ltStore.years[period.year]?.mergedParts?.[plan]?.[quarter]:null;
  return parts||[grid[category][plan]?.[quarter]];
 },kind);
}
function ltBrandTargetFor(stage,category,brand,period,annual=false){
 if(!brand||stage===ltQualityStage)return ltAggregate([]);
 const i=ltPlans.findIndex(p=>p.stage===stage);
 return ltAggregate([ltPlanPeriod(period.year,category,i,period,annual,brand)]);
}
function ltPeriodTarget(stage,categories,period,annual,readQuarter,kind=''){
 const start=annual||period.mode==='year'?1:period.mode==='quarter'?(period.value-1)*3+1:period.value;
 const end=annual||period.mode==='year'?12:period.mode==='quarter'?period.value*3:period.value;
 const planIndexes=ltPlans.flatMap((plan,index)=>plan.stage===stage&&(!kind||plan.kind===kind)?[index]:[]);
 const configured=[];let total=0;
 for(const c of categories){
  for(let quarter=Math.floor((start-1)/3);quarter<=Math.floor((end-1)/3);quarter++){
   const parts=planIndexes.flatMap(plan=>readQuarter(c,plan,quarter));
   configured.push(...parts);
   for(let month=Math.max(start,quarter*3+1);month<=Math.min(end,quarter*3+3);month++)total+=parts.reduce((sum,v)=>sum+ltMonthValue(v,month),0);
  }
 }
 const meta=ltAggregate(configured);
 return {...meta,value:meta.state==='complete'?total:null};
}
const ltEditor={year:+dashboardToday().slice(0,4),category:0,expandedPlans:new Set(),error:''};
// 单个合法值即写入；存储失败时保留上一份已生效配置，不提交其他输入。
function ltSetTarget(year,category,plan,quarter,value,brand=''){
 if(brand&&!ltSupportsBrand(category,brand,plan))return {ok:false,error:'该计划不支持当前品牌目标'};
 const limit=ltTargetLimit(category,brand,plan);
 if(value!==null&&!ltValidCell(value,category,brand,plan))return {ok:false,error:'目标须为0至'+limit.toLocaleString('en-US')+'的整数'};
 const before=ltPlanValue(year,category,plan,quarter,brand);
 if(before===value)return {ok:true,changed:false};
 try{ltCommitTargetChanges(year,[{category,plan,quarter,before,after:value,...(brand?{brand}:{})}],{kind:'manual'});return {ok:true,changed:true}}
 catch(error){return {ok:false,error:error.message}}
}
