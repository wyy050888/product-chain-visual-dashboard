const qcPqmTaskNames=['标准制定','审厂','功能手板评审','T0阶段评审','T1阶段评审','安规认证','封样评审','首单复盘'];
const qcPqmDevelopmentTypes=['自研开发','自选开发','产品迭代'];
const qcPqmCutoff='2026-11-30';

// 为不同复盘批次指定同链群的演示产品档案，考核仍读取各批次自己的日报。
function qcDemoProductId(chain,cycle,index){
 const cohort=cycle==='新品'?'new':'old';
 const products=sampleSpus.filter(p=>p.chain===chain&&p.cohort===cohort);
 return products[index%products.length]?.spuId;
}

// 项目、任务和全公司销售日报使用固定演示日期，同一笔记录可跨月复盘。
function qcPqmBuildSamples(){
 const projects=[],tasks=[],launches=[];
 const assignments=[
  ['王明洋',1,'随行豆浆机','康佳','厨电类'],['王明洋',3,'折叠挂烫机','苏泊尔','个护类'],
  ['程相杰',2,'循环扇','创维','环境类'],['张茗淳',2,'加湿暖风机','创维','环境类'],
  ['魏涛',0,'车载吸尘器','康佳','清洁类'],['窦辉身',0,'滚刷洗地机','苏泊尔','清洁类']
 ];
 const stageDays=[-48,-43,-36,-28,-20,-13,-6,15];
 for(const [monthIndex,month] of ['2026-08','2026-09','2026-10','2026-11','2026-12','2027-01'].entries()){
  for(const [index,[quality,chain,series,brand,productCategory]] of assignments.entries()){
   for(const batch of [0,1]){
    const seed=monthIndex*12+index*2+batch,day=3+(index+monthIndex)%7+batch*15;
    const launch=month+'-'+String(day).padStart(2,'0'),category=chains[chain];
    const id='PQM-'+(seed+1),name=brand+series+' '+(101+seed),type=qcPqmDevelopmentTypes[seed%3];
    const spuId=qcDemoProductId(chain,'新品',monthIndex*4+batch+(index===3||index===5?2:0));
    const shared={category,name,brand,quality,manager:quality,spuId};
    const started=shiftDate(launch,-52),review=shiftDate(launch,15);
    if(started>qcPqmCutoff)continue;
    const completed=review<=qcPqmCutoff?review:null;
    const risks=(anchor,projectEnd)=>[0,1].map(i=>{
     const recordedAt=shiftDate(anchor,3+i*4),target=shiftDate(recordedAt,5+(seed+i)%9);
     const closed=(seed+i)%3?target:projectEnd;
     const closedAt=projectEnd&&closed>projectEnd?projectEnd:closed;
     return {id:id+'-'+i,light:(seed+i)%2?'黄灯':'红灯',recordedAt,closedAt:closedAt&&closedAt<=qcPqmCutoff?closedAt:null};
    }).filter(risk=>risk.recordedAt<=qcPqmCutoff);
    projects.push({...shared,id,type,started,completed,light:['绿灯','红灯','黄灯'][seed%3],lightFrom:started,ledger:risks(started,completed)});
    qcPqmTaskNames.forEach((taskName,stage)=>{
     const due=shiftDate(launch,stageDays[stage]),actual=shiftDate(due,(seed+stage)%4===0?2:0);
     const finished=actual<=qcPqmCutoff&&(seed+stage)%11!==0;
     tasks.push({quality,category,type,name:'项目'+taskName,plannedStart:shiftDate(due,-3),due,
      status:finished?'已完成':'未完成',actual:finished?actual:null});
    });
    if(launch>qcPqmCutoff)continue;
    // 每个产品简称关联两个 SPU。存全公司销量和退货件数，筛选时再按窗口汇总。
    const spus=[0,1].map(variant=>{
     const daily=[];
     for(let age=0;age<=89;age++){
      const date=shiftDate(launch,age);if(date>qcDecember.asOf)break;
      const sold=24+(seed*7+age*3)%33+((seed+variant)%2)*20;
      const returned=Math.round(sold*(3+(seed+variant*3)%7)/100);
      daily.push({date,sold,returned});
     }
     return {id:id+'-SPU-'+variant,daily};
    });
    launches.push({...shared,id,launch,review,target:6,spus});

    const opened=shiftDate(launch,2),closeDate=shiftDate(opened,7+seed%11);
    if(opened>qcPqmCutoff)continue;
    const closed=seed%4!==0&&closeDate<=qcPqmCutoff?closeDate:null;
    // 项目红黄灯及台账事件专用，整改考核与核算统一读取整改项目清单。
    projects.push({...shared,id:id+'-整改',type:'品质整改',lifecycle:'90天内新品',started:opened,completed:closed,
     light:['红灯','黄灯','绿灯'][(seed+monthIndex)%3],lightFrom:opened,ledger:risks(opened,closed)});
   }
  }
 }
 // 导入项目已有项目经理、项目灯和风险台账。缺少的整改类型、产品生命周期不从日报推断。
 const people=new Set(qcRoster.filter(person=>person.group==='pqm').map(person=>person.name));
 for(const row of sampleProjectSource.filter(row=>people.has(row.owner)||people.has(row.quality))){
  const adapted=ppAdapt({...row,sourceKey:'XM-'+String(row.id+1).padStart(3,'0')},qcPqmCutoff);
  projects.push({id:row.id,manager:row.owner,quality:row.quality,category:adapted.category,type:adapted.type,started:row.started,
   light:row.projectState==='进行中'?adapted.status:null,lightFrom:'2026-10-10',completed:adapted.actual,ledger:adapted.ledger});
 }
 return {projects,tasks,launches};
}
let qcPqmSampleCache,qcPqmDecemberCache;
function qcPqmSources(range){
 const source=qcPqmSampleCache??=qcPqmBuildSamples();
 if(!qcUsesDecember(range))return source;
 return qcPqmDecemberCache??={
  tasks:qcDecemberRows(source.tasks,['plannedStart','due','actual'],range),
  projects:source.projects.map(row=>({...qcDecemberRecord(row,['started','completed','lightFrom']),
   ledger:qcDecemberRows(row.ledger||[],['recordedAt','closedAt'],range)})),
  // 首批复盘沿用 12 月演示日期。
  launches:source.launches,
  firstReviewLaunches:source.launches.map(row=>{
   const product=qcDecemberRecord(row,['launch','review']);
   // 按复盘日期平移整个首批窗口，保留 T+15 及每一天与上市日的间隔。
   const launch=shiftDate(product.review,-15);
   return {...product,launch,spus:row.spus.map(spu=>({...spu,daily:spu.daily.filter(day=>day.date<=qcPqmCutoff).map((day,age)=>({
    ...day,date:shiftDate(launch,age)
   }))}))};
  })
 };
}

