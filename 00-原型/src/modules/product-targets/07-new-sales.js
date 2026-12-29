// 只继承原来明确填在链群汇总下的月目标，不拆分公司总额或叠加个人值。
const newGoalKey=(year,chain)=>'new-sales/'+year+'/'+chain;
function newSalesMonths(year,chain){
 const saved=ptRead(newGoalKey(year,chain),null)?.months;
 const legacy=saved?null:ptRead(ptDashboardKey(year,chain),{});
 return Array.from({length:12},(_,i)=>{
  const row=saved?.[i]??legacy?.['month'+(i+1)];
  return {gsv:row?.gsv??null,margin:row?.margin??null};
 });
}
function newSalesRollup(months){
 const quarters=[0,3,6,9].map(i=>newSalesAggregate(months.slice(i,i+3)));
 return {months,quarters,annual:newSalesAggregate(quarters)};
}
function newSalesPlan(year,categories=ltCategories){
 const byChain=ltCategories.filter(chain=>categories.includes(chain))
  .map(chain=>({chain,...newSalesRollup(newSalesMonths(year,chain))}));
 // 全链群尚未拆分的月份沿用原总目标。任一链群开始填报后，合计只看该月的链群配置。
 const company=byChain.length===ltCategories.length;
 const original=company?ptRead('new-sales/'+year,null)?.months:null;
 const months=Array.from({length:12},(_,i)=>{
  const rows=byChain.map(p=>p.months[i]);
  if(company&&rows.every(row=>row.gsv===null&&row.margin===null)){
   const row=original?.[i]??(+year===2026?{gsv:6000,margin:15}:null);
   return {gsv:row?.gsv??null,margin:row?.margin??null};
  }
  return rows.length===1?rows[0]:newSalesAggregate(rows);
 });
 return {byChain,...newSalesRollup(months)};
}
// 缺失目标不按零处理。跨月和跨链群均以目标 GSV 加权，展示时才舍入。
function newSalesAggregate(rows){
 if(!rows.length)return {gsv:null,margin:null};
 const gsv=rows.every(r=>Number.isFinite(r.gsv))?Math.round(rows.reduce((sum,r)=>sum+r.gsv,0)*100)/100:null;
 const margin=gsv>0&&rows.every(r=>!r.gsv||Number.isFinite(r.margin))?
  rows.reduce((sum,r)=>sum+(r.gsv?r.gsv*r.margin:0),0)/gsv:null;
 return {gsv,margin};
}
// 季度、年度独立保存。旧月表只在首次配置前提供初始值。
function ptPeriodKey(period){
 return period.mode==='year'?'year1':'quarter'+(period.mode==='month'?Math.ceil(period.value/3):period.value);
}
// 仅用于 2026 年未填报的范围。年度与季度分别取值，手动清空的目标不回填。
const ptRevenueSamples={
 '':{share:25},
 自研:{gsv:10800,annual:43200,margin:16,share:30},
 自选:{gsv:7200,annual:28800,margin:13.5,share:20},
 环境:{gsv:4500,annual:18000,margin:16},
 清洁:{gsv:6300,annual:25200,margin:15},
 厨电:{gsv:4500,annual:18000,margin:14},
 '个护&健康':{gsv:2700,annual:10800,margin:15},
 '自研/环境':{gsv:2700,annual:10800,margin:17},
 '自选/环境':{gsv:1800,annual:7200,margin:14.5},
 '自研/清洁':{gsv:3780,annual:15120,margin:16},
 '自选/清洁':{gsv:2520,annual:10080,margin:13.5},
 '自研/厨电':{gsv:2700,annual:10800,margin:15},
 '自选/厨电':{gsv:1800,annual:7200,margin:12.5},
 '自研/个护&健康':{gsv:1620,annual:6480,margin:16},
 '自选/个护&健康':{gsv:1080,annual:4320,margin:13.5}
};
const ptGradeSamples={
 自研:[{S:3,A:5,B:6,C:5},{S:12,A:20,B:24,C:20}],
 自选:[{S:1,A:3,B:6,C:3},{S:4,A:12,B:24,C:12}]
};
function ptGoalRows(group,year,scope){
 const saved=ptRead([group,year,scope||'全部'].join('/'),null);
 if(saved)return saved;
 const sales=group==='new-revenue',sample=sales&&+year===2026?ptRevenueSamples[scope]:null;
 const grades=group==='new-grades'&&+year===2026?ptGradeSamples[scope]:null;
 const hasMonthly=scope&&ltCategories.includes(scope)&&sales&&
  (ptRead(newGoalKey(year,scope),null)?.months||Object.keys(ptRead(ptDashboardKey(year,scope),{})).some(k=>k.startsWith('month')));
 const legacy=sales&&(!scope||hasMonthly)?newSalesPlan(year,scope?[scope]:ltCategories):null;
 const levels=group==='new-grades'&&!scope&&(+year===2026||ptRead('performance/structurePlan/'+year,null))?performancePlan('structurePlan',year):null;
 return Object.fromEntries(['quarter1','quarter2','quarter3','quarter4','year1'].map((key,i)=>{
  if(legacy)return [key,{...(!scope&&sample?{share:sample.share}:{}),...(i===4?legacy.annual:legacy.quarters[i])}];
  if(sample){
   const {annual,...row}=sample;
   if(i===4)row.gsv=annual;
   return [key,row];
  }
  if(grades)return [key,{...grades[Number(i===4)]}];
  if(levels)return [key,Object.fromEntries(kpmGradeOrder.map(k=>[k,i===4?levels[k].annual:levels[k].counts[i]]))];
  return [key,{}];
 }));
}
function ptGradeMatrix(year){
 return ['','自研','自选'].map(scope=>{
  const data=ptGoalRows('new-grades',year,scope),title=scope||'公司整体';
  const rows=kpmGradeOrder.map(key=>{
   const label=key+'级';
   const cells=['quarter1','quarter2','quarter3','quarter4','year1'].map((period,i)=>{
    const attrs=`data-matrix="new-grades" data-scope="${esc(scope)}" data-key="${key}" data-cycle="${period}" max="99999999"`;
    return '<td>'+ptInput([title,label,ptQuarters[i]||'年度'].join(' '),data[period]?.[key],attrs)+'</td>';
   });
   return `<tr><th scope="row">${label}</th>${cells.join('')}</tr>`;
  }).join('');
  return ptTable(title+'上新产品结构目标',[title,...ptQuarters,'年度目标'],rows);
 }).join('');
}
// 单维目标沿用原存储键，交叉目标单独保存，不回退到上级目标。
const ptSalesScope=(type,chain)=>[type,chain].filter(Boolean).join('/');
const ptSalesCycles={quarter1:'Q1',quarter2:'Q2',quarter3:'Q3',quarter4:'Q4',year1:'年度'};
function ptSalesCell(name,value,attrs,unit){
 return '<td>'+ptInput(name+'（'+(unit==='w'?'万元':unit)+'）',value,attrs,2,unit)+'</td>';
}
function ptSalesMatrix(year,cycle){
 const columns=['',...ltCategories],types=['','自研','自选'];
 const ranges=types.map(type=>columns.map(chain=>{
  const scope=ptSalesScope(type,chain);
  return {scope,values:ptGoalRows('new-revenue',year,scope)[cycle]||{}};
 }));
 const metrics=[['gsv','新品 GSV','w'],['margin','新品利润率','%'],['share','新品 GSV 占比','%']];
 const rows=metrics.map(([key,label,unit])=>types.map((type,i)=>{
  const heading=i?'':`<th rowspan="${types.length}">${label}</th>`;
  const cells=ranges[i].map(({scope,values},j)=>{
   if(key==='share'&&j)return '<td class="pt-inapplicable" aria-label="不按链群设置">—</td>';
   const attrs=`data-matrix="new-revenue" data-scope="${esc(scope)}" data-key="${key}" data-cycle="${cycle}" max="${key==='gsv'?99999999:100}"`;
   const name=[ptSalesCycles[cycle],label,type||'全部',columns[j]||'全部链群'].join(' ');
   return ptSalesCell(name,values[key],attrs,unit);
  }).join('');
  return `<tr>${heading}<th scope="row">${type||'全部'}</th>${cells}</tr>`;
 }).join('')).join('');
 return ptTable('新品销售目标 '+ptSalesCycles[cycle],['指标','项目类型','全部链群',...ltCategories],rows);
}
function ptBindGoalMatrix(pane,field){
 pane.addEventListener('change',event=>{
  const input=event.target,{matrix,scope,key,cycle}=input.dataset;
  if(!matrix)return;
  const msg=pane.querySelector('.pt-message'),year=field.value;
  msg.classList.add('red');
  if(!input.validity.valid){
   input.setAttribute('aria-invalid','true');
   msg.textContent='请填写 0 至 '+input.max+' 的'+(input.step==='1'?'整数':'数值，最多两位小数');return;
  }
  const data=ptGoalRows(matrix,year,scope);
  (data[cycle]??={})[key]=input.value===''?null:input.valueAsNumber;
  try{ptWrite([matrix,year,scope||'全部'].join('/'),data)}catch{input.setAttribute('aria-invalid','true');msg.textContent='保存失败，请检查浏览器存储空间';return}
  input.removeAttribute('aria-invalid');msg.classList.remove('red');msg.textContent='已自动保存';
  renderAll(['new']);pcRefreshOutcomes();
  if(matrix==='new-revenue')window.dispatchEvent(new Event('new-revenue-updated'));
 });
}
function nspPeriodGoal(mode,end,categories=ltCategories,type=''){
 const period=pcPeoplePeriod(mode,end),key=ptPeriodKey(period);
 const company=ltCategories.every(c=>categories.includes(c));
 const label=mode==='year'?end.slice(2,4)+'年':'Q'+key.slice(-1);
 const empty={gsv:null,margin:null,share:null,label};
 if(!['quarter','year'].includes(mode)||!categories.length)return empty;
 const rows=(company?['']:categories).map(chain=>ptGoalRows('new-revenue',period.year,ptSalesScope(type,chain))[key]||{});
 const values=rows.length===1?rows[0]:newSalesAggregate(rows);
 return {...empty,...values,share:company?values.share??null:null};
}
function nspGoalScope(){
 const {category,allowed,developmentType}=nspDrawerFilters();
 if(Object.keys(nspDefaultFilters).some(k=>k!=='developmentType'&&pfSelected(nspFilters[k]).length))return {categories:[],type:''};
 const categories=ltCategories.filter(c=>(!allowed||allowed.includes(c))&&pfIncludes(category,c));
 const types=['自研','自选'].filter(t=>pfIncludes(developmentType,t));
 return {categories:types.length?categories:[],type:types.length===1?types[0]:''};
}

