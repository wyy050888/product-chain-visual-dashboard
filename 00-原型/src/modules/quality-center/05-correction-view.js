const qcCostState={mode:'quarter',date:'',category:'all',metric:'',status:'',sort:'completionMonth',direction:'asc',page:1};

const qcCostSeries=qcCorrectionStatuses.map(([key,label])=>({key,label}));
const qcCostSortKeys={
 '整改完成月份':'completionMonth','整改成本':'costChange','月度销量':'monthlySales','总投入':'totalInvestment','工厂承担节省':'saved',
 '整改前总退':'before','盈亏点退货率下降':'reduction','实际退货率下降':'actualReduction','实际盈亏':'gain'
};

function qcCostDetailRows(data,start,end){
 const {metric,sort,direction}=qcCostState;
 const sortField=sort==='costChange'?'unitCost':sort;
 const monthStart=end.slice(0,7)+'-01';
 const rows=data.rows.filter(row=>!metric||data.groups[metric].includes(row))
  .map(row=>{
   const product=qcCorrectionSpu(row.spuCode);
   const monthlySales=product&&start<=end?upSummary(product,monthStart,end).sales:null;
   const totalInvestment=Number.isFinite(monthlySales)&&Number.isFinite(row.unitCost)
    ?Math.round(row.unitCost*100)*monthlySales/100:null;
   const completionMonth=row.closed&&row.closed<=end?row.closed.slice(0,7):null;
   const finance=qcCorrectionFinance(row,start,end);
   return {...row,...finance,product,monthlySales,totalInvestment,completionMonth};
  });
 return rows.sort((a,b)=>{
  const left=a[sortField],right=b[sortField];
  if(left==null||right==null)return Number(left==null)-Number(right==null);
  const order=sort==='completionMonth'?left.localeCompare(right):left-right;
  return direction==='asc'?order:-order;
 });
}

