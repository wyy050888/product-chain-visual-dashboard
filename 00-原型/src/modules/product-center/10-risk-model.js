// 四个专属榜的取数与排序；品质四榜和亏损榜仍由总看板的模型提供。
const pcProjectRiskTypes=new Map([['自研开发','自研'],['自选开发','自选'],['产品迭代','迭代'],['品质整改','品质整改']]);
const pcMaterialsWarningDays=30;
const pcLaunchDemoManagers=['陈宁','林晓','潘东跃'];
const pcInitiationDocumentUrl='https://www.kdocs.cn/l/cvEFS5KNGEea';
const pcRiskDays=(from,to)=>Math.round((Date.parse(to)-Date.parse(from))/86400000);
function pcRiskTargetPrices(project){
 const rows=project.targetPrices;
 const values=Array.isArray(rows)?rows.map(row=>row?.price):[project.price];
 return values.filter(Number.isFinite);
}
// 模拟项目仅用于上品延期榜，仍按实际入榜规则计算延期天数。
const pcDelayedDemoProjects=[
 {name:'塔式循环扇 F32',imageFrom:'康佳台扇KTS-0403',category:'环境',type:'自研开发',plan:'2026-09-15',revisedPlan:'2027-01-31',channel:'天猫',targetPrices:[{version:'标准版',price:169},{version:'旗舰版',price:199}],productOwner:'陈宁',task:'模具试产确认'},
 {name:'桌面暖风机 N28',imageFrom:'创维取暖器A944',category:'环境',type:'产品迭代',plan:'2026-09-28',revisedPlan:'2027-01-18',channel:'兴趣电商',productOwner:'陈宁',task:'温控可靠性验证'},
 {name:'静音取暖器 H30',imageFrom:'创维语音款取暖器A831',category:'环境',type:'品质整改',plan:'2026-10-06',revisedPlan:'2027-01-12',channel:'线下渠道',productOwner:'陈宁',task:'整改样机复测'},
 {name:'无线除螨仪 M30',imageFrom:'康佳无线双杆除螨仪2218',category:'清洁',type:'自选开发',plan:'2026-09-20',revisedPlan:'2027-01-25',channel:'亚马逊&其他跨境',productOwner:'林晓',task:'封样评审'},
 {name:'轻量家用吸尘器 V60',imageFrom:'康佳家用吸尘器KXCQ57',category:'清洁',type:'品质整改',plan:'2026-10-12',revisedPlan:'2027-01-18',channel:'TK',productOwner:'林晓',task:'整机寿命测试'},
 {name:'果蔬清洗机 G12',imageFrom:'苏泊尔果蔬清洗机GS10',category:'厨电',type:'自研开发',plan:'2026-09-30',revisedPlan:'2027-01-16',channel:'京东',productOwner:'侯佳莉',task:'小批量试产'},
 {name:'便携腰部按摩仪 J18',imageFrom:'海尔基础款腰部按摩仪-J15',category:'个护&健康',type:'自选开发',plan:'2026-10-15',revisedPlan:'2027-01-16',channel:'兴趣电商',productOwner:'姚栋',task:'包装运输测试'}
].map(({task,...project},index)=>({
 ...project,id:'DEMO-PC-DELAY-'+(index+1),projectState:'进行中',status:'红灯',
 ledger:[{status:'待处理',light:'红灯',taskNames:[task]}]
}));
function pcRiskProjectRows(rows,asOf){
 return rows.flatMap(project=>{
  const projectType=ppProjectType(project.type),type=pcProjectRiskTypes.get(projectType);
  const planned=ppDate(project.plan),revised=ppDate(project.revisedPlan),actual=ppDate(project.actual);
  if(!type||!planned||['已完成','已取消'].includes(project.projectState)||(actual&&actual<=asOf))return [];
  const overdue=revised&&revised>planned?revised:null,launch=overdue||planned;
  const blockers=ppValues((project.ledger||[]).filter(risk=>risk.status!=='已闭环'&&ppRiskLights.includes(risk.light)).flatMap(risk=>risk.taskNames||[]));
  return [{id:project.id,name:project.name,imageFrom:project.imageFrom,type,projectType,category:project.category,status:project.status,planned,revised:overdue,delay:overdue?pcRiskDays(planned,overdue):0,launch,
   daysUntil:pcRiskDays(asOf,launch),channel:ppValues(projectSalesChannelValue(project)).join('、'),prices:pcRiskTargetPrices(project),manager:project.productOwner,blockers:blockers.join('、')}];
 });
}
const pcRiskInitiationDays=5;
// 产品中心立项云文档样例。targetDate、closedAt、targetOnlineDate 分别对应目标立项时间、立项闭环日期、目标上线日期。
const pcInitiationDemo=[
 {id:'DEMO-WPS-01',name:'双杯破壁机',category:'厨电',type:'自研',brand:'苏泊尔、海尔',targetDate:'2026-11-07',targetOnlineDate:'2027-02-15',channel:'兴趣电商',operationsOwner:'周晓',manager:'刘萱'},
 {id:'DEMO-WPS-02',name:'创维便携循环扇',category:'环境',type:'自选',brand:'创维',targetDate:'2026-11-08',targetOnlineDate:'2027-03-25',channel:'天猫',operationsOwner:'许晨',manager:'张晓阳'},
 {id:'DEMO-WPS-03',name:'苏泊尔手持吸尘器',category:'清洁',type:'自选',brand:'苏泊尔',targetDate:'2026-11-10',targetOnlineDate:'2027-04-14',channel:'兴趣电商',operationsOwner:'李欣',manager:'潘东跃'},
 {id:'DEMO-WPS-04',name:'苏泊尔2.5L玻璃方杯绞肉机',category:'厨电',type:'自选',brand:'苏泊尔',targetDate:'2026-11-13',targetOnlineDate:'2027-04-25',channel:'京东',operationsOwner:'张妍',manager:'姚栋'},
 {id:'DEMO-WPS-05',name:'美的暖菜板',category:'厨电',type:'自选',brand:'美的',targetDate:'2026-11-25',targetOnlineDate:'2027-05-08',channel:'拼多多',operationsOwner:'许晨',manager:'孟森祥'},
 {id:'DEMO-WPS-06',name:'美的真蒸汽炸烤箱',category:'厨电',type:'自选',brand:'美的',targetDate:'2026-11-26',targetOnlineDate:'2027-05-16',channel:'兴趣电商',operationsOwner:'李欣',manager:'刘萱'},
 {id:'DEMO-WPS-07',name:'便携按摩仪',category:'个护&健康',type:'迭代',brand:'创维',targetDate:'2026-12-25',targetOnlineDate:'2027-06-30',channel:'兴趣电商',operationsOwner:'张妍',manager:'姚栋'}
];
function pcInitiationDate(value){
 const match=String(value??'').trim().match(/^(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})日?(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/);
 if(!match)return null;
 const date=[match[1],match[2].padStart(2,'0'),match[3].padStart(2,'0')].join('-');
 return riskValidDate(date)?date:null;
}
function pcRiskInitiationRows(records,asOf,category=null){
 return records.flatMap(row=>{
  const chain=filterCatalog.normalizeChain(row.category)??row.category;
  if(category!==null&&chain!==category)return [];
  const targetDate=pcInitiationDate(row.targetDate),closedAt=String(row.closedAt??'').trim();
  if(!targetDate||closedAt==='项目取消'||closedAt==='已结束'||pcInitiationDate(closedAt))return [];
  const daysToTarget=pcRiskDays(asOf,targetDate);
  if(daysToTarget>pcRiskInitiationDays)return [];
  const type=row.projectType??row.type;
  const projectType=[...pcProjectRiskTypes].find(([key,label])=>key===type||label===type)?.[0];
  const channel=projectSalesChannelNames(row.channel).join('、');
  return [{...row,category:chain,projectType,channel,targetDate,targetOnlineDate:pcInitiationDate(row.targetOnlineDate),daysToTarget}];
 }).sort((a,b)=>a.daysToTarget-b.daysToTarget||String(a.id).localeCompare(String(b.id)));
}
// 无渠道字段的演示项目沿用轮转样例。旧枚举有值时，仅保留能明确匹配的渠道。
function pcLaunchDemoFields(row,index){
 return {
  ...row,
  channel:row.channel?projectSalesChannelNames(row.channel).join('、'):projectSalesChannels[index%projectSalesChannels.length],
  manager:row.manager&&!/^(?:—|-+)$/.test(row.manager)?row.manager:pcLaunchDemoManagers[index%pcLaunchDemoManagers.length]
 };
}
function pcRiskData(asOf=dashboardToday(),initiationRecords=pcInitiationDemo){
 const period=pcMetricPeriod({start:asOf,end:asOf}),chain=pcChain(),category=chain===null?null:pcManagerCategory;
 const projects=pcWithModulePeriod('projects',period,()=>ppSourceRows(period).map(row=>ppAdapt(row,asOf)));
 const projectsById=new Map(projects.map(project=>[project.id,project]));
 const comparable=pcRiskProjectRows(projects,asOf),byId=(a,b)=>String(a.id).localeCompare(String(b.id),undefined,{numeric:true});
 const demoDelayed=pcRiskProjectRows(pcDelayedDemoProjects.filter(row=>category===null||row.category===category),asOf);
 const unsold=nspUnsoldSummary({category:category||'all',season:'all',asOf});
 unsold.rows=unsold.rows.map(row=>{
  const project=projectsById.get(row.projectId)??nspUnsoldProjects[row.projectId];
  const salesChannel=projectSalesChannelNames(projectSalesChannelValue(project)??row.salesChannel).join('、');
  return {...row,salesChannel,pickupDays:pcRiskDays(row.firstDeliveryDate,asOf),prices:pcRiskTargetPrices(project??row)};
 });
 const materials=pcWithModulePeriod('projects',period,()=>{
  return comparable.filter(row=>row.daysUntil>=0&&row.daysUntil<=pcMaterialsWarningDays)
   .sort((a,b)=>a.daysUntil-b.daysUntil||b.delay-a.delay||byId(a,b))
   .map((row,index)=>{
    const {stageData}=projectControlModel(projectsById.get(row.id));
    const names=stageData.flatMap(stage=>(stage.tasks||[])
     .filter(task=>!task.done&&(task.target||task.state==='进行中')).map(task=>task.name));
    return {...pcLaunchDemoFields(row,index),currentTask:ppValues(names).join('、')};
   });
 });
 return {
  delayed:{asOf,rows:[...comparable,...demoDelayed].filter(row=>row.delay>=90).sort((a,b)=>b.delay-a.delay||a.launch.localeCompare(b.launch)||byId(a,b)).map(pcLaunchDemoFields)},
  unsold,
  materials:{asOf,rows:materials},
  initiation:{asOf,rows:pcRiskInitiationRows(initiationRecords,asOf,category)}
 };
}
