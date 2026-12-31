// 每条样例归属一个链群，档案完成率与抽屉共用未关联项目 ID。
const pcDecemberPeopleSamples={
 潘东跃:{
  chain:'清洁',
  projects:{lights:[2,1],newLights:[1,1],closedLights:[1,0]},
  planning:{definition:2,materials:3,launchFiles:4,onTime:3,launches:4,training:2},
  archive:{linked:6,missingIds:[57],sampleOnTime:5,sampleRequests:6},
  operations:{successMeeting:1,afterSalesMeeting:2,keyProductMeeting:2,brandMeeting:2}
 },
 张晓阳:{
  chain:'环境',
  projects:{lights:[1,2],newLights:[0,1],closedLights:[1,1]},
  planning:{definition:3,materials:2,launchFiles:3,onTime:3,launches:3,training:1},
  archive:{linked:4,missingIds:[90],sampleOnTime:4,sampleRequests:5},
  operations:{successMeeting:2,afterSalesMeeting:1,keyProductMeeting:2,brandMeeting:1}
 },
 姚栋:{
  chain:'环境',
  projects:{lights:[3,1],newLights:[2,0],closedLights:[1,1]},
  planning:{definition:2,materials:2,launchFiles:3,onTime:2,launches:3,training:2},
  archive:{linked:5,missingIds:[95],sampleOnTime:7,sampleRequests:8},
  operations:{successMeeting:2,afterSalesMeeting:2,keyProductMeeting:3,brandMeeting:2}
 },
 孟森祥:{
  chain:'清洁',
  projects:{lights:[2,0],newLights:[1,0],closedLights:[2,0]},
  planning:{definition:2,materials:1,launchFiles:2,onTime:2,launches:2,training:1},
  archive:{linked:4,missingIds:[],sampleOnTime:3,sampleRequests:4},
  operations:{successMeeting:1,afterSalesMeeting:3,keyProductMeeting:2,brandMeeting:1}
 },
 刘萱:{
  chain:'环境',
  projects:{lights:[1,2],newLights:[1,1],closedLights:[1,2]},
  planning:{definition:4,materials:4,launchFiles:5,onTime:4,launches:5,training:3},
  archive:{linked:7,missingIds:[62],sampleOnTime:6,sampleRequests:7},
  operations:{successMeeting:3,afterSalesMeeting:2,keyProductMeeting:4,brandMeeting:2}
 },
 张泽昆:{
  chain:'环境',
  projects:{lights:[2,1],newLights:[1,0],closedLights:[1,1]},
  planning:{definition:3,materials:3,launchFiles:4,onTime:4,launches:4,training:2},
  archive:{linked:6,missingIds:[],sampleOnTime:4,sampleRequests:5},
  operations:{successMeeting:2,afterSalesMeeting:1,keyProductMeeting:3,brandMeeting:2}
 }
};

const pcDecemberSampleDate='2026-12-10';
// 会议与其他月份共用日期、链群和人员筛选，不按视图切换数据源。
const pcMeetingRecords=[...pcOperationsSamples,...Object.entries(pcDecemberPeopleSamples)
 .map(([name,{chain,operations}])=>({name,chain,date:pcDecemberSampleDate,...operations}))];

function pcPeopleArchive(person,chain,range){
 const {name,displayName,chains}=person,sample=pcDecemberPeopleSamples[name];
 if(!sample||pcPeopleState.mode!=='month'||!pcWithin(pcDecemberSampleDate,range.start,range.end)){
  return pcPersonnelArchiveSummary([person],chain,range);
 }
 if(!chains.includes(sample.chain))return {name:displayName,chain:chains.join('、'),...pcArchiveReviewTotals([])};
 const {archive}=sample;
 return {name:displayName,chain:sample.chain,...pcSampleTimelinessTotals([archive]),
  ...pcArchiveReviewTotals([[displayName,sample.chain,pcDecemberSampleDate,archive.linked,archive.missingIds]])};
}
