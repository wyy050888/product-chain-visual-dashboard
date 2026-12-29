const ptPeople=registerProductTarget({
 id:'pt-people-page',controls:ptYearSelect('pt-people-year'),
 markup:`<section class="lt-panel">
  <div class="pt-toolbar">
   <div id="pt-task-periods" class="sm-target-options" role="group" aria-label="企划任务目标周期">
    ${ptTaskPeriods.map((label,i)=>`<button type="button" data-pt-period-index="${i}">${label}</button>`).join('')}
   </div>
   <div class="pt-actions">
    <input type="file" id="pt-file" accept=".xlsx" hidden>
    ${smDataAction('import','导入','data-pt-import')}
    ${smDataAction('download','下载模板','data-pt-template')}
   </div>
  </div>
  <div id="pt-people-table" tabindex="0"></div>
  <div class="pt-footer"><span class="pt-message" role="status"></span></div>
 </section>`,
 onShow:ptPaintPeople
});
let ptGrid;
function ptFeedback(message,bad=false){
 const el=ptPeople.querySelector('.pt-message');
 el.textContent=message;el.classList.toggle('red',bad);
}
function ptPaintPeople(){
 const {year}=ptState;
 ptGrid=ptChainGrid(year);
 $('#pt-people-year').value=year;
 for(const b of ptPeople.querySelectorAll('[data-pt-period-index]'))b.setAttribute('aria-pressed',String(+b.dataset.ptPeriodIndex===ptState.taskPeriod));
 const table=$('#pt-people-table');
 table.setAttribute('aria-label','企划任务');
 table.innerHTML=ptTaskTable(ptGrid);
 ptFeedback('');
}
function ptEditCell(el){
 if(!el.validity.valid){el.setAttribute('aria-invalid','true');ptFeedback('请填写 0 至 '+el.max+' 的整数',true);return}
 el.removeAttribute('aria-invalid');
 const {ptRow,ptCol}=el.dataset;
 const row=ptGrid[ptRow],q=ptCol==='annual'?null:+ptCol;
 const value=el.value===''?null:el.valueAsNumber;
 try{
  ptCommitCells(ptState.year,[{row,q,value}]);
 }catch(error){
  el.value=(q===null?row.annual:row.values[q])??'';
  ptFeedback(error.message||'保存失败',true);return;
 }
 if(q===null)row.annual=value;
 else row.values[q]=value;
 const targets=ptGrid.filter(item=>item.task===row.task&&item.type===row.type);
 el.closest('tr').querySelector('[data-pt-task-total]').textContent=ptTaskTotal(targets,q);
 ptFeedback('已自动保存');
}
ptPeople.addEventListener('change',e=>{
 const el=e.target;
 if(el.matches('[data-pt-row]'))ptEditCell(el);
 if(el.id==='pt-file'){const file=el.files[0];el.value='';if(file)ptImportPlan(file,ptGrid)}
 if(el.id==='pt-people-year'){ptState.year=+el.value;ptPaintPeople()}
});
ptPeople.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const invalid=ptPeople.querySelector('[data-pt-row]:invalid');
 if(invalid){invalid.focus();ptFeedback('请填写 0 至 '+invalid.max+' 的整数',true);return}
 if(b.hasAttribute('data-pt-period-index')){ptState.taskPeriod=+b.dataset.ptPeriodIndex;ptPaintPeople();return}
 if(b.hasAttribute('data-pt-template'))ptPlanTemplate(ptGrid);
 if(b.hasAttribute('data-pt-import'))$('#pt-file').click();
});
