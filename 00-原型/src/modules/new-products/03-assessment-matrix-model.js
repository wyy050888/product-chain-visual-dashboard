function nspAssessmentPassed(row){return row.returnAssessment?.passed??row.successAssessment.success}
function nspAssessmentSummary(rows,assessment){
 if(assessment.metric!=='returns')return nspSuccessSummary(rows,assessment);
 const total=rows.length,success=rows.filter(nspAssessmentPassed).length;
 return {...assessment,total,success,rate:total?success/total*100:null};
}
// 抽屉内一次读取四季，点击汇总仅筛选已有名单；年度仍独立查询、独立考核。
function nspAssessmentChain(product){return filterCatalog.normalizeChain(chains[product.chain]||product.chain)||'未归类'}
function nspAssessmentChainRows(data,chain='all'){return chain==='all'?data.rows:data.rows.filter(product=>nspAssessmentChain(product)===chain)}
function nspAssessmentScopedData(data,chain='all'){
 const rows=nspAssessmentChainRows(data,chain);
 return {...data,rows,summary:nspAssessmentSummary(rows,data.assessment)};
}
// 明细搜索只收紧当前链群名单，不重算上方季度/年度汇总。
function nspAssessmentSearchData(data,query=''){
 const text=query.trim().toLocaleLowerCase();if(!text)return data;
 const rows=data.rows.filter(product=>nspMatchesProduct(product,text));
 return {...data,rows,summary:nspAssessmentSummary(rows,data.assessment)};
}
function nspAssessmentMatrix(year,annual,cutoff,filters,{chains:visibleChains=filterCatalog.chains,totalLabel='公司汇总',metric='sales'}={}){
 const limit=cutoff&&cutoff<DATA_CUTOFF?cutoff:DATA_CUTOFF;
 const periods=(annual?[null]:[1,2,3,4]).map(quarter=>{
  const period={mode:annual?'year':'quarter',year,value:quarter||1};
  const start=year+'-'+String(annual?1:(quarter-1)*3+1).padStart(2,'0')+'-01';
  const available=start<=limit,data=available?nspAssessmentData(period,limit,filters,metric):null;
  const end=annual?year+'-12-31':iso(new Date(Date.UTC(year,quarter*3,0)));
  return {quarter,available,ongoing:available&&end>limit,data};
 });
 const labels=visibleChains.filter(name=>(!filters.allowed||filters.allowed.includes(name))&&(!filters.category||pfIncludes(filters.category,name)));
 if(periods.some(p=>p.data?.rows.some(row=>nspAssessmentChain(row)==='未归类')))labels.push('未归类');
 const groups=[{key:'all',label:totalLabel},...labels.map(label=>({key:label,label}))].map(group=>({...group,
  summaries:periods.map(period=>period.data?nspAssessmentSummary(nspAssessmentChainRows(period.data,group.key),period.data.assessment):null)}));
 return {year,annual,periods,groups,metric};
}
function nspAssessmentMatrixSnapshot(matrix){
 return {year:matrix.year,annual:matrix.annual,groups:matrix.groups,periods:matrix.periods.map(period=>({quarter:period.quarter,available:period.available,ongoing:period.ongoing,
  summary:period.data?.summary||null,members:period.data?.rows.map(row=>({spuId:row.spuId,chain:nspAssessmentChain(row),developmentType:row.developmentType||null,success:nspAssessmentPassed(row)}))||[]}))};
}
