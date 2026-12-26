function rdScopeGroup(key,label,values,extra=''){
 const category=key==='category';
 const attribute=category?'data-rd-filter':'data-rd-patent-filter';
 const options=category&&values.length===1?values:['all',...values];
 return `<div class="kpm-scope-group" role="group" aria-label="${label}"><span class="kpm-scope-label">${label}</span>
  ${options.map(value=>`<button type="button" ${attribute}="${key}" value="${esc(value)}">${value==='all'?'全部':esc(value)}<span></span></button>`).join('')}${extra}</div>`;
}
function rdPercent(n,total){return qcMetricPercent(qcMetricRatio(n,total))}
function rdPatentLink(drill,kind,label,value,field='',status=''){
 if(!drill)return value;
 const type=rdPatentTypes[kind]||'合计';
 return `<button type="button" data-rd-drill="layout" data-kind="${kind}" data-field="${field}" data-status="${status}" aria-label="查看${type}${label}明细">${value}</button>`;
}
function rdInnovationCards({starts,proposals,layout,drill},period){
 const fact=(label,value)=>`<div><span class="lt-card-label">${label}</span><b>${value}</b></div>`;
 const card=(key,label,main,foot,columns='')=>`<div class="lifecard rd-ip-card" data-rd-card="${key}">
  <h4>${label}</h4>${columns}<div class="lt-card-completion rd-ip-main">${main}</div>
  ${foot?`<div class="lt-card-counts rd-ip-foot">${foot}</div>`:''}</div>`;
 const group=(key,label,items,help='')=>items.length?`<div class="rd-ip-group rd-ip-${key}" style="--size:${items.length}">
  <div class="rd-ip-caption"><h3 class="rd-ip-head">${label}${help}</h3></div>
  <div class="rd-ip-strip" data-metric-help-disabled>${items.join('')}</div></div>`:'';
 const goal=(label,actual,target,gap,op)=>fact(label,target==null?'—':goalPrefix(op)+fmt(target))+fact(gap,ltDeviation(actual,target,op));
 const projects=[];
 if(proposals){
  const {adopted,total}=proposals;
  projects.push(card('proposals','创新提案采纳率',`<strong>${rdPercent(adopted,total)}</strong>`,
   fact('已采纳',fmt(adopted))+fact('提案数',fmt(total))));
 }
 for(const {key,type,actual,applied,target} of [...starts].reverse()){
  const self=key==='self-starts';
  const main=`<strong${ltActualTone(actual,self?null:target)}>${fmt(actual)}</strong><span class="lt-card-unit">个</span>`;
  const usage=self?`<span class="rd-ip-applied">其中应用创新研发 <b${ltActualTone(applied,target)}>${fmt(applied)}</b> 个</span>`:'';
  const footer=target==null?'<span class="lt-card-label">未设类目目标</span>':
   fact(self?'应用目标':'立项目标','≥ '+target+' 个')+fact('差额',ltDeviation(applied??actual,target));
  projects.push(card(key,type+'立项',main+usage,footer));
 }
 const added=periodShortText(period)+'新增',gap=period.mode==='quarter'?'年度差额':'差额';
 const periods=`<span class="lt-card-label">累计</span><span class="lt-card-label">${added}</span>`;
 const patents=(layout||[]).map(({type,totalFiled,totalGranted,filed,granted,filedYtd,target,op},kind)=>{
  const foot=goal('年度申报目标',filedYtd,target,gap,op);
  const patentValue=(label,total,current,annualTarget)=>{
   const link=(prefix,n,field)=>rdPatentLink(drill,kind,prefix+label,fmt(n),field);
   return `<span class="lt-card-fact"><span class="lt-card-label">${label}</span><b>${link('累计',total,label==='申报'?'':'granted')}</b><strong${ltActualTone(current,annualTarget,op)}>${link(added,current,label==='申报'?'filed':'issued')}</strong></span>`;
  };
  return card('patent-'+kind,type,patentValue('申报',totalFiled,filed,period.mode==='year'?target:null)+patentValue('授权',totalGranted,granted),foot,periods);
 });
 const heading=starts.length?'研发立项':'创新提案';
 const projectHelp=qcRuleHelpButton('查看'+heading+'口径',{summary:'按立项日期统计。',items:[
  ['采纳率','已采纳创新提案数 ÷ 创新提案总数 × 100%'],
  ['应用数','自研立项中勾选「应用创新研发」的项目数'],
  ['数量核对','应用数应等于同期创新研发立项数'],
  ['共同目标','应用目标与立项目标共用产品规划中所选链群的创新研发立项目标。']
 ]});
 const rule={summary:'申报按申请日，授权按授权日。',items:[
  ['累计','截至所选期末，含以前年度'],
  [added,'仅统计所选期间内的申报或授权'],
  [gap,'年内累计申报数 − 年度申报目标']
 ]};
 const summary=group('projects',heading,projects,projectHelp)+group('layout','专利布局',patents,qcRuleHelpButton('查看专利布局口径',rule));
 return summary?`<div class="rd-ip-cards">${summary}</div>`:'';
}