// 演示归属绑定产品简称，代表型号、周期和可见人员改变时不重新分配。
const qcNewOwners=new Map([
 ['魏涛',[36]],['窦辉身',[9]],['王明洋',[6,11,29,31,39,43,'new-series-beauty-device']],
 ['程相杰',[3,7,14,19,21,23,'new-series-heater-voice']],['张茗淳',[27,34,38,41,45,47]]
].flatMap(([name,ids])=>ids.map(id=>[typeof id==='number'?'SPU-SOURCE-'+String(id).padStart(3,'0'):id,name])));

function qcPqmReturnPeriod([,end]){
 const period=pcPeoplePeriod(qcPeopleState.mode==='year'?'year':'quarter',end);
 return {period,start:bounds(period).start,end:end<DATA_CUTOFF?end:DATA_CUTOFF};
}
function qcPqmReturnRows(range){
 const {period,start,end}=qcPqmReturnPeriod(range);
 if(start>end)return [];
 const series=drawerWithPeriod(period,()=>nspRows({start,cutoff:end}),'new');
 const pool=series.filter(p=>p.inNewPool&&qcNewOwners.has(p.seriesId));
 return nspReturnRows(pool,{start,end}).map(row=>({...row,quality:qcNewOwners.get(row.seriesId),start,end}));
}
