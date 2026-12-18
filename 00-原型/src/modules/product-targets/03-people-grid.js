// 企划按季，迭代上品按人按月。沿用原来的季度存储，跨链群只计一次。
const ptToday=dashboardToday();
const ptState={year:+ptToday.slice(0,4),chain:ltCategories[0],allocation:false};
const ptPlanningLabels=['市场分析报告','竞品分析报告','产品线规划'];
function ptPeriodGrid(month){
 const {year,chain,allocation}=ptState;
 const q=Math.ceil(month/3),period={year,mode:'month',value:month};
 const names=ptRoster(allocation?chain:null);
 const peopleKey='people/'+year+'/'+q;
 const key=allocation?ptAllocationKey(period,chain):peopleKey;
 const labels=allocation?[...ptProjectFields.map(([,label])=>label),'迭代上品']:ptPlanningLabels;
 const totals=allocation?ptMonthlyGoals(period,chain):null;
 const people=ptQuarter(year,q),pending=ptRead('draft/'+peopleKey,people);
 const split=allocation?ptMonthlyAllocation(period,chain):null;
 const draftSplit=allocation?ptRead('draft/'+key,split):null;
 const monthIndex=3+(month-1)%3;
 const rows=(plans,amounts)=>Object.fromEntries(names.map(({name})=>{
  const row=plans[name]||[];
  return [name,allocation?[...ptProjectFields.map((_,i)=>amounts[name]?.[i]??null),row[monthIndex]??null]:row.slice(0,3)];
 }));
 const saved=rows(people,split),edited=rows(pending,draftSplit);
 const draft=JSON.stringify(edited)===JSON.stringify(saved)?null:edited;
 return {key,peopleKey,year,q,monthIndex,names,labels,totals,saved,draft};
}
// 企划与迭代上品共用季度记录，只更新当前页签涉及的字段。
function ptStoreGrid(grid,live,edited){
 const {key,peopleKey,year,q,monthIndex,totals,names}=grid;
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const previous=grid.draft||grid.saved;
 if(same(grid.saved,live)&&same(previous,edited))return;
 if(totals){
  const split=data=>Object.fromEntries(names.map(({name})=>[name,data[name].slice(0,totals.length)]));
  const saved=split(live),pending=split(edited);
  if(!same(saved,split(grid.saved)))ptWrite(key,saved);
  if(same(saved,pending))localStorage.removeItem(ptPrefix+'draft/'+key);
  else ptWrite('draft/'+key,pending);
 }
 const saved=ptQuarter(year,q),draft=ptRead('draft/'+peopleKey,structuredClone(saved));
 let changed=false;
 for(const {name} of names){
  const row=live[name];
  const unchanged=data=>totals?row[totals.length]===data[name][totals.length]:same(row,data[name]);
  if(unchanged(grid.saved)&&unchanged(previous))continue;
  const current=saved[name]??=Array(6).fill(null);
  const pending=draft[name]??=[...current];
  for(const target of [current,pending]){
   if(totals)target[monthIndex]=row[totals.length];
   else target.splice(0,3,...row);
  }
  changed=true;
 }
 if(changed){
  ptWrite(peopleKey,saved);
  if(same(saved,draft))localStorage.removeItem(ptPrefix+'draft/'+peopleKey);
  else ptWrite('draft/'+peopleKey,draft);
 }
 grid.saved=live;
 grid.draft=same(live,edited)?null:edited;
}

// 一屏编辑四季。企划任务按季度存储，立项与上品沿用各月的数据源。
const ptQuarters=['Q1','Q2','Q3','Q4'];
function ptSum(values){
 const known=values.filter(Number.isFinite);
 return known.length?targetSum(known):null;
}
function ptPeopleGrid(){
 const {year,chain,allocation}=ptState;
 const periods=ptQuarters.map((_,q)=>(allocation?[1,2,3]:[1]).map(m=>ptPeriodGrid(q*3+m)));
 const {names,labels}=periods[0][0];
 const scope=allocation?[year+'年',chain]:[year+'年'];
 const plans=labels.map((label,j)=>{
  const goals=allocation&&j<ptProjectFields.length?periods.map(months=>ltAggregate(months.map(m=>m.totals[j])).value):null;
  const rows=names.map(({name,displayName})=>{
   const values=periods.map(months=>ptSum(months.map(m=>(m.draft||m.saved)[name][j])));
   return {name,displayName,values};
  });
  return {label,goals,rows};
 });
 return {periods,plans,scope,allocation,draft:periods.flat().some(m=>m.draft)};
}

// 以各月剩余名额为权重，保证分完后每月合计与产品规划一致。
function ptSplitQuarter(values,goals){
 const remaining=goals.slice();
 return values.map(value=>{
  if(value===null)return goals.map(()=>null);
  const parts=splitTarget(value,remaining);
  parts.forEach((n,i)=>remaining[i]-=n);
  return parts;
 });
}
// 按计划、季度独立生效。未配平的数字先暂存，不能用它们分摊月度目标。
function ptWriteQuarter(grid,q,pending){
 const months=grid.periods[q];
 const data=months.map(m=>structuredClone(m.draft||m.saved));
 const live=months.map(m=>structuredClone(m.saved));
 grid.plans.forEach(({rows,goals},j)=>{
  if(goals&&goals[q]===null)return;
  const values=rows.map(row=>row.values[q]);
  const changed=rows.map(({name},i)=>values[i]!==ptSum(data.map(d=>d[name][j])));
  const ready=!pending.has(j+'-'+q);
  const misaligned=goals&&months.some((m,i)=>targetSum(rows.map(({name})=>data[i][name][j]??0))!==m.totals[j]);
  const parts=goals&&ready&&(changed.some(Boolean)||misaligned)?ptSplitQuarter(values,months.map(m=>m.totals[j])):null;
  rows.forEach(({name},i)=>{
   data.forEach((d,k)=>{
    if(parts)d[name][j]=parts[i][k];
    else if(changed[i])d[name][j]=grid.allocation?ltMonthValue(values[i],k+1):values[i];
    if(ready)live[k][name][j]=d[name][j];
   });
  });
 });
 months.forEach((m,i)=>ptStoreGrid(m,live[i],data[i]));
}
function ptCommitGrid(grid,pending){
 if(grid.allocation){
  const goals=g=>JSON.stringify(g.periods.flat().map(m=>m.totals));
  if(goals(grid)!==goals(ptPeopleGrid())){
   ptPaintPeople();ptFeedback('规划目标已更新，请核对后重新填写',true);return false;
  }
 }
 try{
  ptQuarters.forEach((_,q)=>ptWriteQuarter(grid,q,pending));
 }catch{ptFeedback('保存失败，请检查浏览器存储空间',true);return false}
 pcRefreshOutcomes();
 return true;
}
