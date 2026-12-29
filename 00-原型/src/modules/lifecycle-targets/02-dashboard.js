// 目标与完成台账独立：修改目标会更新差额和达成率，历史实际完成数不随目标变化。
function ltDashboardActive(){const section=document.getElementById('lifecycle');return $('#lifecycle')===section&&!section.hidden}
const ltChainCategories=filterCatalog.chainByIndex.map(name=>[ltCategories.indexOf(name)]);
function ltDashboardRows(stage,p=periodFor('lifecycle')){
 return lifeBaseChainRows(stage,p).map((row,i)=>{
  const target=ltTargetFor(stage,ltChainCategories[i],p),annual=ltTargetFor(stage,ltChainCategories[i],p,true);
  return {...row,target:target.value,yearTarget:annual.value,targetMeta:target,yearTargetMeta:annual};
 });
}
function ltDashboardTotals(stage,p=periodFor('lifecycle')){
 const rows=ltDashboardRows(stage,p),categories=ltCategories.map((_,i)=>i),target=ltTargetFor(stage,categories,p),annual=ltTargetFor(stage,categories,p,true);
 return {name:'公司整体',actual:rows.reduce((n,r)=>n+r.actual,0),yearActual:rows.reduce((n,r)=>n+r.yearActual,0),target:target.value,yearTarget:annual.value,targetMeta:target,yearTargetMeta:annual};
}
function ltTargetText(meta){return meta?.state==='complete'?fmt(meta.value):'—'}
const ltCountUnit='<small class="lt-count-unit">个</small>';
function ltActualTone(value,target,op){
 return goalMissed(value,target,op)?' class="target-missed"':'';
}
function ltCount(value,target){
 if(!Number.isFinite(value))return '—';
 const tone=ltActualTone(value,target);
 return `<span data-drill-value${tone}>${fmt(value)}</span>`+ltCountUnit;
}
function ltDeviation(actual,target,op){
 if(!Number.isFinite(target))return '—';
 const value=actual-target,tone=goalMissed(actual,target,op)?'red':value?'green':'muted';
 return `<span class="lt-deviation ${tone}">${value>0?'+':''}${fmt(value)}</span>`;
}
function ltAchievement(actual,target){
 if(!Number.isFinite(actual)||!Number.isFinite(target)||target<=0)return '—';
 const rate=actual*100/target,tone=brcBandTone('attainment',rate);
 const label={green:'绿灯',yellow:'黄灯',red:'红灯',gray:'未判灯'}[tone];
 return `<span class="lt-achievement ${tone}" title="${label}">${fmt(rate,1)}%</span>`;
}
const ltCardSlash='<span class="lt-card-divider" aria-hidden="true"> / </span>';
function ltCardMetrics(complete,target,deviation){
 return `<div class="lt-card-completion">${complete}</div><div class="lt-card-counts"><div><span class="lt-card-label">目标</span>${target}</div><div><span class="lt-card-label">差额</span><b data-lt-card-deviation>${deviation}</b></div></div>`;
}
function ltCorrectionCard(data,period){
 const scope=chains.filter((name,index)=>chains.includes(data.name)?name===data.name:ltChainMatches(index));
 const categories=scope.map(name=>ltCategories.indexOf(name));
 const records=ppLifecycleCompletedProjects(ltQualityStage,'period',period).filter(project=>scope.includes(project.category));
 const metrics=ltCorrectionPlans.map(({kind})=>{
  const actual=records.filter(project=>ppCorrectionTypes.includes(project.correctionType)&&project.correctionType.endsWith(kind+'整改')).length;
  return {kind,actual,target:ltTargetFor(ltQualityStage,categories,period,false,undefined,kind)};
 });
 const complete=metrics.map(({kind,actual,target})=>`<span class="lt-card-fact"><span class="lt-card-label">${kind}</span><strong data-lt-card-actual${ltActualTone(actual,target.value)}>${fmt(actual)}</strong></span>`).join(ltCardSlash);
 if(metrics.every(m=>m.target.value===null))return `<div class="lt-card-completion"><span class="lt-card-split">${complete}</span></div>`;
 const target=metrics.map(({target})=>ltTargetText(target)).join(ltCardSlash);
 const deviation=metrics.map(({actual,target})=>ltDeviation(actual,target.value)).join(ltCardSlash);
 return ltCardMetrics(`<span class="lt-card-split">${complete}</span>`,`<b data-lt-card-target>${target}</b>`,deviation);
}
function ltMainCards(period){
 // 按立项、上品、下市展示，保留各阶段的目标和明细索引。
 $('#lifecards').innerHTML=[2,3,4,5,6,0,1,7].map(stage=>{
  const title=lifeNames[stage];
  const data=lifeData(stage),target=data.targetMeta?data.targetMeta.value:data.target;
  const complete=`<span class="lt-card-fact"><strong data-lt-card-actual${ltActualTone(data.actual,target)}>${fmt(data.actual)}</strong><small class="lt-card-unit">个</small></span>`;
  const goal=`<b data-lt-card-target>${Number.isFinite(target)?fmt(target):'—'}</b>`;
  return `<button type="button" class="lifecard${stage===lifeIndex?' active':''}" data-life="${stage}"><h3>${esc(title)}</h3>${stage===ltQualityStage?ltCorrectionCard(data,period):!Number.isFinite(target)?`<div class="lt-card-completion">${complete}</div>`:ltCardMetrics(complete,goal,ltDeviation(data.actual,target))}</button>`;
 }).join('');
}
// 列结构由当前可见行确定，品牌展开和完成明细共用同一组列。
function ltComparisonColumns(rows,annual){
 if(lifeIndex===ltQualityStage)return {current:false,year:false};
 let brands;
 const available=key=>rows.some(row=>Number.isFinite(row[key]))||
  (brands??=pcExpandedBrandGoals(rows,periodFor('lifecycle'))).some(row=>Number.isFinite(row[key]));
 return {current:available('target'),year:!annual&&available('yearTarget')};
}
function ltMainCells(row,annual,columns={current:true,year:true}){
 if(lifeIndex===ltQualityStage)return [esc(row.name),ltCount(row.actual),...(annual?[]:[ltCount(row.yearActual)])];
 const cells=(actual,target,show)=>show?[ltCount(target),ltCount(actual,target),ltAchievement(actual,target)]:[ltCount(actual)];
 return [esc(row.name),...cells(row.actual,row.target,columns.current),...(annual?[]:cells(row.yearActual,row.yearTarget,columns.year))];
}
