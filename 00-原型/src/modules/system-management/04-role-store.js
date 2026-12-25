const rmStorageKey='pc-system-roles-v1';
const rmRoleStatus=[['enabled','正常'],['disabled','停用']];
const rmRoleDataScopes=[['all','全部数据权限'],['custom','自定数据权限'],['department','本部门数据权限'],['department-tree','本部门及以下数据权限'],['self','仅本人数据权限']];
function rmSystemAccounts(){
 const latestWeek=Object.keys(pcPeopleWeeklyReports).sort().at(-1);
 const product=(pcPeopleWeeklyReports[latestWeek]||[]).map(({name,chains})=>({id:`product-center:${name}`,name,chains}));
 return [...product,...rdRoster,...qcRoster.map(({name})=>({id:`quality-center:${name}`,name,chains:qcMetricChainAssignments.flatMap(([labels,names])=>names.includes(name)?labels:[])}))];
}
function rmRoleHasAccount(role,account){
 return (role.users||[]).some(value=>value===account.id||value===account.name);
}

function rmNewRole(){
 return {name:'',code:'',order:0,status:'enabled',remark:'',menus:[],menuLink:true,dataScope:'all',dataDepartments:[],users:[],
  dashboards:Object.fromEntries(rmBoards.map(board=>[board.id,rmNewDashboardAccess(board)]))};
}
function rmExampleRoles(){
 return [['director','总监'],['chain-owner','链主']].map(([code,name],index)=>({
  ...rmNewRole(),id:index+1,code,name,order:index+1,created:DATA_CUTOFF+' 09:00:00',
  dashboards:Object.fromEntries(rmBoards.map(board=>[board.id,rmExampleDashboardAccess(board,code)]))
 }));
}
// 仅迁移两个内置角色。下次保存后，管理员仍可独立调整勾选和链群范围。
function rmMigrateProductInventory(role,access){
 if(access.inventoryDefaultUpdated)return;
 const id=rmInventoryModule.id;
 if(role.id===1&&role.code==='director'){
  access.modules=access.modules.filter(key=>key!==id);
 }else if(role.id===2&&role.code==='chain-owner'){
  if(!access.modules.includes(id)||!rmHasModuleScope(rmInventoryModule,access))access.scopes[id]='chain';
  if(!access.modules.includes(id))access.modules.push(id);
 }else return;
 access.inventoryDefaultUpdated=true;
}
// 合并后不能授予原来不可见的明细。旧权限全开时沿用各子项的共同范围。
function rmMergeResearchInnovation(role,access){
 const keys=['self-starts','innovation-starts','patents','applications','proposals','patent-details'];
 const enabled=new Set(access.modules);
 const scope=id=>enabled.has(id)&&access.scopes[id];
 const preview=role.id===1&&role.code==='director'&&!role.users?.length&&
  ['patents','applications','unused','proposals'].every(id=>scope(id)==='full');
 const complete=keys.every(id=>['full','chain'].includes(scope(id)));
 if(!enabled.has('innovation')&&(complete||preview)){
  enabled.add('innovation');
  access.scopes.innovation=keys.some(id=>scope(id)==='chain')?'chain':'full';
 }
 for(const id of [...keys,'unused']){
  enabled.delete(id);
  delete access.scopes[id];
  delete access.departments[id];
 }
 access.modules=[...enabled];
}
function rmReadRoles(){
 let raw=null,data;
 try{raw=localStorage.getItem(rmStorageKey);data=JSON.parse(raw)}catch(_){/* 退回演示角色，保存时再校验浏览器存储。 */}
 const roles=Array.isArray(data)?data:rmExampleRoles();
 for(const role of roles){
  role.dashboards??={};
  for(const board of rmBoards){
   const useExample=(board.id==='procurement'&&['director','chain-owner'].includes(role.code))
    ||(['project','research'].includes(board.id)&&['director','chain-owner'].includes(role.code))
    ||(board.id==='quality'&&role.code==='director')
    ||(board.id==='supply-chain-center'&&role.code==='director');
   const access=role.dashboards[board.id]??=(useExample?rmExampleDashboardAccess(board,role.code):rmNewDashboardAccess(board));
   rmMigrateProjectAccess(board,access);
   if(!Array.isArray(access.modules))rmMigrateModuleAccess(board,access);
   if(board.id==='research'&&!access.researchVersion){
    // 旧版内置总监只有库存项。迁移内置模块，不扩展自定义角色和已分配账号的权限。
    if(role.id===1&&role.code==='director'&&!role.users?.length&&access.modules.length===1&&access.modules[0]==='inventory'){
     const defaults=rmExampleDashboardAccess(board,'director');
     access.modules.push(...defaults.modules);
     Object.assign(access.scopes,defaults.scopes);
     Object.assign(access.departments,defaults.departments);
    }
    access.researchVersion=1;
   }
   if(board.id==='research')rmMergeResearchInnovation(role,access);
   if(['product','total'].includes(board.id)&&!access.ratingVersion){
    if(role.code==='director'&&role.id===1&&!role.users?.length&&!access.modules.includes('rating')){
     access.modules.push('rating');access.scopes.rating='full';
    }
    access.ratingVersion=1;
   }
   if(board.id==='product')rmMigrateProductInventory(role,access);
   if(!Array.isArray(access.reportScope)){
    access.reportScope=access.reports?.length?access.reports:rmDefaultReportScope(board);
    delete access.reports;
   }
   rmNormalizeDashboardAccess(board,access);
  }
 }
 return {raw,roles};
}
function rmNormalizeDashboardAccess(board,access){
 const normalizeReports=names=>[...new Set(names.map(name=>name==='计划部周报'?'计划管理部周报':name))];
 access.reportScope=normalizeReports(access.reportScope);
 for(const [id,names] of Object.entries(access.roleReportScopes||{})){
  if(Array.isArray(names))access.roleReportScopes[id]=normalizeReports(names);
 }
 const modules=new Set(access.modules);
 if(board.id==='quality'){
  const ratingPosition=access.positions?.rating;
  if(ratingPosition!=null&&!qcPositionOptions.some(([key])=>key===ratingPosition)){
   delete access.positions.rating;
   modules.delete('rating');
  }
  if(!access.roleModulePermissions){
   // 更早的岗位 full 仅代表入口可见。已有链群配置才继承其数据范围。
   for(const role of qcChainBoardIds){
    if(!modules.has(role))continue;
    const scope=access.roleBoardScopes&&access.scopes[role]==='full'?'full':'chain';
    access.scopes[role]='full';
    for(const item of rmDashboardItems(board)){
     if(item.roleBoard!==role||item.departmentOnly&&scope!=='full')continue;
     modules.add(item.id);
     access.scopes[item.id]=['chain','department'].includes(item.type)?scope:'full';
    }
   }
   access.roleModulePermissions=true;
  }
  if(!access.qualitySharedModules){
   // 旧总看板的人员周报与指标大盘一起授权。
   if(modules.has('people-metrics')&&access.positions?.['people-metrics']!=='sqe'){
    modules.add('people-weekly');
    access.scopes['people-weekly']=access.scopes['people-metrics']??'chain';
    if(access.positions?.['people-metrics'])access.positions['people-weekly']=access.positions['people-metrics'];
   }
   // 旧岗位诊断只在品质中心取数，原来的链群授权迁入该部门。
   for(const item of rmDashboardItems(board)){
    if(item.roleBoard&&item.type==='department'&&['full','chain'].includes(access.scopes[item.id])){
     access.departments[item.id]??={[board.department]:access.scopes[item.id]};
     delete access.scopes[item.id];
    }
   }
   access.qualitySharedModules=true;
  }
  modules.delete('weekly-upload');
  delete access.scopes['weekly-upload'];
  delete access.scopes['weekly-report'];
  for(const {id,type} of rmAiModules.children){
   const previous=access.scopes[id];
   if(type!=='department'||!['full','chain'].includes(previous))continue;
   access.departments[id]??={[board.department]:previous};
   delete access.scopes[id];
  }
 }
 // 旧角色即使曾勾选研发库存，也不再保留该授权。
 if(board.id==='research'){
  modules.delete(rmInventoryModule.id);
  delete access.scopes.inventory;
  delete access.departments.inventory;
 }
 // 清理产品中心旧配置中已移除的模块和授权范围。
 if(board.id==='product'){
  const retired=[rmCostModule.id,rmSuppliersModule.id,...rmSuppliersModule.children.map(item=>item.id)];
  for(const id of retired){
   modules.delete(id);
   delete access.scopes[id];
   delete access.departments[id];
  }
 }
 for(const item of rmDashboardItems(board)){
  if(item.defaultDepartments){
   access.departments[item.id]??=rmDepartmentGrants(item.defaultDepartments);
   delete access.scopes[item.id];
  }
  if((item.type==='chain'||item.type==='shared')&&!rmHasModuleScope(item,access)){
   delete access.scopes[item.id];
   modules.delete(item.id);
  }
  if(item.type!=='department')continue;
  const grants=access.departments[item.id];
  if(!grants&&board.department){
   access.departments[item.id]=rmDefaultDepartmentScopes(board);
   modules.delete(item.id);
   continue;
  }
  if(board.department&&grants?.[board.department]==='none')modules.delete(item.id);
  if(grants)for(const [department,scope] of Object.entries(grants)){
   if(scope!=='full'&&scope!=='chain')delete grants[department];
  }
 }
 access.modules=[...modules];
}
function rmMigrateModuleAccess(board,access){
 access.modules=access.enabled?rmDashboardItems(board).filter(item=>{
  if(item.type==='brand')return access.brand;
  if(item.type==='report')return board.department?access.reports?.includes(board.department+'周报'):access.reports?.length;
  return rmHasModuleScope(item,access);
 }).map(item=>item.id):[];
 delete access.enabled;
 delete access.brand;
}
function rmMigrateProjectAccess(board,access){
 const previous=access?.departments?.projects;
 if(!previous)return;
 const departments=board.department?[board.department]:rmDepartmentNames;
 const scopes=departments.map(department=>previous[department]);
 // 仅在原权限覆盖该看板所有部门时沿用进度层范围。整部门风险分析沿用原来的全部授权。
 if(scopes.every(scope=>scope==='full'))access.scopes.projects??='full';
 else if(scopes.every(scope=>scope==='full'||scope==='chain'))access.scopes.projects??='chain';
 access.departments['project-risk']??=rmDepartmentGrants(ppDepartments.filter(department=>previous[department]==='full'));
 delete access.departments.projects;
}
function rmWriteRoles(snapshot,roles){
 if(localStorage.getItem(rmStorageKey)!==snapshot.raw)throw Error('角色已在其他页面更新，请关闭弹窗后重试');
 localStorage.setItem(rmStorageKey,JSON.stringify(roles));
 window.dispatchEvent(new Event('dashboard-role-change'));
}
function rmSaveRole(snapshot,role){
 if(snapshot.roles.some(item=>item.id!==role.id&&item.code.toLowerCase()===role.code.toLowerCase()))throw Error('权限字符已存在');
 if(role.id==null){
  const id=Math.max(0,...snapshot.roles.map(item=>item.id))+1;
  const created=new Date().toLocaleString('sv-SE',{timeZone:'Asia/Shanghai'});
  rmWriteRoles(snapshot,[...snapshot.roles,{...role,id,created}]);
  return;
 }
 rmWriteRoles(snapshot,snapshot.roles.map(item=>item.id===role.id?role:item));
}

function rmCanViewRatings(board){
 const code=board==='product'&&dpState.role==='owner'?'chain-owner':'director';
 const account=ipPreviewAccountId===null?null:rmSystemAccounts().find(person=>person.id===ipPreviewAccountId);
 return rmReadRoles().roles.some(role=>role.status==='enabled'&&role.dashboards[board]?.modules.includes('rating')&&
  (ipPreviewAccountId===null?role.code===code:account&&rmRoleHasAccount(role,account)));
}
window.addEventListener('storage',e=>{
 if(!e.key||e.key===rmStorageKey)window.dispatchEvent(new Event('dashboard-role-change'));
});
