const registerResearchTarget=smCreateTargetGroup('研发中心目标',[
 {id:'rd-target-page',route:'#system-research-targets',label:'岗位目标',key:'roles'},
 {id:'rd-target-page',tabId:'rd-grants-tab',route:'#system-research-grants',label:performanceGroups.grants[0],key:'grants'}
]);
let rdGoalTab='roles';
const rdGoalPage=registerResearchTarget({
 id:'rd-target-page',controls:ptYearSelect('rd-target-year'),
 markup:'<section class="lt-panel"><div id="rd-goals"></div><p class="pt-message" role="status"></p></section>',
 onShow(key){rdGoalTab=key;renderResearchGoals()}
});
const structureSettings=brcRegisterTargetSection('new',{
 id:'structure-plan',title:'上新产品结构目标',
 controls:`<select id="structure-target-year" aria-label="上新目标年度">${dashboardYears(1).map(y=>`<option>${y}</option>`).join('')}</select>`,
 markup:'<div id="structure-goals"></div><p class="pt-message" role="status"></p>',
 onShow:renderStructureGoals
});
function goalEditorYear(field){
 if(!field.dataset.ready){field.value=dashboardToday().slice(0,4);field.dataset.ready='1'}
 return Number(field.value);
}
function performanceTable(role,year){
 const [label,items]=performanceGroups[role],plan=performancePlan(role,year),annual=role==='grants';
 const columns=annual?['年度目标']:['Q1','Q2','Q3','Q4'];
 const rows=items.map(([key,name,,digits])=>{
  const row=plan[key],title=label+' '+name;
  const condition=targetOperatorSelect(title,row.op,'data-goal-operator');
  const fields=row.counts.map((value,i)=>`<td>${ptInput(title+' '+columns[i],value,`data-goal-index="${i}" max="99999999"`,digits)}</td>`).join('');
  return `<tr data-goal-role="${role}" data-goal-key="${key}"><th scope="row">${name}</th><td>${condition}</td>${fields}${annual?'':`<td data-goal-sum>${row.annual}</td>`}</tr>`;
 }).join('');
 return ptTable(label,[label,'条件',...columns,...(annual?[]:['年度合计'])],rows);
}
function renderResearchGoals(){
 const year=goalEditorYear($('#rd-target-year'));
 $('#rd-goals').innerHTML=(rdGoalTab==='grants'?['grants']:['id','structure','electronics']).map(role=>performanceTable(role,year)).join('');
 rdGoalPage.querySelector('.pt-message').textContent='';
}
function renderStructureGoals(){
 $('#structure-goals').innerHTML=performanceTable('structurePlan',goalEditorYear($('#structure-target-year')));
 structureSettings.pane.querySelector('.pt-message').textContent='';
}
function refreshPerformance(role){
 if(role==='structurePlan'){renderAll(['new']);return}
 if(role==='grants')qualityEntryView?.refreshPatentTargets?.();
 else rdRefreshLaunch();
}
function bindPerformanceEditor(page,field,render){
 field.addEventListener('change',render);
 page.addEventListener('change',event=>{
  const input=event.target,tr=input.closest('[data-goal-key]');
  if(!tr)return;
  const {goalRole:role,goalKey:key}=tr.dataset,year=field.value;
  const msg=page.querySelector('.pt-message');
  msg.classList.add('red');
  if(!input.validity.valid){
   input.setAttribute('aria-invalid','true');
   msg.textContent=input.step==='1'?'请输入非负整数':'请输入非负金额，最多两位小数';return;
  }
  const path='performance/'+role+'/'+year,all=ptRead(path,{}),row=all[key]??={values:[]};
  if(input.hasAttribute('data-goal-operator'))row.op=input.value;
  else row.values[input.dataset.goalIndex]=input.value===''?null:input.valueAsNumber;
  try{ptWrite(path,all)}catch{msg.textContent='保存失败，请检查浏览器存储空间';return}
  const updated=performancePlan(role,year)[key];
  if(input.hasAttribute('data-goal-index'))input.value=updated.counts[input.dataset.goalIndex]??'';
  const total=tr.querySelector('[data-goal-sum]');
  if(total)total.textContent=updated.annual;
  input.removeAttribute('aria-invalid');msg.classList.remove('red');msg.textContent='已自动保存';
  refreshPerformance(role);
 });
}
window.addEventListener('lifecycle-targets-updated',()=>qualityEntryView?.refreshPatentTargets?.());
bindPerformanceEditor(rdGoalPage,$('#rd-target-year'),renderResearchGoals);
bindPerformanceEditor(structureSettings.pane,$('#structure-target-year'),renderStructureGoals);
window.addEventListener('storage',event=>{
 if(event.key?.startsWith(ptPrefix+'performance/'))refreshPerformance(event.key.split('/')[2]);
});
