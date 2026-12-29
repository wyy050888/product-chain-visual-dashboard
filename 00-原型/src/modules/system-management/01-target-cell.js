// 保留原输入控件及各业务模块的 change 校验、保存逻辑。
function smTargetCell(input,unit,value){
 const width=unit?Math.max(23,12*unit.length+10):0;
 return `<span class="pt-sales-cell" style="--cell-unit:${width}px">${input}
  <span class="pt-sales-reading" aria-hidden="true">${esc(smCellReading(value,unit))}</span>
  <span class="pt-sales-unit" aria-hidden="true">${esc(unit)}</span></span>`;
}
function smCellReading(value,unit){
 if(value==null||value==='')return '未设置';
 return (unit==='w'||unit==='元'?formatTargetAmount(Number(value)):String(value))+unit;
}
function smSyncTargetCell(input){
 const cell=input.closest('.pt-sales-cell');
 if(!cell||input.getAttribute('aria-invalid')==='true')return;
 const unit=cell.querySelector('.pt-sales-unit').textContent;
 cell.querySelector('.pt-sales-reading').textContent=smCellReading(input.value,unit);
 cell.dataset.saved=input.value;
}
// 失焦后再读回结果，兼容清空后恢复默认值、格式化、年度联动等情况。
document.addEventListener('focusin',({target})=>{
 if(target.matches('.pt-sales-cell input')&&target.getAttribute('aria-invalid')!=='true'){
  target.parentElement.dataset.saved=target.value;
 }
});
document.addEventListener('focusout',({target})=>{
 if(target.matches('.pt-sales-cell input'))queueMicrotask(()=>smSyncTargetCell(target));
});
document.addEventListener('keydown',event=>{
 const input=event.target;
 if(event.isComposing||!['Enter','Escape'].includes(event.key)||!(input instanceof HTMLInputElement)||!input.matches('.pt-sales-cell input'))return;
 event.preventDefault();
 if(event.key==='Escape'){
  input.value=input.parentElement.dataset.saved??input.defaultValue;
  input.setCustomValidity('');
  input.removeAttribute('aria-invalid');
  const msg=input.closest('.lt-panel')?.querySelector('.pt-message.red');
  if(msg)msg.textContent='';
  input.dispatchEvent(new Event('input',{bubbles:true}));
 }
 input.blur();
},true);
