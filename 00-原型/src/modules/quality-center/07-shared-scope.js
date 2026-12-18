const qcWeeklyAiReports={
 '2026-10-19':{
  exportedAt:'2026-11-16T02:22:03Z',
  result:'完成新品首批检验 8 批，5 批合格。完成 55 款产品测试。',
  risks:['4 家整机工厂均未通过现场审核，需确认复审和受影响项目。','A955／A956 耐压异常，批次放行待复测确认。']
 }
};
const qcPreviousWeeklyRows=gdWeeklyReportRows,qcPreviousWeeklyTable=gdWeeklyReportTable;
gdWeeklyReportRows=function(){
 const weeks=qcPreviousWeeklyRows();
 if(!qcIsActive())return weeks;
 const scopes=qcAccess.reports;
 if(!scopes.length)return [];
 const rowsByScope=scopes.map(([key])=>[key,pcDepartmentWeeklyRows(weeks,key,key==='quality'?qcWeeklyAiReports:key==='product'?pcWeeklyAiReports:{})]);
 if(rowsByScope.length===1)return rowsByScope[0][1];
 return weeks.map((week,index)=>{
  const departmentReports=Object.fromEntries(rowsByScope.map(([key,rows])=>[key,rows[index]]));
  const rows=Object.values(departmentReports);
  return {...week,departmentReports,reports:Object.assign({},...rows.map(row=>row.reports)),uploadedVersion:rows.find(row=>row.uploadedVersion)?.uploadedVersion};
 });
};
gdWeeklyReportTable=function(weeks){
 if(!qcIsActive())return qcPreviousWeeklyTable(weeks);
 const scopes=qcAccess.reports;
 return pcWeeklyTable(weeks,scopes,scopes.length===1?pcWeeklySummaryColumns:[],pcWeeklyActionCell);
};

