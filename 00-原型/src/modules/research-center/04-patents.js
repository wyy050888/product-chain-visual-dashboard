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
function rdPatentData(start,cutoff,chains){
 const scope=chains('patents'),apps=chains('applications'),details=chains('patent-details');
 if(!scope.length&&!apps.length&&!details.length)return {};
 // 立项年度与专利事件年度相互独立。按原始项目或 SPU 关联，跨年下证也能追到来源。
 const sources=new Map(sampleProjectSource.map(p=>[p.id,p]));
 const history=rdPatentLedger.flatMap(([id,kind,name,submitted,{grant,use,legal,priorLegal,status:state}={}])=>{
  if(!submitted||submitted>cutoff)return [];
  const spu=typeof id==='string'?upIdentity(id):null;
  const source=spu||sources.get(id);
  if(!source||(spu&&!['自研','创新研发'].includes(spu.developmentType)))return [];
  const granted=grant&&grant<=cutoff?grant:null,applied=use&&use<=cutoff?use:null;
  const filed=submitted>=start,issued=!!granted&&granted>=start;
  const type=spu?spu.developmentType:ppProjectType(source.type)==='创新研发'?'创新研发':'自研';
  // 空白法律状态不从案件状态或授权日期推断，转出也保留历史申报。
  const beforeGrant=grant&&grant>cutoff;
  const status=rdLegalStatus(beforeGrant?priorLegal:legal);
  const caseState=beforeGrant?priorLegal:state||(granted?'下证':legal);
  return [{kind,name,submitted,granted,applied,issued,filed,status,caseState,category:pfCategory(source),product:source.name,type,
   usage:applied?'已应用':'未应用'}];
 });
 const byType=(allowed,compute)=>allowed.length?rdPatentTypes.map((type,kind)=>{
  const subset=history.filter(r=>r.kind===kind&&allowed.includes(r.category));
  return {type,...compute(subset,kind)};
 }):null;
 // 授权目标按年度配置，季度视图也按年初至截止日计算差额。
 const year=start.slice(0,4);
 const layout=byType(scope,(subset,kind)=>{
  const filings=subset.filter(r=>r.filed);
  return {totalFiled:subset.length,totalGranted:subset.filter(r=>r.granted).length,
   filed:filings.length,granted:subset.filter(r=>r.issued).length,
   grantedYtd:subset.filter(r=>r.granted?.startsWith(year)).length,
   target:scope.length===ltCategories.length?rdGrantTargets[year]?.[kind]??null:null,
   stages:rdPatentStates.map(state=>filings.filter(r=>r.status===state).length)};
 });
 // 按申请日确定本期范围，按截止日判断应用状态，授权与否不影响转化统计。
 const conversion=byType(apps,subset=>{
  const filings=subset.filter(r=>r.filed);
  return {filed:filings.length,used:filings.filter(r=>r.applied).length};
 });
 // 明细仍按所选期间发生的申报、授权或应用筛选。
 const rows=details.length?history.filter(r=>details.includes(r.category)&&(r.filed||r.issued||(r.applied&&r.applied>=start)))
  .sort((a,b)=>b.submitted.localeCompare(a.submitted)):null;
 return {layout,conversion,details:rows};
}

function rdPatentDetails(host,rows){
 const kinds=rdPatentTypes.map(type=>type.replace(/专利$/,''));
 const fields=[['kind','专利类型',kinds],['status','法律状态',rdPatentStates],['usage','应用状态',['已应用','未应用']]];
 const options=fields.map(field=>rdScopeGroup(...field)).join('');
 host.innerHTML=`<div class="rd-ip-title"><h3>专利明细</h3></div>
  <div class="kpm-scope-tabs">${options}</div><div class="rd-ip-list"></div>`;
 const tabs=host.querySelector('.kpm-scope-tabs'),list=host.querySelector('.rd-ip-list');
 const selected=new Map();
 const valueOf=(row,key)=>key==='kind'?kinds[row.kind]:row[key];
 const matches=(row,except)=>fields.every(([key])=>key===except||!selected.has(key)||valueOf(row,key)===selected.get(key));
 function refresh(){
  // 同组标签展示可选数量，只叠加另外两组条件。
  for(const [key] of fields){
   const candidates=rows.filter(row=>matches(row,key));
   for(const button of tabs.querySelectorAll('[data-rd-patent-filter="'+key+'"]')){
    const count=button.value==='all'?candidates.length:candidates.filter(row=>valueOf(row,key)===button.value).length;
    button.firstElementChild.textContent=fmt(count);
    button.setAttribute('aria-pressed',String(button.value===(selected.get(key)||'all')));
   }
  }
  paint();
 }
 const headers=['专利名称','申报日期','法律状态','授权日期','关联产品 / 项目','应用状态','应用日期'];
 function paint(page=1){
  const filtered=rows.filter(row=>matches(row));
  const size=listPageSize('rd-patent-list',10);
  const values=filtered.slice((page-1)*size,page*size).map(r=>[
   `<span class="rd-patent-name">${esc(r.name)}</span><span class="tag" data-rd-kind="${kinds[r.kind]}">${kinds[r.kind]}</span>`,
   r.submitted,
   `<span class="rd-legal-status" data-rd-state="${esc(r.status)}"><i class="dot" aria-hidden="true"></i>${esc(r.status)}</span>`,
   r.granted||'—',
   `${esc(r.product)}<span class="rd-project-tail">&nbsp;<span class="nsp-assessment-project-type" data-project-type="${esc(r.type)}">${esc(r.type)}</span></span>`,
   `<span class="${r.applied?'rd-converted':'rd-unapplied'}">${esc(r.usage)}</span>`,
   r.applied||'—'
  ]);
  list.innerHTML=values.length?`<div class="tablewrap">${table(headers,values)}</div>`+listPager(filtered.length,page,size):'<div class="empty">暂无符合条件的专利</div>';
  bindListPager(list,paint,'rd-patent-list');
 }
 tabs.onclick=event=>{
  const button=event.target.closest('[data-rd-patent-filter]');
  if(!button)return;
  const key=button.dataset.rdPatentFilter;
  if(button.value==='all')selected.delete(key);
  else selected.set(key,button.value);
  refresh();
 };
 refresh();
}
