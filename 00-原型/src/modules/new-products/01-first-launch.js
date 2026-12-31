// 上市按产品简称首次销售日计数，不受当期动销、后续出池影响。
function kpmIsNewLaunch(row,start,end){
 return row.actualLaunch>=start&&row.actualLaunch<=end&&nspEligibleProduct(row);
}
function kpmNewLaunchSeries(rows,start,end){
 const launched=new Map();
 for(const row of rows){
  if(!kpmIsNewLaunch(row,start,end))continue;
  // 筛选只剩追加型号时，仍回到完整档案取首发日。
  const series=row.seriesId?row:nspSeriesFor(upProduct(upIdentity(row)),end);
  if(series.actualLaunch>=start&&series.actualLaunch<=end)launched.set(series.seriesId,series);
 }
 return launched;
}
function kpmNewLaunchCount(rows,start,end){
 return kpmNewLaunchSeries(rows,start,end).size;
}

// 先按简称去重，再按首发档案确定类型、链群和品牌。未分类不分摊到自研或自选。
function lifeFirstListings(rows,{start,end,type}){
 return [...kpmNewLaunchSeries(rows,start,end).values()]
  .filter(series=>series.developmentType===type)
  .map(series=>({
   id:series.seriesId,seriesId:series.seriesId,shortName:series.shortName,
   spuId:series.spuId,spuCode:series.spuCode,image:series.image,sourceRow:series.sourceRow,
   type,category:pfCategory(series),chain:series.chain,brand:series.brand,
   actualLaunch:series.actualLaunch,model:series.members.map(member=>member.model).filter(Boolean).join('、')
  }));
}

// 平台明细沿用月度分配，每个名额对应本月本链群的一条首销记录。
function lifeListingQueue(records){
 const groups=new Map();
 for(const row of records){
  const key=Number(row.actualLaunch.slice(5,7))+'|'+row.chain;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push({...row,name:row.shortName,date:row.actualLaunch,developmentType:row.type});
 }
 return (month,chain)=>groups.get(month+'|'+chain).shift();
}
