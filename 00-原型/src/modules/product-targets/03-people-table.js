const ptExpanded={quarter:new Set([0]),month:new Set([0])};
function ptOpenPlans(){
 return ptExpanded[ptState.allocation?'month':'quarter'];
}
function ptGridHtml(grid){
 const open=ptOpenPlans(),all=grid.plans.every((_,j)=>open.has(j));
 const head=`<div class="lt-plan-column"><span>计划</span><button type="button" class="lt-plan-bulk ui-icon-label" data-pt-bulk aria-expanded="${all}"><span>${all?'收起人员':'展开人员'}</span>${ltEditorChevron}</button></div>`;
 const rows=grid.plans.map(({label,rows,goals},j)=>{
  const expanded=open.has(j);
  const toggle=`<button type="button" data-pt-toggle="${j}" class="lt-plan-toggle ui-icon-label ui-disclosure" aria-expanded="${expanded}">${ltEditorChevron}<span>${label}</span></button>`;
  const parent=`<tr class="pt-parent"><th scope="row">${toggle}</th>${ptQuarters.map((_,q)=>`<td data-pt-total="${j}-${q}"></td>`).join('')}</tr>`;
  if(!expanded)return parent;
  return parent+rows.map(({name,displayName,values},i)=>{
   const cells=values.map((n,q)=>{
    const disabled=goals&&goals[q]===null;
    const attr=`max="199998" data-pt-plan="${j}" data-pt-row="${i}" data-pt-col="${q}"`;
    const period=grid.periods[q][0];
    const original=period.names[i].chains.length>1?period.legacy?.[name]?.[j]:null;
    const reference=Number.isFinite(original)?`<small class="pt-original-goal">原个人目标 ${fmt(original)} 份</small>`:'';
    return `<td>${disabled?'<span class="lt-unconfigured">—</span>':ptInput([label,displayName,ptQuarters[q]].join(' '),n,attr)}${reference}</td>`;
   }).join('');
   return `<tr class="pt-person"><th scope="row">${esc(displayName)}</th>${cells}</tr>`;
  }).join('');
 }).join('');
 return `<table class="lt-quarter-table" aria-label="人员目标"><thead><tr><th scope="col">${head}</th>${ptQuarters.map(q=>`<th scope="col">${q}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;
}
function ptGridCheck(grid){
 let error='';
 const pending=new Set();
 grid.plans.forEach(({label,goals,rows},j)=>{
  ptQuarters.forEach((quarter,q)=>{
   const values=rows.map(row=>row.values[q]);
   const sum=ptSum(values),goal=goals?goals[q]:sum;
   const cell=grid===ptGrid?ptPeople.querySelector(`[data-pt-total="${j}-${q}"]`):null;
   if(cell)cell.textContent=goal===null?'—':fmt(goal);
   if(goals&&goal!==null){
    const left=goal-(sum??0);
    if(cell)cell.title='季度目标 '+goal+'，已填 '+(sum??0);
    if(left<0)error||=label+' '+quarter+' 人员合计超过季度目标';
    const blank=values.includes(null);
    if(left||blank){
     pending.add(j+'-'+q);
     cell?.insertAdjacentHTML('beforeend',`<small class="${left<0?'red':''}">${left<0?'超出 '+(-left):left?'还差 '+left:'有未填项'}</small>`);
    }
   }
  });
 });
 return {error,pending};
}
