function pcKpiUploadResult({profiles,issues}){
 const count=profiles.reduce((sum,p)=>sum+p.items.length,0);
 const rows=profiles.map(p=>`<tr><th scope="row">${esc(p.owner)}</th><td>${esc(p.sheet)}</td><td>${esc(p.items.map(i=>i.name).join('、'))}</td></tr>`).join('');
 return `<section><h3>文件检查结果</h3><p>${count?'可使用 '+profiles.length+' 张工作表，共 '+count+' 项绩效指标。':'没有可使用的绩效指标，请修改文件后重新导入。'}</p>
  ${issues.length?`<div class="pc-kpi-issues"><strong>${issues.length} 张工作表未采用</strong><ul>${issues.map(x=>`<li><b>${esc(x.sheet)}</b> · ${esc(x.reason)}</li>`).join('')}</ul></div>`:''}
  ${count?`<details><summary>查看人员或岗位对应的指标</summary><table class="pc-kpi-matches"><thead><tr><th>人员或岗位</th><th>来源工作表</th><th>绩效指标</th></tr></thead><tbody>${rows}</tbody></table></details>`:''}</section>`;
}

function pcOpenKpiUpload(context,refresh){
 const {state,department}=context;
 const date=state.mode==='month'?uiNaturalPeriodRange(pcRatingMonth(state)).start:shiftDate(state.week,3);
 const quarter=pcKpiQuarter(date),period=pcKpiDepartments[department]+' · '+quarter.replace('-Q',' 年第 ')+' 季度';
 const historyModule=period+'绩效表';
 const root=document.createElement('dialog');
 root.className='gd-task-entry-dialog ui-import-modal pc-kpi-upload';
 root.setAttribute('aria-labelledby','pc-kpi-upload-title');
 root.innerHTML=`<header><h2 id="pc-kpi-upload-title">导入季度绩效表</h2>
  <button type="button" class="link" data-ui-import-history="${esc(historyModule)}" data-ui-import-count-unit="工作表">导入记录</button>
  <button type="button" class="ui-history-close" aria-label="关闭" data-kpi-close>×</button></header>
  <div class="gd-task-entry-body pc-kpi-body"><div><p>${esc(period)}</p>
  <p class="pc-kpi-current" hidden></p></div>
  <input type="file" accept=".xlsx" aria-label="选择季度绩效表" data-upload-hint="支持 .xlsx，最大 5MB">
  <div data-kpi-preview aria-live="polite"></div><p class="pc-kpi-save-error" role="alert" hidden></p></div>
  <footer><button type="button" class="btn" data-kpi-close>取消</button><button type="button" class="btn primary" disabled>确认导入</button></footer>`;
 document.body.append(root);
 const input=root.querySelector('input'),preview=root.querySelector('[data-kpi-preview]'),save=root.querySelector('.primary');
 const alert=root.querySelector('[role=alert]'),closeButtons=root.querySelectorAll('[data-kpi-close]');
 closeButtons.forEach(button=>button.onclick=()=>root.close());
 root.addEventListener('close',()=>root.remove(),{once:true});
 uiUploadMount(input);
 root.showModal();
 const current=root.querySelector('.pc-kpi-current');
 const showCurrent=()=>{
  const previous=pcKpiBook(department,quarter);
  current.hidden=!previous;
  if(previous)current.textContent='确认导入后将替换 '+previous.file;
 };
 showCurrent();
 pcKpiRestore(department).then(showCurrent);
 let draft,sequence=0,saving=false;
 const recordBatch=(successCount,message)=>{
  const errors=(draft?.issues||[]).map(({sheet,reason})=>({field:sheet,message:reason}));
  if(message)errors.push({message});
  const rows=draft?draft.profiles.length+draft.issues.length:null;
  uiRecordImport(input,{module:historyModule,countUnit:'工作表',rows,successCount,errors});
 };
 root.addEventListener('cancel',event=>{if(saving)event.preventDefault()});
 input.onchange=async()=>{
  const token=++sequence,file=input.files[0];
  draft=null;save.disabled=true;preview.textContent='';alert.hidden=true;save.textContent='确认导入';
  if(!file)return;
  try{
   if(!/\.xlsx$/i.test(file.name)||file.size>5*1024*1024)throw Error('请选择 5MB 以内的 .xlsx 文件');
   preview.textContent='正在读取工作表…';
   const sheets=await cwReadXlsx(await file.arrayBuffer(),{allSheets:true,formulaValues:true});
   if(token!==sequence||!root.open)return;
   draft={file:file.name,...pcKpiParse(sheets,department,quarter)};
   preview.innerHTML=pcKpiUploadResult(draft);
   save.disabled=!draft.profiles.length;
   if(save.disabled)recordBatch(0,draft.issues.length?'':'未找到可导入的工作表');
  }catch(e){
   if(token!==sequence||!root.open)return;
   preview.textContent=e.message;recordBatch(0,e.message);
  }
 };
 save.onclick=async()=>{
  if(saving||!draft?.profiles.length)return;
  saving=true;save.disabled=true;save.textContent='正在导入…';alert.hidden=true;
  const history=root.querySelector('[data-ui-import-history]');
  history.disabled=true;
  input.closest('.ui-upload-field').inert=true;
  closeButtons.forEach(button=>button.disabled=true);
  try{await pcKpiSaveBook(department,quarter,draft)}
  catch(error){
   const reason=error?.name==='QuotaExceededError'?'浏览器存储空间不足。':error?.name==='SecurityError'?'浏览器阻止了此页面保存数据。':'浏览器暂时无法保存这份绩效表。';
   recordBatch(0,reason);
   alert.textContent=reason+'文件已保留在此窗口，可直接重试保存。';
   alert.hidden=false;save.textContent='重试保存';
   return;
  }finally{
   saving=false;save.disabled=false;history.disabled=false;input.closest('.ui-upload-field').inert=false;
   closeButtons.forEach(button=>button.disabled=false);
  }
  recordBatch(draft.profiles.length);
  root.close();refresh();toast('已导入 '+quarter+' 绩效指标');
 };
}
