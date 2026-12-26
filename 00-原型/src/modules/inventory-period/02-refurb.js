const IP_REFURB_STANDARD_DAYS=33;
const ipRefurbBuckets=[
 {key:'within33',label:'≤33天',hit:days=>days<=IP_REFURB_STANDARD_DAYS},
 {key:'under45',label:'>33且<45天',hit:days=>days>IP_REFURB_STANDARD_DAYS&&days<45},
 {key:'under60',label:'≥45且<60天',hit:days=>days>=45&&days<60},
 {key:'from60',label:'≥60天',hit:days=>days>=60}
];
function ipRefurbDate(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value}
const ipRefurbExcludedStatuses=new Set(['草稿中','草稿','审核驳回','已取消','已撤回','审核中']);
function ipRefurbEligible(row){
 return !String(row.spuName??row.name??'').includes('刷单')&&row.spuType!=='配件'&&row.jstCategory!=='其他杂类';
}
function ipRefurbCompletion(row){
 if(!Array.isArray(row.deliveries))return ipRefurbDate(row.completedAt)?row.completedAt:null;
 if(!(Number.isFinite(row.orderedQuantity)&&row.orderedQuantity>0))return null;
 const receipts=row.deliveries.filter(part=>ipRefurbDate(part.date)&&part.date>=row.orderedAt&&Number.isFinite(part.quantity)&&part.quantity>0);
 let received=0;
 for(const part of receipts.sort((a,b)=>a.date.localeCompare(b.date))){
  received+=part.quantity;
  if(received>=row.orderedQuantity)return part.date;
 }
 return null;
}
function ipRefurbPeriodOrders(records,start,end,dateField='dueAt'){
 const selected=new Map();
 for(const row of records){
  if(!ipRefurbEligible(row))continue;
  const purchaseId=row.purchaseOrderId||row.requisitionId;
  if(!purchaseId||!row.skuId||[row.requisitionStatus,row.purchaseStatus,row.status].some(s=>ipRefurbExcludedStatuses.has(s)))continue;
  const dueAt=ipRefurbDate(row.orderedAt)?shiftDate(row.orderedAt,IP_REFURB_STANDARD_DAYS):null;
  const completedAt=ipRefurbCompletion(row);
  const key=JSON.stringify([purchaseId,row.skuId]),previous=selected.get(key);
  // 重复返回的订单快照只计一次；保留最早可确认的交齐日。
  if(!previous||(completedAt&&(!previous.completedAt||completedAt<previous.completedAt)))selected.set(key,{...row,dueAt,completedAt});
 }
 return [...selected.values()].filter(row=>row[dateField]&&row[dateField]>=start&&row[dateField]<=end);
}
function ipRefurbCycleDays(row){
 if(!ipRefurbDate(row.orderedAt)||!row.completedAt||row.completedAt<row.orderedAt)return null;
 return aiFlowDayDiff(row.orderedAt,row.completedAt);
}
function ipRefurbSummary(records,end,start=records[0]?.refurbStart||''){
 const eligible=records.filter(ipRefurbEligible);
 const due=ipRefurbPeriodOrders(eligible.flatMap(row=>row.refurbOrders||[]),start,end);
 // 天数分布沿用实际交齐日归期，闭环率按采购后第 33 个自然日归期。
 const delivered=ipRefurbPeriodOrders(eligible.flatMap(row=>row.refurbCycleOrders||row.refurbOrders||[]),start,end,'completedAt');
 const buckets=ipRefurbBuckets.map(({key,label})=>({key,label,count:0}));let unknown=0;
 for(const row of delivered){
  const days=ipRefurbCycleDays(row);
  if(!Number.isFinite(days)){unknown++;continue}
  buckets[ipRefurbBuckets.findIndex(bucket=>bucket.hit(days))].count++;
 }
 const total=due.length,onTime=due.filter(row=>row.completedAt&&row.completedAt>=row.orderedAt&&row.completedAt<=row.dueAt).length;
 return {total,onTime,completed:delivered.length-unknown,unknown,buckets,rate:total?onTime/total*100:null,end};
}
// 数值悬停/聚焦查看同范围请购单天数分布；问号继续提供指标口径。
function ipRefurbRateCell(row){
 return `<button type="button" class="ip-refurb-rate" aria-label="查看${esc(row.name)}翻新天数分布" aria-expanded="false" aria-controls="ip-refurb-distribution" data-ip-refurb-name="${esc(row.name)}" data-ip-refurb-summary="${esc(JSON.stringify(row.refurb))}">${Number.isFinite(row.refurbRate)?fmt(row.refurbRate,1)+'%':'—'}<span class="ip-refurb-arrow ui-chevron-right" aria-hidden="true"></span></button>`;
}
function ipDeliveryAndRefurbCard({delivery,metricPeriod,refurb,unrefurbishedUnits}){
 const tone=ipSignal('delivery',delivery,metricPeriod.mode);
 const delivered=numberSignal(Number.isFinite(delivery)?fmt(delivery,1)+'%':'—',tone);
 return `<article class="up-stock-card stock-balance-card stock-summary-card stock-refurb-card" data-stock-card="refurb">
  <div class="stock-card-head">
   <h4>${ipOverviewRules.delivery.title}${ipOverviewHelp('delivery')}</h4>
   <h4>翻新闭环率${ipOverviewHelp('refurb')}</h4>
   <h4>未翻新件数${upBalanceHelp('unrefurbishedUnits','未翻新件数')}</h4>
  </div>
  <div class="stock-refurb-main">
   <strong class="ip-signal ${tone==='none'?'muted':tone}" data-stock-delivery="${delivery??''}">${delivered}</strong>
   <strong data-stock-refurb-rate="${refurb.rate??''}">${ipRefurbRateCell({name:'当前筛选合计',refurb,refurbRate:refurb.rate})}</strong>
   <strong data-stock-refurb-pending>${stockQuantityMarkup(unrefurbishedUnits)}</strong>
  </div>
 </article>`;
}
