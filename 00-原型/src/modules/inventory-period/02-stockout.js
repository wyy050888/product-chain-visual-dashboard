// 原型的逐日 SKU 仓内库存样例；实时库存无法还原历史断货日期。
const ipStockoutDemoSnapshots=[
 ['SPU-SOURCE-001','KJ-QJ-JYSCX-KXCQ57-SKU01',[['2026-08-18',0],['2026-10-12',0],['2026-11-07',0]]],
 ['SPU-SOURCE-001','KJ-QJ-JYSCX-KXCQ57-SKU02',[['2026-11-07',0]]],
 ['SPU-SOURCE-002','CW-LJ-FYJXQNQ-A8821-SKU01',[['2026-10-20',0],['2026-11-05',0]]],
 ['SPU-SOURCE-015','KJ-SH-WXSBCMY-KCMY2218T-SKU01',[['2026-11-06',0],['2026-11-07',12]]]
].flatMap(([spuId,skuId,days])=>days.map(([date,warehouse])=>({spuId,skuId,date,warehouse,salesState:'在售',clearance:false})));

function ipStockoutModel(records,range,history=ipStockoutDemoSnapshots,today=dashboardToday()){
 const products=new Map(records.map(record=>[record.spuId,upIdentity(record)]));
 const rowsBySku=new Map();
 // T 日结算 T−1，历史期间仍包含期末当天。实时库存不能代替历史日终库存。
 const yesterday=shiftDate(today,-1),end=range.cutoff<yesterday?range.cutoff:yesterday;
 const dated=new Map(history.filter(row=>row.skuId).map(row=>[row.skuId+'|'+row.date,row]));
 for(const {spuId,skuId,date,warehouse,salesState,clearance} of dated.values()){
  const identity=products.get(spuId);
  if(!identity||!ipSnapshotDate(date)||date<range.start||date>end||!Number.isFinite(warehouse)||warehouse<0)continue;
  if(upProduct(identity).actualLaunch>date||clearance!==false||!salesState||['清仓','清仓品','下架','下架品','下市','下市品','已下市','已下架'].includes(salesState))continue;
  // SPU 按截至断货日（含）的近 30 天分级，旗下 SKU 继承该等级。
  const level=kpmGradeAssessment(identity,date,'all','recent30').level;
  if(!level||level==='C')continue;
  const sku=upSkuOperatingRows(identity,shiftDate(date,-14),date).find(row=>row.skuId===skuId);
  if(!sku)continue;
  const coverage=upStockCoverageDays(warehouse,sku.netSales/15);
  if(!Number.isFinite(coverage)||coverage>=1)continue;
  if(!rowsBySku.has(skuId))rowsBySku.set(skuId,{spuId,skuId,skuCode:sku.code,name:sku.name,productName:identity.name,dates:[]});
  rowsBySku.get(skuId).dates.push(date);
 }
 const rows=Array.from(rowsBySku.values(),row=>({...row,dates:row.dates.sort().reverse(),count:row.dates.length}))
  .sort((a,b)=>b.count-a.count||b.dates[0].localeCompare(a.dates[0])||a.skuId.localeCompare(b.skuId));
 return {rows,count:targetSum(rows.map(row=>row.count)),start:range.start,end};
}

// 日期已按新到旧排序，连续日期合并展示，天数仍逐日累计。
function ipStockoutDateRanges(dates){
 const ranges=[];
 for(const date of dates){
  const last=ranges[ranges.length-1];
  if(last&&shiftDate(date,1)===last[0])last[0]=date;
  else ranges.push([date,date]);
 }
 return ranges;
}

function ipStockoutCard({count}){
 const value=`<strong data-stock-stockout="${count}">${fmt(count)}<span class="unit"> 天</span></strong>`;
 const quantity=count>0?`<button type="button" class="link ip-stockout-entry" data-ip-stockout-open aria-haspopup="dialog" aria-label="爆款断货 ${count} 天，查看明细">${value}<span class="ui-chevron-right" aria-hidden="true"></span></button>`:value;
 return ipOverviewCard({key:'stockout',title:'爆款断货天数',help:ipOverviewHelp('stockout'),quantity,className:'stock-summary-single'});
}

function ipOpenStockout(model,period){
 openModal('爆款断货 SKU 明细',`<article class="ip-stockout-drawer">
  <p class="nsp-unsold-notice">断货明细为演示数据。按断货发生日统计，同一 SKU 同一天计 1 天。</p>
  <div class="ip-stockout-toolbar nsp-unsold-toolbar">
   <input type="search" aria-label="搜索产品名称或SKU编码" placeholder="搜索产品名称 / SKU编码">
   <div data-ip-stockout-period></div>
  </div>
  <div class="tablewrap nsp-unsold-table ip-stockout-table"></div>
  <div data-ip-stockout-pager></div>
 </article>`,true);
 const root=$('#dialogbody .ip-stockout-drawer'),search=root.querySelector('input');
 const periodHost=root.querySelector('[data-ip-stockout-period]'),host=root.querySelector('.ip-stockout-table'),pager=root.querySelector('[data-ip-stockout-pager]');
 let page=1,rows=[];
 const render=()=>{
  const query=search.value.trim().toLocaleLowerCase();
  const visible=rows.filter(row=>[row.name,row.skuCode].some(value=>value.toLocaleLowerCase().includes(query)));
  const size=listPageSize('ip-stockout'),offset=(page-1)*size;
  const time=date=>`<time datetime="${esc(date)}">${esc(date)}</time>`;
  host.innerHTML=table(['产品名称','断货天数','断货日期'],visible.slice(offset,offset+size).map(row=>[
   `<div class="prodname">${riskThumbnail(row.productName)}<div><strong>${esc(row.name)}</strong><small>SKU码：${esc(row.skuCode)}</small></div></div>`,
   fmt(row.count)+' 天',
   '<div class="ip-stockout-dates">'+ipStockoutDateRanges(row.dates).map(([first,last])=>'<span>'+time(first)+(first===last?'':' 至 '+time(last))+'</span>').join('')+'</div>'
  ]));
  if(!visible.length)host.querySelector('tbody').innerHTML='<tr><td class="empty" colspan="3">当前筛选下暂无断货 SKU</td></tr>';
  mountListPager(pager,visible.length,page,next=>{page=next;render()},'ip-stockout');
 };
 root.ipUpdateStockout=(next,nextPeriod)=>{
  rows=next.rows;page=1;
  $('#dialogsub').textContent=next.start<=next.end?`${next.start} — ${next.end}`:'所选期间尚无已结束的自然日';
  periodHost.innerHTML=ipMetricPeriodMarkup(nextPeriod,{showScope:false});
  ipMountMetricPeriod(periodHost,nextPeriod,ipChangeMetricPeriod);
  render();
 };
 search.oninput=()=>{page=1;render()};
 root.ipUpdateStockout(model,period);
}

function ipRefreshStockoutDrawer(model,period){
 if(!$('#overlay').hidden)$('#dialogbody .ip-stockout-drawer')?.ipUpdateStockout?.(model,period);
}
