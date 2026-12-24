function stMaterialRootGoal(year){return stStandards(year).materialRoot??5}
function scpOpenTierGoals(kind){
 const period=scpTierPeriods[kind],year=period.year,goals=scpTierGoals(kind,period),machine=kind==='machine';
 const labels={newAdmitted:'新准入',newCooperation:'新合作',ecosystem:'生态链供应商新合作',strategic:'战略供应商新合作'};
 const rules=machine?[...scpProjectStages.map(([,title,key])=>[key,'项目 · '+title]),['categoryAdmitted','三级类目 · 总准入'],['categoryCooperation','三级类目 · 总合作']]:
  [['materialRoot','一级类目 · 新增准入'],['materialAdmitted','三级类目 · 新增准入']];
 const field=(key,title,n,min)=>`<label>${title}<input required type="number" step="1" min="${min}" max="99999" name="${key}" value="${n}"></label>`;
 openModal(scpTierLabels[kind]+' · 配置目标',`<form class="scp-dialog-form">
 <h4>${scpTierPrefix(period)}目标（家）</h4><div class="scp-goal-grid">${Object.entries(goals).map(([key,n])=>field(key,labels[key],n,0)).join('')}</div>
 <h4>${year} 年${machine?'引入及类目':'准入'}标准（家）</h4><div class="scp-goal-grid">${rules.map(([key,title])=>field(key,title,stStandards(year)[key],1)).join('')}</div>
 <footer><span role="alert"></span><button class="btn primary">保存</button></footer></form>`);
 const form=$('#dialogbody form.scp-dialog-form');
 form.onsubmit=e=>{
  e.preventDefault();const data=new FormData(form);
  const result=stSave(store=>{
   const row=store.years[year]??=stDefaultYear();
   for(const key of Object.keys(goals))goals[key]=Number(data.get(key));
   if(machine&&period.mode==='year')row.resourceAnnual=goals.strategic;
   (row.tierGoals??={})[[kind,period.mode,period.value].join('.')]=goals;
   for(const [key] of rules)row.standards[key]=Number(data.get(key));
  });
  if(!result.ok){form.querySelector('[role=alert]').textContent=result.error;return}
  closeModal();scpRepaint();toast('目标已保存');
 };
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
function scpSaveEcosystem(batch){
 const years=scpEcoImports();
 for(const year of batch.years)years[year]=[];
 for(const {record} of batch.entries){
  const supplierId=scpCompanies.find(s=>s.name===record.name)?.id||'ECO-'+record.name;
  years[ssiYear(record)].push({...record,supplierId,tier:'ecosystem'});
 }
 localStorage.setItem(scpEcoKey,JSON.stringify(years));
}
function scpImportDialog(material){
 const types=material?'':`<select aria-label="合作供应商类型"><option value="ecosystem">生态链供应商</option><option value="primary">战略供应商</option></select>`;
 const note=material?'同月同指标更新原值，留空保留，填 0 表示零家。':'按类型和合作年度覆盖名单，未列出的同年记录将移除。';
 openModal(material?'导入二级供应商数据':'导入合作产品供应商',`<div class="scp-dialog-form">
 <div>${types} <button type="button" class="btn" data-template>下载模板</button></div><p>${note}</p>
 <input type="file" accept=".csv,.xlsx" aria-label="选择数据文件"><footer><div aria-live="polite" data-scp-feedback></div><button type="button" class="btn primary" data-save disabled>确认导入</button></footer></div>`);
 const root=$('#dialogbody .scp-dialog-form'),input=root.querySelector('input'),save=root.querySelector('[data-save]'),status=root.querySelector('[data-scp-feedback]'),type=root.querySelector('select');
 root.querySelector('[data-template]').onclick=()=>material?downloadImportTemplate(materialSummaryHeaders,Array.from({length:12},(_,i)=>[scpTierPeriods.material.year+'/'+String(i+1).padStart(2,'0'),'','','','','']),'二级供应商数据导入模板',{}):ssiTemplate('primary');
 let batch;
 if(type)type.onchange=()=>{save.disabled=true;input.value='';status.textContent=''};
 input.onchange=async()=>{
  const file=input.files[0];save.disabled=true;status.textContent='';if(!file)return;
  try{
   const table=material?await cwReadFile(file):await ssiReadFile(file,'primary');
   if(file!==input.files[0])return;
   batch=material?scpReadReports(table):ssiParseImport(table,'primary');
   if(batch.errors?.length)throw Error('第 '+batch.errors[0].row+' 行 '+batch.errors[0].message);
   status.textContent=material?Object.keys(batch).length+' 个月':batch.years.join('、')+' 年，共 '+batch.entries.length+' 条';
   save.disabled=false;
  }catch(err){status.textContent=err.message}
 };
 save.onclick=()=>{
  try{
   if(material)scpSaveReports(batch);
   else if(type.value==='ecosystem')scpSaveEcosystem(batch);
   else ssiCommit(batch);
   closeModal();scpRepaint();toast('导入成功');
  }catch(err){status.textContent=err.message}
 };
}
