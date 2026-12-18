function ptPlanHeaders(grid){
 return ['年度',...(grid.allocation?['链群']:[]),'计划','人员',...ptQuarters];
}
function ptPlanTemplate(grid){
 const rows=grid.plans.flatMap(({label,rows})=>rows.map(({displayName,values})=>
  [...grid.scope,label,displayName,...values.map(v=>v??'')]));
 downloadImportTemplate(ptPlanHeaders(grid),rows,(grid.allocation?'立项与上品-':'企划任务-')+grid.scope.join('-'),{layout:{dataExport:true}});
}
// 先按年度、链群、计划、人员匹配，验证通过后自动保存。
async function ptImportPlan(file,grid){
 try{
  if(!/\.xlsx$/i.test(file.name)||file.size>5*1024*1024)throw Error('请选择 5 MB 以内的 xlsx 文件');
  const [header,...rows]=await cwReadXlsx(await file.arrayBuffer());
  const headers=ptPlanHeaders(grid);
  if(!header||headers.some((h,i)=>header[i]!==h)||header.length!==headers.length)throw Error('表头不符，请下载当前页签模板');
  if(!rows.length)throw Error('没有可导入的计划');
  const pending=new Map(),offset=grid.scope.length;
  for(const row of rows){
   const fail=msg=>{throw Error('第 '+row.sourceRow+' 行，'+msg)};
   if(grid.scope.some((s,i)=>row[i]!==s))fail('年度或链群与当前选择不符');
   const plan=grid.plans.find(p=>p.label===row[offset]);
   if(!plan)fail('计划不存在');
   const name=String(row[offset+1]||'').trim();
   const person=plan.rows.find(p=>p.displayName===name||p.name===name);
   if(!person||pending.has(person))fail('人员不存在或同一计划下人员重复');
   pending.set(person,ptQuarters.map((quarter,q)=>{
    const raw=String(row[offset+2+q]??'').trim();
    if(!raw)return null;
    if(!/^\d+$/.test(raw)||+raw>199998)fail(quarter+' 须为 0 至 199998 的整数');
    if(plan.goals&&plan.goals[q]===null)fail(quarter+' 未配置规划目标');
    return +raw;
   }));
  }
  if(grid!==ptGrid)return;
  for(const [person,values] of pending)person.values=values;
  ptRenderGrid();
  ptEditPeople('已导入 '+pending.size+' 条，');
 }catch(err){if(grid===ptGrid)ptFeedback(err.message||'无法解析文件',true)}
}
