const rdInnovationKeys=rmResearchModules.find(group=>group.id==='innovation').children.map(item=>item.id);
const rdInitiations=[
 {key:'self-starts',type:'自研',stage:ltPlans.find(plan=>plan.id==='self-project').stage},
 {key:'innovation-starts',type:'创新研发',stage:ltInnovationStage}
];
const rdPatentTypes=['发明专利','实用新型专利','外观设计专利'];
// 国内专利演示台账。每件专利一行，关联项目 ID 或上市 SPU，授权和应用独立发生。
const rdGrantTargets={2026:[4,8,24]};
// legal 对应法律状态，status 对应案件状态。跨年申请另存授权前的状态。
const rdPatentLedger=[
 [40,1,'吸尘器滚刷防缠绕组件','2025-12-26',{priorLegal:'受理',legal:'专利权维持',grant:'2026-08-04',use:'2026-09-16'}],
 [40,2,'吸尘器集尘杯','2025-12-29',{priorLegal:'受理',legal:'专利权维持',grant:'2026-06-19',review:'负面'}],
 [19,0,'洗地机滚刷自清洁控制方法','2026-03-02',{legal:'专利权维持',grant:'2026-10-23',use:'2026-11-09'}],
 [19,1,'可拆卸滚刷组件','2026-03-06',{legal:'专利权维持',grant:'2026-09-08',use:'2026-10-16',review:'正面'}],
 [48,2,'手持吹风机','2026-03-18',{legal:'专利权维持',grant:'2026-08-26',use:'2026-09-02'}],
 [69,1,'污水箱防溢结构','2026-06-03',{legal:'专利权维持',grant:'2026-12-02'}],
 [96,0,'泡沫清洁剂定量投放方法','2026-07-27',{use:'2026-11-02',legal:'一审',status:'一审-待答复'}],
 [67,1,'面条机自动供水机构','2026-02-26',{legal:'专利权维持',grant:'2026-08-10',use:'2026-09-18'}],
 [67,2,'全自动面条机','2026-03-11',{legal:'专利权维持',grant:'2026-07-06',review:'部分正面'}],
 [92,0,'果蔬清洗水质检测方法','2026-06-25',{legal:'驳回',status:'驳回'}],
 [92,1,'清洗机可拆卸电极组件','2026-06-16',{legal:'专利权维持',grant:'2026-12-04',use:'2026-12-16'}],
 [100,2,'果蔬清洗机','2026-06-09',{legal:'专利权维持',grant:'2026-11-10'}],
 [27,0,'取暖器分区温控方法','2026-03-13',{legal:'专利权维持',grant:'2026-11-16'}],
 [95,2,'冰雾手持风扇','2026-07-13',{legal:'专利权维持',grant:'2026-12-08',use:'2026-12-14'}],
 [124,1,'挂脖风扇分流风道','2026-10-15',{use:'2026-12-08',legal:'办登',status:'办登'}],
 [62,0,'循环扇空气净化控制方法','2026-10-13',{legal:'初审公告',status:'等待实审提案'}],
 [81,2,'环形出风循环扇','2026-11-06',{legal:'驳回',status:'视为撤回'}],
 [82,1,'车载净化器复合滤芯','2026-11-25',{legal:'',status:'已提交'}],
 [66,1,'腰部按摩仪浮动按摩头','2026-02-23',{legal:'专利权维持',grant:'2026-07-28',use:'2026-08-20',review:'正面'}],
 [74,2,'眼部按摩器','2026-02-02',{legal:'专利权维持',grant:'2026-06-02',use:'2026-06-21'}],
 ['SPU-SOURCE-006',2,'润眼雾化仪','2026-04-12',{legal:'专利权维持',grant:'2026-11-05',use:'2026-10-02'}],
 ['SPU-SOURCE-009',2,'无线吸尘器','2026-05-18',{legal:'专利权维持',grant:'2026-12-01',use:'2026-10-04'}],
 ['SPU-SOURCE-009',2,'无线吸尘器（延伸款）','2026-05-20',{legal:'-',status:'转出',grant:'2026-12-15'}],
 ['SPU-SOURCE-019',2,'石墨烯高塔取暖器','2026-06-07',{legal:'受理',use:'2026-09-03'}],
 ['SPU-SOURCE-021',2,'循环扇','2026-03-11',{legal:'专利权维持',grant:'2026-09-16',use:'2026-09-06',review:'正面'}],
 ['SPU-SOURCE-031',2,'防蓝光眼镜','2026-07-05',{legal:'受理',use:'2026-09-26'}],
 ['SPU-SOURCE-036',2,'车载吸尘器','2026-02-18',{legal:'专利权维持',grant:'2026-07-28',use:'2026-08-02',review:'正面'}],
 ['SPU-SOURCE-034',2,'壁挂风扇','2026-04-02',{use:'2026-09-18',legal:'一审',status:'一审-待答复'}],
 ['SPU-SOURCE-047',2,'水暖毯','2026-03-21',{legal:'专利权维持',grant:'2026-09-07',use:'2026-08-26'}]
];
// 原型仅补尚未立项的提案。成功立项的提案由项目台账提供，不再单独维护采纳标记。
const rdUnstartedProposals=[
 ['2026-02-12','自研','环境','壁挂式静音循环扇'],
 ['2026-03-08','自研','清洁','床褥深层除螨仪'],
 ['2026-03-21','创新研发','厨电','蒸汽烹饪湿度自适应控制'],
 ['2026-04-03','自研','厨电','便携式真空封口机'],
 ['2026-04-26','自研','环境','桌面冷热两用风扇'],
 ['2026-05-14','创新研发','环境','室内多点温差感知送风'],
 ['2026-06-08','自研','个护&健康','可折叠颈部按摩仪'],
 ['2026-07-17','自研','清洁','无线手持布艺清洗机'],
 ['2026-08-02','创新研发','清洁','滚刷毛发缠绕自动检测'],
 ['2026-08-21','自研','环境','窄体塔式暖风机'],
 ['2026-09-10','自研','厨电','小型免洗豆浆机'],
 ['2026-10-19','创新研发','环境','空气净化滤芯寿命预测'],
 ['2026-11-06','自研','清洁','双水箱蒸汽拖把'],
 ['2026-12-02','自研','环境','卧室低噪加湿器']
].map(([submitted,type,category,name])=>({submitted,type,category,name}));
// 复用立项事实和截止日，入口按创新研发授权取数。各项指标再分别限定类目与明细权限。
function rdInitiationGroups(period){
 return rdInitiations.flatMap(item=>{
  const keys=[item.key,'proposals','patents','applications','patent-details'];
  if(!keys.some(qcCan))return [];
  const rows=qcBaseLifeProjects(item.stage,'period',period).filter(p=>keys.some(key=>qcIncludesChain(key,p.category)));
  return [{...item,rows}];
 });
}
// 类目数量合计两类立项，无对应授权时不展示数量。
function rdInnovationCategoryCount(groups,category){
 if(!groups.length||groups.some(item=>!qcCan(item.key)))return null;
 if(category!=='all'&&groups.some(item=>!qcIncludesChain(item.key,category)))return null;
 return groups.reduce((total,item)=>total+item.rows.filter(p=>
  (category==='all'||p.category===category)&&qcIncludesChain(item.key,p.category)).length,0);
}
function rdInnovationData(period,category,groups){
 const {cutoff,start}=bounds(period);
 const chains=key=>ltCategories.filter(chain=>(category==='all'||category===chain)&&qcIncludesChain(key,chain));
 const starts=groups.flatMap(({key,type,stage,rows})=>{
  const scope=chains(key);
  if(!scope.length)return [];
  const target=ltTargetFor(stage,scope.map(chain=>ltCategories.indexOf(chain)),period).value;
  return [{key,type,target,actual:rows.filter(p=>scope.includes(p.category)).length}];
 });
 const proposalScope=chains('proposals');
 const breakdown=groups.map(({type,rows,key})=>{
  const adopted=rows.filter(p=>proposalScope.includes(p.category)).length;
  const pending=rdUnstartedProposals.filter(p=>p.type===type&&p.submitted>=start&&p.submitted<=cutoff&&proposalScope.includes(p.category)).length;
  return {type,adopted,total:adopted+pending,visible:proposalScope.every(c=>qcIncludesChain(key,c))};
 });
 const proposals=proposalScope.length?{
  adopted:breakdown.reduce((sum,p)=>sum+p.adopted,0),total:breakdown.reduce((sum,p)=>sum+p.total,0),
  breakdown:breakdown.every(p=>p.visible)?breakdown:[]
 }:null;
 const patents=rdPatentData(start,cutoff,chains);
 return {starts,proposals,...patents};
}
