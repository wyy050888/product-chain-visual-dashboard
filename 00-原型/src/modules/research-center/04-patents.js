function rdLegalStatus(value){
 const status=String(value??'').trim();
 return !status||/^[-—–]+$/.test(status)?'其他':status;
}
// 分布表、口径说明和明细筛选共用台账的法律状态及顺序。
const rdPatentStateNotes={
 受理:'专利局已正式接收申请，进入审查流程。',
 初审公告:'发明专利申请已通过初步审查，进入公布阶段，尚未授权。',
 一审:'专利局已发出第一次审查意见，通常需要申请人答复或修改。',
 办登:'申请已通过审查，进入登记缴费阶段，等待授权公告。',
 专利权维持:'专利已获授权并下证，目前仍在有效保护期内。',
 驳回:'专利申请未通过审查，未获授权。',
 专利权终止:'已授权的专利因保护期届满等原因不再有效。',
 本国优先权视撤:'因新申请主张原申请的本国优先权，原申请依法视为撤回。',
 其他:'法律状态为空或填「-」，可能尚未进入专利申请流程，或已转出、不再维护。'
};
const rdPatentStates=Object.keys(rdPatentStateNotes);
function rdRenderPatentStatusHelp(host,summary){
 const body=metricRuleCard(host,'专利法律状态说明');
 metricRuleNode(body,'p',summary);
 metricRuleTable(body,['法律状态','含义'],Object.entries(rdPatentStateNotes),'rd-state-notes');
}
function rdPatentData(start,cutoff,scope){
 // 立项年度与专利事件年度相互独立。按原始项目或 SPU 关联，跨年下证也能追到来源。
 const sources=new Map(sampleProjectSource.map(p=>[p.id,p]));
 const history=rdPatentLedger.flatMap(([id,kind,name,submitted,{grant,use,firstSale,legal,priorLegal,status:state}={}])=>{
  if(!submitted||submitted>cutoff)return [];
  const spu=typeof id==='string'?upIdentity(id):null;
  const source=spu||sources.get(id);
  if(!source||(spu&&!['自研','创新研发'].includes(spu.developmentType)))return [];
  const granted=grant&&grant<=cutoff?grant:null,applied=use&&use<=cutoff?use:null;
  const sale=applied&&firstSale>=applied&&firstSale<=cutoff?firstSale:null;
  const filed=submitted>=start,issued=!!granted&&granted>=start;
  const type=spu?spu.developmentType:ppProjectType(source.type)==='创新研发'?'创新研发':'自研';
  // 空白法律状态不从案件状态或授权日期推断，转出也保留历史申报。
  const beforeGrant=grant&&grant>cutoff;
  const status=rdLegalStatus(beforeGrant?priorLegal:legal);
  const caseState=beforeGrant?priorLegal:state||(granted?'下证':legal);
  return [{kind,name,submitted,granted,applied,issued,filed,status,caseState,category:pfCategory(source),product:source.name,type,
   sale,firstInPeriod:!!sale&&sale>=start,usage:sale?'已转化':'未转化'}];
 });
 const byType=compute=>rdPatentTypes.map((type,kind)=>{
  const subset=history.filter(r=>r.kind===kind&&scope.includes(r.category));
  return {type,...compute(subset,kind)};
 });
 // 申报目标沿用原配置键，季度视图也按年初至截止日计算差额。
 const year=start.slice(0,4);
 const filingTargets=performancePlan('grants',year);
 const layout=byType((subset,kind)=>{
  const filings=subset.filter(r=>r.filed);
  // 申报批次的下证数按期末授权日期判断，和期间新增授权数分开统计。
  return {totalFiled:subset.length,totalGranted:subset.filter(r=>r.granted).length,
   grantedFilings:filings.filter(r=>r.granted).length,
   filed:filings.length,granted:subset.filter(r=>r.issued).length,
   filedYtd:subset.filter(r=>r.submitted.startsWith(year)).length,
   target:scope.length===ltCategories.length?filingTargets[kind].annual:null,op:filingTargets[kind].op,
   stages:rdPatentStates.map(state=>filings.filter(r=>r.status===state).length),
   allStages:rdPatentStates.map(state=>subset.filter(r=>r.status===state).length)};
 });
 // 所选期间的首次销售是累计转化的子集，不按申报年份截断明细。
 const conversion=byType(subset=>({
  filed:subset.length,sold:subset.filter(r=>r.sale).length,firstSales:subset.filter(r=>r.firstInPeriod).length
 }));
 const details=history.filter(r=>scope.includes(r.category));
 return {layout,conversion,details,drill:scope};
}

