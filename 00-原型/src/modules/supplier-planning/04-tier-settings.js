function stMaterialRootGoal(year){return stStandards(year).materialRoot??5}
function scpOpenTierGoals(kind){
 const p=scpTierPeriods[kind];
 Object.assign(stEditor,{tier:kind,year:p.year,mode:p.mode,value:p.value});
 smNavigate(stRoute);
}
function scpMonthlyReports(){
 try{
  const data=JSON.parse(localStorage.getItem(materialSummaryKey)||'{}');
  if(data&&typeof data==='object'&&!Array.isArray(data)&&Object.keys(data).length)return data;
 }catch{}
 return materialSummaryDefaults();
}
function scpReadReports(table){
 const header=table.findIndex(row=>row.includes('月份'));
 if(header<0)throw Error('请使用二级供应商数据导入模板');
 const columns=materialSummaryHeaders.map(label=>table[header].indexOf(label));
 if(columns.includes(-1))throw Error('请检查表头和指标名称');
 const data={},keys=Object.keys(materialSummaryFields);
 table.slice(header+1).forEach((row,i)=>{
  const [date,...values]=columns.map(index=>String(row[index]??'').trim());
  if(!values.some(Boolean))return;
  const match=/^(\d{4})[-/](0?[1-9]|1[0-2])$/.exec(date);
  const where='第 '+(header+i+2)+' 行';
  if(!match)throw Error(where+'月份应为 YYYY/MM');
  const month=match[1]+'-'+match[2].padStart(2,'0');
  if(data[month])throw Error(where+'月份重复');
  data[month]={};
  values.forEach((value,index)=>{
   if(!value)return;
   if(!/^\d+$/.test(value)||!stInteger(Number(value)))throw Error(where+materialSummaryHeaders[index+1]+'须为 0 至 99999 的整数');
   data[month][keys[index]]=Number(value);
  });
 });
 if(!Object.keys(data).length)throw Error('文件没有可导入的月份');
 return data;
}
function scpSaveReports(data){
 const reports=JSON.parse(localStorage.getItem(materialSummaryKey)||'{}');
 for(const [month,stats] of Object.entries(data))reports[month]={...reports[month],...stats};
 localStorage.setItem(materialSummaryKey,JSON.stringify(reports));
}
function scpImportDialog(){
 const note='同月同指标更新原值，留空保留，填 0 表示零家。';
 openModal('导入二级供应商数据',`<div class="scp-dialog-form">
 <div><button type="button" class="btn" data-template>下载模板</button></div><p>${note}</p>
 <input type="file" accept=".csv,.xlsx" aria-label="选择数据文件"><footer><div aria-live="polite" data-scp-feedback></div><button type="button" class="btn primary" data-save disabled>确认导入</button></footer></div>`);
 const root=$('#dialogbody .scp-dialog-form'),input=root.querySelector('input'),save=root.querySelector('[data-save]'),status=root.querySelector('[data-scp-feedback]');
 root.querySelector('[data-template]').onclick=()=>downloadImportTemplate(materialSummaryHeaders,Array.from({length:12},(_,i)=>[scpTierPeriods.material.year+'/'+String(i+1).padStart(2,'0'),'','','','','']),'二级供应商数据导入模板',{});
 let batch;
 input.onchange=async()=>{
  const file=input.files[0];save.disabled=true;status.textContent='';if(!file)return;
  try{
   const table=await cwReadFile(file);
   if(file!==input.files[0])return;
   batch=scpReadReports(table);
   status.textContent=Object.keys(batch).length+' 个月';
   save.disabled=false;
  }catch(err){status.textContent=err.message}
 };
 save.onclick=()=>{
  try{
   scpSaveReports(batch);
   closeModal();scpRepaint();toast('导入成功');
  }catch(err){status.textContent=err.message}
 };
}
