// 上品取产品简称首次上市日，立项取项目台账。
const ppLifecyclePlans=[
 {type:'自研',date:'actualLaunch'},
 {type:'自选',date:'actualLaunch'},
 {type:'自研开发',date:'started'},
 {type:'自选开发',date:'started'},
 {type:'产品迭代',date:'started'},
 {type:'品质整改',date:'started'},
 {type:'创新研发',date:'started'}
];
const ppLifecycleCategories=filterCatalog.chainByIndex.map(name=>[name]);
// 完成数共用同一计划映射、真实日期与截止日；不按目标补造完成项目。
function ppLifecycleRange(stage,scope,p=periodFor('lifecycle')){
 const plan=ppLifecyclePlans[stage];if(!plan||!['period','year'].includes(scope))return null;
 const range=bounds(p);return {...plan,start:scope==='year'?p.year+'-01-01':range.start,end:range.cutoff};
}
let ppLifecycleReadCache=null;
function ppLifecycleCompletedProjects(stage,scope,p=periodFor('lifecycle')){
 const range=ppLifecycleRange(stage,scope,p);if(!range)return [];
 if(range.date==='actualLaunch'){
  const products=ppLifecycleReadCache?.get('products')??productRows(true);
  ppLifecycleReadCache?.set('products',products);
  return lifeFirstListings(products,range);
 }
 const key=[p.year,p.mode,p.value,range.end].join('|');
 let rows=ppLifecycleReadCache?.get(key);
 if(!rows){rows=ppSourceRows(p).map(source=>({...source,type:ppProjectType(source.type),category:pfCategory(source)}));ppLifecycleReadCache?.set(key,rows)}
 return rows.filter(project=>!['已取消','已暂停','已暂停/取消'].includes(project.projectState)&&project.type===range.type&&ppDate(project[range.date])&&project[range.date]>=range.start&&project[range.date]<=range.end);
}
// 只替换项目类规划的实际完成数；目标及产品下市事实保留原来源。
const ppLifecycleBaseMonthFacts=lifeChainMonthFacts;
lifeChainMonthFacts=function(stage,month,p=periodFor()){
 const facts=ppLifecycleBaseMonthFacts(stage,month,p);if(!ppLifecyclePlans[stage])return facts;
 const records=ppLifecycleCompletedProjects(stage,'period',{year:p.year,mode:'month',value:month});
 return facts.map((fact,index)=>({...fact,actual:records.filter(project=>ppLifecycleCategories[index].includes(project.category)).length}));
};
// 缓存仅在单次生命周期重绘中复用，避免跨次查询沿用旧项目事实。
const ppLifecycleRender=renderLife;
renderLife=function(...args){const previous=ppLifecycleReadCache;ppLifecycleReadCache=new Map();try{return ppLifecycleRender(...args)}finally{ppLifecycleReadCache=previous}};
function ppLifecycleCompletionToast(scope,stage=lifeIndex,chain='all',brand=''){
 if(!['period','year'].includes(scope))return false;
 const p=periodFor('lifecycle'),annual=scope==='year'||p.mode==='year';
 const period=p.year+'年'+(annual?'':p.mode==='quarter'?'第'+p.value+'季度':p.value+'月');
 const chainCondition=chain!=='all'&&chains[Number(chain)]?'\n链群 = '+chains[Number(chain)]:'';
 const brandCondition=brand?'\n品牌 = '+brand:'';
 if(stage===7){
  toast('点击跳转产品中心-预下市，筛选条件为：\n下市时间 = '+period+chainCondition+brandCondition);
 }else if(stage===0||stage===1){
  toast('项目类型 = '+ppLifecyclePlans[stage].type+'\n产品简称首次上市日期 = '+period+chainCondition+brandCondition);
 }else{
  const plan=ppLifecyclePlans[stage];if(!plan)return false;
  const type=plan.type.replace(/开发$/,'');
  toast('点击跳转项目列表，筛选条件为：\n项目类型 = '+type+'\n立项日期 = '+period+'\n项目状态 ≠ 已取消、已暂停'+chainCondition+brandCondition);
 }
 return true;
}
window.lifecycleProjectCompletionAudit=(stage=lifeIndex,scope='period')=>withPeriod('lifecycle',()=>({range:ppLifecycleRange(stage,scope),records:ppLifecycleCompletedProjects(stage,scope)}));
