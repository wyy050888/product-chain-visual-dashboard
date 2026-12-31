// 链群多选，季品、项目类型和自选类型单选。
const nspSeasons=['夏季品','冬季品','四季品'];
function nspRenderScopeTabs(options,selected,rows,key,label){
 const host=$('#nsp-'+key+'-tabs');
 const optionKey=options.map(([value])=>value).join('|');
 if(host.dataset.optionKey!==optionKey){
  host.dataset.optionKey=optionKey;
  const help=key==='season'?nspKpiHelp('新品筛选数量','选项旁的数字表示截至所选日期，该选项下有多少款新品尚未取得季度成功。同一产品简称只计一次。'):'';
  host.innerHTML=help+`<span class="nsp-tab-label">${esc(label)}</span>`+options.map(([value,name])=>`<button type="button" data-nsp-${key}="${esc(value)}">${esc(name)}<span></span></button>`).join('');
 }
 const field=key==='project'?'developmentType':key;
 const counts=new Map();
 for(const row of rows)counts.set(row[field],(counts.get(row[field])||0)+1);
 for(const button of host.querySelectorAll('button')){
  const value=button.getAttribute('data-nsp-'+key);
  const active=value==='all'?!selected.length:selected.includes(value);
  const count=String(value==='all'?rows.length:counts.get(value)||0);
  if(button.getAttribute('aria-pressed')!==String(active)){
   button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));
  }
  const badge=button.lastElementChild;if(badge.textContent!==count)badge.textContent=count;
 }
}
// 各组计数忽略自身，保留其他筛选。
function nspScopeRows(){
 const rows=nspRows(),categories=pfSelected(pfControlValue($('#newchain')));
 const categoryRows=rows.filter(p=>pfIncludes(categories,p.category)),seasonRows=rows.filter(p=>pfIncludes(nspFilters.season,p.season));
 nspRenderScopeTabs([['all','全部'],...nspSeasons.map(value=>[value,value])],pfSelected(nspFilters.season),nspUnsuccessfulRows(categoryRows),'season','季品');
 nspRenderScopeTabs([['all','全部'],...pfCategories.map(value=>[value,value])],categories,nspUnsuccessfulRows(seasonRows),'category','链群');
 const scopedRows=categoryRows.filter(p=>pfIncludes(nspFilters.season,p.season));
 const projectRows=nspUnsuccessfulRows(scopedRows,{...nspFilters,developmentType:'all'});
 nspRenderScopeTabs([['all','全部'],...nspProjectTypes.map(value=>[value,value])],pfSelected(nspFilters.developmentType),projectRows,'project','项目类型');
 // 只更新标题文字，保留紧随其后的考核说明按钮。
 const title=$('#new .titlegroup h2')?.firstChild;
 const type=nspFilters.developmentType;
 $('#nsp-origin-tabs').hidden=type!=='自选';
 if(type==='自选'){
  const options=[['all','全部'],...nspSelectionTypes.map(value=>[value,value])];
  nspRenderScopeTabs(options,pfSelected(nspFilters.origin),projectRows.filter(row=>row.developmentType==='自选'),'origin','自选类型');
 }
 const text=(nspProjectTypes.includes(type)&&type!=='-'?type:'')+'新品专项管控 ';
 if(title?.nodeType===Node.TEXT_NODE&&title.data!==text)title.data=text;
 return scopedRows;
}
// 抽屉只继承筛选值。外侧角标为未成功新品数，不能当作考核或成本项目数。
function nspMountDrawerScope(host,filters,onChange){
 const fields=[['season','季品',nspSeasons]];
 const categories=filters.allowed??pfCategories;
 if(categories.length>1)fields.push(['category','链群',categories]);
 const types=host.classList.contains('nsp-cost-drawer')?nspProjectTypes.filter(t=>t!=='-'):nspProjectTypes;
 fields.push(['developmentType','项目类型',types],['origin','自选类型',nspSelectionTypes]);
 const group=document.createElement('div');
 group.className='nsp-drawer-scope';
 group.innerHTML=fields.map(([key,name,values])=>`<div data-nsp-scope="${key}" role="group" aria-label="${name}">
  <span class="nsp-tab-label">${name}</span>${['all',...values].map(value=>
   `<button type="button" data-nsp-choice="${esc(value)}"${key==='developmentType'&&host.hasAttribute('data-nsp-assessment-controls')?' data-nsp-assess-development="'+esc(value)+'"':''}>${value==='all'?'全部':esc(value)}</button>`
  ).join('')}</div>`).join('');
 if(host.hasAttribute('data-nsp-assessment-controls'))host.append(group);
 else host.prepend(group);
 const sync=()=>{
  for(const field of group.children){
   const key=field.dataset.nspScope;
   field.hidden=key==='origin'&&filters.developmentType!=='自选';
   for(const button of field.querySelectorAll('button')){
    button.setAttribute('aria-pressed',String(pfOptionSelected(filters[key],button.dataset.nspChoice)));
   }
  }
 };
 group.onclick=event=>{
  const button=event.target.closest('[data-nsp-choice]');if(!button)return;
  const key=button.parentElement.dataset.nspScope,value=button.dataset.nspChoice;
  if(button.getAttribute('aria-pressed')==='true'&&(key!=='category'||value==='all'))return;
  filters[key]=pfToggleChoice(filters[key],value,key==='category');
  if(key==='developmentType'&&value!=='自选')filters.origin='all';
  sync();onChange(key);
 };
 sync();
}
function nspSwitchScopeTab(tab,key){
 const value=tab.getAttribute('data-nsp-'+key);
 if(key==='project'&&value!=='自选')nspFilters.origin='all';
 if(key!=='category')nspFilters[key==='project'?'developmentType':key]=value;
 else pfControlSet($('#newchain'),pfToggleChoice(pfControlValue($('#newchain')),value));
 newProductSelection.page=1;nspRefreshResults();
}
for(const key of ['season','category','project','origin']){
 const host=$('#nsp-'+key+'-tabs'),selector='[data-nsp-'+key+']';
 host.onclick=e=>{const tab=e.target.closest(selector);if(tab)nspSwitchScopeTab(tab,key)};
 host.onkeydown=e=>{
  const tab=e.target.closest(selector);if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();const tabs=[...host.querySelectorAll(selector)],index=tabs.indexOf(tab);
  const next=tabs[e.key==='Home'?0:e.key==='End'?tabs.length-1:(index+(e.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length];
  // 多选类目用方向键移动焦点，空格或回车确认；季品维持方向键切换。
  next.focus({preventScroll:true});if(key!=='category')next.click();
 };
}
