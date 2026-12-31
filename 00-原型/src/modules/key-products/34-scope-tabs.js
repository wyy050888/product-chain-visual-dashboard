const kpmProjectTypeRule='按当前 SPU 的产出项目筛选。产品迭代和品质整改只计各自产出的 SPU，原 SPU 的项目类型不变。品质整改不计入新品，未关联项目显示「-」。';
const kpmScopeCountRule='选项旁的数字表示筛选日期内的动销 SPU 数。仅统计去退后销量大于 0 的 SPU，同一 SPU 只计一次。';
function kpmScopeGroups(rows,filters=kpmFilters,scope='main'){
 return kpmScopeGroup(rows,'season','季品',filterCatalog.seasons,filters,scope)
  +kpmScopeGroup(rows,'category','链群',pfCategories,filters,scope)
  +kpmScopeGroup(rows,'productType','产品属性',['新品','老品'],filters,scope)
  +kpmScopeGroup(rows,'projectType','项目类型',kpmProjectTypes,filters,scope);
}
function kpmToggleScope(filters,key,value){
 if(key==='productType'||key==='projectType'){filters[key]=value;return}
 const selected=pfSelected(pfToggleChoice(filters[key],value));
 filters[key]=selected.length?selected:'all';
}
// 计数与产品统计保持一致，忽略本组选择和仅作用于明细的等级、异动条件。
function kpmScopeGroup(rows,key,label,values,filters=kpmFilters,scope='main'){
 const fixed=key==='category'&&values.length===1;
 const selected=fixed?values:pfSelected(filters[key]),candidates=kpmFilterRows(rows,false,false,{...filters,[key]:'all'});
 const help=scope==='main'&&key==='season'
  ?`<span class="metric-help" role="button" tabindex="0" aria-label="查看产品筛选数量统计口径" data-metric-rule="${esc(kpmScopeCountRule)}"></span>`
  :'';
 const typeHelp=key==='projectType'?`<span class="metric-help" role="button" tabindex="0" aria-label="查看项目类型说明" data-metric-rule="${kpmProjectTypeRule}"></span>`:'';
 return `<div class="kpm-scope-group" role="group" aria-label="${moduleNames.matrix}${label}筛选">${help}<span class="kpm-scope-label">${label}${typeHelp}</span>${[...(fixed?[]:[['all','全部']]),...values.map(value=>[value,value])].map(([value,text])=>{
  const active=value==='all'?!selected.length:selected.includes(value),count=value==='all'?candidates.length:candidates.filter(row=>row[key]===value).length;
  return `<button type="button" data-${scope==='zoom'?'kpm-zoom-scope':'kpm-scope'}-filter="${key}" data-kpm-scope-value="${esc(value)}" aria-pressed="${active}" class="${active?'active':''}">${esc(text)}<span>${count}</span></button>`;
 }).join('')}</div>`;
}
function kpmRenderScopeTabs(section,rows){
 let host=section.querySelector('.kpm-scope-tabs');
 if(!host){host=document.createElement('div');host.className='kpm-scope-tabs';host.setAttribute('role','group');host.setAttribute('aria-label',moduleNames.matrix+'季品、链群、产品属性与项目类型筛选');section.querySelector('.matrixlayout').before(host)}
 host.innerHTML=kpmScopeGroups(rows);
}
document.addEventListener('click',event=>{
 const button=event.target.closest('#matrix.kpm-main [data-kpm-scope-filter]');if(!button)return;
 const key=button.dataset.kpmScopeFilter,value=button.dataset.kpmScopeValue;
 kpmToggleScope(kpmFilters,key,value);kpmPage.value=1;kpmRender();
 $('#matrix [data-kpm-scope-filter="'+key+'"][data-kpm-scope-value="'+CSS.escape(value)+'"]')?.focus({preventScroll:true});
});
document.addEventListener('keydown',event=>{
 const button=event.target.closest('#matrix.kpm-main :is([data-kpm-scope-filter],[data-kpm-zoom-scope-filter])');if(!button||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 event.preventDefault();event.stopPropagation();
 const options=[...button.parentElement.querySelectorAll('button')],index=options.indexOf(button),next=event.key==='Home'?0:event.key==='End'?options.length-1:(index+(event.key==='ArrowLeft'?-1:1)+options.length)%options.length;
 options[next].focus({preventScroll:true});
});
