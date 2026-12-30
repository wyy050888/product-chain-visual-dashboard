// 岗位和部门都从权限过滤后的分区取原始计数。整改目标只在完整部门范围展示。
function qcFocusFixes(blocks,chain,period){
 if(!blocks.length)return '';
 const dept=!!period,person={name:'汇总',chain};
 const [init,normal,special,investment,profit]=blocks[0].groups.slice(-5);
 const [ledger,ordinary,specific,cost,gain]=[0,1,2,3,4].map(i=>qcMetricColumnTotal(blocks.map(b=>b.summary.at(i-5))));
 const full=dept&&!chain&&blocks.length===2&&['pqm','pqe'].every(r=>chains.every(c=>qcIncludesChain('people-metrics',c,r)));
 const plan=full?qcInitiationPlan(period,'all','all'):{};
 const target=i=>full?qcCorrectionPeriodTarget(period,qcCorrectionTargetFields[i][0]):null;
 const cap=target(0),aim=target(1);
 const help=g=>dept?'':qcRoleMetricHelp(g,g.label);
 const head=dept?qcRuleHelpButton('查看品质整改指标口径',{...qcAccountSource,summary:'立项数按立项日期统计。投入和盈亏按核算期统计：首批看闭环月，续批看出货月。数据源：'+qcAccountSource.emphasis,
  items:[['整改闭环率','已闭环数 ÷ 应闭环数。新品和老品分别汇总分子、分母后计算。'],['目标范围','立项、投入和盈亏目标按部门整体考核。新品、老品闭环率目标不同时分列展示。']]}):'';
 const group=(label,value,goal='',miss=false)=>`<div><label>${label}</label><strong class="${miss?'red':''}">${value}</strong>${goal?'<small>'+goal+'</small>':''}</div>`;
 const quantity=n=>n+'<small>个</small>';
 const byLevel=dept?blocks.map(b=>[b.summary.at(-5).cycle,b.summary.at(-5).count]):Object.entries(ledger.gradeCounts).map(([level,count])=>[level+'级项目',count]);
 const totals=byLevel.map(([name,n])=>group(name,quantity(n))).join('');
 const money=(groupDef,value,goal,limit)=>{
  const cents=Math.round(value.amount*100);
  const note=goal==null?'':(limit?'上限 ':'目标 ')+formatTargetAmount(goal/qcCentsPerWan,true)+' 万元';
  return group(groupDef.label+help(groupDef),qcCostWan(cents),note,goal==null?!limit&&cents<0:goalMissed(cents,goal,limit?'lte':'gte'));
 };
 const goals=blocks.flatMap(b=>b.groups.slice(-4,-2).map(g=>g.targetPercent));
 const shared=goals.every(t=>t===goals[0]);
 const row=(g,rate)=>{
  const kind=g.kind,n=ledger.byKind[kind],goal=plan[kind.slice(0,2)];
  const targets=blocks.map(b=>[b.summary.at(-5).cycle,b.groups.find(item=>item.kind===kind).targetPercent]);
  const same=targets.every(([,v])=>v===g.targetPercent);
  const description=shared?'':same?'目标 '+g.targetPercent+'%':targets.map(([k,t])=>k+' '+t+'%').join(' / ');
  const result=dept?(same?qcTargetPercent(rate,g.targetPercent):qcMetricPercent(rate)):qcQualityRateButton(g,rate,person,'data-qc-overview-value');
  const amount=v=>fmt(v.byKind[kind]/10000,2);
  return `<tr><td>${kind}${help(g)}</td><td><b class="${goal!=null&&n<goal?'red':''}">${n}</b>${goal==null?' 个':' / '+goal}</td>
   <td>${rate.numerator} / ${rate.denominator}</td><td><div class="percent">${result}</div>${description?'<small>'+description+'</small>':''}</td>
   <td>${amount(cost)}</td><td class="${gain.byKind[kind]<0?'red':''}">${amount(gain)}</td></tr>`;
 };
 const count=dept?quantity(ledger.count):qcMetricValue(ledger,person,{compactUnits:true});
 return `<section class="fix qc-dept-fixes">${qcFocusTitle((dept?'':ledger.cycle)+'品质整改',head,shared?'闭环率目标 '+goals[0]+'%':'')}
  <div class="fixTop">${group((dept?'整改立项数':init.label)+help(init),count,plan.total==null?'':'目标 '+plan.total+' 个',plan.total!=null&&ledger.count<plan.total)}
   <div class="grades">${totals}</div>${money(investment,cost,cap,true)}${money(profit,gain,aim,false)}</div>
  <table aria-label="${dept?'部门品质':ledger.cycle}整改"><thead><tr><th>整改类型</th><th>${plan.total==null?'立项数':'立项 / 目标'}</th><th>已闭环 / 应闭环</th><th>闭环率</th><th>总投入（万）</th><th>总盈亏（万）</th></tr></thead>
  <tbody>${row(normal,ordinary)}${row(special,specific)}</tbody></table></section>`;
}

