const qcLbKpi=(label,value,unit='')=>[label,value,unit];
const qcLbGroup=(field,label,options)=>({field,label,options});
const qcLbRow=(r,band,status,values)=>({r,band,status,owner:r.owner,values,source:r.demo?'演示':'台账'});
const qcLbTotals=(items,group,labels,values)=>values.map(v=>[v,labels.map(s=>items.filter(x=>x.band===v&&x.status===s).length)]);
const qcLbTestVerdicts=['合格','不合格'];
const qcLbCategoryBrandDimensions=[['category','分类目'],['brand','分品牌']];
const qcLbOtherBrand='其他品牌';
const qcLbProductCategory=value=>(value||'').trim().replace(/类$/,'');
const qcLbProductCategories=filterCatalog.productCategories.map(qcLbProductCategory);
const qcLbBrandGroup=brand=>filterCatalog.dashboardBrands.includes(brand)?brand:qcLbOtherBrand;
const qcLbBrandOptions=[...filterCatalog.dashboardBrands,qcLbOtherBrand];
function qcLbBrandFromProduct(row){
 const product=row.product?.trim()||'';
 return qcLbBrandGroup(row.detail?.brand?.trim()||filterCatalog.dashboardBrands.find(name=>product.startsWith(name)));
}
const qcLbSampleGroup={
 category:r=>qcLbProductCategory(r.category),
 brand:r=>qcLbBrandGroup(r.detail?.brand?.trim())
};
function qcLbSampleChoices(rows){
 const category=[...new Set([...qcLbProductCategories,...rows.map(qcLbSampleGroup.category).filter(Boolean)])];
 const brand=[...filterCatalog.dashboardBrands];
 if(rows.some(row=>qcLbSampleGroup.brand(row)===qcLbOtherBrand))brand.push(qcLbOtherBrand);
 return {category,brand};
}
function qcLbSampleChartScope(id,dimension,scope,choices){
 const values=choices[dimension];
 const selected=values.includes(scope[dimension])?scope[dimension]:'all';
 return {
  matches:row=>selected==='all'||qcLbSampleGroup[dimension](row)===selected,
  controls:{
   sampleChart:id,inlineOptions:true,
   tabs:{attribute:'data-lb-sample-dimension',options:qcLbCategoryBrandDimensions,selected:dimension,label:'样机测试分组',inHeader:true},
   selector:{label:dimension==='category'?'类目':'品牌',selected,options:[['all','全部'],...values.map(value=>[value,value])],
    presentation:'buttons',attribute:'data-lb-sample-option'}
  }
 };
}
function qcLbTestProgress(title,items,bands){
 return {title,sub:'本期计划及往期未测试',labels:qcLbTestStates,
  extraCounts:[{label:'计划数',value:([onTime,late,pending])=>onTime+late+pending},{label:'已测试',value:([onTime,late])=>onTime+late}],
  rows:qcLbTotals(items,'band',qcLbTestStates,bands),action:'band',fullWidth:true};
}
function qcLbTestResultChart(title,items,bands){
 return {title,labels:qcLbTestVerdicts,palette:[0,2],readOnly:true,chartStyle:'rate',
  rows:qcLbTotals(items,'band',qcLbTestVerdicts,bands),
  trailingCounts:[{label:'测试合格率',value:([passed,failed])=>qcLbRatio(passed,passed+failed)}]};
}
const qcLbTestState=(r,at,deadline=r.due)=>qcLbTestStates[qcLbStates.indexOf(qcLbStatus(r,deadline,at))];
function qcLbSamples(rows,range,chartScopes,stage){
 const scope=rows.filter(r=>r.source!=='竞品'&&qcLbStage(r)),done=scope.filter(r=>qcLbIn(r.done,range));
 const {at,unfinished,plan}=qcLbTestPeriod(scope,range);
 const judged=done.filter(r=>qcLbTestVerdicts.includes(r.result));
 const choices=qcLbSampleChoices([...plan,...judged]);
 const {dimension}=chartScopes;
 const progressScope=qcLbSampleChartScope('progress',dimension,chartScopes.progress,choices);
 const resultScope=qcLbSampleChartScope('result',dimension,chartScopes.result,choices);
 const progress=plan.map(r=>({r,band:qcLbStage(r),status:qcLbTestState(r,at)}));
 const results=judged.filter(resultScope.matches).map(r=>({band:qcLbStage(r),status:r.result}));
 const [onTime,late]=qcLbTestStates.map(status=>progress.filter(entry=>entry.status===status).length);
 const passed=judged.filter(r=>r.result==='合格').length;
 const charts=[
  {...qcLbTestProgress('样机测试进度',progress.filter(entry=>progressScope.matches(entry.r)),qcLbPrototypeStages),
   ...progressScope.controls,fullWidth:false},
  {...qcLbTestResultChart('样机各阶段测试结果',results,qcLbPrototypeStages),...resultScope.controls}
 ];
 const columns=qcLbSampleLedgerColumns(stage);
 const entries=unfinished.filter(progressScope.matches).map(r=>{
  const band=qcLbStage(r);
  const values=qcLbLedgerValues(columns,{...r,...r.detail,id:r.demo?'':r.id,stage:r.stage||r.source,
   tested:r.tested<=at?r.tested:'',result:r.done>at?'':r.result,status:'未完成'});
  return qcLbRow(r,band,'未完成',values);
 });
 return {cards:[
  qcLbKpi('计划数 / 已测试',plan.length+' / '+(onTime+late),'项'),
  qcLbKpi('按时完成率',qcLbRatio(onTime,plan.length)),
  qcLbKpi('合格数 / 不合格数',passed+' / '+(judged.length-passed),'项'),
  qcLbKpi('测试合格率',qcLbRatio(passed,judged.length))
 ],charts,
 headers:columns.map(([label])=>label),entries,
 filters:[qcLbGroup('band','阶段',qcLbPrototypeStages)],search:'搜索产品 / 型号 / 测试编号 / 测试人',title:'未完成样机测试清单'};
}
function qcLbCompetitors(rows,range){
 const {at,plan}=qcLbTestPeriod(rows.filter(r=>r.source==='竞品'),range);
 const columns=qcLbCompetitorLedgerColumns;
 const progress=plan.map(r=>({r,band:r.category||'未登记',status:qcLbTestState(r,at)}));
 const entries=progress.filter(({status})=>status==='未测试').map(({r,band,status})=>
  qcLbRow(r,band,status,qcLbLedgerValues(columns,{
   ...r,...r.detail,tested:r.tested<=at?r.tested:'',status:'未完成'
  }))
 );
 const categories=[...new Set(progress.map(entry=>entry.band))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
 const [onTime,late]=qcLbTestStates.map(status=>progress.filter(entry=>entry.status===status).length);
 return {cards:[
  qcLbKpi('计划数 / 已测试',plan.length+' / '+(onTime+late),'项'),
  qcLbKpi('未测试',entries.length,'项'),
  qcLbKpi('按时完成率',qcLbRatio(onTime,plan.length))
 ],
  charts:[qcLbTestProgress('竞品测试进度',progress,categories)],headers:columns.map(([label])=>label),entries,
  filters:[qcLbGroup('band','产品类目',categories)],
  search:'搜索品牌 / 产品 / 型号 / 测试编号 / 测试人',title:'竞品未测试清单'};
}
function qcLbPhenChart(rows,p=qcLbPhenCounts(rows)){
 return {title:'主要不良现象占比',labels:['现象占比'],rows:p.entries.map(([n,v])=>[n,[v],v+' 次 · '+qcLbRatio(v,p.total)]),readOnly:true,
  percentBase:p.total,empty:'本期暂无可统计的不良现象'};
}
function qcLbDefectSelector(label,selected,values,attribute){
 return {label,selected,options:[['all','全部'],...values.map(value=>[value,value])],presentation:'buttons',attribute};
}

function qcLbDefectCharts(bad,scope,groupOf,unit){
 const {dimension,category,brand}=scope.phenomenon;
 const byBrand=dimension==='brand',selected=byBrand?brand:category;
 const scoped=bad.filter(r=>selected==='all'||groupOf(r,dimension)===selected);
 const repeatScope=bad.filter(r=>scope.repeat==='all'||groupOf(r,'category')===scope.repeat);
 const groups=new Map();
 for(const row of repeatScope){
  const key=groupOf(row,'category');
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(row);
 }
 const repeats=new Map();
 for(const rows of groups.values()){
  for(const [name,count] of qcLbPhenCounts(rows).entries){
   if(count>=2)repeats.set(name,(repeats.get(name)||0)+count);
  }
 }
 const total=qcLbPhenCounts(repeatScope).total;
 const repeated=[...repeats].sort(([a,x],[b,y])=>y-x||a.localeCompare(b,'zh-CN'));
 return [
  {...qcLbPhenChart(scoped),inlineOptions:true,
   tabs:{attribute:'data-lb-defect-phen-dimension',options:qcLbCategoryBrandDimensions,selected:dimension,label:'不良现象分组',inHeader:true},
   selector:qcLbDefectSelector(byBrand?'品牌':'类目',selected,byBrand?qcLbBrandOptions:qcLbProductCategories,'data-lb-defect-phen-option')},
  {title:'重复缺陷占比',sub:'同类目同一现象涉及至少 2 '+unit,labels:['重复缺陷占比'],percentBase:total,
   rows:repeated.map(([name,count])=>[name,[count],count+' 次 · '+qcLbRatio(count,total)]),
   readOnly:true,empty:'本期无重复缺陷',inlineOptions:true,
   selector:qcLbDefectSelector('类目',scope.repeat,qcLbProductCategories,'data-lb-defect-repeat-category')}
 ];
}
