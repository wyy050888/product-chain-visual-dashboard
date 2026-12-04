const qcCostState={mode:'quarter',date:'',category:'all',metric:'',status:'',sort:'started',direction:'asc',page:1};
const qcCostTitles={new:'新品整改',old:'老品整改'};

const qcCostSeries=qcCorrectionStatuses.map(([key,label])=>({key,label}));
const qcCostSortKeys={'整改启动日期':'started','单台整改增加成本':'unitCost','月出货台数':'shipped','总投入':'actualCost','预期退货率下降':'reduction','实际退货率下降':'actualReduction','总收益':'revenue','项目净收益':'gain'};

function qcCostDetailRows(data,start,end){
 const {metric,sort,direction}=qcCostState;
 const rows=data.rows.filter(row=>!metric||data.groups[metric].includes(row))
  .map(row=>({...row,...qcCorrectionFinance(row,start,end)}));
 return rows.sort((a,b)=>{
  const left=a[sort],right=b[sort];
  if(left==null||right==null)return Number(left==null)-Number(right==null);
  const order=sort==='started'?left.localeCompare(right):left-right;
  return direction==='asc'?order:-order;
 });
}

function qcCostSummary(rows,start,end){
 let cost=0,revenue=0;
 for(const row of rows){
  const amounts=qcCorrectionFinance(row,start,end);
  cost+=amounts.actualCost??0;
  revenue+=amounts.revenue??0;
 }
 return qcDepartmentCards([['总投入',qcCorrectionMoney(cost),'元'],['总收益',qcCorrectionMoney(revenue),'元'],['净收益',qcCorrectionMoney(revenue-cost),'元']],'整改项目金额汇总');
}
function qcDepartmentCards(cards,title,{showIcons=true,tones=[]}={}){
 const kinds=['cost','revenue','net'],icons=["M4 8V6a2 2 0 0 1 2-2h12v4 M4 8h15a1 1 0 0 1 1 1v10H6a2 2 0 0 1-2-2V8Z M20 11h-5v5h5","M4 19h16 M6 15v-4 M11 15V9 M16 15v-3 M5 8l5-4 4 2 5-4","M12 4v15 M7 20h10 M4 7l16-2 M6 7l-3 7h6l-3-7 M18 6l-3 7h6l-3-7"];
 return `<dl class="qc-cost-summary" aria-label="${esc(title)}">${cards.map(([label,value,unit],i)=>
  `<div class="qc-money-${kinds[tones[i]??i%3]}"><dt>${esc(label)}${showIcons?`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${icons[i%3]}"/></svg>`:''}</dt><dd>${esc(String(value??'—'))} <small>${esc(unit||'')}</small></dd></div>`).join('')}</dl>`;
}

// 说明列保留换行空间，金额列预留单位、排序箭头及收益明细的宽度。
const qcCostColumns=[
 ['产品名称',300],['整改启动日期',130],['品质问题根因',290],['整改方案简述',300],
 ['单台整改增加成本',155],['月出货台数',120],['成本承担方',110],['总投入',145],
 ['预期退货率下降',155],['实际退货率下降',155],['总收益',185],['项目净收益',150],
 ['整改效果',105],['操作',80]
];
const qcCostCompact=matchMedia('(max-width:600px)');
qcCostCompact.addEventListener('change',()=>document.querySelectorAll('.qc-cost-table').forEach(qcSizeCostTable));
function qcSizeCostTable(grid){
 const widths=qcCostColumns.map(([,width])=>width);
 // 小屏保留中间列的滚动空间，桌面和小屏各自记忆拖动后的宽度。
 if(qcCostCompact.matches){widths[0]=176;grid.dataset.columnKey='qc-cost-details-compact'}
 else delete grid.dataset.columnKey;
 grid.dataset.columnDefaults=grid.dataset.columnMinimums=JSON.stringify({...widths});
 grid.dataset.columnFill='';
 if(grid.querySelector('colgroup')){uiColumnInit(grid);return}
 const group=document.createElement('colgroup');
 for(const width of widths){const col=document.createElement('col');col.style.width=width+'px';group.append(col)}
 grid.prepend(group);
 grid.style.minWidth=widths.reduce((sum,w)=>sum+w,0)+'px';
}

