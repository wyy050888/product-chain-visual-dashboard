// 月目标按万元、百分数录入。季度与年度均先合计金额，利润率展示时才舍入。
const newGoalKey=year=>'new-sales/'+year;
function newSalesPlan(year){
 const saved=ptRead(newGoalKey(year),null);
 const months=Array.from({length:12},(_,i)=>{
  const row=saved?.months?.[i];
  if(!row&&+year===2026)return {gsv:6000,margin:15};
  return {gsv:row?.gsv??null,margin:row?.margin??null};
 });
 const quarters=[0,3,6,9].map(i=>newSalesAggregate(months.slice(i,i+3)));
 return {months,quarters,annual:newSalesAggregate(quarters)};
}
function newSalesAggregate(rows){
 const gsv=rows.every(r=>Number.isFinite(r.gsv))?Math.round(rows.reduce((sum,r)=>sum+r.gsv,0)*100)/100:null;
 const margin=gsv>0&&rows.every(r=>!r.gsv||Number.isFinite(r.margin))?
  rows.reduce((sum,r)=>sum+(r.gsv?r.gsv*r.margin:0),0)/gsv:null;
 return {gsv,margin};
}
function nspPeriodGoal(mode,end){
 const year=end.slice(0,4),month=+end.slice(5,7),quarter=Math.ceil(month/3),plan=newSalesPlan(year);
 const values=mode==='year'?plan.annual:mode==='quarter'?plan.quarters[quarter-1]:plan.months[month-1];
 return {...values,label:mode==='year'?year.slice(-2)+'年':mode==='quarter'?'Q'+quarter:month+'月'};
}

const newSalesSettings=brcRegisterTargetSection('new',{
 id:'new-sales-goals',title:'新品销售目标',
 controls:`<select id="new-sales-year" aria-label="新品销售目标年度">${dashboardYears(1).map(y=>`<option>${y}</option>`).join('')}</select>`,
 markup:'<div class="cec-table-scroll"></div><p class="pt-message" role="status"></p>',
 onShow:renderNewSalesGoals
});
const newSalesYear=$('#new-sales-year');
function newSalesTotalCells(label,values){
 return `<th scope="row">${label}</th><td>${values.gsv===null?'—':fmt(values.gsv,2)}</td><td>${values.margin===null?'—':fmt(values.margin,2)+'%'}</td>`;
}
function renderNewSalesGoals(){
 const plan=newSalesPlan(goalEditorYear(newSalesYear)),pane=newSalesSettings.pane;
 const headers=[['gsv','新品总目标GSV（万元）'],['margin','新品总目标利润率（%）']];
 const cols=headers.map(([,label])=>`<th scope="col">${label}</th>`).join('');
 const rows=plan.months.map((row,i)=>{
  const cells=headers.map(([key,label])=>`<td>${ptInput((i+1)+'月 '+label,row[key],`data-new-goal="${key}" data-month="${i}" max="${key==='gsv'?99999999:100}"`,2)}</td>`).join('');
  const quarter=(i+1)/3;
  return `<tr><th scope="row">${i+1}月</th>${cells}</tr>`+(Number.isInteger(quarter)?`<tr data-new-total="${quarter}"></tr>`:'');
 }).join('');
 pane.querySelector('.cec-table-scroll').innerHTML=`<table class="cec-table pt-grid" aria-label="新品销售目标"><thead><tr><th scope="col">月份</th>${cols}</tr></thead><tbody>${rows}</tbody><tfoot><tr data-new-total="year"></tr></tfoot></table>`;
 pane.querySelector('.pt-message').textContent='';
 newSalesRenderTotals(plan);
}
function newSalesRenderTotals(plan){
 for(const tr of newSalesSettings.pane.querySelectorAll('[data-new-total]')){
  const q=tr.dataset.newTotal;
  tr.innerHTML=q==='year'?newSalesTotalCells('年度合计',plan.annual):newSalesTotalCells('Q'+q+' 合计',plan.quarters[q-1]);
 }
}
newSalesYear.addEventListener('change',renderNewSalesGoals);
newSalesSettings.pane.addEventListener('change',event=>{
 const input=event.target,{newGoal,month}=input.dataset;
 if(!newGoal)return;
 const msg=newSalesSettings.pane.querySelector('.pt-message'),year=newSalesYear.value;
 msg.classList.add('red');
 if(!input.validity.valid){
  input.setAttribute('aria-invalid','true');
  msg.textContent=newGoal==='margin'?'请输入 0 至 100 的百分数，最多两位小数':'请输入非负金额，最多两位小数';return;
 }
 const {months}=newSalesPlan(year);
 months[month][newGoal]=input.value===''?null:input.valueAsNumber;
 try{ptWrite(newGoalKey(year),{months})}catch{msg.textContent='保存失败，请检查浏览器存储空间';return}
 input.removeAttribute('aria-invalid');
 newSalesRenderTotals(newSalesPlan(year));
 msg.classList.remove('red');msg.textContent='已自动保存';
 renderAll(['new']);pcRefreshOutcomes();
});
window.addEventListener('storage',event=>{
 if(!event.key?.startsWith(ptPrefix+'new-sales/'))return;
 if(!newSalesSettings.pane.hidden)renderNewSalesGoals();
 renderAll(['new']);
});