function qcDiagnosisDepartment(value){return value==='计划管理部'?'计划部':filterCatalog.normalizeDepartment(value)}
function qcScopedDiagnosisRows(rows,grants){
 return rows.flatMap(row=>{
  const names=row.task?.gdLedger?[row.task.department]:gdAnalysisDepartments(row);
  const categories=[...(row.categories||[]),row.category,row.task?.gdCategory].map(filterCatalog.normalizeChain);
  const departments=[...new Set(names.map(qcDiagnosisDepartment))].filter(name=>Object.hasOwn(grants,name)&&(grants[name]===null||categories.some(value=>grants[name].includes(value))));
  if(!departments.length)return [];
  const department=qcDiagnosisDepartment(row.department);
  const participants=row.participants?.flatMap(person=>{
   const department=qcDiagnosisDepartment(person.department||upTodoPersonDepartment(person.assignee,row.task));
   return departments.includes(department)?[{...person,department}]:[];
  });
  const sources=row.sources?.flatMap(source=>{
   const department=qcDiagnosisDepartment(source.department);
   return !department||departments.includes(department)?[{...source,department}]:[];
  });
  const task=row.task?.gdLedger?{...row.task,department:departments[0]}:row.task;
  return [{...row,department:departments.includes(department)?department:departments[0],departments,participants,sources,task}];
 });
}
const qcPreviousDiagnosis=gdDataset,qcPreviousDiagnosisFilters=gdTableFilters,qcPreviousDiagnosisGroup=gdFilterGroup;
gdDataset=function(){
 const data=qcPreviousDiagnosis();if(!qcIsActive())return data;
 const roleBoard=qcOnPqeBoard()||qcOnPqmBoard();
 const scoped=(rows,permission)=>roleBoard?qcRoleDiagnosisRows(rows,permission):qcScopedDiagnosisRows(rows,qcAccess.departments[permission]||{});
 const work=scoped(data.work,'key-work');
 const range=gdRange(),samples=roleBoard&&qcAccess.profile.preview?[...qcPqmDemoDeviations(range),...qcPqeDemoDeviations(range)]:[];
 const deviations=scoped([...data.deviations,...samples],'deviation');
 const tasks=roleBoard?data.tasks.filter(qcChainTask):scoped(data.tasks,'tasks');
 const visibleIds=new Set(roleBoard?[...work,...deviations,...tasks].map(row=>row.id):[]);
 const taskOrigins=new Set(roleBoard?tasks.map(row=>row.task.gdIssue).filter(Boolean):[]);
 return {...data,work,coordination:work,deviations,resource:deviations,tasks,
  origins:roleBoard?data.origins.filter(row=>visibleIds.has(row.id)||taskOrigins.has(row.id)):data.origins,
  classifications:roleBoard?data.classifications.filter(row=>visibleIds.has(row.id)):data.classifications,
  improvements:scoped(data.improvements,'key-work'),mismatch:scoped(data.mismatch,'deviation'),
  focus:gdFocusGroups(scoped(data.focus.flatMap(row=>row.sources),'key-work')),
  reports:qcScopedDiagnosisRows(data.reports,Object.fromEntries(qcAccess.reports.map(([,name])=>[name,null])))};
};
gdTableFilters=function(part=gdState.part,...args){
 const filter=qcPreviousDiagnosisFilters(part,...args);
 if(qcIsActive()){
  const departments=qcAllowedDepartments(qcDiagnosisPermissions[part]);
  if(departments.length===1)filter.department=departments[0];
  else if(!departments.includes(filter.department))filter.department='all';
 }
 const allowed=qcDiagnosisChains(part);
 if(allowed?.length===1)filter.category=allowed[0];
 else if(allowed&&!allowed.includes(filter.category))filter.category='all';
 return filter;
};
gdFilterGroup=function(label,field,options,base,filter){
 if(field==='category')options=qcChainOptions(options,qcDiagnosisChains(gdState.part));
 if(!qcIsActive()||field!=='department')return qcPreviousDiagnosisGroup(label,field,options,base,filter);
 const departments=qcAllowedDepartments(qcDiagnosisPermissions[gdState.part]);
 if(!departments.length)return '';
 const choices=departments.map(name=>[name,name]);
 if(choices.length>1)choices.unshift(['all','全部']);
 return qcPreviousDiagnosisGroup(label,field,choices,base,filter);
};

const qcPreviousAnalysisDepartments=ppAnalysisDepartments,qcPreviousAnalysisRows=ppAnalysisRows;
ppAnalysisDepartments=function(){
 if(ppUsesChainOnly())return [];
 return qcIsActive()?qcAllowedDepartments('project-risk'):qcPreviousAnalysisDepartments();
};
ppAnalysisRows=function(){
 if(!qcIsActive())return qcPreviousAnalysisRows();
 const departments=ppAnalysisDepartments();if(!departments.length)return [];
 const rows=qcCan('projects')?qcPreviousAnalysisRows():qcPreviousAnalysisRows(qcClassifiedProjectRows());
 return ppAnalysisRowsForDepartments(rows,departments);
};

const qcPreviousProjectRows=ppRows,qcPreviousProjectChains=ppProjectChains;
// 未标明四种整改子类型之一的项目保留在源台账，不参与品质中心项目展示和计数。
function qcClassifiedProjectRows(...args){
 return qcPreviousProjectRows(...args).filter(row=>row.type!=='品质整改'||ppCorrectionTypes.includes(row.correctionType));
}
ppRows=function(...args){
 if(!qcIsActive())return qcPreviousProjectRows(...args);
 const rows=qcClassifiedProjectRows(...args);
 if(qcOnPqeBoard()&&qcAccess.profile.preview)rows.push(...qcPqeProjectDemo(args[0]??periodFor()));
 return rows.filter(row=>qcIncludesChain('projects',row.category)&&(!qcOnPqeBoard()||row.type==='品质整改'));
};
// 角色看板的项目明细与三张图共用链群权限；AI 总诊断有独立的项目范围。
function ppBoardRows(period=periodFor()){
 if(!ppUsesChainOnly())return ppRows(period);
 const rows=qcPreviousProjectRows(period);
 const projects=qcAccess.profile.preview?[...rows,...qcPqeProjectDemo(period)]:rows;
 return projects.filter(row=>qcIncludesChain('projects',row.category));
}
ppProjectChains=function(){return qcScope('projects')??qcPreviousProjectChains()};

