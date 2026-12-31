function kpmGradeBadge(p){return p.level?`<span class="kpm-grade ${p.level}"><b>${p.level}</b></span>`:'<span class="kpm-grade unrated">—</span>'}
function kpmFilterField(key,label,choices){return `<label>${label}<select multiple data-pf-multiple data-pf-label="${label}" data-kpm-filter="${key}" aria-label="${moduleNames.matrix}${label}">${pfOptions(choices,kpmFilters[key])}</select></label>`}
function kpmTools(){return `<div class="kpm-tools" role="group" aria-label="${moduleNames.matrix}搜索筛选">
 <label class="kpm-search"><input type="search" data-kpm-search aria-label="${moduleNames.matrix}搜索" placeholder="搜索产品名称 / SPU码 / 型号" value="${esc(kpmFilters.query)}"></label>
 ${kpmFilterField('brand','品牌',[...new Set(sampleSpus.map(p=>p.brand))])}
 ${kpmPriceMarkup(kpmFilters,'main')}</div>`}
function kpmHeader(key,label){
 const active=kpmSort.key===key,action=!active?'降序':kpmSort.direction==='desc'?'升序':key===kpmDefaultSort.key?'降序':'恢复GSV降序';
 return `<button type="button" class="kpm-sort rp-sort-header" data-kpm-sort="${key}" data-direction="${active?kpmSort.direction:''}" aria-label="${label}：${action}" title="点击${action}">${label}<span class="rp-sort-arrows" aria-hidden="true"></span></button>${key==='guidePrice'?nspKpiHelp('指导价',primaryChannelRule+'取主销渠道原始销量最高的 SKU 在筛选截止日的指导价。'):netSalesHelp(key==='units'?'netSales':key)}`;
}
// 部门工作台仍使用独立的旧矩阵；克隆时移除总看板专用控件，防止筛选串用。
function kpmRestoreLegacy(section){
 if(!section.classList.contains('kpm-main'))return;
 kpmCloseChartZoom(false);
 section.querySelector('[data-kpm-scope-switch]')?.remove();
 section.querySelector('.kpm-scope-tabs')?.remove();
 section.classList.remove('kpm-main');section.querySelector('.matrixlayout').innerHTML='<div class="matrixplot"><div id="matrixchart"></div><div class="matrixlegend"><span>近30天销售额（万元）</span></div></div><div class="matrixlist"><div class="tabs" id="matrixtabs"></div><div class="tablewrap" id="matrixtable"></div><p class="note"></p></div>';
}
function kpmRender(){kpmCloseChartZoom(false);kpmHidePointTooltip();return withPeriod('matrix',()=>{
 const section=$('#matrix');section.classList.add('kpm-main');section.querySelector('.titlegroup>.tag').textContent='SABC产品分级';kpmRenderBusinessSwitch(section);
 if(!section.querySelector('.kpm-tools'))section.querySelector('.matrixlist').innerHTML=kpmTools()+'<div id="kpm-active-change" role="status" aria-live="polite"></div><div class="tablewrap" id="matrixtable"></div><div id="matrix-product-pager"></div>';
 const key=periodKey();if(kpmPage.key!==key){kpmPage.key=key;kpmPage.value=1}
 const scope=kpmRowScope(),{rows}=scope,base=kpmFilterRows(rows,false,false),managementRows=kpmFilterRows(rows,true,false);
 // 等级与异动条件作用于明细；矩阵保留当前业务范围的完整分布。
 kpmRenderScopeTabs(section,rows);
 const plot=section.querySelector('.matrixplot');
 if(!plot.querySelector('.kpm-grade-summary'))plot.innerHTML=`<div class="kpm-chart-head"><h3 id="kpm-matrix-heading">产品经营矩阵</h3><div class="kpm-chart-legend">${kpmChartLegend()}</div><div class="kpm-chart-actions"><button type="button" class="kpm-expand" data-kpm-expand aria-expanded="false">查看分布图</button></div></div><div class="kpm-grade-summary" role="region" aria-labelledby="kpm-matrix-heading" tabindex="0"></div><div id="matrixchart"></div>`;
 const grades=kpmGradeSummary(base);
 dashboardRenderMarkup(plot.querySelector('.kpm-grade-summary'),kpmGradeSummaryTables(grades));
 dashboardRenderMarkup(plot.querySelector('#matrixchart'),kpmChart(base,base));
 kpmRenderSidebar({...scope,grades},managementRows,base);
 kpmSyncGradeSelection(section);
 kpmRenderDetails(rows);
 const priceHost=section.querySelector('[data-kpm-price-host=main]');
 if(!priceHost.kpmPriceControl)priceHost.kpmPriceControl=kpmMountPriceFilter(priceHost,kpmFilters,()=>{kpmPage.value=1;kpmRender()});
 priceHost.kpmPriceControl.sync();
 pfMultiMount(section.querySelector('.kpm-tools'));decorateModule('matrix');
});}

function kpmRenderDetails(rows,preserveHeader=false){
 kpmRenderChangeCondition();
 const visible=kpmSortedRows(rows),pageSize=kpmPageSize();
 kpmPage.value=Math.max(1,Math.min(kpmPage.value,Math.ceil(visible.length/pageSize)||1));
 const tableHost=$('#matrixtable'),pageRows=visible.slice((kpmPage.value-1)*pageSize,kpmPage.value*pageSize);
 kpmRenderTable(tableHost,pageRows,preserveHeader);
 const pager=$('#matrix-product-pager');pager.innerHTML=listPager(visible.length,kpmPage.value,pageSize);bindListPager(pager,page=>{kpmPage.value=page;kpmRender()});
}

// 等级和异动只筛选明细，概览与图表无需重绘。
function kpmRenderGradeSelection(){
 kpmCloseChartZoom(false);kpmHidePointTooltip();
 return withPeriod('matrix',()=>{
  kpmSyncGradeSelection($('#matrix'));
  kpmRenderDetails(kpmRows(),true);
  updateLabels($('#matrixtable'),'matrix');
 });
}
