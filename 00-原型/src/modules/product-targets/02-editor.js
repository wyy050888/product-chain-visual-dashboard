// 经营目标、岗位目标均在离开输入框时保存。
function ptYearSelect(id){
 return `<label class="lt-year-field"><select id="${id}" aria-label="目标年度">${dashboardYears(1).map(y=>`<option value="${y}">${y}年</option>`).join('')}</select></label>`;
}
function ptInput(label,value,attrs='',digits=0,unit='个'){
 const input=`<input class="lt-target-input" type="number" min="0" step="${digits?10**-digits:1}" value="${value??''}" placeholder="请输入数值" aria-label="${esc(label)}" ${attrs}>`;
 return smTargetCell(input,unit,value);
}
function ptTable(title,labels,rows){
 return `<div class="cec-table-scroll"><table class="cec-table pt-grid" aria-label="${title}"><thead><tr>${labels.map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

// 公司整体的年度经营指标与各周期等级目标沿用各自的数据源。
const ptBusiness=registerProductTarget({
 id:'pt-business-page',controls:ptYearSelect('pt-business-year'),
 markup:'<section class="lt-panel"><div id="pt-business-table"></div><p class="pt-message" role="status"></p></section>',
 onShow(){ptBusinessYear.value=ptState.year;ptRenderBusiness()}
});
const ptBusinessYear=$('#pt-business-year');
const ptBusinessPeriods=[...ptQuarters.map((label,i)=>['quarter'+(i+1),label]),['year1','年度目标']];
const ptAnnualFields={efficiency:['单品品效',2,'w'],price:['平均单价',2,'元']};
function ptBusinessField(field,period,periodName,value){
 const [label,digits=0]=ptAnnualFields[field]??[field.slice(3)+'级（个）'];
 const attrs=`data-pt-period="${period}" data-field="${field}" max="${digits?99999999:199998}"`;
 return '<td>'+ptInput(['公司整体',periodName,label].join(' '),value,attrs,digits,ptAnnualFields[field]?.[2])+'</td>';
}
function ptSaTotal(row){
 return Number.isFinite(row?.hitS)&&Number.isFinite(row?.hitA)?fmt(row.hitS+row.hitA):'—';
}
function ptRenderBusiness(){
 const year=ptState.year,annual=ptBusinessTargets(year),records=ptAllGradeTargets(year);
 const fields=Object.keys(ptAnnualFields);
 const annualCells=fields.map(key=>ptBusinessField(key,'year1','年度',annual[key])).join('');
 const grades=kpmGradeOrder.map(level=>{
  const key='hit'+level;
  const cells=ptBusinessPeriods.map(([period,label])=>ptBusinessField(key,period,label,records[period]?.[key])).join('');
  return `<tr><th scope="row">${level}级</th>${cells}</tr>`;
 }).join('');
 const totals=ptBusinessPeriods.map(([period])=>`<td data-pt-sa="${period}">${ptSaTotal(records[period])}</td>`).join('');
 $('#pt-business-table').innerHTML=ptTable('年度经营指标',['年度经营指标',...fields.map(key=>ptAnnualFields[key][0])],
  `<tr><th scope="row">公司整体</th>${annualCells}</tr>`)+
  ptTable('全部产品等级数量',['全部产品等级数量（个）',...ptBusinessPeriods.map(([,label])=>label)],
   grades+`<tr class="pt-sa-total"><th scope="row">SA（S＋A）</th>${totals}</tr>`);
 ptBusiness.querySelector('.pt-message').textContent='';
}
ptBusiness.addEventListener('change',event=>{
 const input=event.target,{field,ptPeriod}=input.dataset;
 if(!ptPeriod)return;
 const msg=ptBusiness.querySelector('.pt-message');
 msg.classList.add('red');input.setAttribute('aria-invalid','true');
 if(!input.validity.valid){
  const digits=ptAnnualFields[field]?.[1];
  msg.textContent='请填写 0 至 '+input.max+' 的'+(digits?'数值，最多 '+digits+' 位小数':'整数');
  return;
 }
 const year=+ptBusinessYear.value,annual=Object.hasOwn(ptAnnualFields,field);
 const key=annual?'business/'+year:ptDashboardKey(year,'');
 try{
  const data=annual?ptRead(key,{}):ptAllGradeTargets(year);
  const row=annual?(data.all=ptBusinessTargets(year)):(data[ptPeriod]??={});
  row[field]=input.value===''?null:input.valueAsNumber;
  ptWrite(key,data);
  if(!annual)ptBusiness.querySelector(`[data-pt-sa="${ptPeriod}"]`).textContent=ptSaTotal(row);
 }catch{msg.textContent='保存失败，请检查浏览器存储空间';return}
 input.removeAttribute('aria-invalid');msg.classList.remove('red');msg.textContent='已自动保存';
 ptRefresh(key);
});
ptBusinessYear.addEventListener('change',()=>{ptState.year=+ptBusinessYear.value;ptRenderBusiness()});
