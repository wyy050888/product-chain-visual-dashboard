// 汇总周期各自保存，二级物料覆盖仍按独立年度统计。
const scpTierLabels={machine:'一级供应商',material:'二级供应商'};
const scpTierPeriods={machine:scpPeriodDefault(),material:{...scpPeriodDefault(),mode:'month',value:+DATA_CUTOFF.slice(5,7)}};
function scpTierPrefix({year,mode,value}){
 return String(year).slice(-2)+'年'+(mode==='quarter'?'Q'+value:mode==='month'?value+'月':'');
}
function scpTierGoals(kind,period){
 const {first,last}=bounds(period),months=last-first+1;
 const count=key=>primaryPartnerMonthlyGoals[period.year]?.[key].slice(first-1,last).reduce((sum,n)=>sum+n,0)??months;
 const goals=kind==='machine'?{newAdmitted:2*months,newCooperation:months,ecosystem:count('ecosystem'),strategic:period.mode==='year'&&stHasResourceAnnual(period.year)?stResourceAnnual(period.year):count('strategic')}:{newAdmitted:3*months,newCooperation:2*months};
 const saved=stYear(period.year).tierGoals?.[kind+'.'+period.mode+'.'+period.value];
 for(const key in goals)if(stInteger(saved?.[key])&&!(key==='strategic'&&period.mode==='year'&&stHasResourceAnnual(period.year)))goals[key]=saved[key];
 return goals;
}
function scpTierStats(kind,range){
 if(range.future)return {};
 if(kind==='machine'){
  const rows=scpCompanies.filter(s=>s.kinds.includes('machine'));
  const count=(key,added=false)=>new Set(rows.filter(s=>s[key]&&s[key]<=range.cutoff&&(!added||s[key]>=range.start)).map(s=>s.id)).size;
  return {admitted:count('admitted'),cooperated:count('cooperation'),newAdmitted:count('admitted',true),newCooperation:count('cooperation',true),disabled:count('disabled',true)};
 }
 const reports=scpMonthlyReports(),stats={};
 // 存量取最近的填报值，增量只加总期内已填报月份。
 for(const month of Object.keys(reports).sort()){
  if(month>range.cutoff.slice(0,7))break;
  for(const [key,value] of Object.entries(reports[month])){
   if(!stInteger(value))continue;
   if(key==='admitted'||key==='cooperated')stats[key]=value;
   else if(month>=range.start.slice(0,7))stats[key]=(stats[key]??0)+value;
  }
 }
 return stats;
}
function scpTierPeriodFields(p,label){
 const modes=[['month','月'],['quarter','季'],['year','年']].map(([key,text])=>`<button type="button" data-supplier-total-mode="${key}" class="${p.mode===key?'active':''}" aria-pressed="${p.mode===key}">${text}</button>`).join('');
 return `<div class="period-segment">${modes}</div>${periodSelectFields(p,label,'data-supplier-total',DATA_CUTOFF)}`;
}
function scpTierHeading(kind){
 const label=scpTierLabels[kind],p=scpTierPeriods[kind],machine=kind==='machine';
 const description=machine?'总准入、总合作按截止日累计，含已淘汰供应商。新准入、新合作按首次发生日期统计，已淘汰按淘汰日期统计。':'总准入、总合作取截至期末最近填报值，新准入、新合作、已淘汰汇总期内已填报月份。';
 return `<div id="scp-heading-${kind}" class="scp-section-heading scp-${machine?'machine-heading':'material-section-heading'}">
  <h3>${label}<button type="button" class="metric-help" aria-label="查看${label}汇总口径" data-metric-rule="${description}"></button></h3>
  <button type="button" class="btn" ${machine?'id="st-open-targets"':''} data-scp-goals="${kind}">配置目标</button>
  ${machine?'':'<button type="button" class="btn" data-material-summary-import>导入数据</button>'}
  <div class="scp-tier-actions"><div class="scp-total-controls period-picker" data-summary-tier="${kind}">
  ${scpTierPeriodFields(p,label)}</div></div></div>${scpTierSummary(kind)}`;
}
function scpTierSummary(kind){
 const period=scpTierPeriods[kind],stats=scpTierStats(kind,scpRange(period)),goals=scpTierGoals(kind,period);
 return `<div class="scp-tier-summary" data-tier-summary="${kind}" role="group" aria-label="${scpTierLabels[kind]}汇总" data-metric-help-disabled>${Object.entries(materialSummaryFields).map(([key,title])=>{
  const total=key==='admitted'||key==='cooperated',goal=goals[key],n=stats[key],tracked=goal!=null;
  const actual=n==null?'<span title="本期未填报">0</span>':fmt(n);
  return `<div class="scp-total-cell" data-supplier-kpi="${key}"><div class="scp-total-title">${total?'':scpTierPrefix(period)}${title}${total?'<span>累计</span>':tracked?'<span>实际 / 目标</span>':''}</div>
  <div class="scp-total-data">${tracked?`<strong class="scp-total-actual" data-met="${n==null?'':n>=goal}">${actual}</strong><span class="scp-total-plan"><i>/</i>${fmt(goal)}<small>家</small></span>`:`<strong>${actual}<small>家</small></strong>`}</div></div>`;
 }).join('')}</div>`;
}
