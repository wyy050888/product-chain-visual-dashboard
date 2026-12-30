// 月表按元存品牌和市场零售额，brandUnits 为品牌零售量（台），share 为百分数。
let kpmSampleShares;
function kpmMarketSamples(){
 if(kpmSampleShares)return kpmSampleShares;
 const series=[
  [7.1,8.9,8.4,9.7,9.1,11.8,13.9,13.3,16.5,18.1,17.2,18.6],
  [22,25,27,24,21,18,16,17,20,22,23,25],
  [6,5.4,6.7,8.3,8,7.9,8.4,9,9.6,8.9,8.5,8.2],
  [8,7.8,7.3,6.8,5.4,6.8,7.1,6.5,7.5,6.7,6.1,6.3],
  [1.3,1.2,1.6,1.9,1.8,2.3,2,2.7,2.8,2.5,2.3,2.1]
 ];
 const prices=[289,399,1299,669,359];
 const rows=[],weights=[27,21,14,10,8,6,4.5,3.5,2.5,1.7,1.1,.7];
 ptMarketDefaults.forEach(([brand,category],i)=>{
  for(let n=0;n<34;n++){
   const month=dateRangeMonthShift('2024-01',n),marketSales=1_000_000_000+((n*7+i)%11)*50_000_000;
   const share=series[i][(n+2)%12]*(n>=22?1:n>=10 ? .88 : .76);
   const brandSales=Math.round(marketSales*share/100);
   const brandUnits=Math.round(brandSales/prices[i]);
   rows.push({month,category,brand,brandSales,brandUnits,marketSales});
   weights.forEach((weight,j)=>rows.push({month,category,brand:'竞品'+j,marketSales,brandSales:(marketSales-brandSales)*weight/100}));
  }
 });
 kpmSampleShares=rows;
 return rows;
}

// 兼容原品牌排名接口的 year/mode/value 和起止日期；采集时间晚于筛选日的记录不回填。
function kpmMarketRows(source,end,mode,targets){
 const rows=[];
 for(const row of source){
  if(!targets.some(([,category])=>category===row.category)||row.publishedAt?.slice(0,10)>end)continue;
  const hasRank=Number.isInteger(row.rank)&&row.rank>0;
  if(!hasRank&&!Number.isFinite(row.share)&&!(Number.isFinite(row.brandSales)&&row.marketSales>0))continue;
  const month=row.month??(row.mode==='month'?row.year+'-'+String(row.value).padStart(2,'0'):row.start?.slice(0,7));
  const monthly=month&&(!row.end||month===row.end.slice(0,7));
  if(!monthly&&(mode==='month'||(row.mode??(row.start?mode:'year'))!==mode))continue;
  const first=month??(row.year+'-'+(mode==='quarter'?String(row.value*3-2).padStart(2,'0'):'01'));
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(first))continue;
  const last=row.end??shiftDate(dateRangeMonthShift(first,monthly?1:mode==='quarter'?3:12)+'-01',-1);
  if(last>end||last<first+'-01'||shiftDate(last,1).slice(-2)!=='01'||row.start&&row.start!==first+'-01')continue;
  rows.push({...row,start:row.start??first+'-01',end:last,monthly});
 }
 return rows;
}

// 季、年先按品牌汇总各月销售额，再算份额和名次。只有排名时保留原值，不平均名次。
function kpmMarketValue(rows,period,brand,category){
 const group=rows.filter(r=>r.category===category&&r.start>=period.start&&r.end<=period.end);
 const direct=group.find(r=>r.brand===brand&&r.start===period.start&&r.end===period.end);
 const totals=new Map(),months=new Map();
 for(const r of group){
  if(!r.monthly||!Number.isFinite(r.brandSales)||!(r.marketSales>0))continue;
  months.set(r.start,r.marketSales);
  totals.set(r.brand,(totals.get(r.brand)??0)+r.brandSales);
 }
 const own=totals.get(brand),market=[...months.values()].reduce((a,b)=>a+b,0);
 const monthCount=+period.end.slice(5,7)-Number(period.start.slice(5,7))+1;
 const full=market>0&&own!=null&&months.size===monthCount&&group.filter(r=>r.monthly&&r.brand===brand&&Number.isFinite(r.brandSales)).length===months.size;
 const share=Number.isFinite(direct?.share)?direct.share:full?own/market*100:null;
 const complete=full&&Math.abs([...totals.values()].reduce((a,b)=>a+b,0)-market)<.001;
 const rank=Number.isInteger(direct?.rank)&&direct.rank>0?direct.rank:complete?1+[...totals.values()].filter(v=>v>own).length:null;
 // 优先取当期值。按月合计时每个字段独立检查完整性，缺失不补零。
 const monthly=group.filter(r=>r.monthly&&r.brand===brand);
 const retailTotal=key=>{
  if(Number.isFinite(direct?.[key]))return direct[key];
  if(monthly.length!==monthCount||new Set(monthly.map(r=>r.start)).size!==monthCount||monthly.some(r=>!Number.isFinite(r[key])))return null;
  return monthly.reduce((sum,r)=>sum+r[key],0);
 };
 return {share,rank,brandSales:retailTotal('brandSales'),brandUnits:retailTotal('brandUnits')};
}

function kpmMarketModel(period,end){
 const targets=ptMarketGoals(+end.slice(0,4));
 if(!targets.length)return null;
 const mode=['year','quarter'].includes(period.mode)?period.mode:'month';
 const rows=kpmMarketRows(window.brandShareRankRows??kpmMarketSamples(),end,mode,targets);
 const latest=rows.reduce((date,r)=>r.end>date&&targets.some(([b,c])=>r.brand===b&&r.category===c)?r.end:date,'');
 const periods=latest?kpmTrendPeriods(latest,mode):[];
 const goals=new Map();
 for(const p of periods){
  const year=+p.start.slice(0,4);
  if(!goals.has(year))goals.set(year,ptMarketGoals(year));
 }
 const cards=targets.map(([brand,category])=>{
  const points=periods.map(p=>{
   const limit=goals.get(+p.start.slice(0,4)).find(([b,c])=>b===brand&&c===category)?.[2];
   return {...p,limit,...kpmMarketValue(rows,p,brand,category)};
  });
  const start=points.findIndex(p=>p.share!=null||p.rank!=null);
  return {brand,category,points:start<0?[]:points.slice(start),current:points.at(-1)};
 });
 return {cards,latest};
}
