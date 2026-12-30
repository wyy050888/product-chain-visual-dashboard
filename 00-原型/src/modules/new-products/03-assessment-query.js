// 考核明细与主表使用同一台账；独立期间不回写外侧，历史名单不按当前在池状态裁剪。
function nspAssessmentBadge(success,included=true,approval=null){if(!included)return '<span class="tag nsp-success-status nsp-success-quarter-empty">未纳入</span>';return '<span class="tag nsp-success-status '+(success?'green':'nsp-success-quarter-empty')+'"'+(approval?' title="'+esc('特批原因：'+approval.reason)+'"':'')+'>'+(success?(approval?'特批成功':'成功'):'不成功')+'</span>'}
function nspStatusRule(annual=false){return annual?'年度GSV门槛按当年上市天数折算，利润率和总退率门槛不变；季度成功不代表年度成功。未纳入年度名单的产品显示“未纳入”。':'截至统计截止日已取得季度成功。首次成功后保留，后续季度不重复考核。'}
function nspAssessmentData(period,cutoff=null,filters={...nspFilters},metric='sales'){
 return drawerWithPeriod(period,()=>{
  const range=bounds(period);if(cutoff&&cutoff<range.cutoff)range.cutoff=cutoff;
  const assessment={...nspSuccessPeriod(period),end:range.cutoff,metric};
  const scoped=nspCategoryRows(filters.season,range,filters.category)
   .filter(row=>!filters.allowed||filters.allowed.includes(row.category));
  if(metric==='returns'){
   assessment.target=brcNumber('new.returnAchievementRate');
   const rows=nspReturnRows(nspPoolRows(scoped,filters),assessment);
   return {period:{...period},assessment,summary:nspAssessmentSummary(rows,assessment),rows};
  }
  // 考核截止日可能早于自然季末，往季滚入的产品仍从实际上市当天起算。
  const rows=nspFilterRows(scoped,{...filters,launchStart:'',launchEnd:''}).filter(p=>p.successAssessment.included)
   .map(p=>({...p,days:uiPeriodValidDate(p.actualLaunch)?Math.max(0,aiFlowDayDiff(p.actualLaunch,assessment.end)+1):null}));
  return {period:{...period},assessment,summary:nspSuccessSummary(rows,assessment),rows};
 },'new');
}
let nspAssessmentCurrent=null;
function nspOpenAssessment(initial=null,result='all',mode=null,metric='sales',context={}){
 const source={...(context.source??periodFor('new'))},quarterQuery=nspAssessmentQuery(source,'quarter');
 const kind=mode||(source.mode==='year'?'year':'quarter');
 const period=initial?{...initial}:nspAssessmentQuery(source,kind).period;
 let page=1,data=null,matrix=null,chain='all',query='',quarter=period.mode==='quarter'?period.value:quarterQuery.period.value;
 const matrices=new Map();
 const filters=context.filters??nspDrawerFilters(),sort={key:'gsv',direction:'desc'};
 openModal('新品考核明细','<div class="nsp-assessment"><div class="nsp-assessment-head-controls" data-nsp-assessment-controls role="group" aria-label="考核筛选"></div><div data-nsp-assessment-summary></div><div class="nsp-assessment-detail-toolbar" data-nsp-assessment-detail-header></div><div class="up-table" data-nsp-assessment-table data-preserve-terms></div><div data-nsp-assessment-pages></div></div>',false);
 const root=$('#dialogbody .nsp-assessment');
 const tabs=nspAssessmentMetricTabs();
 $('#dialogsub').replaceChildren(tabs);
 const header=root.querySelector('[data-nsp-assessment-controls]');
 const selectData=()=>{
  if(!matrix.groups.some(group=>group.key===chain))chain='all';
  const selected=period.mode==='year'?matrix.periods[0]:matrix.periods.find(p=>p.quarter===quarter&&p.available)||matrix.periods.filter(p=>p.available).at(-1);
  if(period.mode==='quarter')quarter=selected.quarter;
  period.value=period.mode==='year'?1:quarter;
  data=nspAssessmentScopedData(selected.data,chain);
 };
 const render=()=>{
  // 切换考核类型或返回原年份时，恢复对应卡片的统计范围。
  const cutoff=!initial&&period.year===quarterQuery.period.year?nspAssessmentQuery(source,period.mode).cutoff:null;
  const key=metric+'|'+period.year+'|'+period.mode+'|'+(cutoff||DATA_CUTOFF)+'|'+nspApprovalRevision;
  if(!matrices.has(key))matrices.set(key,nspAssessmentMatrix(period.year,period.mode==='year',cutoff,filters,{metric,totalLabel:context.totalLabel}));
  matrix=matrices.get(key);selectData();
  root.dataset.metric=metric;
  for(const tab of tabs.querySelectorAll('[data-nsp-metric]'))tab.setAttribute('aria-pressed',String(tab.dataset.nspMetric===metric));
  nspRenderAssessmentHeader(header,period);
  root.querySelector('[data-nsp-assessment-summary]').innerHTML=nspAssessmentMatrixHTML(matrix,quarter,chain,result);
  fillTable();nspUpdateAssessmentMatrixSelection(root,quarter,chain,result);
 };
 const fillTable=()=>{
  const detail=nspAssessmentSearchData(data,query),rows=nspAssessmentSortRows(detail.rows.filter(p=>result==='all'||nspAssessmentPassed(p)===(result==='success')),sort);
  page=Math.max(1,Math.min(page,Math.max(1,Math.ceil(rows.length/listPageSize('nsp-assessment',10)))));
  nspAssessmentCurrent={...detail,result,sort:{...sort},page,chain,query,developmentType:filters.developmentType,matrix:nspAssessmentMatrixSnapshot(matrix)};
  nspRenderAssessmentDetailHeader(root.querySelector('[data-nsp-assessment-detail-header]'),detail,result,chain,query,matrix.groups[0].label);
  const tableHost=root.querySelector('[data-nsp-assessment-table]');
  const tableMarkup=rows.length?table(nspAssessmentTableHeaders(sort,metric),rows.slice((page-1)*listPageSize('nsp-assessment',10),page*listPageSize('nsp-assessment',10))
   .map(product=>nspAssessmentDetailCells(product,data.assessment))):'<div class="empty">'+(query.trim()?'暂无匹配产品':'该周期暂无符合条件的考核产品')+'</div>';
  nspRenderAssessmentTable(tableHost,tableMarkup,sort);
  const host=root.querySelector('[data-nsp-assessment-pages]');host.innerHTML=listPager(rows.length,page,listPageSize('nsp-assessment',10),{sizeKey:'nsp-assessment',attr:'data-nsp-assess-page'});
 };
 nspRenderAssessmentHeader(header,period);
 nspMountDrawerScope(header,filters,key=>{
  if(key==='category')chain='all';
  matrices.clear();page=1;render();
 });
 header.onchange=e=>{
  if(!e.target.matches('[data-nsp-assess-year]'))return;
  period.year=Number(e.target.value);matrices.clear();chain='all';page=1;render();
 };
 tabs.onclick=e=>{
  const tab=e.target.closest('[data-nsp-metric]');
  if(tab&&tab.dataset.nspMetric!==metric){
   metric=tab.dataset.nspMetric;result='all';page=1;
   Object.assign(sort,{key:'gsv',direction:'desc'});
   root.querySelector('[data-nsp-assessment-table]').scrollLeft=0;
   render();return;
  }
 };
 header.onclick=e=>{
  const button=e.target.closest('[data-nsp-assess-kind]');if(!button||button.dataset.nspAssessKind===period.mode)return;
  period.mode=button.dataset.nspAssessKind;page=1;render();
 };
 root.nspAssessmentSelect=key=>{if(!['all','success','failure'].includes(key)||key===result)return;
  result=key;page=1;fillTable();nspUpdateAssessmentMatrixSelection(root,quarter,chain,result);
 };
 const searchDetails=event=>{
  if(!event.target.matches('[data-nsp-assess-search]')||event.isComposing)return;
  query=event.target.value;page=1;fillTable();
 };
 root.oninput=searchDetails;root.addEventListener('compositionend',searchDetails);
 root.onclick=e=>{
  const approval=e.target.closest('[data-nsp-approval]');
  if(approval){const product=data.rows.find(row=>row.spuId===approval.dataset.nspApprovalSpu);if(!product)return;
   nspOpenApproval(product,{...data.assessment},approval.dataset.nspApproval==='revoke',approval,()=>{
    matrices.clear();render();nspRefreshResults();
    if($('#matrix.kpm-main'))renderModule('matrix');
   });return;
  }
  const matrixCell=e.target.closest('[data-nsp-assess-matrix]'),resultButton=e.target.closest('[data-nsp-assess-result]');
  if(matrixCell){
   if(period.mode==='quarter')quarter=Number(matrixCell.dataset.nspAssessMatrix);
   chain=matrixCell.dataset.nspAssessChain;result=matrixCell.dataset.nspAssessPool;page=1;selectData();fillTable();nspUpdateAssessmentMatrixSelection(root,quarter,chain,result);return;
  }
  if(resultButton){root.nspAssessmentSelect(resultButton.dataset.nspAssessResult);return}
  const order=e.target.closest('[data-nsp-assess-sort]');
  if(order){const key=order.dataset.nspAssessSort;if(!Object.hasOwn(nspAssessmentSortFields,key))return;
   sort.direction=sort.key===key&&sort.direction==='desc'?'asc':'desc';sort.key=key;page=1;fillTable();
   root.querySelector('[data-nsp-assess-sort="'+key+'"]')?.focus({preventScroll:true});return;
  }
  const pager=e.target.closest('[data-nsp-assess-page]');
  if(pager&&!pager.disabled){page=Number(pager.dataset.nspAssessPage);fillTable();return}
  nspHandleSpuPicker(e,spuId=>upOpenDetail({spuId,start:data.assessment.start,end:data.assessment.end,period:{...period},tab:metric==='returns'?'quality':'operating',platform:data.rows.find(p=>p.returnAssessment?.member.spuId===spuId)?.returnAssessment.main.platform||'all',module:'new'}));
 };
 root.onkeydown=e=>{
  const tab=e.target.closest('[data-nsp-assess-result]');if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();const tabs=[...root.querySelectorAll('[data-nsp-assess-result]')],index=tabs.indexOf(tab),next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(index+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
  tabs[next].click();tabs[next].focus({preventScroll:true});
 };
 render();
}
window.dashboardNewProductAssessmentSnapshot=()=>nspAssessmentCurrent;
