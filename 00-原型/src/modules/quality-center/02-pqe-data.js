// 用可追溯的样例明细代替月度快照。业绩按产品简称归集，SPU 销量和退货件数取全公司口径。
const qcPqeNewFactoryTasks={
 明泰:['核对滚刷支架整改前后的尺寸记录，补齐第二批样品的装配间隙和连续运行复测结果，并将仍有异响的样品退回工厂复查。','确认新批次首检结果'],
 睿盛:['复测尘杯卡扣保持力','核对改模样件的装机验证记录','跟进下一批交付日期'],
 川洋:['跟进减振垫更换后的风轮振动测试','核对量产抽检记录并反馈异常批次']
};
// 原型旧版每人每天最多两份纪要。仅同人、同日、同厂的原记录沿用旧待办勾选状态。
const qcPqeOriginalFileSlots={明驰:0,净界:0,昆凌:1};
function qcBuildPqeSamples(){
 const products=[],projects=[],accounts=[],files=[];
 const months=['2026-09','2026-10','2026-11'];
 const owners=[
  {name:'杨绪平',category:'清洁',factories:['明驰','明泰','睿盛'],product:'吸尘器'},
  {name:'王志振',category:'环境',factories:['净界','昆凌','川洋'],product:'空气循环扇'}
 ];
 for(let index=0;index<33;index++){
  const owner=owners[index<22?0:1];
  const spus=[0,1].map(variant=>({
   id:'PQE-SPU-'+index+'-'+variant,
   sales:months.map((month,m)=>{
    const rank=m===2?index:(index+7*m)%32;
    const sold=(index===32?9000:2200-50*rank)*(variant?0.3:1);
    const rate=(variant||index===21||index===29)?9:4;
    return {date:month+'-19',sold,returned:Math.round(sold*rate/100)};
   })
  }));
  products.push({name:owner.product+' '+(301+index),owner:owner.name,category:owner.category,
   launch:index===32?'2026-10-01':'2026-02-01',target:6,spus});
 }
 for(const [index,owner] of owners.entries()){
  for(const [m,month] of months.entries()){
   const ordinary=index?7:10,count=m===2?(index?16:15):4+m+index;
   for(let i=0;i<count;i++){
    const started=month+'-'+String(i+1).padStart(2,'0'),id='PQE-'+started+'-'+index;
    const completed=i!==count-1,success=completed&&!(index&&i===6);
    projects.push({id,type:'品质整改',lifecycle:'大于90天老品',kind:i<ordinary?'普通整改':'专项整改',
     manager:owner.name,category:owner.category,started,status:completed?'已完成':'进行中',success});
    if(completed){
     const cost=380+i*60,income=success?1600+90*i:0;
     accounts.push({projectId:id,pqmPqe:owner.name,category:owner.category,cycle:'老品',
      verifiedAt:shiftDate(started,10),income,cost,netIncome:income-cost});
    }
   }
   const fileCount=m===2?7+index:3+m;
   for(let i=0;i<fileCount;i++){
    const factory=owner.factories[i%owner.factories.length],day=2+Math.floor(i/2)*6;
    const date=month+'-'+String(day).padStart(2,'0');
    const oldId='minutes-'+month+'-'+index+'-'+i;
    const id=qcPqeOriginalFileSlots[factory]===i%2?oldId:oldId+'-'+factory;
    files.push({id,filename:factory+' '+date+' 周复盘会议纪要.docx',
     owner:owner.name,category:owner.category,uploadedAt:date+' '+(i%2?'16:30':'10:00'),
     tasks:qcPqeNewFactoryTasks[factory]||['复核'+factory+'本周退货原因及改善进度','跟进整改样品复测结果']});
   }
  }
 }
 return {products,projects,accounts,files};
}
let qcPqeSampleCache;
function qcPqeSources(){return qcPqeSampleCache??=qcBuildPqeSamples()}