function qcCostProjectTable(rows,end){
 const headings=qcCostColumns.map(([label])=>label);
 const yuan=value=>value==null?'—':qcCorrectionMoney(value)+' 元';
 const body=rows.map(row=>{
  const tone=row.effect==='整改有效'?'green':'muted';
  const spu=qcCorrectionSpu(row.spuCode),name=spu?.name||row.spuCode||'—';
  const thumb=spu?.image?`<img ${productMediaAttributes(spu.image)} width="40" height="40" alt="" decoding="async">`:'';
  return [`<div class="qc-cost-product">${thumb}<div><span class="qc-cost-product-name">${esc(name)}</span><small>${esc(row.correctionType||'整改类型待确认')}</small></div></div>`,row.started&&row.started<=end?row.started:'—',
   gdCellPreview(esc(row.cause),headings[2],'更多'),gdCellPreview(esc(row.plan),headings[3],'更多'),
   yuan(row.unitCost),fmt(row.shipped),row.payer,yuan(row.actualCost),fmt(row.reduction,1)+'%',
   row.actualReduction==null?'—':fmt(row.actualReduction,1)+'%',row.revenue==null?'—':`<button type="button" class="qc-cost-breakdown" data-metric-rule-title="总收益" data-metric-rule="退货率下降收益　${yuan(row.returnBenefit)}&#10;工厂承担节省　${yuan(row.saved)}">${yuan(row.revenue)}</button>`,
   `<span class="${row.gain<0?'red':row.gain>0?'green':'muted'}">${yuan(row.gain)}</span>`,`<span class="${tone}">${row.effect}</span>`,`<button type="button" class="link" data-qc-product="${esc(row.id)}">查看</button>`];
 });
 return table(headings.map(label=>{
  const key=qcCostSortKeys[label];if(!key)return label;
  const dir=key===qcCostState.sort?qcCostState.direction:'';
  return `<button type="button" class="rp-sort-header" data-qc-cost-sort="${key}" data-direction="${dir}" aria-label="${label}，点击${dir==='asc'?'降序':'升序'}排列">${label}<span class="rp-sort-arrows" aria-hidden="true"></span></button>`;
 }),body,'cc-table qc-cost-table');
}

function qcCostTypeOptions(){
 const prefix=qcOnPqmBoard()?'新品':qcOnPqeBoard()?'老品':'';
 const options=prefix?ppCorrectionTypes.filter(key=>key.startsWith(prefix)).map(key=>[key,key.replace(/整改$/,'')]):Object.entries(qcCostTitles);
 return [['all','全部'],...options];
}

function qcCostEffectTabs(detailRows,status){
 return `<div class="tabs pp-scope-group" role="tablist" aria-label="整改效果"><span class="pp-scope-label">整改效果</span>${['','整改有效','整改无效'].map(value=>{
     const active=value===status,count=value?detailRows.filter(row=>row.effect===value).length:detailRows.length;
     return `<button type="button" role="tab" id="qc-cost-status-${value||'all'}" data-qc-cost-status="${value}" aria-selected="${active}" aria-controls="qc-cost-details" tabindex="${active?0:-1}" class="${active?'active':''}">${value||'全部'}<span aria-hidden="true">${count}</span></button>`;
    }).join('')}</div>`;
}