function qcCostSummary(rows,period,showTargets){
 const totals=qcAccountTotals(rows);
 const cards=qcAccountMetrics.map(([label],i)=>[label,qcCorrectionMoney(totals[i].amount),'元']);
 const details=showTargets?qcCorrectionTargetFields.map(([metric],i)=>qcCostComparison(totals[i].amount,metric,period)):[];
 return qcDepartmentCards(cards,'整改项目金额汇总',{showIcons:false,tones:[0,2],details});
}
const qcCorrectionWan=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2});
function qcCostComparison(actual,metric,period){
 const target=qcCorrectionPeriodTarget(period,metric);
 const gap=target===null?null:Math.round(actual*100)-target;
 const tone=!gap?'muted':(metric==='investment'?gap<0:gap>0)?'green':'red';
 const value=(cents,signed=false)=>{
  if(cents===null)return '—';
  const rounded=Math.sign(cents)*Math.round(Math.abs(cents)/10000)||0;
  return `${signed&&rounded>0?'+':''}${qcCorrectionWan.format(rounded/100)} <span class="qc-money-unit">万元</span>`;
 };
 return `<div class="qc-money-comparison" data-metric-help-disabled><div><span>目标</span><b data-qc-cost-target>${value(target)}</b></div><div><span>差额</span><b data-qc-cost-gap class="${tone}">${value(gap,true)}</b></div></div>`;
}
function qcDepartmentCards(cards,title,{showIcons=true,tones=[],details=[]}={}){
 const kinds=['cost','revenue','net','archive'],icons=["M4 8V6a2 2 0 0 1 2-2h12v4 M4 8h15a1 1 0 0 1 1 1v10H6a2 2 0 0 1-2-2V8Z M20 11h-5v5h5","M4 19h16 M6 15v-4 M11 15V9 M16 15v-3 M5 8l5-4 4 2 5-4","M12 4v15 M7 20h10 M4 7l16-2 M6 7l-3 7h6l-3-7 M18 6l-3 7h6l-3-7","M4 5h16v4H4z M6 9v10h12V9 M10 13h4"];
 const tag=details.length?'div':'dl';
 return `<${tag} class="qc-cost-summary"${details.length?' role="group"':''} aria-label="${esc(title)}">${cards.map(([label,value,unit],i)=>{
  const tone=tones[i]??i%3;
  const icon=showIcons?`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${icons[tone]}"/></svg>`:'';
  const fact=`<dt>${esc(label)}${icon}</dt><dd>${esc(String(value??'—'))} <small>${esc(unit||'')}</small></dd>`;
  return `<div class="qc-money-${kinds[tone]}">${details.length?`<dl class="qc-money-fact">${fact}</dl>${details[i]??''}`:fact}</div>`;
 }).join('')}</${tag}>`;
}

// 说明列保留换行空间，金额列预留单位和排序箭头的宽度。
const qcCostColumns=[
 ['产品名称',300],['整改完成月份',130],['品质问题根因',290],['整改方案简述',300],
 ['整改状态',105],['总投入',145],['实际盈亏',155],['整改成本',155],
 ['月度销量',120],['工厂承担节省',155],['整改前总退',138],
 ['盈亏点退货率下降',155],['实际退货率下降',155],['操作',80]
];
const qcCostCompactColumnKey='qc-cost-details-compact:'+qcCostColumns.map(([name])=>name).join('|');
const qcCostCompact=matchMedia('(max-width:600px)');
qcCostCompact.addEventListener('change',()=>document.querySelectorAll('.qc-cost-table').forEach(qcSizeCostTable));
function qcSizeCostTable(grid){
 const widths=qcCostColumns.map(([,width])=>width);
 // 小屏保留中间列的滚动空间，桌面和小屏各自记忆拖动后的宽度。
 if(qcCostCompact.matches){widths[0]=176;grid.dataset.columnKey=qcCostCompactColumnKey}
 else delete grid.dataset.columnKey;
 grid.dataset.columnDefaults=grid.dataset.columnMinimums=JSON.stringify({...widths});
 grid.dataset.columnFill='';
 if(grid.querySelector('colgroup')){uiColumnInit(grid);return}
 const group=document.createElement('colgroup');
 for(const width of widths){const col=document.createElement('col');col.style.width=width+'px';group.append(col)}
 grid.prepend(group);
 grid.style.minWidth=widths.reduce((sum,w)=>sum+w,0)+'px';
}

function qcCostPriceCell({unitCostBefore,unitCostAfter}){
 if(![unitCostBefore,unitCostAfter].every(Number.isFinite))return '—';
 const before=qcCorrectionMoney(unitCostBefore),after=qcCorrectionMoney(unitCostAfter);
 const change=(Math.round(unitCostAfter*100)-Math.round(unitCostBefore*100))/100;
 const direction=change>0?'up':change<0?'down':'flat';
 const changeText=change?`${change>0?'增加':'减少'} ${qcCorrectionMoney(Math.abs(change))}元`:'持平';
 return `<span class="qc-cost-price" title="单台成本（整改前 → 整改后）">${before} → ${after} 元</span><small class="qc-cost-delta" data-direction="${direction}">${changeText}</small>`;
}

function qcCostProjectTable(rows,end){
 const headings=qcCostColumns.map(([label])=>label);
 const monthLabel=value=>value.slice(0,4)+'年'+value.slice(5,7)+'月';
 const yuan=value=>value==null?'—':qcCorrectionMoney(value)+' 元';
 const percent=value=>value==null?'—':fmt(value,1)+'%';
 const body=rows.map(row=>{
  const tone={'整改有效':'green','整改无效':'red'}[row.effect]??'muted';
  const {reduction,actualReduction}=row;
  const reductionLight=Number.isFinite(actualReduction)&&Number.isFinite(reduction)
   ?ppTraffic(actualReduction>=reduction?'绿灯':'红灯'):'';
  const spu=row.product,name=spu?.name||row.spuCode||'—';
  const thumb=spu?.image?`<img ${productMediaAttributes(spu.image)} width="40" height="40" alt="" decoding="async">`:'';
  const channels=projectSalesChannelMarks(projectSalesChannelValue(row));
  return [`<div class="qc-cost-product">${thumb}<div><div class="pp-product-title"><span class="qc-cost-product-name">${esc(name)}</span>${channels}</div><small>${esc(row.correctionType||'整改类型待确认')}</small></div></div>`,row.completionMonth?monthLabel(row.completionMonth):'—',
   gdCellPreview(esc(row.cause),headings[2],'更多'),gdCellPreview(esc(row.plan),headings[3],'更多'),
   `<span class="${tone}">${row.effect.replace(/^整改/,'')}</span>`,yuan(row.totalInvestment),
   `<span class="${row.gain<0?'red':row.gain>0?'green':'muted'}">${yuan(row.gain)}</span>`,
   qcCostPriceCell(row),row.monthlySales==null?'—':fmt(row.monthlySales),yuan(row.saved),
   percent(row.before),percent(reduction),reductionLight+percent(actualReduction),
   `<button type="button" class="link" data-qc-product="${esc(row.id)}">查看</button>`];
 });
 return table(headings.map(label=>{
  const key=qcCostSortKeys[label];if(!key)return label;
  const dir=key===qcCostState.sort?qcCostState.direction:'';
  const nextDirection=dir==='asc'?'降序':'升序';
  const sortLabel=key==='costChange'?`${label}，按整改前后单台成本差${nextDirection}排序`:`${label}，点击${nextDirection}排列`;
  const hint=key==='monthlySales'?` title="统计 ${monthLabel(end)}，截至 ${end}"`:'';
  return `<button type="button" class="rp-sort-header" data-qc-cost-sort="${key}" data-direction="${dir}" aria-label="${sortLabel}"${hint}>${label}<span class="rp-sort-arrows" aria-hidden="true"></span></button>`;
 }),body,'cc-table qc-cost-table');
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
 section.innerHTML=`<div class="sectionhead"><div class="titlegroup"><h2>品质整改项目收益</h2></div>
  <div class="module-header-time qc-cost-time"></div></div><div class="qc-cost-body"></div>`;
 const host=section.querySelector('.qc-cost-body');
 let previewObserver;
 let refreshSummary;

 const controls=section.querySelector('.qc-cost-time');
 const options=[['all','全部'],...ppCorrectionTypes.map(key=>[key,key.replace(/整改$/,'')])];
 let type='all';
 const costScope=qcScope('cost-benefit');
 const fullScope=costScope===null||filterCatalog.chains.every(chain=>costScope.includes(chain));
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
  const showTargets=fullScope&&type==='all'&&category==='all'&&!metric&&!status;
  const summary=()=>qcCostSummary(items,period,showTargets);
  const page=pcPersonnelPage(items,qcCostState.page,'qc-cost-pager');qcCostState.page=page.current;
  const filterTitle=qcCorrectionStatuses.find(([key])=>key===metric)?.[1];
  const filterScroll=host.querySelector('.qc-cost-filters')?.scrollLeft||0;
  previewObserver?.disconnect();
  host.innerHTML=`${qcCostFilters(type,category,categories,[start,end],options,qcCostEffectTabs(detailRows,status))}<div id="qc-cost-pane-${type}" role="tabpanel" aria-labelledby="qc-cost-tab-${type}">
   ${summary()}
   <div class="qc-cost-charts">${qcCostTrendChart('立项与执行',qcCostSeries.slice(0,3),trend,metric)}${qcCostTrendChart(qcCostEffectiveTrendTitle,qcCostSeries.slice(3),trend,metric)}</div>
    <div class="qc-cost-list-heading"><h3>${filterTitle?filterTitle+'明细':'整改收益明细'}</h3>
     ${metric?'<button type="button" class="link" data-qc-cost-clear>清除图例筛选</button>':''}</div>
    <div id="qc-cost-details" role="tabpanel" aria-labelledby="qc-cost-status-${qcCostState.status||'all'}"><div class="pc-data-scroll" tabindex="0" role="region" aria-label="整改收益明细">${qcCostProjectTable(page.rows,end)}</div>${page.pager}</div></div>${options.filter(([key])=>key!==type).map(([key])=>`<div id="qc-cost-pane-${key}" role="tabpanel" aria-labelledby="qc-cost-tab-${key}" hidden></div>`).join('')}`;
  qcSizeCostTable(host.querySelector('.qc-cost-table'));
  refreshSummary=()=>{host.querySelector('.qc-cost-summary').outerHTML=summary()};
  host.querySelector('.qc-cost-filters').scrollLeft=filterScroll;
  host.querySelector('[data-qc-cost-sort="'+qcCostState.sort+'"]').closest('th').setAttribute('aria-sort',qcCostState.direction==='asc'?'ascending':'descending');
  previewObserver=gdObserveTaskPreviews(host,[...host.querySelectorAll('.qc-cost-table .gd-task-preview')]);
  pcBindPersonnelPager(host,'qc-cost-pager',next=>{qcCostState.page=next;paint()});
 }
 function update(field,value,selector){
  const tableScroll=field==='sort'?host.querySelector('#qc-cost-details .pc-data-scroll')?.scrollLeft:0;
  if(field==='type'){
   if(!options.some(([key])=>key===value))return;
   type=value;qcCostState.metric='';
  }else qcCostState[field]=value;
  qcCostState.page=1;
  paint();
  if(tableScroll)host.querySelector('#qc-cost-details .pc-data-scroll').scrollLeft=tableScroll;
  section.querySelector(selector)?.focus({preventScroll:true});
 }
 section.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.dataset.qcProduct){
   const period=pcPeoplePeriod(qcCostState.mode,qcCostState.date),{start,cutoff}=bounds(period);
   const row=qcCorrectionSource([start,cutoff]).find(item=>item.id===button.dataset.qcProduct);
   if(row&&qcCorrectionVisible(row))qcOpenCorrectionProduct(row,period);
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
 section.addEventListener('correction-target-change',()=>refreshSummary?.());
 paint();return {section,paint};
}
