const qcSysAuditPieColors=['#4f87dc','#3498a8','#dba526','#8270c8','#cc7283','#4c9b71','#656db4','#8193a9'];
function qcSysAuditPie({title,tabs,slices}){
 const header='<div class="pp-card-head"><h3>'+esc(title)+'</h3>'+ppChartTabs(tabs.attribute,tabs.options,tabs.selected,tabs.label)+'</div>';
 const total=slices.reduce((sum,slice)=>sum+slice.count,0);
 let cumulative=0;
 const segments=slices.map(({color,count})=>{
  const start=cumulative/total*100;
  cumulative+=count;
  return `${color} ${start}% ${cumulative/total*100}%`;
 });
 const legend=slices.map(({name,color,count})=>
  `<li><i style="background:${color}" aria-hidden="true"></i><span>${esc(name)}</span><b>${count} 项</b><small>${qcLbRatio(count,total)}</small></li>`
 ).join('');
 const body=total?`<div class="qc-audit-pie-body"><div class="qc-audit-pie-disk" aria-hidden="true" style="background:conic-gradient(${segments.join(',')})"></div>
  <ul class="qc-audit-pie-legend" role="list" aria-label="不符合项分类明细">${legend}</ul></div>`:'<div class="empty">本期无记录</div>';
 return '<article class="qc-cost-chart pp-distribution qc-distribution">'+header+body+'</article>';
}
function qcSysAuditRectificationTiming(cells){
 const [planned,actual,delay]=cells.slice(10,13).map(value=>value.trim());
 const isoDate=/^\d{4}-\d{2}-\d{2}$/;
 if(isoDate.test(planned)&&isoDate.test(actual))return actual<=planned?'按时':'延期';
 if(delay==='是'||delay==='延期')return '延期';
 if(delay==='否'||delay==='按时')return '按时';
 return '';
}
function qcSysAuditDistributions(raw,category,dimension){
 const entries=raw.map(r=>{
  const kind=r.problem?.trim()||'未填写',assignee=r.owner?.trim()||'未填写',band=r.category?.trim()||'未填写';
  const status=qcSystemAuditClosed(r.verification)?'已闭环':'未闭环';
  return {...qcLbRow(r,band,status,r.cells),kind,assignee};
 });
 const bands=qcSysUnique([...qcSystemAuditCategories,...entries.map(row=>row.band)]);
 const selected=bands.includes(category)?category:'all';
 const byChain=dimension==='chain',groups=new Map(),fulfillment=new Map();
 for(const entry of entries){
  const name=byChain?entry.band:entry.assignee;
  if(!fulfillment.has(name))fulfillment.set(name,{total:0,closed:0,onTime:0,late:0});
  const metrics=fulfillment.get(name);
  metrics.total++;
  if(entry.status==='已闭环'){
   metrics.closed++;
   const timing=qcSysAuditRectificationTiming(entry.values);
   if(timing==='按时')metrics.onTime++;
   if(timing==='延期')metrics.late++;
  }
  if(selected==='all'||entry.band===selected){
   groups.set(entry.kind,(groups.get(entry.kind)||0)+1);
  }
 }
 const kinds=qcSysUnique(entries.map(entry=>entry.kind)).sort((a,b)=>a.localeCompare(b,'zh'));
 const slices=[...groups].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh')).map(([name,count])=>
  ({name,count,color:qcSysAuditPieColors[kinds.indexOf(name)%qcSysAuditPieColors.length]}));
 const names=byChain?bands:[...fulfillment.keys()].sort((a,b)=>fulfillment.get(b).total-fulfillment.get(a).total||a.localeCompare(b,'zh'));
 const fulfillmentRows=names.map(name=>{
  const {total=0,closed=0,onTime=0,late=0}=fulfillment.get(name)||{};
  return [name,[total,closed,onTime,late,total-closed]];
 });
 const tabs={attribute:'data-lb-audit-category',label:'类目',selected,inHeader:true,
  options:[['all','全部'],...bands.map(name=>[name,name])]};
 return {entries,charts:[
  {title:'问题分类分布',slices,tabs,render:qcSysAuditPie},
  {title:'整改履约',labels:['不符合数','已整改','按时整改','延期整改','未整改'],rows:fulfillmentRows,palette:[5,0,0,1,2],barSeries:[1,4],
   tabs:{attribute:'data-lb-audit-dimension',label:'统计维度',selected:dimension,inHeader:true,options:[['chain','分类目'],['owner','分责任人']]}}
 ]};
}
function qcSysAudit(range,mode,category='all',dimension='chain'){
 const findings=qcUsesDecember(range)?qcSysFindings.map(r=>{
  if(!r.cells)return r;
  const cells=qcDecemberRecord(r.cells,[1,10,11]);
  return {...r,date:cells[1],cells};
 }):qcSysFindings;
 const raw=findings.filter(r=>r.cells&&!qcSystemCancelled(r.verification)&&qcLbIn(r.date,range));
 const {entries:rows,charts}=qcSysAuditDistributions(raw,category,dimension);
 const coverage=new Set(raw.map(r=>r.category).filter(x=>qcSystemAuditCategories.includes(x)));
 const repeatMonth=qcSystemAuditRepeatRange(range,mode);
 const currentMonth=repeatMonth[0].slice(0,7),previousMonth=dateRangeMonthShift(currentMonth,-1);
 const comparison=[currentMonth,previousMonth].map(month=>month.replace('-','/')).join(' vs ');
 const recurrenceSource=findings===qcSysFindings?findings:[...qcDecemberAuditHistory(qcSysFindings),...findings.filter(r=>r.date.startsWith(qcDecember.month))];
 const [, , repeat]=qcSystemAuditValues(new Set(recurrenceSource.map(r=>r.owner)),repeatMonth,'month',recurrenceSource);
 return {
  cards:[['执行情况抽查覆盖率',qcLbRatio(coverage.size,qcSystemAuditCategories.length)],[qcSystemAuditLabels.count,raw.length,'项'],
   [qcSystemAuditLabels.closure,qcLbRatio(rows.filter(x=>x.status==='已闭环').length,rows.length)],[qcSystemAuditLabels.repeat,qcMetricPercent(repeat),comparison]],
  charts,
  entries:rows.filter(row=>row.status==='未闭环'),title:'未整改闭环问题清单',
  originalCells:true,previewColumns:[2,3,6,7,9,14],tableClass:'qc-audit-issues',
  filters:[qcLbGroup('band','产品链',qcSystemAuditCategories)],
  headers:qcSysAuditHeaders.map(label=>label.replaceAll('\n','')),
  formatCell:(value,column)=>column===8&&Array.isArray(value)?value.map((path,i)=>
   '<img class="qc-audit-evidence" src="'+esc(path)+'" loading="lazy" alt="不符合项图片 '+(i+1)+'">').join(''):undefined,
  search:'搜索缺失项 / 责任人 / 原表内容'
 };
}
