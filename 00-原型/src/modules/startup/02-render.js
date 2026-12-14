const startupDestination=dashboardEntryDestination();
// 产品中心的风险预警读取全局出现台账，诊断历史由该工作区的诊断模块初始化。
if(startupDestination==='#department'||startupDestination.startsWith('#dp-')){
 rpWithCardRows(()=>withPeriod('risk',rpObserveWarningBoards));
}
initializeDashboardEntry();
window.dispatchEvent(new Event('dashboard:ready'));
