// 跟进明细按季度成功历史筛选，年度复核独立展示。
const nspHeaders=['SPU系列','产品简称','指导价','GSV','销量','利润率','总退','已收退','未收退','我司可售库存','销售状态','上线天数','上线日期','操作'];
// 平台复用已有图标；内部大区保留真实渠道名称，不映射为平台。
function nspChannelIcon(name){return drawerPlatformLogos[name]?rpPlatformMark(name):esc(name)}
function nspTableColumnNames(period){
 const names=[...nspHeaders];
 if(period.mode==='year')names.splice(names.indexOf('总退'),0,'年度是否成功');
 return names;
}
function nspTableHeaders(columnNames){
 const keys={'上线天数':'days','GSV':'gsv','销量':'netSales','利润率':'profit','总退':'returns','已收退':'received','未收退':'unreceived','我司可售库存':'warehouse','上线日期':'launch','指导价':'guidePrice'};
 return columnNames.map(name=>{
  if(name==='SPU系列')return nspSeriesHeader();
  const key=keys[name];if(!key)return name+(name==='年度是否成功'?nspKpiHelp(name,nspStatusRule(true)):'');
  const active=nspSort.key===key,direction=active?nspSort.direction:'',next=active?(direction==='asc'?'降序':'升序'):(key==='launch'?'升序':'降序');
  const help=key==='guidePrice'?nspKpiHelp('指导价','此处为抖音渠道指导价'):key==='netSales'?netSalesHelp(key):key==='launch'?nspKpiHelp('上线日期','上线日期：该产品在所有销售渠道中，首笔销售订单对应的日期\n延期天数：该产品关联项目中记录的延期上线天数，仅延期时展示'):'';
  return `<button type="button" class="rp-sort-header" data-nsp-sort="${key}" data-direction="${direction}" aria-label="${name}：点击${next}">${name}<span class="rp-sort-arrows" aria-hidden="true"></span></button>${help}`;
 });
}
// 状态仅调整展示名称，保留已有筛选值及库存判定。
function nspSalesStatusLabel(state){return state==='滞销'?'呆滞':state}
function nspSelect(key,label,values,current,multiple=false){
 return `<label class="unified-filter-field"${key==='channel'?' data-preserve-terms':''}><span>${label}</span><select data-nsp-filter="${key}" aria-label="新品${label}"${multiple?` multiple data-pf-multiple data-pf-label="${esc(label)}"`:''}><option value="all" ${pfOptionSelected(current,'all')?'selected':''}>全部</option>${values.map(v=>`<option value="${esc(v)}" ${pfOptionSelected(current,v)?'selected':''}>${esc(key==='status'?nspSalesStatusLabel(v):v)}</option>`).join('')}</select></label>`;
}
// 只折叠筛选控件，不清空条件；DOM保留以维持输入、菜单及日期状态。
function nspFilterCollapse(host){
 let button=host.querySelector('[data-nsp-filter-toggle]');
 if(!button){
  button=document.createElement('button');button.type='button';button.className='nsp-filter-toggle';
  button.dataset.nspFilterToggle='';button.setAttribute('aria-controls',host.id);host.append(button);
 }
 const sync=()=>{
  const expanded=host.dataset.expanded==='true';
  button.setAttribute('aria-expanded',String(expanded));button.setAttribute('aria-label',expanded?'收起新品筛选':'展开新品筛选');
  button.innerHTML=`<span>${expanded?'收起':'展开'}</span><svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg>`;
 };
 button.onclick=()=>{
  const expanded=host.dataset.expanded!=='true';host.dataset.expanded=String(expanded);
  if(!expanded){host.querySelectorAll('[popover]:popover-open').forEach(panel=>panel.hidePopover());host.querySelectorAll('details[open]').forEach(menu=>menu.open=false)}
  sync();
 };
 sync();
}
function nspToolbar(){
 let host=$('#new-linked-filter');
 if(!host){host=document.createElement('div');host.id='new-linked-filter';$('#newtable').before(host)}
 host.className='nsp-filters ui-business-filters';
 // 控件只创建一次；联动更新内容时保留搜索焦点、多选菜单和日期面板。
 if(!host.querySelector('[data-nsp-search]')){
  host.innerHTML=`<label class="ui-search-field"><input type="search" data-nsp-search placeholder="搜索产品简称 / SPU名称 / 型号" aria-label="新品搜索" value="${esc(nspFilters.query)}"></label>`
  +nspSelect('brand','品牌',[...new Set(sampleSpus.filter(p=>p.cohort==='new').map(p=>p.brand))],nspFilters.brand)
  +nspSelect('channel','主销渠道',filterCatalog.platforms,nspFilters.channel)
  +nspSelect('status','销售状态',newSalesStatuses,nspFilters.status)
  +nspLaunchPickerHTML()+kpmPriceMarkup(nspFilters,'new');
  host.querySelector('[data-nsp-search]').oninput=e=>{nspFilters.query=e.target.value;newProductSelection.page=1;nspRefreshResults()};
  host.querySelectorAll('[data-nsp-filter]').forEach(select=>select.onchange=e=>{nspFilters[e.target.dataset.nspFilter]=pfControlValue(e.target);newProductSelection.page=1;nspRefreshResults()});
  nspBindLaunchFilter(host);decorateFilterFields(host);
 }
 for(const control of host.querySelectorAll('[data-nsp-filter]'))pfControlSet(control,nspFilters[control.dataset.nspFilter]);
 pfMultiMount(host);
 const priceHost=host.querySelector('[data-kpm-price-host=new]');
 if(!priceHost.kpmPriceControl)kpmMountPriceFilter(priceHost,nspFilters,()=>{newProductSelection.page=1;nspRefreshResults()});
 priceHost.kpmPriceControl.sync();nspFilterCollapse(host);
}
function nspRenderOverview(rows){
 const poolRows=nspPoolRows(rows);
 const period=periodFor('new'),quarterly=nspSuccessPeriod(period,false),annual=nspSuccessPeriod(period,true);
 const unsold=nspUnsoldSummary({origin:nspSelectedOrigin()});
 newProductSelection.metric='all';
 const cost=nspCostSummary(period.mode==='year'?annual:quarterly);
 const success=['quarter','year'].map(mode=>nspSuccessKpi(nspCardAssessment(period,mode).summary)).join('');
 const delivery=[quarterly,annual].map(p=>nspDeliveryKpi(nspDeliverySummary(p))).join('');
 const host=$('#newtop');
 const trend=nspSalesTrend(rows,period);
 const markup=`<section class="nsp-overview-section" aria-labelledby="nsp-sales-title">
   <h3 id="nsp-sales-title">新品销售表现</h3>
   <div class="nsp-sales-layout">
    <div class="nsp-kpis nsp-sales-kpis">${nspOperatingKpis(poolRows,period)}</div>
    ${salesComboChart(trend)}
    ${nspPlatformChart(poolRows)}
   </div>
  </section>
  <section class="nsp-overview-section" aria-labelledby="nsp-success-title">
   <h3 id="nsp-success-title">新品销售达成</h3>
   <div class="nsp-kpis nsp-project-kpis">${success}${nspCostKpi(cost)}${delivery}${nspUnsoldKpi(unsold.rows.length)}</div>
   <div class="nsp-charts">${nspPriceDistribution(rows)}${nspStructureTable(poolRows,period)}</div>
  </section>`;
 dashboardRenderMarkup(host,markup);
 bindSalesCombo(host,trend);
 host.querySelector('[data-nsp-cost-open]').onclick=()=>nspOpenCost(cost);
 host.querySelector('[data-nsp-unsold]').onclick=()=>nspOpenUnsold(unsold);
}
function nspRefreshResults(){return withPeriod('new',()=>{
 const rows=nspScopeRows();nspRenderOverview(rows);nspTable(rows);
});}
function nspKpiHelp(title,rule,annual=false){
 const card=['新品上线及时率',nspCostTitle].includes(title)?` data-nsp-kpi="${esc(title)}"`:['是否成功','年度是否成功'].includes(title)?` data-nsp-status="${title==='年度是否成功'?'annual':'quarter'}"`:'';
 return `<span class="metric-help nsp-kpi-help" role="button" tabindex="0" aria-label="查看${esc(title.replace('上线及时率','上市及时率'))}指标口径" data-metric-rule="${esc(rule)}"${title==='SPU系列'?' data-preserve-terms':''}${annual?' data-nsp-annual="true"':''}${card}></span>`;
}
function nspDeliveryKpi({label,annual,rate,ontime,planned}){
 const title='新品上线及时率',target=brcNumber('new.deliveryRate');
 return `<div class="newmetric nsp-static-kpi" data-nsp-static-metric="ontime" data-nsp-delivery-mode="${annual?'year':'quarter'}"${annual?' data-metric-help-disabled':''}>
  <span>${label}新品上市及时率${annual?'':nspKpiHelp(title,metricDefinitions[title])}</span>
  <strong class="num${brcRateResult('new.deliveryRate',rate)==='below'?' target-missed':''}">${rate===null?'—':fmt(rate,1)+'<span class="unit">%</span>'}</strong>
  <div class="nsp-kpi-details"><small>按期完成 <b>${ontime}</b> / 应上市项目 <b>${planned}</b></small>
   <span class="nsp-success-target">目标 ${brcRateOperator('new.deliveryRate')}${target}%</span></div>
 </div>`;
}
function nspSuccessKpi(summary){
 return `<div class="newmetric nsp-success-kpi" data-nsp-metric="sold" data-nsp-assessment-mode="${summary.annual?'year':'quarter'}" data-metric-help-disabled>
  <span class="nsp-kpi-title">${summary.label}新品销售成功率</span>
  <strong class="num${brcRateResult('new.successRate',summary.rate)==='below'?' target-missed':''}">${summary.rate===null?'—':fmt(summary.rate,1)+'<span class="unit">%</span>'}</strong>
  <div class="nsp-kpi-details">
   <small><button type="button" data-nsp-assessment="success">成功 <b>${summary.success}个</b></button> / <button type="button" data-nsp-assessment="all">纳入统计 <b>${summary.total}个</b></button></small>
   <button type="button" class="nsp-kpi-link" data-nsp-assessment-entry>查看${summary.annual?'年度':'季度'}考核</button>
   <span class="nsp-success-target">目标 ${brcRateOperator('new.successRate')}${summary.target}%</span>
  </div>
 </div>`;
}
function nspTable(rows){
 const period=periodFor('new');
 const columnNames=nspTableColumnNames(period),headers=nspTableHeaders(columnNames);
 const visible=nspVisibleRows(rows),state=newProductSelection,host=$('#newtable'),pager=$('#newcount');
 $('#nsp-details-count').textContent='（'+visible.length+'个）';
 state.page=Math.max(1,Math.min(state.page,Math.max(1,Math.ceil(visible.length/nspPageSize()))));
 host.classList.remove('ns-sales-success');
 const markup=table(headers,visible.slice((state.page-1)*nspPageSize(),state.page*nspPageSize()).map(p=>{
  const metrics=nspMetrics(p);
  return [
  nspSpuCell(p),esc(p.shortName),
  rpListCell({value:nspGuidePriceText(p),tone:''}),...metrics.slice(0,3),
  ...(period.mode==='year'?[nspAssessmentBadge(p.salesSuccess,p.successAssessment.included,p.successAssessment.approval)]:[]),...metrics.slice(3),
  rpListCell({value:stockQuantity(p.sellableStock.warehouse),tone:'',target:'货值 '+formatStockValue(p.sellableStock.warehouseValueCents)}),
  p.salesStates.map(status=>`<span class="tag nsp-sales-status" data-sales-status="${esc(status)}">${esc(nspSalesStatusLabel(status))}</span>`).join(' '),
  `${p.days}天`,
  `${p.actualLaunch}${p.launchDelayDays>0?`<small class="nsp-launch-delay">延期${p.launchDelayDays}天</small>`:''}`,
  nspSpuPicker(p)
 ]}));
 if(dashboardRenderMarkup(host,markup)){
  // 年度考核增加列时，按字段同步定位列宽和对齐方式。
  const columnWidths={'SPU系列':320,'产品简称':184,'指导价':156,'GSV':144,'销量':152,'利润率':156,'年度是否成功':160,'总退':112,'已收退':112,'未收退':112,'我司可售库存':164,'销售状态':144,'上线天数':120,'上线日期':152,'操作':88};
  const columnWidthsJson=JSON.stringify(Object.fromEntries(columnNames.map((name,i)=>[i,columnWidths[name]])));
  const grid=host.querySelector('table'),body=grid.tBodies[0];
  grid.dataset.columnDefaults=columnWidthsJson;
  grid.dataset.columnMinimums=columnWidthsJson;
  for(const name of ['销售状态','上线日期']){
   const index=columnNames.indexOf(name);
   grid.tHead.rows[0].cells[index].classList.add('nsp-centered');
   for(const row of body.rows)row.cells[index]?.classList.add('nsp-centered');
  }
  const numericKeys=['days','gsv','netSales','profit','returns','received','unreceived','warehouse','guidePrice'];
  for(const button of grid.querySelectorAll('[data-nsp-sort]')){
   const header=button.closest('th');header.setAttribute('aria-sort',button.dataset.nspSort!==nspSort.key?'none':nspSort.direction==='asc'?'ascending':'descending');
   if(numericKeys.includes(button.dataset.nspSort)){
    header.classList.add('nsp-num');
    for(const row of body.rows)row.cells[header.cellIndex]?.classList.add('nsp-num');
   }
  }
  if(!visible.length)body.innerHTML=`<tr><td colspan="${headers.length}" class="nsp-empty">暂无符合条件的新品</td></tr>`;
  nspObserveTableViewport(host);
 }else dashboardQueueLayout(host,dashboardMeasureResetScroll);
 dashboardRenderMarkup(pager,listPager(visible.length,state.page,nspPageSize()));
 bindListPager(pager,page=>{state.page=page;nspTable(rows)});
 host.onclick=e=>{
  const sort=e.target.closest('[data-nsp-sort]');
  if(sort){
   const key=sort.dataset.nspSort;
   nspSort.direction=nspSort.key===key?(nspSort.direction==='asc'?'desc':'asc'):(key==='launch'?'asc':'desc');
   nspSort.key=key;state.page=1;nspTable(rows);
   $('#newtable').querySelector(`[data-nsp-sort="${key}"]`)?.focus({preventScroll:true});return;
  }
  nspHandleSpuPicker(e,spuId=>{
   const period={...periodFor('new')},range=upWindow(period);
   upOpenDetail({spuId,...range,period,tab:'operating',platform:'all',module:'new'});
  });
 };
}
function nspRender(){
 const title=$('#nsp-details-title');
 if(!title.querySelector('.metric-help'))title.insertAdjacentHTML('beforeend',nspKpiHelp('未成功新品明细','展示截至所选日期尚未取得季度成功的新品，跨季度、跨年度持续跟踪，成功后自动移出本列表。'));
 const heading=$('#new .titlegroup h2');
 if(heading&&!heading.querySelector('[data-nsp-assessment-help]'))heading.insertAdjacentHTML('beforeend',' <button type="button" class="metric-help nsp-assessment-help" data-nsp-assessment-help data-preserve-terms aria-label="查看新品纳入与成功考核" aria-haspopup="dialog" aria-controls="metric-tooltip" aria-expanded="false"></button>');
 const state=newProductSelection,key=periodKey()+':'+JSON.stringify(pfControlValue($('#newchain')))+':'+JSON.stringify(nspFilters.season);
 if(state.key!==key){state.key=key;state.page=1}
 const rows=nspScopeRows();nspRenderOverview(rows);
 $('#newall').hidden=true;
 nspToolbar();nspTable(rows);
 $('#newtop').onclick=e=>{
  if(e.target.closest('.metric-help'))return;
  const entry=e.target.closest('[data-nsp-assessment-entry]'),assessment=e.target.closest('[data-nsp-assessment]'),channel=e.target.closest('[data-nsp-channel]'),price=e.target.closest('[data-nsp-price]');
  if(entry||assessment){
   const mode=e.target.closest('[data-nsp-assessment-mode]').dataset.nspAssessmentMode;
   nspOpenAssessment(null,assessment?.dataset.nspAssessment||'all',mode);return;
  }
  else if(channel)nspFilters.channel=nspFilters.channel===channel.dataset.nspChannel?'all':channel.dataset.nspChannel;
  else if(price){nspFilters.price=nspFilters.price===price.dataset.nspPrice?'all':price.dataset.nspPrice;$('#new-linked-filter').dataset.expanded='true'}
  else return;
  state.page=1;renderNew();
  if(price)$('#newtop').querySelector('[data-nsp-price="'+price.dataset.nspPrice+'"]')?.focus({preventScroll:true});
  if(channel)$('#newtop').querySelector(`[data-nsp-channel="${channel.dataset.nspChannel}"]`)?.focus({preventScroll:true});
 };
}
$('#newchain').innerHTML='<option value="全部">全部链群</option>'+pfCategories.map(c=>`<option value="${c}">${c}</option>`).join('');
$('#newchain').onchange=()=>{newProductSelection.page=1;renderNew()};

for(const [id,label] of [['newchain','链群']]){
 const select=$('#'+id);select.multiple=true;select.dataset.pfMultiple='';select.dataset.pfLabel=label;
}
