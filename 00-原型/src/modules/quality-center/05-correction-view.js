const qcCostState={type:'new',mode:'quarter',date:'',category:'all',metric:'',status:'',sort:'started',direction:'asc',page:1};
const qcCostTitles={new:'新品整改',old:'老品整改'};

const qcCostSeries=qcCorrectionStatuses.map(([key,label])=>({key,label}));
const qcCostSortKeys={'整改启动日期':'started','单台整改增加成本':'unitCost','总投入':'actualCost','预期退货率下降值':'reduction','总收益':'revenue','整改盈亏':'gain'};

function qcCostDetailRows(data,end){
 const {metric,sort,direction}=qcCostState;
 const rows=data.rows.filter(row=>!metric||data.groups[metric].includes(row))
  .map(row=>({...row,...qcCorrectionFinance(row,end),status:qcCorrectionStatus(row,end)}));
 return rows.sort((a,b)=>{
  const left=a[sort],right=b[sort];
  if(left==null||right==null)return Number(left==null)-Number(right==null);
  const order=sort==='started'?left.localeCompare(right):left-right;
  return direction==='asc'?order:-order;
 });
}

function qcCostProjectTable(rows,end){
 const headings=['产品名称','整改启动日期','品质问题根因','整改方案简述','单台整改增加成本','总投入','预期退货率下降值','总收益','整改盈亏','闭环状态','退货率趋势图'];
 const yuan=value=>value==null?'—':qcCorrectionMoney(value)+' 元';
 const body=rows.map(row=>{
  const {status}=row;
  const tone={待立项:'muted',进行中:'orange',已闭环:'muted',整改成功:'green'}[status];
  return [`<span>${esc(row.product)}</span><small>${esc(row.category)}</small>`,row.started&&row.started<=end?row.started:'—',
   gdCellPreview(esc(row.cause),headings[2],'更多'),gdCellPreview(esc(row.plan),headings[3],'更多'),
   yuan(row.unitCost),yuan(row.actualCost),fmt(row.reduction,1)+'%',yuan(row.revenue),
   `<span class="${row.gain<0?'red':row.gain>0?'green':'muted'}">${yuan(row.gain)}</span>`,`<span class="${tone}">${status}</span>`,qcReturnCell(row,end)];
 });
 return table(headings.map(label=>{
  const key=qcCostSortKeys[label];if(!key)return label;
  const dir=key===qcCostState.sort?qcCostState.direction:'';
  return `<button type="button" class="rp-sort-header" data-qc-cost-sort="${key}" data-direction="${dir}" aria-label="${label}，点击${dir==='asc'?'降序':'升序'}排列">${label}<span class="rp-sort-arrows" aria-hidden="true"></span></button>`;
 }),body,'cc-table qc-cost-table');
}

