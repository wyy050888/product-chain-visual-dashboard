function rdScopeGroup(key,label,values){
 const category=key==='category';
 const attribute=category?'data-rd-filter':'data-rd-patent-filter';
 const options=category&&values.length===1?values:['all',...values];
 return `<div class="kpm-scope-group" role="group" aria-label="${label}"><span class="kpm-scope-label">${label}</span>
  ${options.map(value=>`<button type="button" ${attribute}="${key}" value="${esc(value)}">${value==='all'?'全部':esc(value)}<span></span></button>`).join('')}</div>`;
}
function rdPercent(n,total){return qcMetricPercent(qcMetricRatio(n,total))}
function rdInnovationCards({starts,proposals,layout,conversion},period){
 const fact=(label,value)=>`<div><span class="lt-card-label">${label}</span><b>${value}</b></div>`;
 const card=(key,label,main,foot,columns='')=>`<div class="lifecard rd-ip-card" data-rd-card="${key}">
  <h4>${label}</h4>${columns}<div class="lt-card-completion rd-ip-main">${main}</div>
  ${foot?`<div class="lt-card-counts rd-ip-foot">${foot}</div>`:''}</div>`;
 const group=(key,label,items,help='')=>items.length?`<div class="rd-ip-group rd-ip-${key}" style="--size:${items.length}">
  <div class="rd-ip-caption"><h3 class="rd-ip-head">${label}${help}</h3></div>
  <div class="rd-ip-strip" data-metric-help-disabled>${items.join('')}</div></div>`:'';
 const goal=(label,actual,target,gap='差额')=>fact(label,target==null?'—':fmt(target))+fact(gap,ltDeviation(actual,target));
 const projects=starts.map(({key,type,actual,target})=>card(key,type+'立项',
  `<strong${ltActualTone(actual,target)}>${fmt(actual)}</strong><span class="lt-card-unit">个</span>`,goal('目标',actual,target)));
 if(proposals){
  const {adopted,total,breakdown}=proposals;
  projects.push(card('proposals','创新提案采纳率',`<strong>${rdPercent(adopted,total)}</strong>`,
   breakdown.length?fact('已采纳',fmt(adopted))+fact('提案数',fmt(total)):''));
 }
 const added=periodShortText(period)+'新增',gap=period.mode==='quarter'?'年度差额':'差额';
 const periods=`<span class="lt-card-label">累计</span><span class="lt-card-label">${added}</span>`;
 const patentValue=(label,total,current,annualTarget)=>`<span class="lt-card-fact"><span class="lt-card-label">${label}</span><b>${fmt(total)}</b><strong${ltActualTone(current,annualTarget)}>${fmt(current)}</strong></span>`;
 const patents=(layout||[]).map(({type,totalFiled,totalGranted,filed,granted,grantedYtd,target},kind)=>{
  const foot=goal('年度授权目标',grantedYtd,target,gap);
  return card('patent-'+kind,type,patentValue('申报',totalFiled,filed)+patentValue('授权',totalGranted,granted,period.mode==='year'?target:null),foot,periods);
 });
 const heading=starts.length?'项目立项':'创新提案';
 const rule={summary:'申报按申请日统计，授权按授权日统计。',items:[
  ['累计','截至所选期间结束日的历年合计，含本期新增。累计授权包含已终止的专利。'],
  [added,'统计所选期间的申报和授权。此前申报、本期授权的专利只计入本期新增授权。'],
  [gap,'年初至统计截止日的授权数减去年度授权目标。']
 ]};
 const summary=group('projects',heading,projects)+group('layout','专利布局',patents,qcRuleHelpButton('查看专利布局口径',rule));
 return (summary?`<div class="rd-ip-cards">${summary}</div>`:'')+rdPatentPanels(layout,conversion);
}

