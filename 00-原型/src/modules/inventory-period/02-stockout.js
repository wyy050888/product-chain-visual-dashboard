// 原型的逐日 SKU 仓内库存样例；实时库存无法还原历史断货日期。
const ipStockoutDemoSnapshots=[
 ['SPU-SOURCE-001','KJ-QJ-JYSCX-KXCQ57-SKU01',[['2026-08-18',0],['2026-10-12',0],['2026-11-07',0]]],
 ['SPU-SOURCE-001','KJ-QJ-JYSCX-KXCQ57-SKU02',[['2026-11-07',0]]],
 ['SPU-SOURCE-002','CW-LJ-FYJXQNQ-A8821-SKU01',[['2026-10-20',0],['2026-11-05',0]]],
 ['SPU-SOURCE-015','KJ-SH-WXSBCMY-KCMY2218T-SKU01',[['2026-11-06',0],['2026-11-07',12]]]
].flatMap(([spuId,skuId,days])=>days.map(([date,warehouse])=>({spuId,skuId,date,warehouse,salesState:'在售',clearance:false})));

function ipStockoutModel(records,range,history=ipStockoutDemoSnapshots,today=dashboardToday()){
 const products=new Map(records.map(record=>[record.spuId,upIdentity(record)]));
 const rowsBySpu=new Map();
 // T 日结算 T−1，历史期间仍包含期末当天。实时库存不能代替历史日终库存。
 const yesterday=shiftDate(today,-1),end=range.cutoff<yesterday?range.cutoff:yesterday;
 // 同一规格当天重复上报取最后一条，先合并日终库存，再按整款判断。
 const daily=new Map();
 for(const row of history){
  const {spuId,skuId,date}=row;
  if(!products.has(spuId)||!skuId||!ipSnapshotDate(date)||date<range.start||date>end)continue;
  const key=spuId+'|'+date;
  if(!daily.has(key))daily.set(key,{spuId,date,skus:new Map()});
  daily.get(key).skus.set(skuId,row);
 }
 for(const {spuId,date,skus} of daily.values()){
  const identity=products.get(spuId);
  if(!identity||upProduct(identity).actualLaunch>date)continue;
  const balances=[...skus.values()];
  if(balances.some(({warehouse,salesState,clearance})=>!Number.isFinite(warehouse)||warehouse<0||
   clearance!==false||!salesState||['清仓','清仓品','下架','下架品','下市','下市品','已下市','已下架'].includes(salesState)))continue;
  const level=kpmGradeAssessment(identity,date,'all','recent30').level;
  if(!level||level==='C')continue;
  const warehouse=balances.reduce((sum,row)=>sum+row.warehouse,0);
  const {coverage15}=upSellableStock(identity,warehouse,date);
  if(!Number.isFinite(coverage15)||coverage15>=1)continue;
  if(!rowsBySpu.has(spuId))rowsBySpu.set(spuId,{spuId,spuCode:identity.spuCode,name:identity.name,dates:[]});
  rowsBySpu.get(spuId).dates.push(date);
 }
 const rows=Array.from(rowsBySpu.values(),row=>({...row,dates:row.dates.sort().reverse(),count:row.dates.length}))
  .sort((a,b)=>b.count-a.count||b.dates[0].localeCompare(a.dates[0])||a.spuId.localeCompare(b.spuId));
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
 openModal('爆款断货 SPU 明细',`<article class="ip-stockout-drawer">
  <p class="nsp-unsold-notice">断货明细为演示数据。按断货发生日统计，同一 SPU 同一天只计 1 天。</p>
  <div class="ip-stockout-toolbar nsp-unsold-toolbar">
   <input type="search" aria-label="搜索产品名称或SPU编码" placeholder="搜索产品名称 / SPU编码">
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
  const visible=rows.filter(row=>[row.name,row.spuCode].some(value=>value.toLocaleLowerCase().includes(query)));
  const size=listPageSize('ip-stockout'),offset=(page-1)*size;
  const time=date=>`<time datetime="${esc(date)}">${esc(date)}</time>`;
  host.innerHTML=table(['产品名称','断货天数','断货日期'],visible.slice(offset,offset+size).map(row=>[
   `<div class="prodname">${riskThumbnail(row.name)}<div><strong>${esc(row.name)}</strong><small>SPU码：${esc(row.spuCode)}</small></div></div>`,
   fmt(row.count)+' 天',
   '<div class="ip-stockout-dates">'+ipStockoutDateRanges(row.dates).map(([first,last])=>'<span>'+time(first)+(first===last?'':' 至 '+time(last))+'</span>').join('')+'</div>'
  ]));
  if(!visible.length)host.querySelector('tbody').innerHTML='<tr><td class="empty" colspan="3">当前筛选下暂无断货 SPU</td></tr>';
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
