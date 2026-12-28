const scpProjectStages=[
 ['sourced','寻源目标','projectSourced'],['reserved','意向储备','projectReserved'],
 ['admitted','准入储备','projectAdmitted'],['cooperated','确认合作','projectCooperation']
];
const scpProjectTypes=['自研','自选'];
const scpStageKey=(type,key)=>type.startsWith('自选')?key.replace('project','selected'):key;
function scpAlertTabs(key,active,count){
 const names=pcChain()===null?filterCatalog.chains:[chains[pcChain()]];
 return `<div class="scp-chain-tabs" role="group" aria-label="${key==='project'?'供应商引入预警':'类目准入储备'}链群筛选">
  ${['all',...names].map(name=>`<button type="button" data-scp-chain="${key}" value="${esc(name)}" aria-pressed="${active===name}">${name==='all'?'全部':esc(name)}<b>${count(name)}</b></button>`).join('')}</div>`;
}
function scpAlertTable(rows,heads,body,name){
 const sort=scpState.sorts[name],defaults=scpDefaultSort(name);
 const header=heads.map(([key,label])=>key?scpSortHead(key,label,sort,defaults):`<th data-up-basic>${label}</th>`).join('');
 return `<div class="scp-card-scroll">${scpTable('<tr>'+header+'</tr>',scpSort(rows,sort,(r,key)=>r.stats[key]).map(body).join(''),name==='projects'?'scp-project-table':'scp-category-table')}</div>`;
}
function scpProjectCard(){
 const range=scpRange(scpPeriodDefault()),goals=stStandards(+DATA_CUTOFF.slice(0,4));
 const query=scpState.projectQuery.trim().toLowerCase(),scope=pcChain();
 const alerts=scpProjectFacts().filter(({project})=>(scope===null||project.chain===scope)&&
  [project.name,project.model,project.type].some(text=>String(text||'').toLowerCase().includes(query))).map(row=>{
   const stats=scpStats({kind:'project',id:row.project.id},range);
   const sourced=row.links.filter(link=>{
    const s=scpCompanyMap.get(link.supplierId);
    return s&&(link.sourced||s.registered)&&(!s.disabled||s.disabled>range.cutoff)&&(link.sourced||s.registered)<=range.cutoff;
   });
   stats.sourced=new Set(sourced.map(link=>link.supplierId)).size;
   return {...row,stats};
  }).filter(row=>scpProjectStages.some(([key,,target])=>row.stats[key]<goals[scpStageKey(row.project.type,target)]));
 const forChain=(chain,type=scpState.projectType)=>alerts.filter(({project})=>
  (chain==='all'||chains[project.chain]===chain)&&(type==='all'||project.type.startsWith(type)));
 const rows=forChain(scpState.projectChain);
 const types=['all',...scpProjectTypes].map(type=>`<button type="button" data-scp-project-type="${type}" aria-pressed="${type===scpState.projectType}">${type==='all'?'全部':type}<b>${forChain(scpState.projectChain,type).length}</b></button>`).join('');
 const body=({project,procurementLead,stats})=>`<tr><td><button type="button" class="scp-project-link" data-project="${project.id}" data-project-type="${esc(project.type)}">${titleProduct(project,{subtitle:project.type})}</button></td>
  <td class="scp-procurement-lead">${esc(procurementLead||'—')}</td>
  ${scpProjectStages.map(([key,,target])=>`<td>${scpReadiness({kind:'project',id:project.id},key,stats[key],range,goals[scpStageKey(project.type,target)])}</td>`).join('')}</tr>`;
 return `<article class="scp-card scp-project-card">
  <header><h4 class="scp-panel-title">供应商引入预警<button type="button" class="metric-help scp-sourcing-help" data-scp-sourcing-help="true" data-metric-rule="供应商引入预警" aria-label="查看供应商引入预警规则"></button></h4>
  <span class="scp-unit">实际 / 目标（家）</span><span class="scp-pane-total">${rows.length}项</span></header>
  <div class="scp-card-search scp-project-tools ui-business-filters">${scpAlertTabs('project',scpState.projectChain,key=>forChain(key).length)}
  <div class="scp-chain-tabs scp-project-type-tabs" role="group" aria-label="供应商引入预警项目类型">${types}</div>
  <label class="ui-search-field unified-input-group"><input type="search" data-scp-query="project" placeholder="搜索项目 / 型号" aria-label="搜索项目 / 型号" value="${esc(scpState.projectQuery)}"></label></div>
  ${scpAlertTable(rows,[[null,'产品名称'],[null,'采购链主'],...scpProjectStages],body,'projects')}</article>`;
}
function scpReserveBelowTarget(stats,goals){
 return stats.admitted<goals.categoryAdmitted||stats.cooperated<goals.categoryCooperation;
}
function scpReserveCells(id,stats,range,goals){
 const scope={kind:'machine',categoryId:id};
 return `<td>${scpReadiness(scope,'admitted',stats.admitted,range,goals.categoryAdmitted)}</td>
 <td>${scpReadiness(scope,'cooperated',stats.cooperated,range,goals.categoryCooperation)}</td>
 <td>${scpCount(scope,'newAdmitted',stats.newAdmitted,range)}</td><td>${scpCount(scope,'newCooperation',stats.newCooperation,range)}</td>`;
}
function scpCategoryCard(){
 const period=scpState.categoryPeriod,range=scpRange(period),goals=stStandards(period.year);
 const categories=scpScopedCategories(),year=String(period.year).slice(-2),chain=scpState.categoryChain;
 const current=categories.filter(c=>chain==='all'||filterCatalog.normalizeChain(c.category)===chain);
 const ids=scpState.categoryIds;
 const statsById=new Map(categories.map(c=>[c.id,scpStats({kind:'machine',categoryId:c.id},range)]));
 function warnings(key){
  const eligible=categories.filter(c=>key==='all'||filterCatalog.normalizeChain(c.category)===key);
  const picked=eligible.filter(c=>ids.has(c.id));
  return (picked.length?picked:eligible).map(category=>({category,stats:statsById.get(category.id)})).filter(r=>!range.future&&scpReserveBelowTarget(r.stats,goals));
 }
 const rows=warnings(chain),picked=current.filter(c=>ids.has(c.id));
 const body=({category:c,stats})=>`<tr data-scp-leaf="${c.id}"><td><span>${esc(c.name)}</span><small>${esc(c.category+' / '+c.group)}</small></td>${scpReserveCells(c.id,stats,range,goals)}</tr>`;
 const heads=[[null,'三级类目'],['admitted','总准入'],['cooperated','总合作'],['newAdmitted',year+'年新增准入'],['newCooperation',year+'年新合作']];
 return `<article class="scp-card scp-category-card"><header><div class="scp-category-title">
  <h4 class="scp-panel-title">类目准入储备<button type="button" class="metric-help scp-sourcing-help" data-scp-category-help="true" data-scp-rule-year="${period.year}" aria-label="查看类目准入储备规则"></button></h4>
  <span class="scp-pane-count">${rows.length}项</span><button type="button" class="link" data-scp-all-categories>查看全部 ${categories.length}</button></div></header>
  <div class="scp-card-search ui-business-filters">${scpAlertTabs('category',chain,key=>warnings(key).length)}
   <button type="button" class="btn scp-category-select" data-scp-pick aria-haspopup="dialog">类目<span>${picked.length?esc(picked.map(c=>c.name).join('、')):'请选择'}</span>⌄</button>
  </div>${scpAlertTable(rows,heads,body,'categories')}</article>`;
}
function scpRenderSourcingHelp(host,category=false,year=+DATA_CUTOFF.slice(0,4)){
 const goals=stStandards(year);
 const rules=category?[['总准入',goals.categoryAdmitted],['总合作',goals.categoryCooperation]]:scpProjectTypes.flatMap(type=>scpProjectStages.map(([,label,key])=>[type+' · '+label,goals[scpStageKey(type,key)]]));
 scpRenderCompactRules(host,category?'任一项不足即预警':'自研、自选项目满足任一条件即预警',rules.map(([label,n])=>({label,condition:'＜'+n+' 家'})));
}