function rdPatentPanels(layout,conversion){
 const panel=(key,title,help,headers,body,footer)=>`<section class="kpm-structure-targets rd-ip-${key}">
  <h4 class="rd-ip-head">${title}${help}</h4>
  <div class="rd-ip-matrix"><table aria-label="${title}"><thead><tr><th scope="col">专利类型</th>
  ${headers.map(label=>`<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody><tfoot>${footer}</tfoot></table></div></section>`;
 const row=(type,values)=>`<tr><th scope="row">${type}</th>${values.map(value=>`<td>${value}</td>`).join('')}</tr>`;
 const total=(rows,get)=>rows.reduce((sum,item)=>sum+get(item),0);
 const panels=[];
 if(layout){
  const headings=rdPatentStates.map(state=>{
   return state.length>4?`<span class="rd-ip-long-state">${state}</span>`:state;
  });
  const stateCount=(count,index)=>count
   ?`<span class="rd-ip-state" data-rd-state="${rdPatentStates[index]}">${count}</span>`
   :'<span class="rd-ip-zero">0</span>';
  const help=` <button type="button" class="metric-help" aria-label="查看专利法律状态分布口径" data-preserve-terms data-rd-legal-help data-metric-rule="按申请日统计所选期间内申报的专利，未填写申请日的记录不计入本期申报数。"></button>`;
  const progressRow=({type,filed,stages})=>row(type,[`<strong>${filed}</strong>`,...stages.map(stateCount)]);
  panels.push(panel('progress','专利法律状态分布',help,['申报数',...headings],layout.map(progressRow),
   progressRow({type:'本期合计',filed:total(layout,r=>r.filed),stages:headings.map((_,i)=>total(layout,r=>r.stages[i]))})));
 }
 if(conversion){
  const help=qcRuleHelpButton('查看专利转化应用口径',{
   summary:'按申请日统计所选年度或季度内申报的专利，无论是否授权，每件只计一次。',
   items:[
    ['已应用','本期申报且应用日期在统计截止日当天或之前的专利。'],
    ['未应用','本期申报，应用日期为空或晚于统计截止日的专利。'],
    ['转化率','已应用数 ÷ 申报数 × 100%。申报数为 0 时显示「—」。'],
    ['本期合计','三类专利的已应用总数 ÷ 申报总数 × 100%。']
   ]
  },'','专利转化应用口径');
  const conversionRow=({type,filed,used})=>row(type,[filed,used,filed-used,
   `<span class="nsp-distribution-rate${filed?'':' missing'}">${rdPercent(used,filed)}</span>`]);
  panels.push(panel('conversion','专利转化应用',help,
   ['申报数','已应用','未应用','转化率'],conversion.map(conversionRow),
   conversionRow({type:'本期合计',filed:total(conversion,r=>r.filed),used:total(conversion,r=>r.used)})));
 }
 return panels.length?`<div class="nsp-charts rd-ip-pair">${panels.join('')}</div>`:'';
}
function rdInnovationSection(){
 const section=document.createElement('section'),year=+dashboardSyncDate().slice(0,4);
 section.className='section rd-innovation';section.id='rd-innovation';
 const categories=ltCategories.filter(c=>rdInnovationKeys.some(key=>qcIncludesChain(key,c)));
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
  groups=rdInitiationGroups(period);
  const {start,cutoff}=bounds(period);
  const controls=periodControls('rd-innovation',{period,label:'创新研发',modes:['quarter','year'],follow:false})
   .replaceAll('data-time-','data-rd-innovation-');
  time.innerHTML=`${controls}<span class="period-range">${start} — ${cutoff}</span>`;
  for(const button of section.querySelectorAll('[data-rd-filter]')){
   const count=rdInnovationCategoryCount(groups,button.value);
   button.firstElementChild.textContent=count===null?'':fmt(count);
  }
  render();
 }
 function render(){
  for(const button of section.querySelectorAll('[data-rd-filter]'))button.setAttribute('aria-pressed',String(category===button.value));
  const data=rdInnovationData(period,category,groups);
  const cards=rdInnovationCards(data,period);
  host.innerHTML=cards+(data.details?'<div class="rd-ip-details"></div>':'')||'<div class="empty">授权范围内暂无数据</div>';
  const detail=host.querySelector('.rd-ip-details');
  if(detail)rdPatentDetails(detail,data.details);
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
 renderPeriod();
 return section;
}
