const qcPqeProfile={role:'pqe',name:'王志振',chain:'环境'};
function qcOnPqeBoard(){return qcIsActive()&&qcAccess?.profile===qcPqeProfile}
// 固定日期的 PQE 全景样例，不写入项目源台账。风险登记前仍为绿灯。
function qcPqeProjectDemo(period){
 const {start,cutoff}=bounds(period),started=qcUsesDecember([start,cutoff])?qcDecember.start:'2026-11-26',recordedAt=qcDecember.asOf;
 if(cutoff<started)return [];
 const stage='样机制作与测试',owner=qcPqeProfile.name;
 const risk={id:'demo-pqe-fan-vibration',sample:true,light:'黄灯',department:'品质中心',owner,
  recordedAt,occurredAt:recordedAt,stage:[stage],taskNames:['高速档振动复测'],category:'整改验证',
  description:'循环扇高速档复测出现振动，需验证减振垫调整效果。',rootCause:'样机减振垫装配间隙偏大',
  action:'调整减振垫装配间隙，复测高速档并记录振动值。',deadline:'2026-12-07',status:'整改中'};
 return [ppAdapt({id:9261203,isDemo:true,sourceKey:'DEMO-PQE-FAN',model:'DEMO-FAN',
  name:'演示样例·循环扇高速档振动整改',category:'环境',type:'品质整改',correctionType:'老品普通整改',
  projectState:'进行中',started,plan:'2026-12-10',owner,stage,status:cutoff<recordedAt?'绿灯':'黄灯',
  riskLedger:[risk]},cutoff)];
}
function qcPqeAccess(shared){
 const scopes=Object.fromEntries(['violation','returns-worse','returns-gap','store-risk','projects','cost-benefit','lifecycle','key-products'].map(key=>[key,[qcPqeProfile.chain]]));
 const departments={'key-work':{'品质中心':[qcPqeProfile.chain]},deviation:{'品质中心':[qcPqeProfile.chain]},tasks:{'品质中心':[qcPqeProfile.chain]},cost:{quality:null}};
 return {profile:qcPqeProfile,peopleRole:qcPqeProfile.role,accountName:qcPqeProfile.name,scopes,departments,
  reports:shared.reports.filter(([key])=>key==='quality'),
  modules:[...Object.keys(scopes),...Object.keys(departments),'weekly-report','rating','people-metrics','brand']};
}
function qcPqeDemoDeviations({start,end}){
 const date=qcUsesDecember([start,end])?qcDecember.start:'2026-11-30',id='pqe-demo-return-review';
 if(date<start||date>end)return [];
 const {name,chain}=qcPqeProfile,department='品质中心',title='演示样例·老品整改缺少退货回访记录';
 const object={id,key:id,type:'project',name:'演示样例·环境链循环扇老品整改'};
 const problem='整改台账已记录样机复测结果，尚未登记整改批次的退货回访结果。';
 const action='核对整改批次的退货明细，将回访结果和对应批次号补入台账。';
 const participants=[{assignee:name,department,action}],suggestion=name+'：'+action;
 const sources=[{id:id+'-record',date,department,sourceTypeKey:'project-progress',sourceName:'演示样例·老品整改台账',content:'模拟记录：样机复测已登记，整改批次的退货回访栏为空。'}];
 return [{id,isDemo:true,date,kind:'omission',priority:'重要',title,object,objectName:object.name,businessObjects:[object],
  department,departments:[department],categories:[chain],people:[name],participants,problem,suggestion,sources,
  lifecycle:{status:'跟进中'},followUp:{firstAt:date,updatedAt:date,checkedAt:date,records:[{at:date,previousAction:'',progress:'已核对样机复测记录。',judgement:problem,status:'跟进中',action:suggestion,sources}]}}];
}
function qcEnterPqeFilters(){
 const restore=qcEnterPqmFilters(),previous={type:ppState.type,correction:ppState.correction,cost:{...qcCostState},group:qcPeopleState.group};
 const targetButton=$('#lt-open-targets'),wasHidden=targetButton.hidden;
 const chainTabs=[...document.querySelectorAll('#lifecycle [data-lt-chain]')].map(button=>[button,button.hidden]);
 targetButton.hidden=true;
 ppState.type=['品质整改'];ppState.correction=[];
 Object.assign(qcCostState,{category:'all',page:1,metric:'',status:''});
 return ()=>{
  restore();ppState.type=previous.type;ppState.correction=previous.correction;
  for(const [button,hidden] of chainTabs)button.hidden=hidden;
  targetButton.hidden=wasHidden;qcPeopleState.group=previous.group;Object.assign(qcCostState,previous.cost);
 };
}