function rdPatentPanels({layout,conversion,drill},period,scope){
 const label=periodShortText(period),cumulative=scope==='cumulative';
 const panel=(key,title,help,headers,body,footer,extra='')=>`<section class="kpm-structure-targets rd-ip-${key}">
  <div class="rd-ip-toolbar"><h4 class="rd-ip-head">${title}${help}</h4>${extra}</div>
  <div class="rd-ip-matrix"><table aria-label="${title}"><thead><tr><th scope="col">专利类型</th>
  ${headers.map(text=>`<th scope="col">${text}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody><tfoot>${footer}</tfoot></table></div></section>`;
 const row=(type,values)=>`<tr><th scope="row">${type}</th>${values.map(value=>`<td>${value}</td>`).join('')}</tr>`;
 const total=(rows,get)=>rows.reduce((sum,item)=>sum+get(item),0);
 const rate=(count,base)=>`<span class="nsp-distribution-rate${base?'':' missing'}">${rdPercent(count,base)}</span>`;
 const panels=[];
 if(layout){
  const headings=rdPatentStates.map(state=>state.length>4?`<span class="rd-ip-long-state">${state}</span>`:state);
  const stateCount=(count,index)=>count
   ?`<span class="rd-ip-state" data-rd-state="${rdPatentStates[index]}">${count}</span>`
   :'<span class="rd-ip-zero">0</span>';
  const help=' <button type="button" class="metric-help" aria-label="查看专利法律状态分布口径" data-preserve-terms data-rd-legal-help data-metric-rule="按申请日统计，未填写申请日的专利不计入。每项专利只取一种期末状态。"></button>';
  const filingScope=cumulative?'累计':label;
  const rateHelp=qcRuleHelpButton('查看下证率计算公式',`下证率 = ${filingScope}申报中已下证的件数 ÷ ${filingScope}申报数 × 100%`);
  const switcher=`<div class="period-segment" role="group" aria-label="专利法律状态分布申报范围">
   ${['累计',label].map((text,i)=>`<button type="button" data-rd-scope="progress" value="${i?'period':'cumulative'}" aria-pressed="${i?!cumulative:cumulative}">${text}</button>`).join('')}
  </div>`;
  const values=layout.map(r=>cumulative?{type:r.type,filed:r.totalFiled,grantedFilings:r.totalGranted,stages:r.allStages}:r);
  const rateIndex=rdPatentStates.indexOf('驳回')+1;
  const withRate=(cells,value)=>[...cells.slice(0,rateIndex),value,...cells.slice(rateIndex)];
  const progressRow=({type,filed,grantedFilings,stages},kind='all')=>{
   const link=(value,status='')=>rdPatentLink(drill,kind,filingScope+'申报'+status,value,cumulative?'':'filed',status);
   const counts=stages.map((n,i)=>link(stateCount(n,i),rdPatentStates[i]));
   return row(type,[`<strong>${link(filed)}</strong>`,...withRate(counts,rate(grantedFilings,filed))]);
  };
  panels.push(panel('progress','专利法律状态分布',help,['申报数',...withRate(headings,'下证率'+rateHelp)],values.map(progressRow),
   progressRow({type:cumulative?'累计申报':label+'合计',filed:total(values,r=>r.filed),grantedFilings:total(values,r=>r.grantedFilings),
    stages:headings.map((_,i)=>total(values,r=>r.stages[i]))}),switcher));
 }
 if(conversion){
  const salesLabel=label+'转化';
  const help=qcRuleHelpButton('查看专利销售转化口径',{summary:'除「'+salesLabel+'」外，均累计至所选期末。',items:[
   ['累计转化','关联产品应用专利后已有有效销售'],
   [salesLabel,'首次有效销售日在'+label+'，含往期申报'],
   ['未转化','累计申报 − 累计转化'],
   ['转化率','累计转化 ÷ 累计申报 × 100%']
  ]});
  const conversionRow=({type,filed,sold,firstSales})=>row(type,[filed,sold,firstSales,filed-sold,rate(sold,filed)]);
  panels.push(panel('conversion','专利销售转化',help,['累计申报','累计转化',salesLabel,'未转化','转化率'],conversion.map(conversionRow),
   conversionRow({type:'合计',filed:total(conversion,r=>r.filed),sold:total(conversion,r=>r.sold),firstSales:total(conversion,r=>r.firstSales)})));
 }
 return panels.length?`<div class="nsp-charts rd-ip-pair">${panels.join('')}</div>`:'';
}
function rdInnovationSection(){
 const section=document.createElement('section'),year=+dashboardSyncDate().slice(0,4);
 section.className='section rd-innovation';section.id='rd-innovation';
 const categories=ltCategories.filter(c=>qcIncludesChain('innovation',c));
 const period={year,mode:'year',value:1};
 let groups;
 let category=categories.length===1?categories[0]:'all';
 section.innerHTML=`<div class="sectionhead"><div class="titlegroup"><h2>创新研发</h2></div>
  <div class="module-header-time"></div></div>
  <div class="kpm-scope-tabs">${categories.length?rdScopeGroup('category','类目',categories):''}</div>
  <div class="rd-ip-body"></div>`;
 const host=section.querySelector('.rd-ip-body'),time=section.querySelector('.module-header-time');
 function renderPeriod(){
  normalizePeriod(period);
  groups=rdInitiationGroups(period,categories);
  const {start,cutoff}=bounds(period);
  const controls=periodControls('rd-innovation',{period,label:'创新研发',modes:['quarter','year'],follow:false})
   .replaceAll('data-time-','data-rd-innovation-');
  time.innerHTML=`${controls}<span class="period-range">${start} — ${cutoff}</span>`;
  for(const button of section.querySelectorAll('[data-rd-filter]')){
   const count=rdInnovationCategoryCount(groups,button.value);
   button.firstElementChild.textContent=fmt(count);
  }
  render();
 }
 function render(){
  for(const button of section.querySelectorAll('[data-rd-filter]'))button.setAttribute('aria-pressed',String(category===button.value));
  const scope=category==='all'?categories:categories.filter(c=>c===category);
  const data=rdInnovationData(period,scope,groups);
  host.innerHTML=rdInnovationCards(data,period)+rdPatentPanels(data,period,'cumulative')+
   (data.details?'<div class="rd-ip-details"></div>':'')||'<div class="empty">授权范围内暂无数据</div>';
  const detail=host.querySelector('.rd-ip-details');
  const selectMetric=detail&&rdPatentDetails(detail,data.details,period,data.drill);
  host.onclick=event=>{
   const metric=event.target.closest('[data-rd-drill]');
   if(metric)return selectMetric?.(metric);
   const button=event.target.closest('[data-rd-scope]');
   if(!button||button.getAttribute('aria-pressed')==='true')return;
   host.querySelector('.rd-ip-pair').outerHTML=rdPatentPanels(data,period,button.value);
   host.querySelector('[data-rd-scope][aria-pressed=true]').focus({preventScroll:true});
  };
 }
 time.onclick=event=>{
  const mode=event.target.closest('[data-rd-innovation-mode]')?.dataset.rdInnovationMode;
  if(!mode||mode===period.mode)return;
  period.mode=mode;
  period.value=dashboardPeriodLimit(period);
  renderPeriod();
 };
 time.onchange=event=>{
  const field=event.target;
  if(!field.matches('[data-rd-innovation-year],[data-rd-innovation-value]'))return;
  period[field.hasAttribute('data-rd-innovation-year')?'year':'value']=Number(field.value);
  renderPeriod();
 };
 section.querySelector('.kpm-scope-tabs').onclick=event=>{
  const button=event.target.closest('[data-rd-filter]');
  if(!button)return;
  category=button.value;
  render();
 };
 qualityEntryView.refreshPatentTargets=render;
 renderPeriod();
 return section;
}
