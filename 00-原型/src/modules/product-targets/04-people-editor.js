const ptPeople=registerProductTarget({
 id:'pt-people-page',controls:ptYearSelect('pt-people-year'),
 markup:`<section class="lt-panel">
  <div class="pt-toolbar">
   <div class="sm-target-options" role="group" aria-label="计划类型">
    <button type="button" data-pt-mode="quarter">企划任务</button>
    <button type="button" data-pt-mode="month">立项与上品</button>
   </div>
   <div id="pt-chains" class="sm-target-options" role="group" aria-label="链群" hidden>
    ${ltCategories.map(c=>`<button type="button" data-pt-chain="${esc(c)}">${esc(c)}</button>`).join('')}
   </div>
   <div class="pt-actions">
    <input type="file" id="pt-file" accept=".xlsx" hidden>
    ${smDataAction('import','导入','data-pt-import')}
    ${smDataAction('download','下载模板','data-pt-template')}
   </div>
  </div>
  <div id="pt-people-table" tabindex="0" aria-label="人员目标季度表"></div>
  <div class="pt-footer"><span class="pt-message" role="status"></span>
   <button type="button" class="link" data-pt-even>一键均分</button>
  </div>
 </section>`,
 onShow:ptPaintPeople
});
let ptGrid;
function ptFeedback(message,bad=false){
 const el=ptPeople.querySelector('.pt-message');
 el.textContent=message;el.classList.toggle('red',bad);
}
function ptRenderGrid(){
 $('#pt-people-table').innerHTML=ptGridHtml(ptGrid);
 return ptGridCheck(ptGrid);
}
function ptPaintPeople(){
 ptGrid=ptPeopleGrid();
 const {year,allocation,chain}=ptState;
 $('#pt-people-year').value=year;
 for(const b of ptPeople.querySelectorAll('[data-pt-mode]')){
  b.setAttribute('aria-pressed',String((b.dataset.ptMode==='month')===allocation));
 }
 $('#pt-chains').hidden=!allocation;
 for(const b of ptPeople.querySelectorAll('[data-pt-chain]'))b.setAttribute('aria-pressed',String(b.dataset.ptChain===chain));
 const even=ptPeople.querySelector('[data-pt-even]');
 even.hidden=!allocation;
 even.disabled=!ptGrid.plans.some(p=>p.goals?.some(Number.isFinite));
 const {error,pending}=ptRenderGrid();
 const hint=allocation?'迭代上品按人填写，跨链群共用，不参与均分':'企划任务按季度填写份数';
 ptFeedback(error||(pending.size?'人员合计与季度目标一致后自动生效':ptGrid.draft?'已恢复上次编辑，修改后自动保存':hint),!!error);
}
function ptEditPeople(prefix=''){
 const {error,pending}=ptGridCheck(ptGrid);
 if(!ptCommitGrid(ptGrid,pending))return;
 const message=pending.size?(error?error+'，':'')+'已暂存，人员合计与季度目标一致后自动生效':'已自动保存';
 ptFeedback(prefix+message,!!error);
}
ptPeople.addEventListener('change',e=>{
 const el=e.target;
 if(el.matches('[data-pt-row]')){
  if(!el.validity.valid){ptFeedback('请填写 0 至 199998 的整数',true);return}
  const {ptPlan,ptRow,ptCol}=el.dataset;
  ptGrid.plans[ptPlan].rows[ptRow].values[ptCol]=el.value===''?null:el.valueAsNumber;
  ptEditPeople();
  return;
 }
 if(el.id==='pt-file'){const file=el.files[0];el.value='';if(file)ptImportPlan(file,ptGrid)}
 if(el.id==='pt-people-year'){ptState.year=+el.value;ptPaintPeople()}
});
ptPeople.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const invalid=ptPeople.querySelector('[data-pt-row]:invalid');
 if(invalid){invalid.focus();ptFeedback('请填写 0 至 199998 的整数',true);return}
 if(b.dataset.ptMode){ptState.allocation=b.dataset.ptMode==='month';ptPaintPeople();return}
 if(b.dataset.ptChain){ptState.chain=b.dataset.ptChain;ptPaintPeople();return}
 if(b.matches('[data-pt-toggle],[data-pt-bulk]')){
  const bulk=b.hasAttribute('data-pt-bulk'),index=+b.dataset.ptToggle;
  const open=ptOpenPlans(),collapse=b.getAttribute('aria-expanded')==='true';
  ptGrid.plans.forEach((_,j)=>{if(bulk||j===index)collapse?open.delete(j):open.add(j)});
  ptRenderGrid();
  ptPeople.querySelector(bulk?'[data-pt-bulk]':`[data-pt-toggle="${index}"]`).focus({preventScroll:true});
  return;
 }
 if(b.hasAttribute('data-pt-even')){
  for(const {goals,rows} of ptGrid.plans)goals?.forEach((goal,q)=>{
   if(goal==null||!rows.length)return;
   const parts=splitTarget(goal,rows.map(()=>1));
   rows.forEach((row,i)=>row.values[q]=parts[i]);
  });
  ptRenderGrid();ptEditPeople();
 }
 if(b.hasAttribute('data-pt-template'))ptPlanTemplate(ptGrid);
 if(b.hasAttribute('data-pt-import'))$('#pt-file').click();
});
