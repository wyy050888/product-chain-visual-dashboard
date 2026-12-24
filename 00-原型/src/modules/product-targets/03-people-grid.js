// 企划按链群、季度和人员保存，迭代上品仍由各链群共用个人月度值。
const ptToday=dashboardToday();
const ptState={year:+ptToday.slice(0,4),chain:ltCategories[0],allocation:false};
function ptPeriodGrid(month,chain){
 const {year,allocation}=ptState;
 const q=Math.ceil(month/3),period={year,mode:'month',value:month};
 const names=ptRoster(chain);
 if(!allocation){
  const {plans,legacy}=ptPlanningQuarter(year,q,names);
  return {key:ptPlanningKey(year,q,chain),names,labels:ptPlanningLabels,saved:plans[chain],legacy};
 }
 const peopleKey='iteration/'+year+'/'+q;
 const key=ptAllocationKey(period,chain);
 const labels=[...ptProjectFields.map(([,label])=>label),'迭代上品'];
 const totals=ptMonthlyGoals(period,chain);
 const people=ptIterationQuarter(year,q),pending=ptIterationQuarter(year,q,true)??people;
 const split=ptMonthlyAllocation(period,chain);
 const draftSplit=ptRead('draft/'+key,split);
 const monthIndex=(month-1)%3;
 const rows=(plans,amounts)=>Object.fromEntries(names.map(({name})=>
  [name,[...ptProjectFields.map((_,i)=>amounts[name]?.[i]??null),plans[name]?.[monthIndex]??null]]));
 const saved=rows(people,split),edited=rows(pending,draftSplit);
 const draft=JSON.stringify(edited)===JSON.stringify(saved)?null:edited;
 return {key,peopleKey,year,q,monthIndex,names,labels,totals,saved,draft};
}
// 只更新当前链群的企划；立项与上品按原规则处理配平和暂存。
function ptStoreGrid(grid,live,edited){
 const {key,peopleKey,year,q,monthIndex,totals,names}=grid;
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const previous=grid.draft||grid.saved;
 if(same(grid.saved,live)&&same(previous,edited))return;
 if(!totals){
  ptWrite(key,live);
  grid.saved=live;
  return;
 }
 const split=data=>Object.fromEntries(names.map(({name})=>[name,data[name].slice(0,totals.length)]));
 const allocated=split(live),pendingSplit=split(edited);
 if(!same(allocated,split(grid.saved)))ptWrite(key,allocated);
 if(same(allocated,pendingSplit))localStorage.removeItem(ptPrefix+'draft/'+key);
 else ptWrite('draft/'+key,pendingSplit);
 const saved=ptIterationQuarter(year,q),draft=ptIterationQuarter(year,q,true)??structuredClone(saved);
 let changed=false;
 for(const {name} of names){
  const row=live[name];
  const unchanged=data=>row[totals.length]===data[name][totals.length];
  if(unchanged(grid.saved)&&unchanged(previous))continue;
  const current=saved[name]??=Array(3).fill(null);
  const pending=draft[name]??=[...current];
  current[monthIndex]=pending[monthIndex]=row[totals.length];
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
function ptPeopleGrid(chain=ptState.chain){
 const {year,allocation}=ptState;
 const periods=ptQuarters.map((_,q)=>(allocation?[1,2,3]:[1]).map(m=>ptPeriodGrid(q*3+m,chain)));
 const {names,labels}=periods[0][0];
 const scope=[year+'年',chain];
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
function ptCommitGrids(batches){
 for(const {grid} of batches){
  if(!grid.allocation)continue;
  const totals=grid.periods.flat().map(m=>m.totals);
  const current=totals.map((_,i)=>ptMonthlyGoals({year:ptState.year,mode:'month',value:i+1},grid.scope[1]));
  if(JSON.stringify(totals)!==JSON.stringify(current)){
   ptPaintPeople();ptFeedback('规划目标已更新，请核对后重新填写',true);return false;
  }
 }
 try{
  for(const {grid,pending} of batches)ptQuarters.forEach((_,q)=>ptWriteQuarter(grid,q,pending));
 }catch{ptFeedback('保存失败，请检查浏览器存储空间',true);return false}
 pcRefreshOutcomes();
 return true;
}
