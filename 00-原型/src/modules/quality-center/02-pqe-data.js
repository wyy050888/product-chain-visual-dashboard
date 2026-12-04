// 用可追溯的样例明细代替月度快照。业绩按产品简称归集，SPU 销量和退货件数取全公司口径。
const qcPqeNewFactoryTasks={
 明泰:[
  ['核对滚刷支架整改前后的尺寸记录，补齐第二批样品的装配间隙和连续运行复测结果，并将仍有异响的样品退回工厂复查。','工厂工程',5,'尺寸、装配间隙和运行记录齐全，异响样品有复查结论。'],
  ['确认新批次首检结果','工厂品质',3,'首检报告已签核，异常项已复验。']
 ],
 睿盛:[
  ['复测尘杯卡扣保持力','实验室工程师',3,'保持力达到现行检验标准，复测结果已记录。'],
  ['核对改模样件的装机验证记录','工厂工程',5,'装机验证记录完整，装配和功能结果均合格。'],
  ['跟进下一批交付日期','供应商计划',2,'供应商已确认交付日期并更新交付计划。']
 ],
 川洋:[
  ['跟进减振垫更换后的风轮振动测试','实验室工程师',5,'振动测试符合现行限值，复测报告已归档。'],
  ['核对量产抽检记录并反馈异常批次','工厂品质',3,'抽检记录可追溯，异常批次已标记并反馈。']
 ]
};
// 11 月 14 日明泰样例复盘追加跟进事项，用于核对长清单的卡片内滚动。
const qcPqeMingtaiNovemberTasks=[
 ['复核滚刷支架装配间隙的抽检记录','工厂工程',4,'抽检记录齐全，装配间隙符合要求。'],
 ['补齐装配工位首件照片和批次号','工厂品质',4,'照片与首件批次可对应。'],
 ['跟进滚刷连续运行噪声复测','实验室工程师',5,'复测报告已归档，异常样品可追溯。'],
 ['核对支架变更后的来料检验标准','工厂品质',5,'来料检验标准已更新并签核。'],
 ['确认返厂异响样品的拆解结论','工厂工程',6,'拆解结论已记录，并列明改善措施。'],
 ['确认下一批滚刷支架的交样日期','供应商计划',7,'供应商已确认交样日期。']
];
function qcPqeSampleTasks(factory,assignee,date){
 const items=qcPqeNewFactoryTasks[factory]||[
  ['复核'+factory+'本周退货原因及改善进度','工厂品质',3,'退货原因和整改进度已逐项核对并记录。'],
  ['跟进整改样品复测结果','实验室工程师',5,'复测报告已归档，异常项有明确处理结论。']
 ];
 const tasks=factory==='明泰'&&date==='2026-11-14'?[...items,...qcPqeMingtaiNovemberTasks]:items;
 return tasks.map(([text,collaborator,days,acceptance])=>({text,assignee,collaborator,dueAt:shiftDate(date,days),acceptance}));
}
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
     const totalInvestment=380+i*60,income=success?1600+90*i:0;
     accounts.push({projectId:id,pqmPqe:owner.name,category:owner.category,cycle:'老品',
      verifiedAt:shiftDate(started,10),totalInvestment,saved:0,gain:income-totalInvestment});
    }
   }
   const fileCount=m===2?7+index:3+m;
   for(let i=0;i<fileCount;i++){
    const factory=owner.factories[i%owner.factories.length],day=2+Math.floor(i/2)*6;
    const date=month+'-'+String(day).padStart(2,'0');
    const oldId='minutes-'+month+'-'+index+'-'+i;
    const id=qcPqeOriginalFileSlots[factory]===i%2?oldId:oldId+'-'+factory;
    files.push({id,factory,filename:factory+' '+date+' 周复盘会议纪要.docx',
     owner:owner.name,category:owner.category,uploadedAt:date+' '+(i%2?'16:30':'10:00'),
     tasks:qcPqeSampleTasks(factory,owner.name,date)});
   }
  }
 }
 return {products,projects,accounts,files};
}
let qcPqeSampleCache,qcPqeDecemberCache;
function qcPqeSources(range){
 const source=qcPqeSampleCache??=qcBuildPqeSamples();
 if(!qcUsesDecember(range))return source;
 return qcPqeDecemberCache??={
  projects:qcDecemberRows(source.projects,['started'],range),
  accounts:qcDecemberRows(source.accounts,['verifiedAt'],range),
  products:source.products.map(row=>({...row,spus:row.spus.map(spu=>({...spu,
   sales:qcDecemberRows(spu.sales,['date'],range)}))})),
  files:source.files.map(row=>{
   const file=qcDecemberRecord(row,['uploadedAt']);
   const date=file.uploadedAt.slice(0,10);
   return {...file,filename:row.filename.replace(row.uploadedAt.slice(0,10),date),tasks:qcPqeSampleTasks(file.factory,file.owner,date)};
  })
 };
}
