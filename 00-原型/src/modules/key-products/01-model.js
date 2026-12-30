// 关键产品经营取所选期间；SABC从月销门槛换算，库存固定最新公司快照。
const kpmGrades={S:'高销高利',A:'高销低利',B:'低销高利',C:'低销低利'};
const kpmProjectTypes=['自研','自选','迭代','整改','-'];
const kpmFilters={query:'',brand:'all',category:'all',season:'all',productType:'all',projectType:'all',price:'all',min:'',max:''};
// sales沿用表头字段键，实际排序值为GSV原始金额。
const kpmDefaultSort=Object.freeze({key:'sales',direction:'desc'});
const kpmSort={...kpmDefaultSort};
const kpmPage={value:1,key:''};
function kpmPageSize(){return listPageSize('matrix-product-pager',10)}
function kpmRows(platform){return kpmRowScope(platform).rows}
// 产品管理与品质考核共用同一批已上市 SPU 和期间数据，不带页面筛选。
function kpmPeriodSpus(range,platform){
 const seen=new Set();
 return productRows(false).flatMap(p=>{
  if(seen.has(p.spuId))return [];
  const identity=upIdentity(p),product=upProduct(identity);
  if(!kpmListedBy(product,range.end,platform))return [];
  seen.add(p.spuId);
  const productType=upUsesNewProductAssessment(product,range.end,'matrix')?'新品':'老品';
  const observed=upSummary(identity,range.start,range.end,platform);
  const {gmvCents,refundCents,gsvCents,profitRate,profitCents,sales:units,returned,received,returnRate,receivedRate}=observed;
  const facts={gmvCents,refundCents,gsvCents,profitRate,profitCents,sales:units,returned,received,netSales:units-returned,returnRate,receivedRate};
  return [{p,identity,product,productType,facts}];
 });
}
function kpmRowScope(platform=kpmBusinessPlatforms()){
 const range=upWindow(),previousEnd=shiftDate(range.start,-1),previousStart=shiftDate(range.start,-aiFlowDayDiff(range.start,range.end)-1);
 const stockBySpu=upWithRange({start:shiftDate(DATA_CUTOFF,-29),end:DATA_CUTOFF},()=>new Map(inventoryProductLedger().map(r=>[r.spuId,upStockFacts(r)])));
 const listed=kpmPeriodSpus(range,platform).map(({p,identity,product,productType,facts})=>{
  const stock=stockBySpu.get(p.spuId)||null,{sales:units,returnRate,receivedRate}=facts;
  const projectType=kpmOutputProjectTypes.get(p.spuId)??(kpmProjectTypes.includes(p.developmentType)?p.developmentType:'-');
  const sales=facts.gsvCents/1000000,profit=facts.profitRate,base={...p,productType,actualLaunch:product.actualLaunch,days:aiFlowDayDiff(product.actualLaunch,range.end)+1,sales,profit};
  const assessment=kpmGradeComparison(identity,range.end,platform,kpmGradeMode(periodFor('matrix'))),level=assessment.current.level;
  const primary=upSpuChannelPrice(identity,range,platform);
  const earlier=upSummary(identity,previousStart,previousEnd,platform),previous={start:previousStart,gsvCents:earlier.gsvCents,sales:earlier.sales,returned:earlier.returned,received:earlier.received,returnRate:earlier.returnRate,receivedRate:earlier.receivedRate,netSales:earlier.sales-earlier.returned,profitRate:earlier.profitRate},targets=upReturnTargets({product:identity},{platform,start:range.start,end:range.end});
  return {...base,projectType,returnRate:returnRate??0,receivedRate,units,facts,stock,level,assessment,...primary,category:pfCategory(p),season:pfIdentity(p).attribute,brand:pfIdentity(p).brand,previous,...targets,
   state:nspSalesState(p.state,stock),stockRisks:upStockRiskTags(stock)};
 });
 // 上期有销售、本期无销售的 SPU 仍参与环比基数。
 return {listed,rows:listed.filter(row=>kpmHasSales(row.facts))};
}
function kpmFilterRows(rows,grade=true,change=true,filters=kpmFilters){
 const query=filters.query.trim().toLocaleLowerCase();
 return rows.filter(p=>(!query||[p.name,p.spuCode,p.model].some(v=>String(v||'').toLocaleLowerCase().includes(query)))
  &&pfIncludes(filters.projectType,p.projectType)&&pfIncludes(filters.productType,p.productType)
  &&kpmPriceMatch(p,filters)&&pfIncludes(filters.brand,p.brand)&&pfIncludes(filters.category,p.category)&&pfIncludes(filters.season,p.season)
  &&(!grade||kpmSelectedGrade==='all'||(p.level||'unrated')===kpmSelectedGrade)&&(!grade||!kpmSelectedOperating||p.level===kpmSelectedOperating&&brcProductOperatingMatch(p.level,p.facts.profitRate))
  &&(!change||kpmMatchesSignal(p,kpmSelectedChange)));

}
let kpmSelectedGrade='all',kpmSelectedOperating=null;
function kpmGradeSelected(level,operating){return kpmSelectedGrade===level&&(operating?kpmSelectedOperating===level:!kpmSelectedOperating)}
function kpmChangeSelected(key){return kpmSelectedChange===key&&kpmSelectedGrade==='all'}
function kpmValue(p,key){return ({sales:p.facts.gsvCents,profit:p.facts.profitRate,units:p.facts.netSales,
 returns:p.facts.returnRate,received:p.facts.receivedRate,unreceived:upUnreceivedRate(p.facts),total:p.stock?.totalUnits,
 warehouse:p.stock?.warehouse,coverage:p.stock?.coverage15,days:p.days,guidePrice:p.guidePriceCents})[key]}
function kpmSortedRows(rows){return rpSortRows(kpmFilterRows(rows),kpmSort,kpmValue)}
window.dashboardKeyProductsSnapshot=()=>withPeriod('matrix',()=>{
 const rows=kpmRows();return {scope:kpmBusinessScope,platforms:kpmBusinessPlatforms(),period:{...periodFor('matrix')},range:upWindow(),gradeRules:brcGradeRules(periodFor('matrix').mode),change:kpmSelectedChange,filters:{...kpmFilters},grade:kpmSelectedGrade,operating:kpmSelectedOperating,
  structure:kpmManagementStructure(kpmFilterRows(rows,false,false)),sort:{...kpmSort},page:kpmPage.value,size:kpmPageSize(),rows,base:kpmFilterRows(rows,false,false),visible:kpmSortedRows(rows)};
});