const newSalesSettings=brcRegisterTargetSection('new',{
 id:'new-sales-goals',title:'新品销售目标',
 controls:`<select id="new-sales-year" aria-label="新品销售目标年度">${dashboardYears(1).map(y=>`<option>${y}</option>`).join('')}</select>`,
 markup:`<div class="sm-target-options" id="new-sales-cycles" role="group" aria-label="目标周期">
  ${Object.entries(ptSalesCycles).map(([key,label])=>`<button type="button" data-sales-cycle="${key}">${label}</button>`).join('')}
 </div><div id="new-sales-goals"></div><p class="pt-message" role="status"></p>`,
 onShow:renderNewSalesGoals
});
const newSalesYear=$('#new-sales-year');
let newSalesCycle='quarter'+Math.ceil(Number(dashboardToday().slice(5,7))/3);
$('#new-sales-cycles').addEventListener('click',event=>{
 const cycle=event.target.dataset.salesCycle;
 if(!cycle||cycle===newSalesCycle)return;
 newSalesCycle=cycle;
 renderNewSalesGoals();
});
function renderNewSalesGoals(){
 const year=goalEditorYear(newSalesYear),pane=newSalesSettings.pane;
 for(const button of pane.querySelectorAll('[data-sales-cycle]'))button.setAttribute('aria-pressed',String(button.dataset.salesCycle===newSalesCycle));
 pane.querySelector('#new-sales-goals').innerHTML=ptSalesMatrix(year,newSalesCycle);
 pane.querySelector('.pt-message').textContent='';
}
newSalesYear.addEventListener('change',renderNewSalesGoals);
ptBindGoalMatrix(newSalesSettings.pane,newSalesYear);
ptBindGoalMatrix(structureSettings.pane,$('#structure-target-year'));
window.addEventListener('storage',event=>{
 if(!event.key||event.key.startsWith(ptPrefix+'new-revenue/'))window.dispatchEvent(new Event('new-revenue-updated'));
 if(!['new-revenue/','new-grades/'].some(prefix=>event.key?.startsWith(ptPrefix+prefix)))return;
 if(!newSalesSettings.pane.hidden)renderNewSalesGoals();
 if(!structureSettings.pane.hidden)renderStructureGoals();
 renderAll(['new']);
});
