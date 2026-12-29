function ptPlanHeaders(){
 return ['年度','链群','计划',...ptQuarters,'年度目标','类型'];
}
function ptPlanTemplate(grid){
 const {year}=ptState;
 const rows=grid.map(({chain,label,values,annual,type})=>
  [year,chain,label,...values.map(v=>v??''),annual??'',type]);
 downloadImportTemplate(ptPlanHeaders(),rows,'企划任务-'+year+'年-全链群',{
  layout:{dataExport:true,frozenColumns:3,widths:[12,18,22,12,12,12,12,16,14]}
 });
}
// 只更新模板中明确填写的数值，整份校验通过后再写入。
async function ptImportPlan(file,grid){
 try{
  if(!/\.xlsx$/i.test(file.name)||file.size>5*1024*1024)throw Error('请选择 5 MB 以内的 xlsx 文件');
  const [header,...rows]=await cwReadXlsx(await file.arrayBuffer());
  if(grid!==ptGrid)return;
  const headers=ptPlanHeaders();
  if(!header||headers.some((h,i)=>header[i]!==h)||header.length!==headers.length)throw Error('表头不符，请下载当前页签模板');
  const seen=new Set(),edits=[];
  for(const cells of rows){
   const fail=msg=>{throw Error('第 '+cells.sourceRow+' 行，'+msg)};
   const [year,chain,label]=cells.slice(0,3).map(v=>String(v??'').trim());
   if(year!==String(ptState.year))fail('年度与当前选择不符');
   const type=String(cells[8]??'').trim();
   const row=grid.find(r=>r.label===label&&r.chain===chain&&(r.type||'')===type);
   if(!row)fail('链群与计划不匹配');
   if(seen.has(row))fail('同一目标重复填写');
   seen.add(row);
   cells.slice(3,8).forEach((cell,i)=>{
    const raw=String(cell??'').trim();
    if(!raw)return;
    const limit=ptTaskLimit;
    if(!/^\d+$/.test(raw)||+raw>limit)fail(headers[i+3]+' 须为 0 至 '+limit+' 的整数');
    edits.push({row,q:i===4?null:i,value:+raw});
   });
  }
  if(!edits.length)throw Error('没有可导入的目标');
  ptCommitCells(ptState.year,edits);
  ptPaintPeople();
  ptFeedback('已导入 '+new Set(edits.map(e=>e.row)).size+' 条，已自动保存');
 }catch(err){if(grid===ptGrid)ptFeedback(err.message||'无法解析文件',true)}
}
