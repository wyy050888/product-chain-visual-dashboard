// 月度金额按原有链群、品牌分摊规则同步，公司合计共用。利润率留空沿用明细加权值。
const salesPlanPage=registerProductChainTarget({
 id:'sales-plan-page',controls:ptYearSelect('sales-plan-year'),
 markup:`<section class="lt-panel">
  <div class="pt-sales-controls">
   <select aria-label="销售目标维度" id="sales-plan-dimension"><option value="chain">链群</option><option value="brand">品牌</option></select>
   <select aria-label="销售目标季度" id="sales-plan-quarter">${[1,2,3,4].map(q=>`<option value="${q}">Q${q}</option>`).join('')}</select>
  </div>
  <div id="sales-plan-body"></div><p class="pt-message" role="status"></p>
 </section>`,
 onShow:renderSalesPlan
});
function salesPlanScope(){
 const year=goalEditorYear($('#sales-plan-year')),dim=$('#sales-plan-dimension').value;
 return {year,dim,months:targetIndexes('quarter',+$('#sales-plan-quarter').value),names:['公司整体',...salesNames(dim)]};
}
function renderSalesPlan(){
 const {year,dim,months,names}=salesPlanScope(),grid=targetGrid(year,dim);
 const saved=salesTargetStore.years[year];
 const rows=names.map((name,i)=>{
  const control=(key,label)=>targetOperatorSelect(name+label,saved?.operators?.[name]?.[key]||'gte',`data-sales-op="${key}"`);
  const amount=m=>targetTotal(grid,i-1,[m])/100;
  const cells=months.map(m=>`<td>${ptInput(name+(m+1)+'月目标GSV',amount(m),`required max="1000000000" data-sales-month="${m}"`,2)}</td>`).join('');
  return `<tr data-plan-scope="${i}">
   <th scope="row">${esc(name)}</th><td>${control('gsv','GSV')}</td>${cells}
   <td>${targetMoney(targetTotal(grid,i-1,targetIndexes('year',1)))}</td>
   <td>${control('margin','利润率')}<input class="lt-target-input" type="number" aria-label="${esc(name)}目标利润率" placeholder="按明细汇总" value="${msGoal(name,{year})??''}" min="-100" max="100" step="0.01" data-sales-margin></td>
  </tr>`;
 }).join('');
 $('#sales-plan-body').innerHTML=ptTable('销售目标',[dim==='chain'?'链群':'品牌','GSV 条件',...months.map(m=>(m+1)+'月（万元）'),'全年（万元）','目标利润率（%）'],rows);
 salesPlanPage.querySelector('.pt-message').textContent='';
}
salesPlanPage.addEventListener('change',({target:input})=>{
 const row=input.closest('[data-plan-scope]');
 if(!row){renderSalesPlan();return}
 const {year,dim,names}=salesPlanScope(),index=+row.dataset.planScope,name=names[index];
 const message=salesPlanPage.querySelector('.pt-message');
 message.classList.add('red');
 if(!input.validity.valid){message.textContent=input.validationMessage;return}
 const updated=targetClone(salesTargetStore),record=updated.years[year]??={};
 const chain=targetClone(targetGrid(year,'chain')),brand=targetClone(targetGrid(year,'brand'));
 if(input.dataset.salesOp){
  const ops=record.operators??={};
  (ops[name]??={})[input.dataset.salesOp]=input.value;
 }else if(input.hasAttribute('data-sales-margin')){
  const rates=record.profitRates??={};
  if(input.value==='')delete rates[name];
  else rates[name]=input.valueAsNumber;
 }else{
  const m=+input.dataset.salesMonth;
  const grid=dim==='chain'?chain:brand,other=dim==='chain'?brand:chain;
  const cents=Math.round(input.valueAsNumber*100);
  if(index)grid[index-1][m]=cents;
  else splitTarget(cents,grid.map(r=>r[m])).forEach((v,i)=>grid[i][m]=v);
  splitTarget(targetTotal(grid,-1,[m]),other.map(r=>r[m])).forEach((v,i)=>other[i][m]=v);
 }
 if(!validTargetGrid(chain)||!validTargetGrid(brand,brands.length)||!sameCompanyTargets(chain,brand)){
  message.textContent='分摊金额超出范围，请检查目标。';return;
 }
 Object.assign(record,{months:chain,brandMonths:brand,revision:(record.revision||0)+1,updatedAt:new Date().toISOString()});
 try{localStorage.setItem(salesTargetKey,JSON.stringify(updated))}
 catch{message.textContent='保存失败，请检查浏览器存储空间';return}
 salesTargetStore=updated;
 if(input.hasAttribute('data-sales-month')){
  const grid=dim==='chain'?chain:brand;
  for(const item of salesPlanPage.querySelectorAll('[data-plan-scope]')){
   const i=+item.dataset.planScope-1;
   for(const field of item.querySelectorAll('[data-sales-month]'))field.value=targetTotal(grid,i,[+field.dataset.salesMonth])/100;
   item.cells[5].textContent=targetMoney(targetTotal(grid,i,targetIndexes('year',1)));
  }
 }
 message.classList.remove('red');message.textContent='已自动保存';
 renderSales();
});