function qcFocusOld(block){
 const group=block.groups[0],value=block.summary[0],text=qcMetricPercent(value);
 const score=value.denominator?`<div class="ring"><svg viewBox="0 0 92 92" aria-hidden="true">
  <circle cx="46" cy="46" r="37" stroke="#e3ebfa"/><circle cx="46" cy="46" r="37" stroke="#538aff" stroke-dasharray="${parseFloat(text)} 100" pathLength="100" transform="rotate(-90 46 46)" stroke-linecap="round"/></svg>
  <strong data-qc-overview-value class="${qcTargetTone(value,group.targetPercent)}">${text}</strong></div>`:'';
 const rows=Object.entries(value.byGrade).map(([grade,v])=>`<tr><td><span class="grade ${grade==='S'?'gs':'ga'}">${grade}级</span></td><td>${v.denominator}</td><td>${v.numerator}</td><td><b>${qcMetricPercent(v)}</b></td></tr>`);
 return `<section class="old qc-grade-metric" data-qc-card-section="老品品质">${qcFocusTitle('老品品质')}
  <div class="oldbody"><div class="lead">${score}<div><h5>${group.label}${qcRoleMetricHelp(group,group.label)}</h5>
  <div class="oldscore">${value.denominator?`达标 <strong>${value.numerator}</strong> / ${value.denominator} 个`:'暂无入榜老品'}<em>目标 ${group.targetPercent}%</em></div></div></div>
  <table><thead><tr><th>老品等级</th><th>老品数</th><th>达标数</th><th>达成率${qcRoleMetricHelp(group,'达成率')}</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></section>`;
}

function qcFocusRole(role,blocks,range,chain,performance){
 const find=label=>blocks.find(b=>b.label===label&&b.summary);
 const pqm=role==='pqm',quality=find(pqm?'新品品质':'老品品质'),dev=find('新品开发'),risk=find('项目管理');
 if(!quality)return '';
 const scope=chains.filter(c=>(!chain||c===chain)&&qcIncludesChain('people-metrics',c,role));
 const overview=pqm?qcFocusNew(performance(scope,true),quality,chain,scope.join('|'),role):qcFocusOld(quality);
 const fixes=qcFocusFixes([quality],chain);
 const project=risk?qcRoleCardSection(risk,risk.summary,{name:'汇总',chain},range,{summary:true}):'';
 const stages=dev?qcRoleCardSection(dev,dev.summary,{name:'汇总',chain},range,{summary:true}):'';
 const lower=pqm?`${stages}<div class="stack">${fixes}${project}</div>`:fixes+project;
 return `<div class="qc-focus ${role}" data-period-mode="${qcPeopleState.mode}" data-metric-help-disabled>${overview}<div class="lower">${lower}</div></div>`;
}
