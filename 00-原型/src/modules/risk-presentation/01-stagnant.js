const rpStagnantMetricLabels={
 staleUnits:['库存','该 SKU 在聚水潭实体仓和京东现货库存中，库龄为61–90天的库存件数。'],
 staleValue:['货值','该 SKU 库龄为61–90天的库存对应的总货值。'],
 age:['最高库龄区间','该 SKU 有库存的最高库龄区间，下方为该区间内所有批次的库存件数合计。'],
 responsibleChannel:['责任渠道','用我司可售库存判定责任渠道，当出现产品呆滞预警时，判断当前我司可售天数最高的虚拟仓']
};
// 总仓是汇总项。库存权重仅供原型分配，不作为正式分仓规则。
const rpStagnantVirtualWarehouses=[
 ['抖音仓',50],['快手仓',12],['视频号仓',8],['一类仓',26],['经销渠道虚拟仓',4]
];
function rpStagnantResponsibility(warehouses){
 let responsible=null,maxDays=0;
 for(const {name,warehouse,netSales15} of warehouses){
  if(!Number.isFinite(warehouse)||warehouse<=0||!Number.isFinite(netSales15)||netSales15<0)continue;
  // 参照产品库存页，有库存且零动销的仓记作999天；同天数按虚拟仓顺序取首项。
  const days=netSales15===0?999:warehouse/(netSales15/15);
  if(days>maxDays){responsible=name;maxDays=days}
 }
 return responsible;
}
function rpStagnantWarehouseSamples(row){
 const end=row.snapshotDate;
 const product=upIdentity(row);
 if(!end||!product||!Number.isFinite(row.warehouse)||!Number.isFinite(row.dailyNet15))return [];
 const start=shiftDate(end,-14);
 const netWeight=platform=>{
  const {sales,returned}=upSummary(product,start,end,platform);
  return Math.max(0,sales-returned);
 };
 // 原型无分仓台账，沿用同期间经营样例的动销结构，其余渠道仅在样例中分给一类仓和经销仓。
 const other=netWeight(['天猫','京东','拼多多']);
 const weights=[netWeight('抖音'),netWeight('快手'),netWeight('视频号'),other*.95,other*.05];
 const netSales=splitTarget(Math.round(row.dailyNet15*15),weights);
 const units=splitTarget(row.warehouse,rpStagnantVirtualWarehouses.map(([,weight])=>weight));
 return rpStagnantVirtualWarehouses.map(([name],index)=>({name,warehouse:units[index],netSales15:netSales[index]}));
}
function rpStagnantSkuChannel(row){
 return rpStagnantResponsibility(rpStagnantWarehouseSamples(row));
}
const rpStagnantCoverageFormula='我司可售库存÷近15日均净销量';
function rpStagnantRule(){
 return ['入榜条件','• SKU 在聚水潭实体仓或京东现货中有库龄为61–90天的库存。','','排序规则','1. 货值降序','2. 我司可售天数降序','3. 近15日均净销量升序'].join('\n');
}
function rpStagnantEligible(row){return brcResultMatch('stock-stagnant-warning',{warningUnits:row.warningUnits})}
function rpStagnantTone(row){return rpStagnantEligible(row)?'rp-quality-red':'rp-quality-gray'}
function rpStagnantCompanyDays(row){return brcStockWarningMetrics(row).coverage15}
function rpStagnantCompare(a,b){
 return rpStockNumericCompare(a,b,[['warningValueCents',-1],[rpStagnantCompanyDays,-1],['dailyNet15',1]]);
}
function rpStagnantRows(){return rpStockSkuRank(rpStockSkuRows().filter(rpStagnantEligible).map(row=>({...row,warningRanking:true,level:'P1'})),rpStagnantCompare)}
window.stagnantRankingSnapshot=()=>({rule:rpCardRuleSummary(4),rows:rpStagnantRows().map(row=>({id:row.id,spuId:row.spuId,skuId:row.skuId,skuCode:row.skuCode,name:row.name,attribute:row.attribute,seasonRank:row.seasonRank,warehouse:row.warehouse,warehouseValueCents:row.warehouseValueCents,transit:row.transit,factoryAvailable:row.factoryAvailable,sellableUnits:brcStockSellableUnits(row),sellableValueCents:row.sellableValueCents,dailyNet15:row.dailyNet15,coverage15:rpStagnantCompanyDays(row),sellableCoverage15:row.sellableCoverage15,totalCoverage15:row.totalCoverage15,warningUnits:row.warningUnits,warningValueCents:row.warningValueCents,totalUnits:row.totalUnits,goodsValueCents:row.goodsValueCents,responsibleChannel:rpStagnantSkuChannel(row),tone:rpStagnantTone(row)}))});