const qcPreviousNewRows=nspRows,qcPreviousKeyRows=kpmRows;
const qcPreviousUnsold=nspUnsoldSummary,qcPreviousDelivery=nspDeliverySummary;
nspRows=function(...args){
 const rows=qcPreviousNewRows(...args);
 return qcScope('new')===null?rows:rows.filter(row=>qcIncludesChain('new',row.category));
};
kpmRows=function(...args){
 const rows=qcPreviousKeyRows(...args);
 return qcScope('key-products')===null?rows:rows.filter(row=>qcIncludesChain('key-products',row.category));
};
nspUnsoldSummary=function(options){
 return qcIsActive()?qcPreviousUnsold({...options,allowedCategories:qcScope('new')}):qcPreviousUnsold(options);
};
nspDeliverySummary=function(assessment){
 const scope=qcScope('new');
 return scope===null?qcPreviousDelivery(assessment):qcPreviousDelivery(assessment,sampleProjectSource.filter(project=>qcIncludesChain('new',pfCategory(project))));
};

const qcPreviousRiskRender=renderRisks,qcPreviousRankingTabs=rpAvailableRankingTabs,qcPreviousRankingTitle=riskRankingTitle;
function qcRiskKinds(){return rpHomeQualityKinds.filter(kind=>qcCan(qcRiskPermissions[kind]))}
rpAvailableRankingTabs=function(){
 const tabs=qcPreviousRankingTabs();return qcIsActive()?tabs.filter(tab=>qcRiskKinds().includes(tab.kind)):tabs;
};
const qcPreviousRiskRows=rpRowsForPlatform,qcPreviousRiskList=rpListRows,qcPreviousOpenRisk=openRisk;
function qcScopedRiskRows(kind,rows){
 const permission=qcRiskPermissions[kind];
 if(!qcIsActive()||!permission||qcScope(permission)===null)return rows;
 if(!qcCan(permission))return [];
 return rows.filter(row=>qcIncludesChain(permission,pfCategory(rpProduct(row)||row)));
}
rpRowsForPlatform=function(kind,...args){return qcScopedRiskRows(kind,qcPreviousRiskRows(kind,...args))};
rpListRows=function(kind,...args){return qcScopedRiskRows(kind,qcPreviousRiskList(kind,...args))};
openRisk=function(kind,...args){
 if(qcIsActive()){
  if(!qcRiskKinds().includes(kind))return;
  if(qcOnSystemBoard())return rpOpenList(kind,true);
 }
 return qcPreviousOpenRisk(kind,...args);
};
riskRankingTitle=function(){return qcOnSystemBoard()?'风险预警 · 完整榜单':qcIsActive()?'品质部高危预警榜单 · 完整榜单':qcPreviousRankingTitle()};
renderRisks=function(changedKinds,...args){
 if(!qcIsActive())return qcPreviousRiskRender(changedKinds,...args);
 return rpWithCardRows(()=>withPeriod('risk',()=>{
  rpObserveWarningBoards();
  const rail=$('#riskrail'),partial=Array.isArray(changedKinds)&&rail.querySelector('.rp-board-group-quality');
  const allowed=qcRiskKinds(),kinds=partial?allowed.filter(kind=>changedKinds.includes(kind)):allowed;
  const {cards,rules}=rpHomeCards(kinds);
  if(partial){for(const [kind,markup] of cards){const current=rail.querySelector(`[data-rp-board="${kind}"]`);if(current)current.outerHTML=markup}}
  else rail.innerHTML=`<div class="rp-board-group rp-board-group-quality"><div class="rp-group-grid">${[...cards.values()].join('')}</div></div>`;
  const sub=$('#risk .sectionhead .sub');if(sub)sub.textContent=allowed.length+' 个预警榜单 · TOP 6';
  rpFinishHomeCards(rail,kinds,rules);
  rpMountGroupNavigation(undefined,qualityEntryView.querySelector('.qc-navigation-toolbar'));
 }));
};