function qcCostFilters(type,category,categories,range,options,effectTabs){
 const scopes=Object.fromEntries(options.map(([key])=>[key,qcCorrectionScope(key,'all',range).rows]));
 const count=(rows,key)=>key==='all'?rows.length:rows.filter(row=>row.category===key).length;
 const types=options.map(([key,label])=>`<button type="button" role="tab" id="qc-cost-tab-${key}" aria-controls="qc-cost-pane-${key}" aria-selected="${key===type}" tabindex="${key===type?0:-1}" class="${key===type?'active':''}" data-qc-cost-type="${key}">${label}<span aria-hidden="true">${count(scopes[key],category)}</span></button>`).join('');
 const chains=categories.map(key=>`<button type="button" data-qc-cost-category="${esc(key)}" aria-pressed="${key===category}" class="${key===category?'active':''}">${esc(key==='all'?'全部':key)}<span aria-hidden="true">${count(scopes[type],key)}</span></button>`).join('');
 return `<div class="pp-scope-tabs qc-cost-filters"><div class="tabs pp-scope-group qc-cost-type-tabs" role="tablist" aria-label="整改项目类型"><span class="pp-scope-label">整改类型</span>${types}</div>
  <div class="tabs pp-scope-group qc-cost-category-tabs" role="group" aria-label="整改台账类目"><span class="pp-scope-label">类目</span>${chains}</div>
  ${effectTabs}</div>`;
}
function qcCreateCostSection(){
 const section=document.createElement('section');section.id='qc-cost-benefit';section.className='section qc-cost-benefit';section.dataset.moduleSticky='';
 section.innerHTML=`<div class="sectionhead"><div class="titlegroup"><h2>品质整改项目成本收益</h2></div>
  <div class="module-header-time qc-cost-time"></div></div><div class="qc-cost-body"></div>`;
 const host=section.querySelector('.qc-cost-body');
 let previewObserver;

 const controls=section.querySelector('.qc-cost-time'),options=qcCostTypeOptions();
 let type='all';
 const costScope=qcScope('cost-benefit');
 const categories=[...(costScope?.length===1?[]:['all']),...new Set(qcCorrectionSamples.map(row=>row.category))].filter(key=>key==='all'||qcIncludesChain('cost-benefit',key));
 if(!categories.includes(qcCostState.category))qcCostState.category='all';
 function paint(){
  const today=dashboardSyncDate();qcCostState.date||=today;
  const {mode,date,metric,status}=qcCostState,category=costScope?.length===1?categories[0]:qcCostState.category;
  const period=pcPeoplePeriod(mode,date);
  const selection=periodKey(period)+'/'+today;
  if(controls.dataset.selection!==selection){
   controls.innerHTML=periodControls('qc-cost',{period,label:'整改台账',follow:false,modes:['month','quarter','year']}).replaceAll('data-time-','data-qc-cost-');
   controls.dataset.selection=selection;
  }
  const {start,cutoff:end}=bounds(period);
  const data=qcCorrectionScope(type,category,[start,end]);
  const trend=qcCorrectionTrend(type,category,end);
  const detailRows=qcCostDetailRows(data,start,end);
  const items=status?detailRows.filter(row=>row.effect===status):detailRows;
  const page=pcPersonnelPage(items,qcCostState.page,'qc-cost-pager');qcCostState.page=page.current;
  const filterTitle=qcCorrectionStatuses.find(([key])=>key===metric)?.[1];
  const filterScroll=host.querySelector('.qc-cost-filters')?.scrollLeft||0;
  previewObserver?.disconnect();
  host.innerHTML=`${qcCostFilters(type,category,categories,[start,end],options,qcCostEffectTabs(detailRows,status))}<div id="qc-cost-pane-${type}" role="tabpanel" aria-labelledby="qc-cost-tab-${type}">
   ${qcCostSummary(data.rows,start,end)}
   <div class="qc-cost-charts">${qcCostTrendChart('立项与执行',qcCostSeries.slice(0,3),trend,metric)}${qcCostTrendChart('整改闭环与成功',qcCostSeries.slice(3),trend,metric)}</div>
    <div class="qc-cost-list-heading"><h3>${filterTitle?filterTitle+'明细':'整改收益明细'}</h3>
     ${metric?'<button type="button" class="link" data-qc-cost-clear>清除图例筛选</button>':''}</div>
    <div id="qc-cost-details" role="tabpanel" aria-labelledby="qc-cost-status-${qcCostState.status||'all'}"><div class="pc-data-scroll" tabindex="0" role="region" aria-label="整改收益明细">${qcCostProjectTable(page.rows,end)}</div>${page.pager}</div></div>${options.filter(([key])=>key!==type).map(([key])=>`<div id="qc-cost-pane-${key}" role="tabpanel" aria-labelledby="qc-cost-tab-${key}" hidden></div>`).join('')}`;
  qcSizeCostTable(host.querySelector('.qc-cost-table'));
  host.querySelector('.qc-cost-filters').scrollLeft=filterScroll;
  host.querySelector('[data-qc-cost-sort="'+qcCostState.sort+'"]').closest('th').setAttribute('aria-sort',qcCostState.direction==='asc'?'ascending':'descending');
  previewObserver=gdObserveTaskPreviews(host,[...host.querySelectorAll('.qc-cost-table .gd-task-preview')]);
  pcBindPersonnelPager(host,'qc-cost-pager',next=>{qcCostState.page=next;paint()});
 }
 function update(field,value,selector){
  if(field==='type'){
   if(!options.some(([key])=>key===value))return;
   type=value;qcCostState.metric='';
  }else qcCostState[field]=value;
  qcCostState.page=1;
  paint();section.querySelector(selector)?.focus({preventScroll:true});
 }
 section.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.dataset.qcProduct){
   const row=qcCorrectionSamples.find(item=>item.id===button.dataset.qcProduct);
   if(row&&qcCorrectionVisible(row))qcOpenCorrectionProduct(row,pcPeoplePeriod(qcCostState.mode,qcCostState.date));
   return;
  }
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
