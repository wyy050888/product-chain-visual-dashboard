// 经营目标、岗位目标均在离开输入框时保存。
function ptYearSelect(id){
 return `<label class="lt-year-field"><select id="${id}" aria-label="目标年度">${dashboardYears(1).map(y=>`<option value="${y}">${y}年</option>`).join('')}</select></label>`;
}
function ptInput(label,value,attrs='',digits=0){
 return `<input class="lt-target-input" type="number" min="0" step="${digits?10**-digits:1}" value="${value??''}" placeholder="未配置" aria-label="${esc(label)}" ${attrs}>`;
}
function ptTable(title,labels,rows){
 return `<div class="cec-table-scroll"><table class="cec-table pt-grid" aria-label="${title}"><thead><tr>${labels.map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
}
const ptBusiness=registerProductTarget({
 id:'pt-business-page',controls:ptYearSelect('pt-business-year'),
 markup:'<section class="lt-panel"><div id="pt-business-table"></div><p class="pt-message" role="status"></p></section>',
 onShow:ptRenderBusiness
});
function ptRenderBusiness(){
 const picker=$('#pt-business-year');
 if(!picker.dataset.ready){picker.value=dashboardToday().slice(0,4);picker.dataset.ready='1'}
 const goals=ptBusinessTargets(+picker.value);
 const label=kpmBusinessScopes.all.label;
 const cell=(field,text,digits)=>annualSelect(picker.value,field,text)+ptInput(label+text,goals[field],`data-field="${field}" max="99999999"`,digits);
 const rows=`<tr><th scope="row">${esc(label)}</th><td>${cell('efficiency','单品品效',1)}</td><td>${cell('price','平均客单价',2)}</td></tr>`;
 $('#pt-business-table').innerHTML=ptTable('经营目标',['经营范围','单品品效（万元/SPU）','平均客单价（元）'],rows);
 ptBusiness.querySelector('.pt-message').textContent='';
}
ptBusiness.addEventListener('change',e=>{
 const input=e.target;
 if(input.id==='pt-business-year')return ptRenderBusiness();
 if(input.dataset.annualOp){
  if(persistAnnualOp(input,$('#pt-business-year').value,ptBusiness.querySelector('.pt-message')))ptRefresh('business/');
  return;
 }
 const {field}=input.dataset;if(!field)return;
 const msg=ptBusiness.querySelector('.pt-message');
 msg.classList.add('red');
 input.setAttribute('aria-invalid','true');
 if(!input.validity.valid){msg.textContent=field==='price'?'客单价须为非负数，最多两位小数':'品效须为非负数，最多一位小数';return}
 const year=+$('#pt-business-year').value,goals=ptBusinessTargets(year);
 goals[field]=input.value===''?null:input.valueAsNumber;
 try{ptWrite('business/'+year,{all:goals})}catch{msg.textContent='保存失败，请检查浏览器存储空间';return}
 input.removeAttribute('aria-invalid');msg.classList.remove('red');msg.textContent='已自动保存';
 ptRefresh('business/');
});
