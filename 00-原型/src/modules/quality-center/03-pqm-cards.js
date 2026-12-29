// 岗位和个人共用链群业绩。同一链群有多位负责人时，岗位按原始记录统计一次。
function qcPqmPerformance([start,end]){
 const period=pcPeoplePeriod(qcPeopleState.mode,qcPeopleState.date);
 const allowed=chains.filter(chain=>qcIncludesChain('people-metrics',chain,'pqm'));
 const outcomes=pcLaunchOutcomes(period,{start,end},row=>allowed.includes(pfCategory(row)));
 const {fresh}=pcDashboardNewRows(period,{start,end},category=>allowed.includes(category));
 const pool=fresh.filter(row=>row.inNewPool);
 const cache=new Map();
 return (categories,department=false)=>{
  const scope=allowed.filter(name=>categories.includes(name));
  const key=scope.join('|');
  if(!cache.has(key)){
   const rows=pool.filter(row=>scope.includes(row.category));
   const totals=type=>{
    const d=nspOperatingTotals(type?rows.filter(row=>row.type===type):rows);
    return pcNewBusiness({sales:d.gsvCents==null?null:d.gsvCents/1e6,margin:d.profitRate,launch:outcomes(scope,type)},period,end,scope,type);
   };
   cache.set(key,[totals(''),totals('自研'),totals('自选')]);
  }
  const parts=cache.get(key);
  return department?parts:qcPqmPerformanceStrip(key,parts);
 };
}

function qcPqmPerformanceStrip(scope,parts){
 return `<div class="pc-department-groups qc-pqm-performance" data-scope="${esc(scope)}">
  <section class="pc-metric-group" data-pc-metric-group="launch">
   <div class="pc-group-title"><h4>${pcMetricIcon('launch')}新品表现</h4></div>
   ${qcNewKpis(parts,scope)}
  </section></div>`;
}

function qcBusinessNumber(key,n){
 return !Number.isFinite(n)?'—':key==='sales'?fmt(n,1)+'w':upPercent(n);
}
function qcNewKpis(parts,scope){
 const metrics=[['sales','新品GSV'],['margin','新品利润率'],
  ['salesSuccess','新品销售成功率'],['onTimeLaunch','新品上线及时率']];
 const column=([key,label])=>{
  const values=parts.map((part,i)=>{
   const type=['','自研','自选'][i];
   const assessment=part.launch[key];
   let value=part[key],target=part.targets[key],note='';
   if(assessment){
    value=assessment.rate;target=part.launch.targets[key];
    note=part.launch.label+' '+(key==='salesSuccess'?'成功 ':'按时 ')+assessment.passed+' / '+assessment.total;
   }else if(Number.isFinite(target)&&Number.isFinite(value)){
    if(key==='sales'&&target>0)note='达成 '+upPercent(msRatio(value,target));
    else note='差额 '+(value>target?'+':'')+qcBusinessNumber(key,value-target);
   }
   let text=qcBusinessNumber(key,value);
   if(key==='salesSuccess'&&Number.isFinite(value))text=nspDetailNumber(text,label,`data-qc-pqm-sales="${esc(scope)}" data-type="${type||'all'}"`);
   const goal=Number.isFinite(target)?(key==='sales'?formatTargetAmount(target,true)+'w':qcBusinessNumber(key,target)):'';
   const result=assessment?brcRateResult(key==='salesSuccess'?'new.successRate':'new.deliveryRate',value):pcTargetResult(value,target);
   if(i){
    const extra=assessment?assessment.passed+' / '+assessment.total:goal?'目标 '+goal:'';
    return `<dd class="qc-dept-part"><span>${type}</span><b data-result="${result}">${text}</b>${extra?'<small>'+extra+'</small>':''}</dd>`;
   }
   return `<dt class="qc-dept-head">${label}${qcNewMetricHelp(key,label)}</dt><dd><strong data-result="${result}">${text}</strong>
    <div class="qc-dept-note">${goal?'<span>'+'目标 '+goal+'</span>':''}<span>${note}</span></div></dd>`;
  });
  return `<div data-pc-metric="${key}">${values.join('')}</div>`;
 };
 return `<dl class="qc-dept-new qc-pqm-strip" data-metric-help-disabled data-period-mode="${qcPeopleState.mode}">${metrics.map(column).join('')}</dl>`;
}

function qcRefreshPqmLaunch(){
 const panel=document.querySelector('#qc-metric-pqm');
 if(!panel)return;
 if(!qcIsActive()||panel.closest('[hidden]')){delete panel.dataset.period;return}
 qualityEntryView?.qcPaintPeople?.(true);
}
window.addEventListener('business-rules-updated',qcRefreshPqmLaunch);
window.addEventListener('new-approval-updated',qcRefreshPqmLaunch);
window.addEventListener('new-revenue-updated',qcRefreshPqmLaunch);

function qcPqmCorrectionTable(groups,values,person,range,summary){
 const [init,ordinary,special,investment,gain]=groups;
 const [ledger,ordinaryRate,specialRate,...money]=values;
 const attribute=summary?'data-qc-overview-value':'data-qc-person-value';
 const help=g=>summary?qcRoleMetricHelp(g,g.label,range):'';
 const display=v=>qcMetricValue(v,person,{compactUnits:true,wanAmount:true});
 const amounts=kind=>money.map(v=>`<td${kind?'':' '+attribute}>${display(kind?{amount:v.byKind[kind]}:v)}</td>`).join('');
 const grades=Object.entries(ledger.gradeCounts).map(([grade,count])=>
  `<span><span class="product-grade-label" data-product-grade="${grade}">${grade}级</span> <b>${count}</b> 个</span>`).join('');
 const row=(group,rate)=>`<tr data-qc-kind="quality-rate">
  <th scope="row"><div class="qc-pqm-line"><span>${group.label}${help(group)}</span>
   <span class="qc-metric-result">${qcQualityRateButton(group,rate,person,attribute)}<small>目标 ${group.targetPercent}%</small></span>
   <span class="qc-product-counts"><span>应闭环数 <b>${rate.denominator}</b></span><span>已闭环数 <b>${rate.numerator}</b></span></span></div></th>
  <td>整改 <b>${ledger.byKind[group.kind]}</b> 个</td>${amounts(group.kind)}</tr>`;
 return `<div class="qc-pqm-corrections"><table aria-label="${ledger.cycle}整改"${summary?'':' data-metric-help-disabled'}>
  <thead><tr><th scope="col">整改指标</th><th scope="col">本期立项</th>
   <th scope="col">${investment.label}${help(investment)}</th><th scope="col">${gain.label}${help(gain)}</th></tr></thead>
  <tbody><tr><th scope="row"><div class="qc-pqm-line"><span>${init.label}${help(init)}</span>
   <span ${attribute}>${display(ledger)}</span></div></th><td><div class="qc-pqm-grades">${grades}</div></td>${amounts()}</tr>
   ${row(ordinary,ordinaryRate)}${row(special,specialRate)}</tbody></table></div>`;
}
