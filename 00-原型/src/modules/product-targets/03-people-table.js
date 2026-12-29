function ptGridField(grid,row,q){
 const label=[row.label,row.type||'全部',row.chain,q===null?'年度':ptQuarters[q]].filter(Boolean).join(' ');
 const value=q===null?row.annual:row.values[q];
 const attrs=`max="${ptTaskLimit}" data-pt-row="${grid.indexOf(row)}" data-pt-col="${q??'annual'}"`;
 return ptInput(label,value,attrs,0,'份');
}
function ptTaskTotal(rows,q){
 const counts=rows.map(row=>q===null?row.annual:row.values[q]);
 return counts.every(Number.isFinite)?fmt(targetSum(counts)):'—';
}
function ptTaskTable(grid){
 const q=ptState.taskPeriod===4?null:ptState.taskPeriod;
 const headers=['任务（份）','项目类型','链群合计',...ltCategories];
 const groups=ptPlanningLabels.map((label,task)=>{
  const rows=ptTaskTypes.map((type,i)=>{
   const targets=grid.filter(row=>row.task===task&&row.type===type);
   const heading=i?'':`<th scope="rowgroup" rowspan="${ptTaskTypes.length}">${esc(label)}</th>`;
   const cells=targets.map(row=>`<td>${ptGridField(grid,row,q)}</td>`).join('');
   return `<tr>${heading}<th scope="row">${type||'全部'}</th><td data-pt-task-total>${ptTaskTotal(targets,q)}</td>${cells}</tr>`;
  }).join('');
  return `<tbody>${rows}</tbody>`;
 }).join('');
 return `<table class="cec-table pt-grid pt-task-table" aria-label="企划任务 ${ptTaskPeriods[ptState.taskPeriod]}">
  <thead><tr>${headers.map(label=>`<th scope="col">${esc(label)}</th>`).join('')}</tr></thead>${groups}</table>`;
}