function rdPatentStatusOptions(){
 const primary=['受理','专利权维持','驳回'];
 const more=rdPatentStates.filter(name=>!primary.includes(name));
 const trigger='<button type="button" class="gd-ledger-other" popovertarget="rd-law-more" aria-haspopup="dialog" aria-expanded="false" aria-controls="rd-law-more">其他<span></span><i class="gd-ledger-other-arrow" aria-hidden="true"></i></button>';
 const menu=`<div id="rd-law-more" class="gd-ledger-other-menu" popover="auto" role="dialog" aria-label="其他法律状态">
  <div class="gd-filter-options">${more.map(name=>`<button type="button" class="gd-filter-option" data-rd-patent-filter="status" value="${name}">${name}<span class="gd-filter-count"></span></button>`).join('')}</div></div>`;
 return {primary,more,trigger,menu};
}

function rdBindPatentMenu(trigger,menu){
 const position=()=>pcWeeklyPlaceMenu(menu,trigger,'start');
 let events;
 menu.addEventListener('toggle',()=>{
  const open=menu.matches(':popover-open');
  trigger.setAttribute('aria-expanded',String(open));
  events?.abort();
  if(!open)return;
  position();
  events=new AbortController();
  window.addEventListener('resize',position,{signal:events.signal});
  document.addEventListener('scroll',event=>{
   if(!menu.contains(event.target))menu.hidePopover();
  },{capture:true,signal:events.signal});
 });
 menu.addEventListener('keydown',event=>{
  if(!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
  event.preventDefault();
  const items=[...menu.querySelectorAll('button')],index=items.indexOf(event.target);
  const step=event.key==='ArrowDown'?1:-1;
  const next=event.key==='Home'?0:event.key==='End'?items.length-1:(index+step+items.length)%items.length;
  items[next].focus({preventScroll:true});
 });
}

function rdPatentDetails(host,rows,period,drill){
 const kinds=rdPatentTypes.map(type=>type.replace(/专利$/,''));
 const status=rdPatentStatusOptions();
 const fields=[['kind','专利类型',kinds],['status','法律状态',status.primary,status.trigger],['usage','转化状态',['已转化','未转化']]];
 const options=fields.map(field=>rdScopeGroup(...field)).join('');
 const help=qcRuleHelpButton('查看专利明细口径',{summary:'转化销售日期 = 关联产品应用专利后的首次有效销售日。',items:[
  ['统计范围','截至所选期末已申报的专利']
 ]});
 host.innerHTML=`<div class="rd-ip-title"><h3>专利明细${help}</h3><span class="rd-ip-range" aria-live="polite"></span></div>
  <div class="kpm-scope-tabs">${options}
   <div class="rd-ip-actions"><label class="ui-search-field"><input type="search" placeholder="搜索专利名称 / 关联产品 / 项目" aria-label="搜索专利名称、关联产品或项目"></label>
   <button type="button" class="link" data-rd-reset>重置</button></div>
  </div>${status.menu}<div class="rd-ip-list"></div>`;
 const menu=host.querySelector('#rd-law-more'),trigger=host.querySelector('[popovertarget="rd-law-more"]');
 rdBindPatentMenu(trigger,menu);
 const list=host.querySelector('.rd-ip-list'),selected=new Map();
 const search=host.querySelector('input[type=search]');
 const label=periodShortText(period),range=host.querySelector('.rd-ip-range');
 const labels={filed:label+'申报',granted:'累计授权',issued:label+'授权'};
 let results=rows,allowed=null,scope='';
 const valueOf=(row,key)=>key==='kind'?kinds[row.kind]:row[key];
 const matches=(row,except)=>fields.every(([key])=>key===except||!selected.has(key)||valueOf(row,key)===selected.get(key));
 function refresh(){
  // 明细和各组计数共用搜索结果，组内计数不叠加自身的选中项。
  const query=search.value.trim().toLowerCase();
  range.textContent=labels[scope]||'';
  results=rows.filter(row=>(!allowed||allowed.includes(row.category))&&(!scope||row[scope])&&
   (!query||[row.name,row.product].some(value=>value.toLowerCase().includes(query))));
  for(const [key] of fields){
   const candidates=results.filter(row=>matches(row,key));
   for(const button of host.querySelectorAll('[data-rd-patent-filter="'+key+'"]')){
    const count=button.value==='all'?candidates.length:candidates.filter(row=>valueOf(row,key)===button.value).length;
    button.firstElementChild.textContent=fmt(count);
    const active=button.value===(selected.get(key)||'all');
    button.setAttribute('aria-pressed',String(active));
    button.classList.toggle('active',active);
   }
   if(key==='status'){
    const current=selected.get(key),active=status.more.includes(current);
    trigger.firstChild.textContent=active?current:'其他';
    trigger.firstElementChild.textContent=fmt(candidates.filter(r=>active?r.status===current:status.more.includes(r.status)).length);
    trigger.setAttribute('aria-pressed',String(active));
   }
  }
  paint();
 }
 const defaultSort={key:'submitted',direction:'desc'},sort={...defaultSort};
 const dateHeader=(key,label)=>rpSortHeader(key,label,sort,undefined,{key});
 function paint(page=1){
  const headers=['专利名称',dateHeader('submitted','申报日期'),'法律状态',dateHeader('granted','授权日期'),
   '关联产品 / 项目',dateHeader('applied','应用日期'),'转化状态',dateHeader('sale','转化销售日期')];
  const filtered=rpSortRows(results.filter(row=>matches(row)),sort,(row,key)=>Date.parse(row[key]));
  const size=listPageSize('rd-patent-list',10);
  const values=filtered.slice((page-1)*size,page*size).map(r=>[
   `<span class="rd-patent-name">${esc(r.name)}</span><span class="tag" data-rd-kind="${kinds[r.kind]}">${kinds[r.kind]}</span>`,
   r.submitted,
   `<span class="rd-legal-status" data-rd-state="${esc(r.status)}"><i class="dot" aria-hidden="true"></i>${esc(r.status)}</span>`,
   r.granted||'<span class="rd-ip-empty-date">暂未授权</span>',
   `${esc(r.product)}<span class="rd-project-tail">&nbsp;<span class="nsp-assessment-project-type" data-project-type="${esc(r.type)}">${esc(r.type)}</span></span>`,
   r.applied||'<span class="rd-ip-empty-date">暂未应用</span>',
   `<span class="${r.sale?'rd-converted':'rd-unapplied'}">${esc(r.usage)}</span>`,
   r.sale?`<span class="rd-sale-date">${r.sale}</span>`:'—'
  ]);
  list.innerHTML=values.length?`<div class="tablewrap">${table(headers,values)}</div>`+listPager(filtered.length,page,size):'<div class="empty">暂无符合条件的专利</div>';
  rpApplySortAria(list,sort);
  bindListPager(list,paint,'rd-patent-list');
 }
 function selectMetric(button){
  if(!button)Object.assign(sort,defaultSort);
  selected.clear();
  search.value='';
  if(menu.matches(':popover-open'))menu.hidePopover();
  allowed=null;
  scope='';
  if(button){
   const {kind,field,status}=button.dataset;
   allowed=drill;
   scope=field;
   if(kind!=='all')selected.set('kind',kinds[kind]);
   if(status)selected.set('status',status);
  }
  refresh();
  if(button)host.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 search.addEventListener('input',refresh);
 host.onclick=event=>{
  if(event.target.closest('[data-rd-reset]'))return selectMetric();
  const keyToSort=event.target.closest('[data-rp-sort]')?.dataset.rpSort;
  if(keyToSort){
   const scrollLeft=list.querySelector('.tablewrap').scrollLeft;
   rpSortCycle(sort,keyToSort,{key:keyToSort});
   paint();
   list.querySelector('.tablewrap').scrollLeft=scrollLeft;
   list.querySelector('[data-rp-sort="'+keyToSort+'"]').focus({preventScroll:true});
   return;
  }
  const button=event.target.closest('[data-rd-patent-filter]');
  if(!button)return;
  const key=button.dataset.rdPatentFilter;
  if(button.value==='all')selected.delete(key);
  else selected.set(key,button.value);
  if(menu.contains(button)){menu.hidePopover();trigger.focus({preventScroll:true})}
  refresh();
 };
 refresh();
 return selectMetric;
}
