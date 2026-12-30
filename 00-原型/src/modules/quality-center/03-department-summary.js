// 部门汇总直接使用已按链群和权限过滤的岗位分区。
function qcDeptSuppliers(blocks){
 if(!blocks.length)return '';
 const suppliers=blocks.map(({groups,summary})=>{
  let offset=0;
  const rates=groups.slice(0,2).map(g=>({rate:summary[(offset+=g.columns.length)-1],target:g.targetPercent,op:g.targetOp}));
  return {label:groups[0].auditSupplier.label,rates};
 });
 const cards=suppliers.map(({label,rates:[a,b]})=>`<div class="vendor"><h5>${qcSectionIcon(label)}新供应商验厂（${label}）</h5>
  <div class="flow"><div>提需<b>${a.rate.denominator}</b></div>»<div>红线符合<b>${a.rate.numerator}</b></div>»<div>终审通过<b>${b.rate.numerator}</b></div></div></div>`);
 const rows=['红线审核','终审'].map((label,i)=>{
  const items=suppliers.map(s=>s.rates[i]);
  const shared=items.every(a=>a.target===items[0].target);
  const cells=items.map(a=>`<td class="qc-audit-stats-value">${qcTargetPercent(a.rate,a.target,'',a.op)}${shared?'':' / '+a.target+'%'}</td>`);
  return `<tr><td>${label}</td>${cells.join('')}<td>${shared?items[0].target+'%':'分类型'}</td></tr>`;
 });
 const help=qcRuleHelpButton('查看供应商管理指标口径',`按提需日期统计，提需数含待审。红线审核通过率 = ${qcSupplierRedLineFormula}。终审通过率 = ${qcSupplierFinalFormula}。`);
 return `<section class="suppliers">${qcFocusTitle('供应商管理',help)}<div class="audit">${cards.join('')}</div>
  <table><thead><tr><th>审核环节</th>${suppliers.map(s=>'<th>'+s.label+'通过率</th>').join('')}<th>目标</th></tr></thead><tbody>${rows.join('')}</tbody></table></section>`;
}

function qcDeptSupport(period,docs){
 const card=(label,rule,actual,value,goal,gap,format)=>{
  const help=qcRuleHelpButton('查看'+label+'指标口径',rule,label);
  const compare=goal==null?'':`<span>目标 <b>${format(goal)}</b></span><span>${label==='管理文件'?'差额':'偏差'} <b class="${gap<0?'red':'green'}">${gap>0?'+':''}${format(gap)}</b></span>`;
  return `<section class="qc-dept-total">${qcFocusTitle(label,help)}<div class="supportValues"><span>${actual}<strong class="${gap<0?'red':''}">${format(value)}</strong></span>${compare}</div></section>`;
 };
 let html='';
 if(docs&&chains.every(c=>qcIncludesChain('people-metrics',c,'system'))){
  const actual=targetSum(docs.summary.slice(2)),rules=qcRoleStandards(period.year);
  const target=period.mode==='quarter'?rules['controlledQ'+period.value]:period.mode==='year'?rules.controlled:null;
  html+=card('管理文件',qcSystemDocumentHelp('按文件受控时间统计流程、SOP、表单和制度，排除已取消文件。季度和年度目标分别配置。'),'实际受控',actual,target,target==null?null:actual-target,n=>n+' 份');
 }
 if(qcCan('cost')&&qcAllowedDepartments('cost').includes('quality')){
  const {target,actual,gap}=ccTotals(ccMetrics.filter(m=>m.department==='quality'),period,period.mode);
  html+=card('降本增效','按品质中心当期降本目标与已确认金额统计。偏差 = 实际降本金额 − 目标金额。','实际降本',actual,target,gap,qcCostWan);
 }
 return html?`<div class="support">${html}</div>`:'';
}

function qcDepartmentSummary(panels,chain){
 const period=pcPeoplePeriod(qcPeopleState.mode,qcPeopleState.date);
 const panel=role=>panels.querySelector(`[data-qc-metric-panel="${role}"]:not([hidden])`);
 const block=(role,label)=>panel(role)?.qcSummaryBlocks.find(b=>b.label===label);
 const fresh=block('pqm','新品品质'),old=block('pqe','老品品质');
 const scope=chains.filter(c=>(!chain||chain===c)&&qcIncludesChain('people-metrics',c,'pqm'));
 const top=fresh?qcFocusNew(panel('pqm').qcPerformance(scope,true),fresh,chain,scope.join('|'),'department'):'';
 const fixes=qcFocusFixes([fresh,old].filter(Boolean),chain,period);
 const audit=qcDeptSuppliers((panel('sqe')?.qcSummaryBlocks||[]).filter(b=>b.groups[0].auditSupplier));
 const support=chain?'':qcDeptSupport(period,block('system','管理文件'));
 const lower=fixes||audit?`<div class="lower">${fixes}${audit}</div>`:'';
 return top||lower||support?`<article class="pc-department-summary qc-dept" data-preserve-terms data-metric-help-disabled>
  <h3>${pcMetricIcon('department')}部门汇总</h3><div class="qc-focus department" data-period-mode="${period.mode}">${top}${lower}${support}</div></article>`:'';
}
