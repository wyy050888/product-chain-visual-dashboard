const ptState={year:+dashboardToday().slice(0,4),
 taskPeriod:Math.floor((Number(dashboardToday().slice(5,7))-1)/3)};
const ptTaskTypes=['','自研','自选'];
const ptTaskPeriods=[...ptQuarters,'年度'];

// 企划任务按年度整体保存。各链群、类型和周期独立填写。
const ptTaskLimit=199998;
function ptChainGrid(year){
 return ptTaskTypes.flatMap(type=>{
  const tasks=ptChainTasks(year,type);
  return ltCategories.flatMap(chain=>ptPlanningLabels.map((label,i)=>({
   chain,label,type,task:i,values:tasks[chain][i].slice(0,4),annual:tasks[chain][i][4]??null
  })));
 });
}
function ptCommitCells(year,edits){
 const key=ptTaskKey(year),stored=ptRead(key,{});
 let changed=false;
 for(const {row,q,value} of edits){
  const {chain,type,task}=row;
  if((q===null?row.annual:row.values[q])===value)continue;
  const scope=type?chain+'/'+type:chain;
  (stored[scope]??=ptChainTasks(year,type)[chain])[task][q??4]=value;
  changed=true;
 }
 if(changed){ptWrite(key,stored);pcRefreshOutcomes()}
}
