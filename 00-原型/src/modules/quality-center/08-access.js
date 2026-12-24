const qcPreviewAccountId=new URLSearchParams(location.search).get('qc-account');
const qcRiskPermissions={0:'violation',6:'returns-worse',8:'returns-gap',1:'store-risk'};
const qcDiagnosisPermissions={coordination:'key-work',resource:'deviation',execution:'weekly-report',tasks:'tasks'};
const qcModulePermissions={risk:Object.values(qcRiskPermissions),ai:Object.values(qcDiagnosisPermissions),management:['rating','people-metrics','people-weekly'],new:['new'],projects:['projects','project-risk'],'cost-benefit':['cost-benefit'],lifecycle:['lifecycle'],matrix:['key-products'],cost:['cost']};
let qcAccess;

function qcMembershipProductChains(membership){
 return pfCategories.filter(chain=>chain==='个护&健康'?['个护','健康'].every(value=>membership.includes(value)):membership.includes(chain));
}

function qcPositionScopesForModule(item,dashboards,linked){
 const grants=dashboards.filter(access=>access.modules.includes(item.id));
 const options=item.positionOptions??((item.permission??item.id)==='rating'?qcPositionOptions:qcRoles);
 return Object.fromEntries(options.flatMap(([position])=>{
  const matching=grants.filter(access=>{
   const selected=access.positions?.[item.id]??item.defaultPosition??'all';
   return selected===position||position!=='all'&&selected==='all';
  });
  return matching.length?[[position,matching.some(access=>access.scopes[item.id]==='full')?null:linked]]:[];
 }));
}

function qcResolveAccess(accountId=qcPreviewAccountId,boardId='quality'){
 const {roles}=rmReadRoles(),board=rmBoards.find(board=>board.id===boardId);
 const account=accountId===null?null:rmSystemAccounts().find(account=>account.id===accountId);
 const items=rmDashboardItems(board),roleItems=items.filter(item=>item.roleBoard);
 const byId=new Map(roleItems.map(item=>[item.id,item]));
 const assigned=roles.filter(role=>role.status==='enabled'&&(accountId===null?role.code==='director':account&&rmRoleHasAccount(role,account))).map(role=>{
  const access=role.dashboards[boardId],enabled=new Set(access.modules);
  const modules=access.modules.filter(id=>{
   const item=byId.get(id);
   return !item||enabled.has(item.roleBoard)&&(!item.requires||enabled.has(item.requires));
  });
  return {...role,dashboards:{[boardId]:{...access,modules}}};
 });
 const dashboards=assigned.map(role=>role.dashboards[boardId]);
 const modules=new Set(dashboards.flatMap(access=>access.modules)),scopes={},departments={},positionScopes={};
 const {groups}=smReadChainMemberships();
 const linkedChains=account?qcMembershipProductChains(smMembershipChains.filter(chain=>smChainMembers(groups,board.department,chain).includes(account.id))):[];
 for(const item of items){
  if(!modules.has(item.id)||!['chain','department','department-picker'].includes(item.type))continue;
  const grants=dashboards.filter(access=>access.modules.includes(item.id));
  if(item.type==='department-picker'){
   departments[item.id]=Object.fromEntries(item.departmentOptions().flatMap(([id])=>
    grants.some(access=>access.departments[item.id]?.[id]==='full')?[[id,null]]:[]));
   continue;
  }
  const chains=account?smChainAccessRows(account,board,item,assigned,groups):[];
  const preview=accountId===null&&[qcPqmProfile,qcPqeProfile].find(profile=>'board-'+profile.role===item.roleBoard);
  const linked=department=>department===board.department?(preview?[preview.chain]:linkedChains):qcMembershipProductChains(chains.find(row=>row.department===department)?.chains||[]);
  if(item.type==='chain'){
   if(!grants.some(access=>access.scopes[item.id]==='full'))scopes[item.id]=linked(board.department);
   if(item.positionScope)positionScopes[item.id]=qcPositionScopesForModule(item,dashboards,preview?[preview.chain]:linkedChains);
   continue;
  }
  departments[item.id]=Object.fromEntries(rmDepartmentNames.flatMap(department=>{
   const choices=grants.map(access=>access.departments[item.id]?.[department]);
   if(choices.includes('full'))return [[department,null]];
   return choices.includes('chain')?[[department,linked(department)]]:[];
  }));
 }
 const reportScopes=id=>{
  const names=new Set(dashboards.filter(access=>access.modules.includes(id)).flatMap(access=>id==='weekly-report'?
   access.reportScope:access.roleReportScopes?.[id]??rmDefaultReportScope(board)));
  return gdWeeklyReportScopes.filter(([key,name])=>key!=='chain'&&names.has(name+'周报'));
 };
 const roleBoards=Object.fromEntries(qcChainBoardIds.map(id=>{
  const active=roleItems.filter(item=>item.roleBoard===id&&modules.has(item.id));
  const project=source=>Object.fromEntries(active.filter(item=>Object.hasOwn(source,item.id)).map(item=>[item.permission,source[item.id]]));
  return [id,{modules:active.map(item=>item.permission),scopes:project(scopes),departments:project(departments),
   positionScopes:project(positionScopes),reports:reportScopes(id+'-weekly-report')}];
 }));
 return {modules:[...modules].sort(),scopes,departments,positionScopes,roleBoards,reports:reportScopes('weekly-report'),accountName:account?.name};
}

