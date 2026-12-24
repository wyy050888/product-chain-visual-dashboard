// 接入产品、品质共用的月度评分和品质中心岗位大盘。两类数据分别读取岗位及链群权限。
function rdPeopleSection(){
 const state={view:'ratings',group:'id',mode:'quarter',date:dashboardSyncDate()};
 const ratingContext={
  department:'research',state:{mode:'month',week:'',month:null,page:1},
  pager:'rd-people-ratings-pager',afterPaint:qcQueueNavigation,
  scoring:pcProductRatingScoring,monthlyRoster:()=>rdPeopleFor('rating'),
  weeks:()=>[],defaultWeek:()=>dateRangeWeek(dashboardSyncDate()).start
 };
 const roles=rdRoles.filter(([role])=>Object.hasOwn(qcAccess.positionScopes['people-metrics']??{},role));
 const hasChain=(role,chain)=>qcIncludesChain('people-metrics',chain,role);
 const {section,paint}=qcCreatePeopleSection(null,null,{
  state,roles,hasChain,ratingContext,positions:rdRatingOptions,positionOf:person=>person.group,
  buildBoard(role,range,chain){
   const board=rdMetricBoard(role,range,chain,state.mode);
   if(rdTaskStages[role]&&board.allowed.length){
    board.overviewIntro=qcRoleLaunchSummary(role,range,chain,state,true)+(board.overviewIntro??'');
   }
   return board;
  }
 });
 section.addEventListener('click',event=>{
  const button=event.target.closest('[data-rd-detail]');
  if(!button)return;
  const role=button.closest('[data-qc-metric-panel]').dataset.qcMetricPanel;
  const person=button.closest('[data-qc-role-person]')?.dataset.qcRolePerson;
  const chain=button.closest('.qc-role-overview')?.dataset.chain;
  rdOpenMetric(role,qcMetricRange(state),chain,person,button.dataset);
 });
 qualityEntryView.qcPaintPeople=paint;
 return section;
}

// 特批或目标变化时，隐藏岗位在下次切换时重算。
function rdRefreshLaunch(){
 if(!qcIsActive()||!qcAccess?.research||!qualityEntryView.qcPaintPeople)return;
 const panels=qualityEntryView.querySelectorAll('#qc-metric-id,#qc-metric-structure,#qc-metric-electronics');
 for(const panel of panels)delete panel.dataset.period;
 if([...panels].some(panel=>!panel.closest('[hidden]')))qualityEntryView.qcPaintPeople();
}
window.addEventListener('business-rules-updated',rdRefreshLaunch);
window.addEventListener('new-approval-updated',rdRefreshLaunch);
