const pcRiskLabels={delayed:'上品延期榜',unsold:'已提货未销售',materials:'上市资料预警',initiation:'立项规划预警'};
const pcRiskDate=value=>value?String(value).slice(2,10).replaceAll('-','/'):'—';
const pcRiskText=value=>esc(value||'—');
const pcRiskFilterBoards={launch:['delayed','unsold','materials'],initiation:['initiation']};
const pcRiskOtherBrand='其他品牌';
const pcRiskSelections={launch:{projectType:[],category:[]},initiation:{projectType:[],category:[],brand:[]}};
const pcRiskScopes=[
 ['projectType','项目类型',[...pcProjectRiskTypes.keys()]],
 ['category','链群',pfCategories],
 ['brand','品牌',[...filterCatalog.dashboardBrands,pcRiskOtherBrand]]
];
function pcRiskGroupScopes(group){
 return pcRiskScopes.filter(([key])=>Object.hasOwn(pcRiskSelections[group],key)&&(key!=='category'||pcChain()===null));
}
function pcRiskFieldValues(value){
 return ppValues(value).flatMap(item=>String(item).split(/[\/、,，;；\n]+/)).map(item=>item.trim()).filter(Boolean);
}
function pcRiskScopeMatches(row,key,selected){
 if(!selected.length)return true;
 if(['channel','salesChannel'].includes(key))return pcRiskFieldValues(row[key]).some(value=>selected.includes(value));
 if(key!=='brand')return pfIncludes(selected,row[key]);
 return pcRiskFieldValues(row.brand).some(brand=>{
  if(/^(?:[-—–]+|未填写|待补充)$/.test(brand))return false;
  return selected.includes(filterCatalog.dashboardBrands.includes(brand)?brand:pcRiskOtherBrand);
 });
}
function pcRiskMatches(row,selection,except){
 return Object.entries(selection).every(([key,selected])=>
  key===except||key==='category'&&pcChain()!==null||pcRiskScopeMatches(row,key,selected));
}
function pcRiskBoardData(key){
 const data=pcCurrentRiskData[key],selection=pcRiskSelections[key==='initiation'?'initiation':'launch'];
 return {...data,rows:data.rows.filter(row=>pcRiskMatches(row,selection))};
}
function pcRiskScopeGroups(group){
 const rows=pcRiskFilterBoards[group].flatMap(key=>pcCurrentRiskData[key].rows),selection=pcRiskSelections[group];
 return pcRiskGroupScopes(group).map(([key,label,values])=>{
  const candidates=rows.filter(row=>pcRiskMatches(row,selection,key));
  const options=[{value:'all',label:'全部'},...values.map(value=>({value,label:value}))];
  const tags=options.map(option=>{
   const count=option.value==='all'?candidates.length:candidates.filter(row=>pcRiskScopeMatches(row,key,[option.value])).length;
   return rpSeasonTagMarkup(option,count,pfOptionSelected(selection[key],option.value),'data-pc-risk-option');
  }).join('');
  const ariaLabel=key==='category'?'项目链群筛选':label+'筛选';
  return `<div class="rp-season-tags" data-pc-risk-scope="${key}" role="group" aria-label="${ariaLabel}">${tags}</div>`;
 }).join('');
}
function pcRiskFilterBar(group,label){
 return `<div class="pc-risk-filters" data-pc-risk-filter="${group}" role="group" aria-label="${label}筛选">${pcRiskScopeGroups(group)}</div>`;
}
function pcRiskTaskField(label,value){
 return {label,markup:value?`<button type="button" class="pc-risk-blockers" data-metric-text-label="${label}">${esc(value)}</button>`:'—'};
}
function pcRiskInitiationNote(row){
 if(row.daysToTarget>0)return `距目标立项还有 ${row.daysToTarget} 天`;
 if(row.daysToTarget===0)return '今日到期';
 return row.daysToTarget<0?`延期 ${-row.daysToTarget}天`:'';
}
function pcRiskFields(key,row={},drawer=false){
 const field=(label,value,note='',tone='')=>({label,value,note,tone});
 const manager=drawer?[field('产品经理',row.manager)]:[];
 const price=field('售价',row.prices?.join('/')||'—');
 if(key==='unsold')return [
  {label:'已提货',markup:Number.isFinite(row.pickupDays)?`<span class="pc-risk-pickup-days">${row.pickupDays}天</span>`:'—'},
  field('我司可售库存',row.stock===undefined?'':fmt(row.stock)+' 件'),
  {label:nspUnsoldProductionDateLabel,value:pcRiskDate(row.actualProductionDate),help:nspUnsoldProjectHelp(nspUnsoldProductionDateLabel)},
  price,...manager,
  ...(drawer?[field('首批请购单号',row.requisitionNo),{
   label:'首批单状态',markup:row.firstRequisitionStatus?nspRequisitionStatusTag(row.firstRequisitionStatus):'—'
  }]:[])
 ];
 if(key==='initiation')return [
  field('目标立项日期',pcRiskDate(row.targetDate),pcRiskInitiationNote(row),row.daysToTarget>=0?'orange':'pc-risk-initiation-delay'),
  field('目标上线日期',pcRiskDate(row.targetOnlineDate)),
  field('运营承接人',row.operationsOwner),
  {...field('产品经理',row.manager),help:ppHelp('产品经理','产品经理取自立项云文档，如需修改，请在文档中更新。')}
 ];
 if(key==='delayed'){
  const planned=field('计划上线日期',pcRiskDate(row.planned));
  const date=field('延期上线日期',pcRiskDate(row.revised));
  const delay={label:'延期天数',markup:ppDelayText(row)};
  return [
   ...(drawer?[date,planned,delay]:[delay,date,planned]),
   price,...manager,
   ...(drawer?[pcRiskTaskField('当前任务',row.blockers)]:[])
  ];
 }
 const revisedDate=field('延期上线日期',drawer||row.revised?pcRiskDate(row.revised):'--');
 if(!drawer&&row.revised){
  revisedDate.markup=`${pcRiskText(revisedDate.value)}<small class="pc-risk-material-delay rp-quality-red">延期${esc(row.delay)}天</small>`;
 }
 return [
  field('计划上线日期',pcRiskDate(row.planned)),
  revisedDate,
  ...(drawer?[field('延期天数',row.delay>0?row.delay+' 天':'—')]:[]),
  price,...manager,
  ...(drawer?[pcRiskTaskField('当前任务',row.currentTask)]:[])
 ];
}
function pcRiskAction(key,preview=false){
 if(key==='initiation'){
  const text=preview?'<span>详情</span><span class="ui-chevron-right" aria-hidden="true"></span>':'查看';
  return `<a class="link${preview?' rp-detail-link ui-icon-label':''}" href="${pcInitiationDocumentUrl}" target="_blank" rel="noopener noreferrer" aria-label="查看立项云文档">${text}</a>`;
 }
 const target=key==='unsold'?'requisition':'project';
 if(!preview){
  const label={project:'查看详情',requisition:'查看请购单'}[target];
  return `<button type="button" class="link" data-pc-risk-action="${esc(target)}">${label}</button>`;
 }
 const label=key==='unsold'?'请购单':'详情';
 return `<button type="button" class="link rp-detail-link ui-icon-label" data-pc-risk-action="${esc(target)}"><span>${label}</span><span class="ui-chevron-right" aria-hidden="true"></span></button>`;
}
function pcRiskIdentity(key,row,preview=false){
 const projectType=pcProjectRiskTypes.get(row.projectType)??row.type;
 const detail=key==='initiation'?row.brand:preview&&row.manager;
 const badge=projectType?projectTypeBadge(projectType):'';
 const parts=[row.category,detail].filter(Boolean);
 const sub=[!preview&&projectType,...parts].filter(Boolean).join(' | ');
 const subtitle=[!preview&&badge,...parts.map(part=>esc(part))].filter(Boolean).join(' | ');
 const channels=projectSalesChannelMarks(key==='unsold'?row.salesChannel:row.channel);
 return `<div class="rp-identity pc-risk-identity">${riskThumbnail(row.imageFrom||row.name)}<div><div class="rp-identity-title"><b title="${esc(row.name)}">${esc(row.name)}</b>${channels}${preview?badge+pcRiskAction(key,true):''}</div>${sub?`<small class="rp-identity-subtitle" title="${esc(sub)}">${subtitle}</small>`:''}</div></div>`;
}
const pcRiskDelayThreshold='≥ 90 天';
function pcRiskCardNotice(key){
 const types=[...pcProjectRiskTypes.keys()];
 const projectTypes=`项目类型为${types.slice(0,-1).join('、')}或${types.at(-1)}。`;
 const inProgress='项目状态为「进行中」。';
 const rules={
  delayed:{
   pool:[projectTypes,inProgress,`延期量产日期 − 原计划量产日期 ${pcRiskDelayThreshold}。`],
   exit:'项目状态变为「已完成」「已取消」或「已暂停」，或调整日期后延期不足 90 天。',
   sort:['延期天数从多到少。','延期天数相同时，按延期上线日期从早到晚。']
  },
  unsold:{
   pool:['截至统计日，首批请购单已交付部分或全部商品。','我司可售库存大于 0。','截至统计日，尚未产生首笔销售订单。'],
   exit:'产生首笔销售订单。',
   sort:['我司可售库存从高到低。','库存相同时，按'+nspUnsoldProductionDateLabel+'从早到晚，未填写日期的排在最后。']
  },
  materials:{
   pool:[projectTypes,inProgress,`距离预计上市还有 0～${pcMaterialsWarningDays} 天，统计日当天上市算 0 天。优先按延期上线日期计算，未填写时按计划上线日期计算。`],
   exit:'「首批订单」或「改善品首批生产」任一任务已完成，项目即出榜。',
   sort:['距离预计上市的天数从少到多。','天数相同时，按延期天数从多到少。']
  },
  initiation:{
   pool:['立项云文档中的「目标立项时间」为有效日期，且「立项闭环日期」不为「项目取消」。',`自目标立项日期前 ${pcRiskInitiationDays} 个自然日（含）起，未闭环的记录入榜。到期后未闭环，继续预警。`],
   exit:'「立项闭环日期」填入「已结束」或有效日期后解除预警。',
   sort:['按目标立项日期从早到晚排列。']
  }
 };
 const rule=rules[key];
 const exit=rule.exit?['','出榜条件',rule.exit]:[];
 const sort=rule.sort.length===1?rule.sort:rule.sort.map((line,index)=>`${index+1}. ${line}`);
 return ['入榜条件',...rule.pool.map(line=>'• '+line),...exit,'','排序规则',...sort].join('\n');
}
function pcRiskMetricNote(field,keepSpace=false){
 if(!field.note&&!keepSpace)return '';
 return `<small class="${field.tone||''}">${field.note?esc(field.note):'&nbsp;'}</small>`;
}
function pcRiskMetricValue(field,wide){
 const value=field.markup??pcRiskText(field.value);
 const title=field.markup?'':` title="${value}"`;
 const note=pcRiskMetricNote(field,wide);
 const label=wide?'':`<span class="rp-quality-mobile-label">${esc(field.label)}${field.help||''}</span>`;
 return `<div class="rp-quality-metric"${wide?' role="cell"':''} aria-label="${esc(field.label)}">${label}<span class="rp-metric-text"${title}>${value}</span>${note}</div>`;
}
function pcRiskLaunchEntry(key,row,index,fields){
 const values=fields.map(field=>pcRiskMetricValue(field,false)).join('');
 return `<article class="rp-entry rp-quality-entry pc-risk-entry"><div class="rp-entry-main"><header><span class="rank">${String(index+1).padStart(2,'0')}</span>${pcRiskIdentity(key,row,true)}</header><div class="rp-quality-values pc-risk-values">${values}</div></div></article>`;
}
function pcRiskTableEntry(key,row,index,fields){
 const identity=pcRiskIdentity(key,row,true),values=fields.map(field=>pcRiskMetricValue(field,true)).join('');
 return `<article class="rp-entry rp-quality-entry" role="row"><div class="rp-entry-main" role="presentation"><header role="cell"><span class="rank">${String(index+1).padStart(2,'0')}</span>${identity}</header><div class="rp-quality-values rp-loss-values" role="presentation">${values}</div></div></article>`;
}
function pcRiskPreview(key,rows,wide){
 const columns=wide?`<div class="rp-quality-columns rp-loss-columns" role="row"><span class="rp-loss-product-label" role="columnheader">产品信息</span>${pcRiskFields(key).map(({label,help})=>`<span role="columnheader"${help?' data-risk-field-help':''}>${esc(label)}${help||''}</span>`).join('')}</div>`:'';
 const entry=wide?pcRiskTableEntry:pcRiskLaunchEntry;
 const preview=rows.slice(0,6).map((row,index)=>entry(key,row,index,pcRiskFields(key,row))).join('');
 return columns+(preview||'<div class="empty">暂无符合规则的预警</div>');
}
function pcRiskBoard(key,{rows}){
 const wide=key==='initiation';
 const heading=wide?pcRiskFilterBar('initiation',pcRiskLabels[key]):`<h3>${pcRiskLabels[key]}</h3>`;
 const previewRole=wide?'table':'region';
 const emphasis=key==='delayed'?` data-rp-rule-emphasis="${esc(pcRiskDelayThreshold)}"`:'';
 return `<article class="riskcard pc-risk-card${wide?' rp-wide-fields':''}" data-rp-board="pc-${key}"${emphasis}${wide?` style="--rp-loss-table-columns:minmax(260px,2fr) repeat(${pcRiskFields(key).length},minmax(120px,1fr))"`:''}>
  <div class="rhead rp-compact-header">${heading}<div class="rp-quality-actions"><button type="button" class="link ui-icon-label" data-pc-risk-all="${key}"><span>查看全部 ${rows.length}</span><span class="ui-chevron-right" aria-hidden="true"></span></button></div></div>
  <div class="rp-items" role="${previewRole}" aria-label="${pcRiskLabels[key]}${wide?'':'预览'}"${wide?' tabindex="0" data-preserve-terms':''}>${pcRiskPreview(key,rows,wide)}</div></article>`;
}
const pcRiskSearchFields={
 delayed:[['name','产品名称'],['blockers','当前任务']],
 unsold:[['name','产品名称'],['requisitionNo','首批请购单号']],
 materials:[['name','产品名称'],['currentTask','当前任务']],
 initiation:[['name','产品名称'],['operationsOwner','运营承接人']]
};
function pcRiskListFilters(key,group){
 const channel=key==='unsold'?'salesChannel':'channel';
 const filters=pcRiskGroupScopes(group);
 filters.push([channel,'销售渠道',projectSalesChannels]);
 if(key==='unsold')filters.push(['firstRequisitionStatus','首批单状态',['交付中','交付完成']]);
 return filters;
}
function pcRiskOpenList(key){
 if($('#overlay').hidden){riskRankingPages.clear();rpResetListSession()}
 const kind='pc-'+key,{rows}=pcCurrentRiskData[key];
 const group=key==='initiation'?'initiation':'launch',homeFilters=pcRiskSelections[group];
 const state=riskRankingPages.get(kind)||{query:'',page:1,filters:{...homeFilters}};
 riskRankingPages.set(kind,state);
 const headings=[key==='initiation'?'产品信息':'产品名称',...pcRiskFields(key,{},true).map(f=>f.help?`${f.label} ${f.help}`:f.label),'操作'];
 const fields=[...pcRiskSearchFields[key],['manager','产品经理']],placeholder=fields.map(([,label])=>label).join(' / ');
 const controls=pcRiskListFilters(key,group).map(([field,label,values])=>rpFilterSelect(field,label,values,state.filters)).join('');
 riskRankingOpenModal(riskRankingTitle(),`<div class="rp-list-tools pc-risk-list-tools" data-preserve-terms><label class="rp-search-label"><input type="search" aria-label="搜索${esc(placeholder)}" placeholder="${esc(placeholder)}" value="${esc(state.query)}"></label>${controls}<button type="button" class="link" data-rp-reset>重置筛选</button></div><div class="rp-list-table pc-risk-list" data-pc-risk-list="${key}"></div><div class="pc-risk-pager"></div>`,true);
 // 此处无日期控件，清除通用弹窗自动拼入的期间摘要。
 $('#dialogsub').replaceChildren();
 const root=$('#dialogbody'),search=root.querySelector('input'),host=root.querySelector('.rp-list-table'),pager=root.querySelector('.pc-risk-pager');
 const sizeKey='rp-list-'+kind;
 // 保留云文档字段「目标上线日期」，不套用看板的「上市」替换规则。
 host.toggleAttribute('data-preserve-terms',key==='initiation');
 function paint(){
  const query=state.query.trim().toLocaleLowerCase();
  const filtered=rows.filter(row=>pcRiskMatches(row,state.filters)&&(!query||fields.some(([field])=>String(row[field]??'').toLocaleLowerCase().includes(query))));
  const size=listPageSize(sizeKey);
  state.page=Math.min(state.page,Math.max(1,Math.ceil(filtered.length/size)));
  const offset=(state.page-1)*size;
  const cells=field=>(field.markup??pcRiskText(field.value))+pcRiskMetricNote(field);
  host.innerHTML=filtered.length?table(headings,filtered.slice(offset,offset+size).map(row=>[pcRiskIdentity(key,row),...pcRiskFields(key,row,true).map(cells),pcRiskAction(key)]),'rp-data-table'):'<div class="empty">当前筛选下暂无风险记录</div>';
  host.querySelector('table')?.setAttribute('data-column-fill','');
  rpStickListHeader(host);
  mountListPager(pager,filtered.length,state.page,next=>{state.page=next;paint();root.scrollTop=0},sizeKey);
 }
 const refresh=()=>{state.page=1;paint()};
 const selects=root.querySelectorAll('select[data-rp-filter]');
 search.oninput=()=>{state.query=search.value;refresh()};
 for(const select of selects)select.onchange=()=>{
  state.filters[select.dataset.rpFilter]=pfSelected(pfControlValue(select));
  refresh();
 };
 root.querySelector('[data-rp-reset]').onclick=()=>{
  state.query=search.value='';state.filters={};
  for(const select of selects)pfControlSet(select,'all');
  refresh();
 };
 paint();riskRankingAttach(kind);uiArrangeBusinessFilters(root);
}
function pcApplyRiskOption(button){
 const scope=button.closest('[data-pc-risk-scope]'),bar=scope.closest('.pc-risk-filters');
 const key=scope.dataset.pcRiskScope,value=button.dataset.pcRiskOption,group=bar.dataset.pcRiskFilter;
 const selection=pcRiskSelections[group];
 selection[key]=pfSelected(pfToggleChoice(selection[key],value));
 bar.innerHTML=pcRiskScopeGroups(group);
 for(const boardKey of pcRiskFilterBoards[group]){
  const board=$(`#riskrail [data-rp-board="pc-${boardKey}"]`),{rows}=pcRiskBoardData(boardKey);
  board.querySelector('.rp-items').innerHTML=pcRiskPreview(boardKey,rows,boardKey==='initiation');
  board.querySelector('[data-pc-risk-all]>span').textContent='查看全部 '+rows.length;
 }
 rpFocusSeasonTag(bar.querySelector(`[data-pc-risk-scope="${key}"] [data-pc-risk-option="${CSS.escape(value)}"]`));
 rpQueueGroupNavigation();
}
$('#riskrail').addEventListener('keydown',event=>{
 const option=event.target.closest('[data-pc-risk-option]');
 const next=option&&rpSeasonTagInDirection(option,event.key);if(!next)return;
 event.preventDefault();
 rpFocusSeasonTag(next);
});
document.addEventListener('click',event=>{
 if(!pcIsActive())return;
 const option=event.target.closest('#riskrail [data-pc-risk-option]');
 if(option){pcApplyRiskOption(option);return}
 const more=event.target.closest('#riskrail [data-pc-risk-all]'),action=event.target.closest('[data-pc-risk-action]');
 if(more&&pcCurrentRiskData)pcRiskOpenList(more.dataset.pcRiskAll);
 if(action)toast(({project:'跳转项目详情页-风险管理tab',requisition:'跳转请购单详情页'})[action.dataset.pcRiskAction]);
});
