const qcCostState={mode:'quarter',date:'',category:'all',metric:'',status:'',sort:'investedAt',direction:'asc',page:1};

const qcCostSeries=qcCorrectionStatuses.map(([key,label])=>({key,label}));

function qcCostDetailRows(data,start,end){
 const {metric,sort,direction}=qcCostState;
 const rows=data.rows.filter(row=>!['closed','effective'].includes(metric)||data.groups[metric].includes(row))
  .map(row=>({...row,...qcCorrectionFinance(row,start,end),product:qcCorrectionSpu(row.spuCode)}));
 return rows.sort((a,b)=>{
  const left=a[sort],right=b[sort];
  if(left==null||right==null)return Number(left==null)-Number(right==null);
  const order=typeof left==='string'?left.localeCompare(right):left-right;
  return direction==='asc'?order:-order;
 });
}

function qcCostSummary(rows,period,showTargets,started,plan){
 // 数量按实际立项日期统计，金额继续使用收益明细。
 const quantities=started??rows;
 const showCounts=started&&plan.available&&showTargets;
 const counts=ltCorrectionPlans.map(({kind})=>{
  const label=kind+'整改';
  const actual=quantities.filter(row=>row.correctionType.endsWith(label)).length;
  const target=plan[kind];
  return {label,actual,target};
 });
 const total=ltAggregate(counts.map(item=>item.target)).value;
 counts.unshift({label:started?'整改立项':'整改项目',actual:quantities.length,target:total});
 const money=qcCorrectionTargetFields.map(([key,label])=>({key,label,target:showTargets?qcCorrectionPeriodTarget(period,key):null}));
 const actualOnly=!money.some(item=>Number.isFinite(item.target))&&!(showCounts&&counts.some(item=>Number.isFinite(item.target)));
 const quantity=counts.map(({label,actual,target},i)=>{
  const gap=target===null?null:actual-target;
  const tone=showCounts&&gap<0?' class="target-missed"':'';
  const fact=i?`<div class="qc-count-split"><span>${label}</span><b${tone}>${fmt(actual)} <small>个</small></b></div>`
   :`<dl><dt>${actualOnly?qcSectionIcon('项目管理'):''}${label}</dt><dd${tone}>${fmt(actual)} <small>个</small></dd></dl>`;
  return `<div>${fact}${showCounts&&Number.isFinite(target)?`<div class="qc-summary-foot"><span>目标 <b data-qc-count-target>${target===null?'—':fmt(target)}</b></span>
   <span>差额 <b data-qc-count-gap class="${qcGapTone(gap)}">${gap===null?'—':(gap>0?'+':'')+fmt(gap)}</b></span></div>`:''}</div>`;
 }).join('');
 const amounts=money.map(({key,label,target})=>{
  const missing=rows.length&&rows.every(row=>row[key]==null);
  const actual=missing?null:rows.reduce((sum,row)=>sum+Math.round((row[key]??0)*100),0);
  const gap=target===null||actual===null?null:actual-target;
  return `<div class="qc-summary-amount" data-qc-amount="${key}">
   <dl><dt>${actualOnly?qcSectionIcon(label):''}${label}</dt><dd${goalMissed(actual,target,key==='totalInvestment'?'lte':'gte')?' class="target-missed"':''}>${qcCostWan(actual)}</dd></dl>
   ${Number.isFinite(target)?`<div class="qc-summary-gap"><span>差额</span><b data-qc-cost-gap class="${goalMissed(actual,target,key==='totalInvestment'?'lte':'gte')?'red':gap?'green':'muted'}">${qcCostWan(gap,true)}</b></div>
   <div class="qc-summary-foot"><span>${key==='totalInvestment'?'上限':'目标'}</span><b data-qc-cost-target>${formatTargetAmount(target/qcCentsPerWan,true)} <small class="qc-money-unit">万元</small></b></div>`:''}</div>`;
 }).join('');
 return `<div class="qc-cost-summary qc-benefit-summary${actualOnly?' qc-actual-only':''}" role="group" aria-label="整改项目统计与收益" data-metric-help-disabled>
  <div class="qc-summary-counts">${quantity}</div>${amounts}</div>`;
}
function qcGapTone(gap){return !gap?'muted':gap>0?'green':'red'}
function qcCostWan(cents,signed=false){
 if(cents===null)return '—';
 // 差额先按分计算，展示时再换算为万元。
 const rounded=Math.sign(cents)*Math.round(Math.abs(cents)/10000)/100||0;
 return `${signed&&rounded>0?'+':''}${fmt(rounded,2)} <small class="qc-money-unit">万元</small>`;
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

function qcCostEffectTabs(detailRows,status){
 const values=['','整改有效','整改无效'];
 return `<div class="tabs pp-scope-group" role="tablist" aria-label="整改效果"><span class="pp-scope-label">整改效果</span>${values.map(value=>{
     const active=value===status,count=value?detailRows.filter(row=>row.effect===value).length:detailRows.length;
     return `<button type="button" role="tab" id="qc-cost-status-${value||'all'}" data-qc-cost-status="${value}" aria-selected="${active}" aria-controls="qc-cost-details" tabindex="${active?0:-1}" class="${active?'active':''}">${value||'全部'}<span aria-hidden="true">${count}</span></button>`;
    }).join('')}</div>`;
}

function qcCostFilters(type,category,categories,range,options,effectTabs,filter){
 const scopes=Object.fromEntries(options.map(([key])=>[key,qcCorrectionScope(key,'all',range,filter).rows]));
 const count=(rows,key)=>key==='all'?rows.length:rows.filter(row=>row.category===key).length;
 const types=options.map(([key,label])=>`<button type="button" role="tab" id="qc-cost-tab-${key}" aria-controls="qc-cost-pane-${key}" aria-selected="${key===type}" tabindex="${key===type?0:-1}" class="${key===type?'active':''}" data-qc-cost-type="${key}">${label}<span aria-hidden="true">${count(scopes[key],category)}</span></button>`).join('');
 const chains=categories.map(key=>`<button type="button" data-qc-cost-category="${esc(key)}" aria-pressed="${key===category}" class="${key===category?'active':''}">${esc(key==='all'?'全部':key)}<span aria-hidden="true">${count(scopes[type],key)}</span></button>`).join('');
 return `<div class="pp-scope-tabs qc-cost-filters"><div class="tabs pp-scope-group qc-cost-type-tabs" role="tablist" aria-label="整改项目类型"><span class="pp-scope-label">整改类型</span>${types}</div>
  <div class="tabs pp-scope-group qc-cost-category-tabs" role="group" aria-label="整改台账类目"><span class="pp-scope-label">类目</span>${chains}</div>
  ${effectTabs}</div>`;
}
function qcCreateCostSection(){
 const section=document.createElement('section');section.id='qc-cost-benefit';section.className='section qc-cost-benefit';section.dataset.moduleSticky='';
 section.innerHTML=`<div class="sectionhead"><div class="titlegroup"><h2>品质经营中心</h2></div>
  <div class="module-header-time qc-cost-time"></div></div><div class="qc-cost-body"></div>`;
 const host=section.querySelector('.qc-cost-body');
 let previewObserver;


 const controls=section.querySelector('.qc-cost-time');
 const options=[['all','全部'],...ppCorrectionTypes.map(key=>[key,key.replace(/整改$/,'')])];
 let type='all';
 const costScope=qcScope('cost-benefit');
 const fullScope=costScope===null||filterCatalog.chains.every(chain=>costScope.includes(chain));
 const categories=[...(costScope?.length===1?[]:['all']),...new Set(qcCorrectionSamples.map(row=>row.category))].filter(key=>key==='all'||qcIncludesChain('cost-benefit',key));
 if(!categories.includes(qcCostState.category))qcCostState.category='all';
 const entry=qcCorrectionEntry(categories);
 let owner=entry?.owner||'',shown=[];
 if(entry){
  section.dataset.qcCostLinked='';
  type=entry.type;
  Object.assign(qcCostState,{mode:entry.mode,date:entry.date,category:entry.category,metric:'',status:'',sort:'investedAt',direction:'asc',page:1});
 }
 function paint(){
  const today=dashboardSyncDate();qcCostState.date||=today;
  if(qcCostState.metric==='planned'&&(owner.trim()||!fullScope||type!=='all'||qcCostState.category!=='all'))qcCostState.metric='';
  const {mode,date,metric,status}=qcCostState,category=costScope?.length===1?categories[0]:qcCostState.category;
  const period=pcPeoplePeriod(mode,date);
  const selection=periodKey(period)+'/'+today;
  if(controls.dataset.selection!==selection){
   controls.innerHTML=periodControls('qc-cost',{period,label:'整改台账',follow:false,modes:['month','quarter','year']}).replaceAll('data-time-','data-qc-cost-');
   controls.dataset.selection=selection;
  }
  const {start,cutoff:end}=bounds(period);
  // 闭环率跳转只初始化筛选条件，与直接进入共用收益台账。
  const filter={owner:owner.trim()};
  const data=qcCorrectionScope(type,category,[start,end],filter);
  const trend=qcCorrectionTrend(type,category,period,filter);
  const plan=qcInitiationPlan(period,type,category,filter);
  const isPlan=metric==='planned',projectView=metric==='started'||metric==='active';
  const detailRows=qcCostDetailRows(data,start,end);
  const items=status?detailRows.filter(row=>row.effect===status):detailRows;
  const showTargets=!filter.owner&&fullScope&&type==='all'&&category==='all'&&!metric&&!status;
  const started=!status&&(!metric||isPlan||projectView)?data.groups.started:null;
  const summary=()=>qcCostSummary(items,period,showTargets,started,plan);
  // 立项、进行中包含尚未产生收益的项目，不能先套用收益筛选。
  const records=projectView?data.groups[metric].map(row=>({...row,product:qcCorrectionSpu(row.spuCode)})):items;
  const page=pcPersonnelPage(records,qcCostState.page,'qc-cost-pager');qcCostState.page=page.current;
  const filterTitle=qcCorrectionStatuses.find(([key])=>key===metric)?.[1];
  const filterScroll=host.querySelector('.qc-cost-filters')?.scrollLeft||0;
  previewObserver?.disconnect();
  shown=page.rows;
  const listTitle=isPlan?'计划立项分解':(filterTitle?filterTitle+'明细':'整改收益明细')+'（'+records.length+'个）';
  host.innerHTML=`${qcCostFilters(type,category,categories,[start,end],options,qcCostEffectTabs(detailRows,status),filter)}<div id="qc-cost-pane-${type}" role="tabpanel" aria-labelledby="qc-cost-tab-${type}">
   ${summary()}
   <div class="qc-cost-charts">${qcCostTrendChart('立项与执行',qcCostSeries.slice(0,3),trend,metric)}${qcCostTrendChart(qcCostClosureTrendTitle,qcCostSeries.slice(3),trend,metric)}</div>
    <div class="qc-cost-list-heading"><h3>${listTitle}</h3>
     ${metric?'<button type="button" class="link" data-qc-cost-clear>清除图例筛选</button>':''}
     ${qcCostListTools(owner)}</div>
    <div id="qc-cost-details" role="tabpanel" aria-labelledby="qc-cost-status-${qcCostState.status||'all'}"><div class="pc-data-scroll" tabindex="0" role="region" aria-label="${listTitle}">${isPlan?qcPlanBreakdown(plan):projectView?qcInitiationRows(page.rows):qcCostProjectTable(page.rows,start,end)}</div>${isPlan?'':page.pager}</div></div>${options.filter(([key])=>key!==type).map(([key])=>`<div id="qc-cost-pane-${key}" role="tabpanel" aria-labelledby="qc-cost-tab-${key}" hidden></div>`).join('')}`;
  if(!isPlan&&!projectView)qcSizeCostTable(host.querySelector('.qc-cost-table'));
  host.querySelector('.qc-cost-filters').scrollLeft=filterScroll;
  host.querySelector('[data-qc-cost-sort="'+qcCostState.sort+'"]')?.closest('th').setAttribute('aria-sort',qcCostState.direction==='asc'?'ascending':'descending');
  previewObserver=gdObserveTaskPreviews(host,[...host.querySelectorAll('.qc-cost-table .gd-task-preview')]);
  pcBindPersonnelPager(host,'qc-cost-pager',next=>{qcCostState.page=next;paint()});
 }
 function update(field,value,selector){
  const tableScroll=field==='sort'?host.querySelector('#qc-cost-details .pc-data-scroll')?.scrollLeft:0;
  if(field==='metric')qcCostState.status='';
  if(field==='status'&&['planned','started','active'].includes(qcCostState.metric))qcCostState.metric='';
  if(field==='type'){
   if(!options.some(([key])=>key===value))return;
   type=value;qcCostState.metric='';
  }else qcCostState[field]=value;
  qcCostState.page=1;
  paint();
  if(tableScroll)host.querySelector('#qc-cost-details .pc-data-scroll').scrollLeft=tableScroll;
  section.querySelector(selector)?.focus({preventScroll:true});
 }
 section.addEventListener('input',event=>{
  if(!event.target.matches('[data-qc-cost-owner]')||event.isComposing)return;
  const {value,selectionStart,selectionEnd}=event.target;
  owner=value;qcCostState.page=1;paint();
  const input=host.querySelector('[data-qc-cost-owner]');
  input.focus({preventScroll:true});
  input.setSelectionRange(selectionStart,selectionEnd);
 });
 section.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.dataset.qcProduct){
   const period=pcPeoplePeriod(qcCostState.mode,qcCostState.date);
   const row=shown.find(item=>item.id===button.dataset.qcProduct);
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
 section.addEventListener('correction-target-change',()=>paint());
 paint();
 return {section,paint};
}
