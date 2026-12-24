// 每条样例归属一个链群，档案完成率与抽屉共用未关联项目 ID。
const pcDecemberPeopleSamples={
 潘东跃:{
  chain:'清洁',
  projects:{started:[1,2,0],launched:[0,2,1],lights:[2,1],newLights:[1,1],closedLights:[1,0]},
  planning:{market:3,definition:2,competitor:2,materials:3,launchFiles:4,onTime:3,launches:4,training:2,linePlanning:1},
  archive:{linked:6,missingIds:[57],sampleOnTime:5,sampleRequests:6},
  operations:{successMeeting:1,afterSalesMeeting:2,keyProductMeeting:2,brandMeeting:2}
 },
 张晓阳:{
  chain:'环境',
  projects:{started:[1,1,1],launched:[1,0,1],lights:[1,2],newLights:[0,1],closedLights:[1,1]},
  planning:{market:2,definition:3,competitor:3,materials:2,launchFiles:3,onTime:3,launches:3,training:1,linePlanning:1},
  archive:{linked:4,missingIds:[90],sampleOnTime:4,sampleRequests:5},
  operations:{successMeeting:2,afterSalesMeeting:1,keyProductMeeting:2,brandMeeting:1}
 },
 姚栋:{
  chain:'环境',
  projects:{started:[2,1,0],launched:[1,1,0],lights:[3,1],newLights:[2,0],closedLights:[1,1]},
  planning:{market:4,definition:2,competitor:3,materials:2,launchFiles:3,onTime:2,launches:3,training:2,linePlanning:2},
  archive:{linked:5,missingIds:[95],sampleOnTime:7,sampleRequests:8},
  operations:{successMeeting:2,afterSalesMeeting:2,keyProductMeeting:3,brandMeeting:2}
 },
 孟森祥:{
  chain:'清洁',
  projects:{started:[0,3,1],launched:[0,2,0],lights:[2,0],newLights:[1,0],closedLights:[2,0]},
  planning:{market:3,definition:2,competitor:4,materials:1,launchFiles:2,onTime:2,launches:2,training:1,linePlanning:1},
  archive:{linked:4,missingIds:[],sampleOnTime:3,sampleRequests:4},
  operations:{successMeeting:1,afterSalesMeeting:3,keyProductMeeting:2,brandMeeting:1}
 },
 刘萱:{
  chain:'环境',
  projects:{started:[2,2,1],launched:[1,2,1],lights:[1,2],newLights:[1,1],closedLights:[1,2]},
  planning:{market:5,definition:4,competitor:3,materials:4,launchFiles:5,onTime:4,launches:5,training:3,linePlanning:2},
  archive:{linked:7,missingIds:[62],sampleOnTime:6,sampleRequests:7},
  operations:{successMeeting:3,afterSalesMeeting:2,keyProductMeeting:4,brandMeeting:2}
 },
 张泽昆:{
  chain:'环境',
  projects:{started:[1,2,1],launched:[2,1,0],lights:[2,1],newLights:[1,0],closedLights:[1,1]},
  planning:{market:4,definition:3,competitor:4,materials:3,launchFiles:4,onTime:4,launches:4,training:2,linePlanning:1},
  archive:{linked:6,missingIds:[],sampleOnTime:4,sampleRequests:5},
  operations:{successMeeting:2,afterSalesMeeting:1,keyProductMeeting:3,brandMeeting:2}
 }
};

// 2026 年各季示例按链群配置，保留原个人合计。依次为市场分析、竞品分析、产品线规划。
const pcQuarterlyPlanningSamples={
 2026:{
  环境:{张晓阳:[4,3,1],姚栋:[2,1,1],刘萱:[1,1,1],张泽昆:[4,3,1]},
  清洁:{潘东跃:[4,3,1],孟森祥:[3,2,1],刘萱:[1,1,0]},
  厨电:{姚栋:[1,1,0],孟森祥:[1,1,0],刘萱:[1,1,1]},
  '个护&健康':{姚栋:[1,1,1],刘萱:[1,0,0]}
 }
};
const pcDecemberSampleDate='2026-12-10';
function pcDecemberPeopleMetrics(people,range){
 const result=new Map();
 const sampleDate=pcDecemberSampleDate;
 if(pcPeopleState.mode!=='month'||!pcWithin(sampleDate,range.start,range.end))return result;
 for(const {name,displayName,chains} of people){
  const sample=pcDecemberPeopleSamples[name];
  if(!sample)continue;
  // 当月整份个人台账已由样例替代，其他链群不能再回退到原项目台账。
  if(!chains.includes(sample.chain)){
   result.set(name,{
    projects:pcProjectPersonalValues(pcProjectMetricCounts({projects:[],launches:[],events:[]},range)),
    system:{name:displayName,chain:chains.join('、'),...pcArchiveReviewTotals([])},operations:{}
   });
   continue;
  }
  const {projects,archive,operations}=sample;
  result.set(name,{
   projects:pcProjectPersonalValues(projects),
   system:{name:displayName,chain:sample.chain,...pcSampleTimelinessTotals([archive]),
    ...pcArchiveReviewTotals([[displayName,sample.chain,sampleDate,archive.linked,archive.missingIds]])},
   operations:pcOperationsTotals([operations])
  });
 }
 return result;
}
