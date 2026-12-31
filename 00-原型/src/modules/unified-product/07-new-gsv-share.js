function upGsvPercent(cents,total){
 return cents!==null&&total>0?cents/total*100:null;
}

// 两个页面先筛出同一批已上市商品。仅分子再判断期末是否在池，分母不加动销条件。
function upNewGsvShare(products,{start,end},platforms,filters){
 const scope={channel:'all',status:'all',...filters,developmentType:filters.developmentType??filters.projectType};
 const stock=scope.status==='all'?null:nspStockBySpu();
 const needPrice=scope.channel!=='all'||scope.price!=='all';
 const listed=new Map(),seen=new Set(),candidates=[];
 for(const row of products){
  const p=upProduct(upIdentity(row));
  if(kpmListedBy(p,end,platforms))listed.set(p.spuId,p);
 }
 for(const p of listed.values()){
  if(seen.has(p.spuId))continue;
  const series=nspSeriesFor(p,end);
  const members=series.members.filter(m=>listed.has(m.spuId));
  for(const member of members)seen.add(member.spuId);
  const {category,attribute}=pfIdentity(series);
  if(!pfIncludes(scope.category,category)||!pfIncludes(scope.season,attribute))continue;
  const {developmentType}=series;
  const origin=developmentType==='自选'?nspSelectionType(series,series.seriesId):null;
  const primarySales=needPrice?upPrimaryPrices(upChannels(platforms).map(channel=>
   nspSumSeriesFacts(members.map(m=>upSummary(upIdentity(m),start,end,channel)))),members,end):null;
  const salesStates=stock?members.map(m=>nspSalesState(m.state,nspMemberStock(upIdentity(m),stock.get(m.spuId)))):[];
  candidates.push({...series,members,developmentType,origin,primarySales,priceCents:primarySales?.priceCents,salesStates});
 }
 let newGsv=0,totalGsv=0;
 const byType={自研:0,自选:0,产品迭代:0};
 for(const row of nspFilterRows(candidates,scope)){
  const inPool=upUsesNewProductAssessment(row,end,'matrix');
  if(!pfIncludes(scope.productType,inPool?'新品':'老品'))continue;
  const cents=row.members.reduce((sum,m)=>sum+upSummary(upIdentity(m),start,end,platforms).gsvCents,0);
  totalGsv+=cents;
  if(!inPool)continue;
  newGsv+=cents;
  if(Object.hasOwn(byType,row.developmentType))byType[row.developmentType]+=cents;
 }
 return {newGsv,totalGsv,share:upGsvPercent(newGsv,totalGsv),byType};
}
