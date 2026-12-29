// 单元格提交时校验，只更新关联目标和反馈。
function ltApplyInput(input){
 if(!input.isConnected)return;
 const year=Number(input.dataset.ltYear),category=Number(input.dataset.ltCategoryIndex),brand=input.dataset.ltBrandName;
 const [key,period]=input.dataset.ltNumber.split(':');
 const plan=key===ltIterationLaunch.id?key:Number(key),quarter=period==='annual'?null:Number(period);
 const value=input.value===''?null:Number(input.value);
 const limit=ltTargetLimit(category,brand,plan);
 const valid=!input.validity.badInput&&(value===null||ltValidCell(value,category,brand,plan)),message='请输入0至'+limit.toLocaleString('en-US')+'的整数';
 input.setCustomValidity(valid?'':message);input.setAttribute('aria-invalid',String(!valid));
 const result=valid?ltSetTarget(year,category,plan,quarter,value,brand):{ok:false,error:message};
 if(!result.ok)input.setAttribute('aria-invalid','true');
 if(category===-1)qcTargetFeedback(result.ok?'':result.error);
 else if(year===ltEditor.year&&category===ltEditor.category){
  ltEditor.error=result.ok?'':result.error;
  ltRenderFeedback();
 }
 if(result.changed)renderLife();
}

document.addEventListener('change',e=>{
 const target=e.target;if(!target.closest('#lt-system'))return;
 if(target.id==='lt-year'){ltEditor.year=Number(target.value);ltEditor.error='';ltRenderPage();return}
 if(!target.matches('[data-lt-number]'))return;
 ltApplyInput(target);
 if(target.dataset.ltCategoryIndex==='-1'&&target.dataset.ltNumber.endsWith(':annual')&&target.validity.valid){
  const plan=Number(target.dataset.ltNumber.split(':')[0]);
  for(const input of target.closest('tr').querySelectorAll('[data-lt-number]')){
   if(input===target)continue;
   const value=ltPlanValue(+target.dataset.ltYear,-1,plan,Number(input.dataset.ltNumber.split(':')[1]));
   input.value=value??'';smSyncTargetCell(input);
  }
 }
});
document.addEventListener('click',e=>{
 const button=e.target.closest('#lt-system button');if(!button)return;
 if(button.dataset.ltCategory!==undefined){
  const category=Number(button.dataset.ltCategory);
  if(category!==ltEditor.category)ltEditor.expandedPlans.clear();
  ltEditor.category=category;ltEditor.error='';ltRenderPage();
  return;
 }
 const bulk=button.hasAttribute('data-lt-plan-bulk'),plan=button.dataset.ltPlanToggle;
 if(!bulk&&plan===undefined)return;
 const expanded=button.getAttribute('aria-expanded')==='true';
 for(const index of bulk?ltBrandPlanIndexes:[Number(plan)]){
  if(expanded)ltEditor.expandedPlans.delete(index);
  else ltEditor.expandedPlans.add(index);
 }
 $('#lt-table').innerHTML=ltQuarterTable();
 $(bulk?'[data-lt-plan-bulk]':`[data-lt-plan-toggle="${plan}"]`)?.focus({preventScroll:true});
});