const qcExpandedLifeChains=new Set();
const qcBaseLifeProjects=ppLifecycleCompletedProjects;
ppLifecycleCompletedProjects=function(...args){
 const rows=qcBaseLifeProjects(...args),allowed=qcScope('lifecycle');
 return allowed===null?rows:rows.filter(row=>allowed.includes(row.category));
};
const qcPreviousLifeRender=renderLife,qcPreviousLifeFilter=ltCanFilterChains,qcPreviousLifeTotals=ltSelectedTotals;
const qcPreviousLifeMatches=ltChainMatches,qcPreviousLifeChain=ltChainScope,qcPreviousLifeSummary=ltDashboardTotals;
ltChainScope=function(){const allowed=qcScope('lifecycle');if(allowed?.length===1)return String(chains.indexOf(allowed[0]));const scope=qcPreviousLifeChain();return scope==='all'||qcIncludesChain('lifecycle',chains[Number(scope)])?scope:'all'};
ltChainMatches=function(index){return qcIncludesChain('lifecycle',chains[index])&&qcPreviousLifeMatches(index)};
ltDashboardTotals=function(stage,p=periodFor('lifecycle')){
 if(qcScope('lifecycle')===null)return qcPreviousLifeSummary(stage,p);
 const rows=ltDashboardRows(stage,p).filter(row=>qcIncludesChain('lifecycle',row.name));
 const categories=ltCategories.flatMap((name,index)=>qcIncludesChain('lifecycle',name)?[index]:[]);
 const target=ltTargetFor(stage,categories,p),annual=ltTargetFor(stage,categories,p,true);
 return {...lifeSumRows(rows,'汇总'),target:target.value,yearTarget:annual.value,targetMeta:target,yearTargetMeta:annual};
};
ltCanFilterChains=function(){return qcIsActive()?ltDashboardActive():qcPreviousLifeFilter()};
ltSelectedTotals=function(stage,p=periodFor('lifecycle')){
 return qcIsActive()&&stage===ltInnovationStage?ltDashboardTotals(stage,p):qcPreviousLifeTotals(stage,p);
};
renderLife=function(...args){
 const result=qcPreviousLifeRender(...args);
 const lifeScope=qcScope('lifecycle');
 for(const button of $$('#lifecycle [data-lt-chain]'))button.hidden=lifeScope!==null&&(button.dataset.ltChain==='all'?lifeScope.length<2:!lifeScope.includes(chains[Number(button.dataset.ltChain)]));
 if(qcIsActive()){
  if(qcCan('brand'))pcRenderLifecycleBrands(qcExpandedLifeChains,qcOnPqeBoard()||qcOnPqmBoard());
 }
 return result;
};
document.addEventListener('click',event=>{
 const button=event.target.closest('#quality-department [data-pc-life-chain],#quality-department [data-pc-life-brands]');
 if(button&&qcIsActive()&&qcCan('lifecycle')&&qcCan('brand'))pcToggleLifecycleBrands(button,qcExpandedLifeChains,qcOnPqeBoard()||qcOnPqmBoard());
});

