function ipGroups(ledger,dimension){return(dimension==='chain'?chains:brands).map((name,index)=>({name,index,...inventoryProductSum(ledger.filter(r=>dimension==='chain'?r.chain===index:r.brand===index))}))}
function ipSummaryCards(total,klass='ipd-metrics'){
 const fields=[['num',fmt(total.num)+' 件'],['amount',formatStockValue(total.amountCents*10000,true)],['turn',ipIndicator('turn',total.turn)],['stale',formatStockValue(total.staleCents*10000,true)],['delivery',ipIndicator('delivery',total.delivery)]];
 return `<div class="${klass}">${fields.map(([key,value])=>`<div><small>${ipHeading(key)}</small><strong>${value}</strong></div>`).join('')}</div>`;
}
// 首页两表独立保存排序；品牌固定复用销售达成的五个品牌，不参与TOP筛选。
const ipDefaultGroupSort=()=>({key:'warehouse',direction:'desc'});
const ipGroupSorts={category:ipDefaultGroupSort(),brand:ipDefaultGroupSort()};
function ipGroupRows(records,dimension){
 const groups=ipStockGroups(records,dimension),rows=dimension==='brand'?groups.filter(row=>filterCatalog.dashboardBrands.includes(row.name)):groups;
 return rpSortRows(rows,ipGroupSorts[dimension],(row,key)=>row[key]);
}
function ipGroupTable(records,dimension){
 const period=ipMetricPeriod,rows=ipGroupRows(records,dimension),label=dimension==='category'?'类目库存':'品牌库存';
 return ipWithMetricPeriod(period,()=>`<section class="ip-group-panel" data-ip-dimension="${dimension}"><div class="ip-group-heading"><h3><span class="ip-group-title" data-up-basic>${label}</span></h3></div><div class="ip-group-scroll tablewrap">${ipStockTable(rows,{dimension,sort:ipGroupSorts[dimension]})}</div></section>`);
}
function ipMountGroupSort(dimension,records){
 const panel=$(`#inventory .ip-group-panel[data-ip-dimension="${dimension}"]`),sort=ipGroupSorts[dimension];
 rpApplySortAria(panel,sort);
 panel.onclick=event=>{
  const button=event.target.closest('[data-rp-sort]');if(!button)return;
  rpSortCycle(sort,button.dataset.rpSort);
  if(!sort.key)Object.assign(sort,ipDefaultGroupSort());
  const host=panel.querySelector('.ip-group-scroll'),scrollLeft=host.scrollLeft;
  host.innerHTML=ipWithMetricPeriod(ipMetricPeriod,()=>ipStockTable(ipGroupRows(records,dimension),{dimension,sort}));
  rpApplySortAria(host,sort);host.scrollLeft=scrollLeft;
  host.querySelector(`[data-rp-sort="${button.dataset.rpSort}"]`)?.focus({preventScroll:true});
 };
}
function ipInventoryView(access){
 const ledger=ipInventoryLedger(),all=ipStockRecords(ledger);
 const snapshot=ipCaptureSnapshot(all);
 const current=new Map(snapshot?.date===DATA_CUTOFF?snapshot.rows.map(row=>[row.spuId,row]):[]);
 const chains=ipEffectiveChains(access),base=ipSeasonLedger(ipChainRows(all,chains)).map(row=>{
  const source=current.get(String(row.spuId))??row;
  const {staleUnits,staleValueCents}=source;
  return {...row,staleUnits,staleValueCents,...ipStaleBalance(source,source.batches??row.staleBatches,DATA_CUTOFF)};
 });
 const stockRecords=ipMetricRecords(base,ipMetricPeriod),balance=upStockBalanceSummary(base);
 return {ledger,chains,stockRecords,balance,overview:ipOverviewSummary(stockRecords,balance)};
}
let ipRenderedInventoryAccess='';
function ipApplyInventoryVisibility(access){
 $('#inventory').hidden=!access.visible;
 document.querySelectorAll('.jumpnav a[href="#inventory"],.jumpnav a[href="#dp-inventory"]').forEach(link=>link.hidden=!access.visible);
}
function ipRefreshInventoryAccess(){
 const access=ipInventoryAccess();
 if(JSON.stringify(access)===ipRenderedInventoryAccess)ipApplyInventoryVisibility(access);
 else renderInventory();
}
renderInventory=bindRender('inventory',function(){
 const access=ipInventoryAccess();
 ipRenderedInventoryAccess=JSON.stringify(access);
 ipApplyInventoryVisibility(access);
 ipHideRefurbDistribution();
 const {ledger,chains,stockRecords:records,balance,overview}=ipInventoryView(access);
 ipMountInventoryFilters(access,ledger);
 const cards=$('#inventorymetrics');
 cards.innerHTML=ipOverviewCards(overview,balance);
 const stockoutButton=cards.querySelector('[data-ip-stockout-open]');
 if(stockoutButton)stockoutButton.onclick=()=>ipOpenStockout(overview.stockout,overview.metricPeriod);
 ipRefreshStockoutDrawer(overview.stockout,overview.metricPeriod);
 ipRenderStaleAnalysis(chains);
 $('#inventory-brand-shares').innerHTML=ipBrandShareCharts(records);
 $('#inventorytable').innerHTML=ipGroupTable(records,'category')+ipGroupTable(records,'brand');
 for(const dimension of ['category','brand'])ipMountGroupSort(dimension,records);
 ipMountStagnantTop(chains);
 const area=headerTimeArea($('#inventory'));let host=area.querySelector('[data-ip-period-host]');
 if(!host){host=document.createElement('div');host.dataset.ipPeriodHost='overview';area.append(host)}
 host.innerHTML=ipMetricPeriodMarkup(ipMetricPeriod,{overview:true});
 ipMountMetricPeriod(host,ipMetricPeriod,ipChangeMetricPeriod);
});
function ipChangeMetricPeriod(next){ipMetricPeriod=next;renderInventory()}
window.inventoryControlAudit=()=>withPeriod('inventory',()=>{
 const access=ipInventoryAccess(),{ledger,chains,stockRecords,balance,overview}=ipInventoryView(access),records=ipSeasonLedger(ipChainRows(ledger,chains));
 return {period:periodFor(),season:pfSelected(ipSeasonSelection),selectedChains:ipChainSelection(access),metricPeriod:{...ipMetricPeriod},snapshot:DATA_CUTOFF,stagnantTop:ipStagnantTopModel(ipInventorySkuRows(),chains),total:inventoryProductSum(records),balance,overview,records,
  chain:ipGroups(records,'chain'),brand:ipStockGroups(stockRecords,'brand'),category:ipStockGroups(stockRecords,'category'),stockRecords,brandStockRecords:stockRecords,stockTotal:ipStockSum(stockRecords),brandShares:{total:ipBrandShareModel(stockRecords,'goodsValueCents'),warehouse:ipBrandShareModel(stockRecords,'warehouseValueCents')}};
});
