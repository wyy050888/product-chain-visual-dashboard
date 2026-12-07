const qcLbPeople=['韩强强','宋文毫','刘炜','屈晨晨'];
const qcLbChains=['清洁','环境','厨电','个护&健康'];
const qcLbStages=qcLabSampleCategories.map(c=>c[0]);
const qcLbPrototypeStages=qcLabSampleCategories.filter(([,source])=>source!=='竞品').map(([label])=>label);
const qcLbOnTime='按时完成';
const qcLbStates=[qcLbOnTime,'延期完成','未完成'];
const qcLbTestStates=['按时测试','延期测试','未测试'];
const qcLbSections=[
 ['management','人员管理'],['lab-competitors','竞品测试'],['lab-samples','样机测试'],
 ['lab-orders','店铺拍单测试'],['lab-faults','市场问题机分析']
];
const qcLbIn=(date,[start,end])=>!!date&&date>=start&&date<=end;
const qcLbOrderTestedInRange=(row,range)=>row.kind===3&&!row.demo&&qcLbIn(row.done,range);
const qcLbChain=name=>qcLbChains[qcLbPeople.indexOf(name)];
const qcLbStage=r=>qcLabSampleCategories.find(([,source,stage])=>source===r.source&&(!stage||stage===r.stage))?.[0];
const qcLbAsOf=end=>end<qcLabSnapshotDate?end:qcLabSnapshotDate;
function qcLbFaultTestResults(rows,range){
 const at=qcLbAsOf(range[1]);
 const tested=rows.filter(row=>row.kind===4&&qcLbIn(row.done,[range[0],at]));
 const result=row=>String(row.result??'').trim().toUpperCase();
 return {at,tested,ok:tested.filter(row=>result(row)==='OK'),ng:tested.filter(row=>result(row)==='NG')};
}
const qcLbStatus=(r,deadline,at)=>!r.done||r.done>at?'未完成':r.done<=deadline?qcLbOnTime:'延期完成';
function qcLbTestPeriod(rows,range){
 const at=qcLbAsOf(range[1]);
 const unfinished=rows.filter(r=>r.due&&r.due<=at&&(!r.done||r.done>at));
 const due=rows.filter(r=>qcLbIn(r.due,range));
 return {at,due,unfinished,plan:[...new Set([...due,...unfinished])]};
}
const qcLbRatio=(a,b)=>b?Number((a*100/b).toFixed(1))+'%':'—';
function qcLbPeriod(mode,date){
 const d=new Date(date+'T12:00:00Z'),start=mode==='week'?shiftDate(date,-((d.getUTCDay()+6)%7)):date.slice(0,7)+'-01';
 const end=mode==='week'?shiftDate(start,6):new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0,12)).toISOString().slice(0,10);
 return [start,end];
}
function qcLbWeekCode(date){
 const mon=qcLbPeriod('week',date)[0],thu=shiftDate(mon,3),year=thu.slice(0,4),first=qcLbPeriod('week',year+'-01-04')[0];
 return year+'-W'+String(1+Math.round((Date.parse(mon)-Date.parse(first))/604800000)).padStart(2,'0');
}
function qcLbPlanDate(r,mode='month'){
 if(mode==='week')return r.planDay||'';
 const m=parseInt(r.month,10);return m?qcLbPeriod('month','2026-'+String(m).padStart(2,'0')+'-01')[1]:'';
}
function qcLbPlan(rows,range,mode){return rows.filter(r=>qcLbIn(qcLbPlanDate(r,mode),range))}
function qcLbPhenCounts(rows){
 const counts=new Map();let filled=0,total=0;
 for(const r of rows){const tags=[...new Set((r.symptom||'').split(/[,，、;；\n]+/).map(s=>s.trim()).filter(s=>s&&!['—','/','无','暂无'].includes(s)))];
  if(tags.length)filled++;for(const tag of tags){counts.set(tag,(counts.get(tag)||0)+1);total++}}
 return {filled,missing:rows.length-filled,total,entries:[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh'))};
}
// 沿用部门看板的闭环日期、改善确认和链群重复缺陷口径。
function qcLbClosure(rows,range,chain,all){
 const closed=rows.filter(r=>qcLbIn(r.closed,range)),allClosed=all.filter(r=>r.kind===3&&qcLbIn(r.closed,range));
 const freq=new Map();for(const r of allClosed)if(r.symptom)freq.set(r.symptom,(freq.get(r.symptom)||0)+1);
 const rep=allClosed.filter(r=>freq.get(r.symptom)>=2&&(!chain||chain===(['个护','健康'].includes(r.category)?'个护&健康':r.category)));
 return [closed,rep].map(rs=>qcMetricRatio(rs.filter(r=>['OK','NG'].includes(r.confirmation)).length,rs.length));
}
function qcLbMetricValues(rows,range,chain,all){
 const at=qcLbAsOf(range[1]),progress=(list,deadline)=>qcMetricProgress(list.length,list.filter(r=>r.done&&r.done<=at).length,list.filter(r=>qcLbStatus(r,deadline(r),at)===qcLbOnTime).length);
 const orders=rows.filter(r=>r.kind===3),actual=orders.filter(r=>qcLbIn(r.done,range));
 const sampleValues=qcLbStages.flatMap(stage=>{
  const tasks=rows.filter(r=>qcLbStage(r)===stage&&qcLbIn(r.due,range));
  const completed=tasks.filter(r=>r.done&&r.done<=at);
  return [...progress(tasks,r=>r.due),qcLabSamplePassRate(completed)];
 });
 return [...sampleValues,...progress(qcLbPlan(orders,range,'month'),qcLbPlanDate),qcMetricRatio(actual.filter(r=>r.result==='合格').length,actual.length),...qcLbClosure(orders,range,chain,all),rows.filter(r=>r.kind===4&&qcLbIn(r.done,range)).length];
}