function qcOpenLifecycleCompletion(scope,stage,chain='all',brand=''){
 if(!qcCan('lifecycle')||brand&&!qcCan('brand'))return;
 const allowed=qcScope('lifecycle');
 if(chain==='all'&&allowed?.length===1)chain=String(chains.indexOf(allowed[0]));
 withPeriod('lifecycle',()=>{
  const period=periodFor('lifecycle'),plan=ppLifecyclePlans[stage],chainName=chain==='all'?'全部链群':chains[Number(chain)];
  const source=plan?ppLifecycleCompletedProjects(stage,scope,period):lifecycleCompletionProducts(stage,scope,period);
  const records=source.filter(row=>{
   const category=plan?row.category:chains[row.chain];
   return qcIncludesChain('lifecycle',category)&&(!chainName||chain==='all'||category===chainName)&&(!brand||row.brand===brand);
  }).slice().sort((first,second)=>String(plan?second[plan.date]:second.date).localeCompare(String(plan?first[plan.date]:first.date)));
  const title=lifeNames[stage]+' · '+(scope==='year'?'年度累计完成明细':'本期完成明细');
  openModal(title,'<div class="tablewrap" id="qc-life-results"></div><div id="qc-life-pager"></div>',true,[chainName,brand].filter(Boolean).join(' · '));
  const result=$('#qc-life-results'),pager=$('#qc-life-pager');
  function paint(page){
   const size=listPageSize(pager,10);
   const rows=records.slice((page-1)*size,page*size).map(row=>[
    esc(row.name),esc(row.model||'—'),esc(plan?row.category:chains[row.chain]),esc(row.brand||'—'),plan?row[plan.date]:row.date
   ]);
   const dateName=plan?.date==='started'?'立项日期':stage===7?'下市日期':'完成日期';
   result.innerHTML=table([plan?'项目名称':'产品名称','型号','品类','品牌',dateName],rows,'pc-data-table');
   mountListPager(pager,records.length,page,paint);
  }
  paint(1);
 });
}

// 收窄岗位视图的筛选项，离开岗位后仍由共用模块提供完整选项。
const qcNewAllowedChains=nspAllowedChains;
nspAllowedChains=function(){return qcScope('new')??qcNewAllowedChains()};
const qcBaseAssessmentMatrix=nspAssessmentMatrix,qcBaseNewTabs=nspRenderScopeTabs;
nspAssessmentMatrix=function(...args){
 const chains=qcScope('new');
 return qcOnPqmBoard()&&chains!==null?qcBaseAssessmentMatrix(...args,{chains,totalLabel:chains.length===1?'本链汇总':'汇总'}):qcBaseAssessmentMatrix(...args);
};
nspRenderScopeTabs=function(options,selected,rows,key,label){
 const allowed=key==='category'?qcScope('new'):null,choices=qcChainOptions(options,allowed);
 if(allowed?.length===1)selected=allowed;
 return qcBaseNewTabs(choices,selected,rows,key,label);
};
const qcBaseKeyGroup=kpmScopeGroup,qcBaseRiskFacets=rpCardFacetTags;
kpmScopeGroup=function(rows,key,label,values,...args){
 return qcBaseKeyGroup(rows,key,label,key==='category'?qcScope('key-products')??values:values,...args);
};
rpCardFacetTags=function(kind,field,choices,...args){
 return qcBaseRiskFacets(kind,field,field==='chain'&&qcRiskPermissions[kind]?qcScope(qcRiskPermissions[kind])??choices:choices,...args);
};

const qcBaseRiskFilterTools=rpFilterTools,qcBaseRiskFilterRows=rpFilterRows;
function qcRiskChainScope(kind){return qcRiskPermissions[kind]?qcScope(qcRiskPermissions[kind]):null}
rpFilterTools=function(kind,filters,platform){return qcBaseRiskFilterTools(kind,filters,platform,qcRiskChainScope(kind))};
rpFilterRows=function(kind,rows,filters){
 const scope=qcRiskChainScope(kind);
 return qcBaseRiskFilterRows(kind,rows,scope?.length===1?{...filters,chain:scope[0]}:filters);
};
