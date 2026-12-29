const ltEditorChevron='<span class="ui-dropdown-icon" aria-hidden="true"></span>';
function ltQuarterRow(label,plan,brand='',scope=ltEditor){
 const {year,category}=scope;
 const cells=[0,1,2,3,null].map(q=>{
  const value=ltPlanValue(year,category,plan,q,brand),annual=q===null;
  const name=[ltPlanConfig(plan).name,brand,annual?'年度':'Q'+(q+1)].filter(Boolean).join(' ');
  return `<td${annual?` data-lt-row-total="${plan}"`:''}>
   ${smTargetCell(`<input type="number" min="0" max="${ltTargetLimit(category,brand,plan)}" step="1" value="${esc(value??'')}" placeholder="请输入整数"
    data-lt-number="${plan}:${q??'annual'}" data-lt-year="${year}" data-lt-category-index="${category}" data-lt-brand-name="${esc(brand)}"
    aria-label="${esc(name)}目标数" class="lt-target-input">`,'个',value)}</td>`;
 });
 return `<tr${brand?` data-lt-brand-row="${plan}"`:''}><th scope="row">${label}</th>${cells.join('')}</tr>`;
}
function ltQuarterTable(){
 const {year,category,expandedPlans}=ltEditor;
 const brands=ltBrandsFor(year,category);
 const allExpanded=ltBrandPlanIndexes.every(plan=>expandedPlans.has(plan));
 const rows=ltEditorPlans.map(plan=>{
  const {name}=ltPlanConfig(plan);
  if(plan===ltIterationLaunch.id)return ltQuarterRow(`<span class="lt-chain-only">${esc(name)}</span>`,plan);
  const expanded=expandedPlans.has(plan);
  const label=`<button type="button" class="lt-plan-toggle ui-icon-label ui-disclosure" data-lt-plan-toggle="${plan}" aria-expanded="${expanded}" aria-label="${expanded?'收起':'展开'}${esc(name)}的品牌">${ltEditorChevron}<span>${esc(name)}</span></button>`;
  const parent=ltQuarterRow(label,plan);
  if(!expanded)return parent;
  return parent+brands.map(brand=>ltQuarterRow(esc(brand),plan,brand)).join('');
 });
 const head=`<div class="lt-plan-column"><span>计划</span><button type="button" class="lt-plan-bulk ui-icon-label" data-lt-plan-bulk aria-expanded="${allExpanded}"><span>${allExpanded?'收起品牌':'展开品牌'}</span>${ltEditorChevron}</button></div>`;
 return `<table class="lt-quarter-table"><thead><tr><th scope="col">${head}</th>${[1,2,3,4].map(q=>`<th scope="col">Q${q}</th>`).join('')}<th scope="col">年度目标</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}
function ltRenderFeedback(){
 $('#lt-error').textContent=ltEditor.error;
}
function ltRenderPage(){
 $('#lt-year').value=String(ltEditor.year);
 $('#lt-categories').innerHTML=ltCategories.map((name,c)=>`<button type="button" role="tab" data-lt-category="${c}" aria-selected="${c===ltEditor.category}" class="${c===ltEditor.category?'active':''}">${name}</button>`).join('');
 $('#lt-table').innerHTML=ltQuarterTable();
 ltRenderFeedback();
}
