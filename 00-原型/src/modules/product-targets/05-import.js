function ptPlanHeaders(){
 return ['年度','链群','计划','人员',...ptQuarters];
}
// 模板和导入共用人员归属。迭代上品按人保存，跨链群人员只需填一行。
function ptPlanEntries(){
 const entries=[],shared=new Map();
 for(const chain of ltCategories){
  const grid=ptPeopleGrid(chain);
  for(const plan of grid.plans){
   for(const person of plan.rows){
    const entry={grid,plan,person,chain};
    if(grid.allocation&&!plan.goals){
     if(!shared.has(person.name))shared.set(person.name,{...entry,chain:'全链群',chains:[]});
     shared.get(person.name).chains.push(chain);
    }else entries.push(entry);
   }
  }
 }
 return [...entries,...shared.values()];
}
function ptPlanTemplate(grid){
 const year=grid.scope[0];
 const rows=ptPlanEntries().map(({chain,plan,person})=>
  [year,chain,plan.label,person.displayName,...person.values.map(v=>v??'')]);
 downloadImportTemplate(ptPlanHeaders(),rows,(grid.allocation?'立项与上品-':'企划任务-')+year+'-全链群',{
  layout:{dataExport:true,frozenColumns:4,widths:[12,18,22,14,12,12,12,12]}
 });
}
// 先按年度、链群、计划、人员匹配，验证通过后自动保存。
async function ptImportPlan(file,grid){
 try{
  if(!/\.xlsx$/i.test(file.name)||file.size>5*1024*1024)throw Error('请选择 5 MB 以内的 xlsx 文件');
  const [header,...rows]=await cwReadXlsx(await file.arrayBuffer());
  if(grid!==ptGrid)return;
  const headers=ptPlanHeaders();
  if(!header||headers.some((h,i)=>header[i]!==h)||header.length!==headers.length)throw Error('表头不符，请下载当前页签模板');
  if(!rows.length)throw Error('没有可导入的计划');
  const entries=ptPlanEntries(),seen=new Set(),affected=new Set();
  for(const row of rows){
   const fail=msg=>{throw Error('第 '+row.sourceRow+' 行，'+msg)};
   const [year,chain,label,name]=row.slice(0,4).map(v=>String(v??'').trim());
   if(year!==grid.scope[0])fail('年度与当前选择不符');
   if(!grid.plans.some(p=>p.label===label))fail('计划不存在');
   // 兼容旧版单链群模板中的迭代上品行。
   const entry=entries.find(e=>e.plan.label===label&&(e.chain===chain||e.chains?.includes(chain))&&
    (e.person.displayName===name||e.person.name===name));
   if(!entry)fail('链群与人员或计划不匹配');
   if(seen.has(entry))fail('同一目标重复填写');
   seen.add(entry);
   affected.add(entry.grid);
   entry.person.values=ptQuarters.map((quarter,q)=>{
    const raw=String(row[4+q]??'').trim();
    if(!raw)return null;
    if(!/^\d+$/.test(raw)||+raw>199998)fail(quarter+' 须为 0 至 199998 的整数');
    if(entry.plan.goals&&entry.plan.goals[q]===null)fail(quarter+' 未配置规划目标');
    return +raw;
   });
  }
  const batches=[...affected].map(grid=>({grid,...ptGridCheck(grid)}));
  if(!ptCommitGrids(batches))return;
  ptPaintPeople();
  const pending=batches.filter(b=>b.pending.size).map(b=>b.grid.scope[1]);
  ptFeedback('已导入 '+seen.size+' 条，'+(pending.length?pending.join('、')+'未配平的目标已暂存':'已自动保存'),!!pending.length);
 }catch(err){if(grid===ptGrid)ptFeedback(err.message||'无法解析文件',true)}
}