function qcRoleBoardAccess(grants,demo,{weeklyUploadSelf=false}={}){
 const preview=!grants.accountName,accountName=grants.accountName??demo.name;
 const profile={role:demo.role,name:accountName,preview};
 return {...grants.roleBoards['board-'+demo.role],profile,weeklyUploadSelf,accountName};
}

function qcPeopleWeeklyPermission(){return qcAccess?.peopleRole?'people-metrics':'people-weekly'}

function qcCan(permission){return !qcIsActive()||qcAccess.modules.includes(permission)}
function qcAllowedDepartments(permission){return Object.keys(qcAccess.departments[permission]||{})}
function qcScope(permission){
 if(!qcIsActive())return null;
 return qcCan(permission)?qcAccess.scopes[permission]??null:[];
}
// null 表示全链；仅使用授权配置，不按当前结果中出现的链群推断权限。
function qcDiagnosisChains(part){
 if(!qcIsActive())return null;
 const grants=Object.values(qcAccess.departments[qcDiagnosisPermissions[part]]||{});
 return grants.includes(null)?null:[...new Set(grants.flat())];
}
function qcChainOptions(options,allowed){
 if(allowed===null)return options;
 return options.filter(([key])=>key==='all'?allowed.length>1:allowed.includes(filterCatalog.normalizeChain(key)));
}
function qcIncludesChain(permission,value,position){
 const positionScopes=position&&!qcAccess?.peopleRole&&qcIsActive()?qcAccess.positionScopes?.[permission]:null;
 const allowed=positionScopes?(Object.hasOwn(positionScopes,position)?positionScopes[position]:[]):qcScope(permission);
 return allowed===null||allowed.includes(filterCatalog.normalizeChain(value==='厨房'?'厨电':value));
}
// 共享模块记住上一次的筛选。单链视图使用授权链，离开后还原原值。
function qcBindSingleChainFilters(root){
 const restore=[],select=$('#newchain');
 const bind=(permission,read,write)=>{
  const allowed=qcScope(permission);
  if(allowed?.length!==1)return;
  const before=read();write(allowed[0]);restore.push(()=>write(before));
 };
 bind('new',()=>pfControlValue(select),value=>pfControlSet(select,value));
 bind('key-products',()=>kpmFilters.category,value=>kpmFilters.category=value);
 bind('projects',()=>ppState.category,value=>ppState.category=Array.isArray(value)?value:[value]);
 for(const [kind,permission] of Object.entries(qcRiskPermissions)){
  if(Object.hasOwn(rpCardChains,kind))bind(permission,()=>rpCardChains[kind],value=>rpCardChains[kind]=value);
 }
 const previous=root.qcRestoreFilters;
 root.qcRestoreFilters=()=>{for(const reset of restore)reset();previous?.()};
}
