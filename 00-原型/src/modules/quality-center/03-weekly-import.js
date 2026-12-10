function qcWeeklyContextAllowed({role,person,week}){
 const permission=qcPeopleWeeklyPermission();
 if(!Object.hasOwn(qcWeeklyLayouts,role)||!/^\d{4}-\d{2}-\d{2}$/.test(week)||!qcCan(permission))return false;
 const monday=new Date(week+'T00:00:00Z');
 return monday.getUTCDay()===1&&monday.toISOString().slice(0,10)===week&&qcMetricRoster(role,{permission}).some(([,people])=>people.some(member=>member.name===person));
}
// 查看同岗周报不会自动取得替他人上传的权限。
function qcWeeklyUploadAllowed(context){
 return qcWeeklyContextAllowed(context)&&(!qcAccess?.weeklyUploadSelf||context.person===qcAccess.profile.name);
}
function qcWeeklyStoreKey({role,person,week}){return ['qc-person-weekly-v1',role,person,week].join('/')}
function qcWeeklyImportModule({role,person,week}){
 return [qcWeeklyLayouts[role].sheet==='周报模板'?'实验室工程师周报':qcWeeklyLayouts[role].sheet,person,week].join(' · ');
}
function qcReadWeeklyReport(context){
 if(!qcWeeklyContextAllowed(context))return null;
 try{
  const report=JSON.parse(localStorage.getItem(qcWeeklyStoreKey(context)));
  if(report?.role===context.role&&report.person===context.person&&report.week===context.week&&report.values&&typeof report.values==='object')return report;
 }catch(_){/* 当前浏览器没有可读的周报记录。 */}
 const example=qcWeeklyExamples[context.role];
 if(context.week==='2026-11-30'&&example?.person===context.person){
  return {...context,values:qcWeeklyCalculated(qcWeeklyLayouts[context.role],example.inputs)};
 }
 return null;
}
function qcOpenWeeklyImport(selection,afterSave){
 const context={role:selection.role,person:selection.person,week:selection.week};
 if(!qcWeeklyUploadAllowed(context))return;
 const module=qcWeeklyImportModule(context),dialog=document.createElement('dialog');
 dialog.className='gd-task-entry-dialog ui-import-modal';dialog.id='qc-weekly-import-dialog';
 dialog.innerHTML='<header><h2>导入人员周报</h2><button type="button" class="ui-history-close" data-ui-import-close aria-label="关闭">×</button></header>'+
  '<form><div class="gd-task-entry-body"><button type="button" class="link" data-qc-weekly-template>下载岗位模板</button>'+
  '<p class="gd-task-import-coverage"></p><label><input type="file" accept=".xlsx" aria-label="选择周报文件" data-upload-hint="支持 .xlsx，最大5MB"></label></div>'+
  '<footer><button type="button" class="btn" data-ui-import-close>取消</button><button type="submit" class="btn primary" data-qc-weekly-confirm>确认导入</button></footer></form>';
 dialog.querySelector('p').textContent=`${module} — ${shiftDate(context.week,6)}。导入成功后替换该人员这一周的整份周报。`;
 const input=dialog.querySelector('input');input.dataset.uploadModule=module;
 dialog.querySelector('[data-qc-weekly-template]').onclick=()=>{
  const link=document.createElement('a');link.href='assets/templates/quality-weekly/'+context.role+'.xlsx';
  link.download=qcWeeklyImportModule(context).split(' · ')[0]+'模板.xlsx';document.body.append(link);link.click();link.remove();
 };
 dialog.querySelectorAll('[data-ui-import-close]').forEach(button=>button.onclick=()=>dialog.close());
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);
 uiBindImportFlow({
  dialog,input,button:dialog.querySelector('[data-qc-weekly-confirm]'),read:qcWeeklyWorkbook,
  parse:book=>qcParseWeeklyReport(book,context),
  historyMeta:batch=>({failureSheets:batch.failureSheets,rows:batch.errors.length?batch.failureSheets.reduce((sum,sheet)=>sum+sheet.rows.length,0):batch.count}),
  commit:(batch,file)=>{
   if(!qcWeeklyUploadAllowed(context))throw Error('当前账号无权导入该人员周报');
   const report={...context,values:batch.values,filename:file.name,importedAt:new Date().toISOString()};
   localStorage.setItem(qcWeeklyStoreKey(context),JSON.stringify(report));
  },
  done:()=>{dialog.close();afterSave?.()}
 });
 const history=document.createElement('button');history.type='button';history.className='link';history.textContent='导入记录';history.dataset.uiImportHistory=module;
 dialog.querySelector('.ui-import-template').append(history);dialog.showModal();
}