function qcCostFilters(type,category,categories,range){
 const scopes=Object.fromEntries(Object.keys(qcCostTitles).map(key=>[key,qcCorrectionScope(key,'all',range).rows]));
 const count=(rows,key)=>key==='all'?rows.length:rows.filter(row=>row.category===key).length;
 const types=Object.entries(qcCostTitles).map(([key,label])=>`<button type="button" role="tab" id="qc-cost-tab-${key}" aria-controls="qc-cost-pane-${key}" aria-selected="${key===type}" tabindex="${key===type?0:-1}" class="${key===type?'active':''}" data-qc-cost-type="${key}">${label}<span aria-hidden="true">${count(scopes[key],category)}</span></button>`).join('');
 const chains=categories.map(key=>`<button type="button" data-qc-cost-category="${esc(key)}" aria-pressed="${key===category}" class="${key===category?'active':''}">${esc(key==='all'?'全部':key)}<span aria-hidden="true">${count(scopes[type],key)}</span></button>`).join('');
 return `<div class="pp-scope-tabs qc-cost-filters"><div class="tabs pp-scope-group qc-cost-type-tabs" role="tablist" aria-label="整改项目类型"><span class="pp-scope-label">整改类型</span>${types}</div>
  <div class="tabs pp-scope-group qc-cost-category-tabs" role="group" aria-label="整改台账类目"><span class="pp-scope-label">类目</span>${chains}</div></div>`;
}
function qcCreateCostSection(){
 const section=document.createElement('section');section.id='qc-cost-benefit';section.className='section qc-cost-benefit';section.dataset.moduleSticky='';
 section.innerHTML=`<div class="sectionhead"><div class="titlegroup"><h2>品质整改项目成本收益台账</h2></div>
  <div class="module-header-time qc-cost-time"></div></div><div class="qc-cost-body"></div>`;
 addMetricHelp(section.querySelector('h2'),'项目明细按整改启动日期归入所选季度或年度，闭环状态取截至期末的状态，当前周期统计至今天。折线展示截至该日的近 12 个月，计划立项、实际立项和闭环按发生日期计数，进行中按月末或当前截止日统计。点击图例可进一步筛选明细。数据为样例。');
 const host=section.querySelector('.qc-cost-body');
 let previewObserver;
 qcBindReturnCharts(host);
 const controls=section.querySelector('.qc-cost-time');
 const categories=['all',...new Set(qcCorrectionSamples.map(row=>row.category))].filter(key=>key==='all'||qcIncludesChain('cost-benefit',key));
 if(!categories.includes(qcCostState.category))qcCostState.category='all';
 function paint(){
  const today=dashboardSyncDate();qcCostState.date||=today;
  const {type,category,mode,date,metric,status}=qcCostState;
  const period=pcPeoplePeriod(mode,date);
  const selection=periodKey(period)+'/'+today;
  if(controls.dataset.selection!==selection){
   controls.innerHTML=periodControls('qc-cost',{period,label:'整改台账',follow:false,modes:['quarter','year']}).replaceAll('data-time-','data-qc-cost-');
   controls.dataset.selection=selection;
  }
  const {start,cutoff:end}=bounds(period);
  const data=qcCorrectionScope(type,category,[start,end]);
  const trend=qcCorrectionTrend(type,category,end);
  const detailRows=qcCostDetailRows(data,end);
  const items=status?detailRows.filter(row=>row.status===status):detailRows;
  const page=pcPersonnelPage(items,qcCostState.page,'qc-cost-pager');qcCostState.page=page.current;
  const filterTitle=qcCorrectionStatuses.find(([key])=>key===metric)?.[1];
  const filterScroll=host.querySelector('.qc-cost-filters')?.scrollLeft||0;
  previewObserver?.disconnect();
  host.innerHTML=`${qcCostFilters(type,category,categories,[start,end])}<div id="qc-cost-pane-${type}" role="tabpanel" aria-labelledby="qc-cost-tab-${type}">
   <div class="qc-cost-charts">${qcCostTrendChart('立项与执行',qcCostSeries.slice(0,3),trend,metric)}${qcCostTrendChart('整改闭环与成功',qcCostSeries.slice(3),trend,metric)}</div>
    <div class="qc-cost-list-heading"><h3>${filterTitle?filterTitle+'明细':'整改项目明细'}</h3>
     ${metric?'<button type="button" class="link" data-qc-cost-clear>清除图例筛选</button>':''}</div>
    <div class="pp-scope-tabs"><div class="tabs pp-scope-group" role="tablist" aria-label="闭环状态"><span class="pp-scope-label">闭环状态</span>${['','进行中','已闭环','整改成功'].map(value=>{
     const active=value===status,count=value?detailRows.filter(row=>row.status===value).length:detailRows.length;
     return `<button type="button" role="tab" id="qc-cost-status-${value||'all'}" data-qc-cost-status="${value}" aria-selected="${active}" aria-controls="qc-cost-details" tabindex="${active?0:-1}" class="${active?'active':''}">${value||'全部'}<span aria-hidden="true">${count}</span></button>`;
    }).join('')}</div></div>
    <div id="qc-cost-details" role="tabpanel" aria-labelledby="qc-cost-status-${qcCostState.status||'all'}"><div class="pc-data-scroll" tabindex="0" role="region" aria-label="整改项目明细">${qcCostProjectTable(page.rows,end)}</div>${page.pager}</div></div><div id="qc-cost-pane-${type==='new'?'old':'new'}" role="tabpanel" hidden></div>`;
  host.querySelector('.qc-cost-filters').scrollLeft=filterScroll;
  host.querySelector('[data-qc-cost-sort="'+qcCostState.sort+'"]').closest('th').setAttribute('aria-sort',qcCostState.direction==='asc'?'ascending':'descending');
  previewObserver=gdObserveTaskPreviews(host,[...host.querySelectorAll('.qc-cost-table .gd-task-preview')]);
  pcBindPersonnelPager(host,'qc-cost-pager',next=>{qcCostState.page=next;paint()});
 }
 function update(field,value,selector){
  qcCostState[field]=value;qcCostState.page=1;
  if(field==='type')qcCostState.metric='';
  paint();section.querySelector(selector)?.focus({preventScroll:true});
 }
 section.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.dataset.qcCostSort){
   const key=button.dataset.qcCostSort;
   qcCostState.direction=key===qcCostState.sort&&qcCostState.direction==='asc'?'desc':'asc';
   update('sort',key,'[data-qc-cost-sort="'+key+'"]');return;
  }
  for(const field of ['type','mode','category','metric','status']){
   const name='data-qc-cost-'+field,value=button.getAttribute(name);
   if(value!==null){update(field,field==='metric'&&value===qcCostState.metric?'':value,`[${name}="${CSS.escape(value)}"]`);return}
  }
  if(button.hasAttribute('data-qc-cost-clear'))update('metric','','[data-qc-cost-metric]');
 });
 controls.addEventListener('change',event=>{
  const field=event.target;
  if(!field.matches('[data-qc-cost-year],[data-qc-cost-value]'))return;
  const key=field.hasAttribute('data-qc-cost-year')?'year':'value';
  const period=pcPeoplePeriod(qcCostState.mode,qcCostState.date);
  period[key]=Number(field.value);
  update('date',bounds(normalizePeriod(period)).cutoff,'[data-qc-cost-'+key+']');
 });
 section.addEventListener('keydown',qcTabKeys);
 paint();return section;
}
