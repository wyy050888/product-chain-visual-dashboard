// 固定演示计划：同一个SPU的计划/上线日期不随筛选周期漂移。
// 新品曾误用老品days；统一台账直接读取此表，列表与详情共用上线边界。
const newSalesStatuses=['在售','整改','迭代','滞销','缺货','清仓','下市'];
// 自选类型来自关联项目。原型按档案 ID 固定取值，不按原提需部门推断。
const nspSelectionTypes=['A类','B类'];
const nspSelectionSamples=new Map([
 ...['SPU-SOURCE-003','SPU-SOURCE-027','SPU-SOURCE-041','SPU-SOURCE-043',0,7,
     'cost-demo-01-12','cost-demo-08-21','cost-demo-11-25','DEMO-PROJECT-025'].map(id=>[id,nspSelectionTypes[0]]),
 ...['SPU-SOURCE-007','SPU-SOURCE-014','SPU-SOURCE-029','SPU-SOURCE-045','new-series-heater-voice',6,
     'cost-demo-04-07','cost-demo-06-15','cost-demo-10-12','cost-demo-11-02','cost-demo-12-10','DEMO-PROJECT-031'].map(id=>[id,nspSelectionTypes[1]])
]);
function nspSelectionType(record,id){
 const value=record?.selectionType??nspSelectionSamples.get(id);
 return nspSelectionTypes.includes(value)?value:null;
}
// 新品专项的演示档案，生产数据应从产品简称与项目的档案关系读取。
const nspSeriesSamples=[
 // A880 在 Q3 首发。Q4 的 A810B、A890 只追加经营数据，不再新增一款。
 {id:'new-series-heater-voice',shortName:'创维取暖器语音款',projectType:'自选',spuIds:['SPU-SOURCE-025','SPU-SOURCE-012','SPU-SOURCE-017']},
 {id:'new-series-beauty-device',shortName:'蕉雅美容仪',projectType:'-',spuIds:['SPU-SOURCE-048']}
];
const nspShortNameSamples={
 3:'创维取暖器',6:'海尔润眼雾化仪迭代',7:'创维踢脚线取暖器',9:'康佳无线吸尘器基础款',11:'玖通圣康按摩器',
 14:'创维取暖器机械款',19:'创维石墨烯高塔取暖器',21:'创维机械款循环扇',23:'创维高塔灯光语音取暖器',
 27:'创维加湿语音取暖器',29:'康佳剃须刀',31:'爱视健成人方款眼镜',34:'创维冰岛壁挂风扇',
 36:'康佳车载吸尘器',38:'康佳台扇',39:'创维电动牙刷',41:'创维高塔语音取暖器',
 43:'康佳破壁豆浆机',45:'康佳圆款防滑水暖毯',47:'康佳方款水暖毯'
};
// 上市日期和平台绑定到型号的固定主数据行，不随 SPU 清单排序或简称合并而变化。
const nspLaunchSamples=[
 [3,'10-01','抖音'],[6,'10-02','天猫','京东'],[7,'10-03','快手','视频号','拼多多'],
 [9,'10-04','抖音','天猫','京东','拼多多'],[11,'10-05','京东'],[12,'10-05','抖音','视频号'],
 [14,'10-08','天猫','拼多多'],[17,'10-09','快手','京东','拼多多'],
 [19,'09-03','视频号'],[21,'09-06','抖音','快手','天猫'],[23,'09-10','京东','拼多多'],
 [25,'09-14','抖音','天猫','视频号'],[27,'09-18','拼多多'],[29,'09-22','快手','天猫'],
 [31,'09-26','抖音','京东','视频号'],[34,'09-29','天猫','京东','视频号','拼多多'],
 [36,'08-02','抖音','京东'],[38,'08-06','天猫'],[39,'08-10','快手','视频号'],
 [41,'08-14','抖音','快手','天猫','京东'],[43,'08-18','视频号','拼多多'],
 [45,'08-22','抖音','拼多多'],[47,'08-26','快手'],[48,'08-30','抖音','视频号','天猫','拼多多']
];
const newLaunchSamples=new Map(nspLaunchSamples.map(([sourceRow,date,...platforms],i)=>{
 const p=sampleSpus.find(item=>item.sourceRow===sourceRow&&item.cohort==='new');
 const actualLaunch='2026-'+date,plannedLaunch=shiftDate(actualLaunch,[0,1,-2,0,2,-3][i%6]);
 const salesState=({2:'整改',3:'滞销',4:'清仓',5:'缺货',6:'下市',7:'迭代'})[i%8]||'在售';
 const platformStarts=Object.fromEntries(platforms.map((platform,n)=>[platform,shiftDate(actualLaunch,n===0?0:1+(i*3+n*7)%20)]));
 return [p.spuId,{actualLaunch,plannedLaunch,salesState,platformStarts}];
}));
