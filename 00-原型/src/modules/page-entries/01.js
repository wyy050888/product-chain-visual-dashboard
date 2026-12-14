// HTML入口只选择工作区；业务数据和组件继续复用同一份源代码。
const dashboardEntryView=document.documentElement.dataset.dashboardView||'director';
const dashboardEntryRoutes={director:'#dashboard',product:'#department',project:'#project-department',quality:'#quality-department',research:'#rd-department'};
let qualityEntryView;
function qcEntryBoard(){
 const key=location.hash.replace(/^#qc-board-/,'');
 return location.hash.startsWith('#qc-board-')&&(key==='director'||qcBoardRoles.some(([role])=>role===key))?key:'';
}
function dashboardEntryDestination(){
 return dashboardEntryView==='quality'&&qcEntryBoard()?'#quality-department':location.hash||dashboardEntryRoutes[dashboardEntryView];
}
function showQualityEntry(){
 qcMountWorkspace();
}
function initializeDashboardEntry(){
 const procurementFile=dashboardPages.find(entry=>entry.view==='procurement').file;
 if(/^#(?:plan-shipping$|procurement$|pb-)/.test(location.hash)){
  location.replace(procurementFile+location.search+location.hash);
  return;
 }
 for(const entry of [...dashboardPages,{menu:6,file:procurementFile+'#plan-shipping'}]){
  if(entry.retired)continue;
  const button=dpNavButtons[entry.menu];
  button.disabled=false;button.removeAttribute('title');
  button.onclick=()=>{
   const url=new URL(entry.file,location.href);
   if(ipPreviewAccountId!==null)url.searchParams.set('dashboard-account',ipPreviewAccountId);
   location.assign(url.href);
  };
 }
 const destination=dashboardEntryDestination();
 if(smPages.has(destination))smShowPage(destination);
 else smRestoreView(destination,false);
}
