function qcSysAuditDistributions(raw){
 const entries=raw.map(r=>{
  const kind=r.problem?.trim()||'未填写',assignee=r.owner?.trim()||'未填写',band=r.category?.trim()||'未填写';
  const status=['闭环','已闭环'].includes(r.verification)?'已闭环':'未闭环';
  return {...qcLbRow(r,band,status,r.cells),kind,assignee};
 });
 const byBand=new Map(),owners=new Map();
 for(const entry of entries){
  if(!byBand.has(entry.band))byBand.set(entry.band,new Map());
  const issues=byBand.get(entry.band);
  if(!issues.has(entry.kind))issues.set(entry.kind,{total:0,open:0});
  const issue=issues.get(entry.kind);
  issue.total++;
  if(entry.status==='未闭环')issue.open++;
  owners.set(entry.assignee,(owners.get(entry.assignee)||0)+1);
 }
 const sortCounts=(a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh');
 const bands=qcSysUnique([...qcSystemAuditCategories,...byBand.keys()]);
 const groups=bands.map(band=>{
  const issues=[...(byBand.get(band)||new Map())].sort((a,b)=>sortCounts([a[0],a[1].total],[b[0],b[1].total]));
  return {band,issues,total:issues.reduce((sum,[,count])=>sum+count.total,0)};
 });
 return {entries,charts:[
  {title:'各店群问题分类分布',groups,render:qcSysAuditCategoryChart},
  {title:'整改责任人分布',labels:['不符合项数'],rows:[...owners].sort(sortCounts).map(([name,n])=>[name,[n],n+' 项']),action:'assignee',palette:[4]}
 ]};
}
function qcSysAuditCategoryChart({title,groups},state){
 const peak=Math.max(1,...groups.map(group=>group.total));
 const rows=groups.map(({band,issues,total})=>{
  const selected=state.filters.band===band?[state.filters.kind]:[];
  const kinds=issues.map(([kind,count])=>count.open?
   ppScopeTabMarkup([[kind,kind]],selected,'data-audit-kind',()=>count.total):
   gdTag(kind+' '+count.total+' 项','muted')).join('');
  const bar=total?'<i class="qc-weekly-color-0" style="width:'+100*total/peak+'%"></i>':'';
  const parts=ppDistributionRowParts(band,bar,total+' 项','不符合项 '+total+' 项',false);
  return '<div class="qc-audit-category-row" data-audit-band="'+esc(band)+'">'+parts.join('')+
   (kinds?'<div class="pp-scope-tabs"><div class="tabs pp-scope-group" role="group" aria-label="'+esc(band)+'的问题分类">'+kinds+'</div></div>':'')+'</div>';
 }).join('');
 return '<article class="qc-cost-chart pp-distribution qc-audit-categories"><div class="pp-card-head"><h3>'+esc(title)+'</h3></div><div class="pp-bars">'+rows+'</div></article>';
}
function qcSysAudit(range,mode){
 const raw=qcSysFindings.filter(r=>r.cells&&qcLbIn(r.date,range));
 const {entries:rows,charts}=qcSysAuditDistributions(raw);
 const states=['已闭环','未闭环'];
 const coverage=new Set(raw.map(r=>r.category).filter(x=>qcSystemAuditCategories.includes(x)));
 // 跨月周按周四归属月份，与看板的周编号口径一致。
 const repeatMonth=mode==='week'?qcLbPeriod('month',shiftDate(range[0],3)):range;
 const currentMonth=repeatMonth[0].slice(0,7),previousMonth=dateRangeMonthShift(currentMonth,-1);
 const comparison=[currentMonth,previousMonth].map(month=>month.replace('-','/')).join(' vs ');
 const [, , , repeat]=qcSystemAuditValues(new Set(qcSysFindings.map(r=>r.owner)),repeatMonth,'month',qcSysFindings);
 return {
  cards:[['执行情况抽查覆盖率',qcLbRatio(coverage.size,5)],['体系核查不符合项总量',raw.length,'项'],
   ['不符合项整改关闭率',qcLbRatio(rows.filter(x=>x.status==='已闭环').length,rows.length)],['不符合项复发率',qcMetricPercent(repeat),comparison]],
  charts:[...charts,
   qcSysBreakdown('各产品链整改闭环',rows,qcSystemAuditCategories,states)],
  entries:rows.filter(row=>row.status==='未闭环'),title:'未整改闭环问题清单',
  originalCells:true,previewColumns:[2,3,6,7,9,14],tableClass:'qc-audit-issues',
  filters:[qcLbGroup('band','产品链',qcSystemAuditCategories)],
  headers:qcSysAuditHeaders,
  formatCell:(value,column)=>column===8&&Array.isArray(value)?value.map((path,i)=>
   '<img class="qc-audit-evidence" src="'+esc(path)+'" loading="lazy" alt="不符合项图片 '+(i+1)+'">').join(''):undefined,
  search:'搜索缺失项 / 责任人 / 原表内容'
 };
}
