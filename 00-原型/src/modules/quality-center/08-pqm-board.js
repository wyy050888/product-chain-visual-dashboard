// 岗位入口独立授权。模拟身份只作用于 PQM，不改变总监或其他岗位的范围。
const qcPqmProfile={role:'pqm',name:'程相杰',chain:'环境'};
function qcOnPqmBoard(){return qcIsActive()&&qcAccess?.profile===qcPqmProfile}
// 岗位看板的展示样例，固定诊断日期，不写入业务台账或诊断历史。
function qcPqmDemoDeviations({start,end}){
 const date=qcUsesDecember([start,end])?qcDecember.start:'2026-11-30';
 if(date<start||date>end)return [];
 const id='pqm-demo-fan-noise',name='演示样例·塔式循环扇噪声复测',department='品质中心';
 const object={id,key:id,type:'project',name};
 const problem='复测表已填写低档和中档噪声，高速档读数为空，暂时无法确认这一档是否达标。';
 const action='【补齐高速档复测】按原测试距离复测高速档，将实测噪声和判定结果填回同一张表，再确认样机是否通过。';
 const participants=[{assignee:qcPqmProfile.name,department,action}],suggestion=qcPqmProfile.name+'：'+action;
 const sources=[{id:id+'-record',date,sourceTypeKey:'project-progress',sourceName:'演示样例·样机噪声复测表',
  department,content:'模拟记录：复测表要求记录低、中、高三档。低档和中档已有测量结果，高速档读数为空，样机复测结论待确认。'}];
 const records=[{at:date,previousAction:'',progress:'已核对复测表的三个档位。',judgement:problem,status:'跟进中',action:suggestion,sources}];
 return [{id,isDemo:true,kind:'omission',date,title:'演示样例·高速档复测记录缺失',priority:'重要',object,objectName:name,
  categories:[qcPqmProfile.chain],department,departments:[department],people:[qcPqmProfile.name],participants,businessObjects:[object],
  problem,suggestion,sources,lifecycle:{status:'跟进中'},followUp:{firstAt:date,updatedAt:date,checkedAt:date,records}}];
}
function qcPqmAccess(shared){
 const chain=[qcPqmProfile.chain];
 const scopes=Object.fromEntries(['violation','returns-worse','returns-gap','new','projects','cost-benefit','lifecycle','key-products'].map(id=>[id,chain]));
 const departments={...shared.departments};
 for(const id of ['key-work','deviation','tasks'])departments[id]={'品质中心':chain};
 return {profile:qcPqmProfile,peopleRole:qcPqmProfile.role,weeklyUploadSelf:true,accountName:qcPqmProfile.name,scopes,departments,reports:shared.reports,
  modules:[...Object.keys(scopes),'store-risk','key-work','deviation','weekly-report','tasks','rating','people-metrics','project-risk','brand','cost']};
}

// 保留总监已选的链群，避免切换岗位时沿用不相交的筛选而显示空表。
function qcEnterPqmFilters(){
 const select=$('#newchain'),previous={newChain:pfControlValue(select),matrix:kpmFilters.category,projects:ppState.category};
 const riskKinds=[0,6,8],risk=riskKinds.map(kind=>rpCardChains[kind]);
 for(const kind of riskKinds)rpCardChains[kind]='all';
 pfControlSet(select,'all');kpmFilters.category='all';ppState.category=[];
 return ()=>{
  riskKinds.forEach((kind,index)=>rpCardChains[kind]=risk[index]);
  pfControlSet(select,previous.newChain);kpmFilters.category=previous.matrix;ppState.category=previous.projects;
 };
}
