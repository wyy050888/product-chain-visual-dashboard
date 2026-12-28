// 产品中心独立排版，保留跨中心共用的标题、规则卡、档案入口和风险灯。
const pcDashNumber=value=>Number.isFinite(value)?fmt(value):'—';
const pcDashSum=values=>values.every(Number.isFinite)?targetSum(values):null;
const pcDashGrade=level=>`<span class="product-grade-label" data-product-grade="${level}">${level}级</span>`;
function pcDashPair(a,b){
 return `<span class="pc-dash-pair" data-result="${pcTargetResult(a,b)}"><b>${pcDashNumber(a)}</b> / <em>${pcDashNumber(b)}</em></span>`;
}
function pcDashRate(a,b){
 const rate=b>0?msRatio(a,b):null;
 return `<span class="pc-dash-rate" data-result="${pcTargetResult(rate,100)}">${rate===null?'—':upPercent(rate)}</span>`;
}
function pcDashTable(head,rows,kind){
 return `<table class="pc-dash-table pc-dash-${kind}" data-up-basic><thead data-metric-help-disabled><tr>${head.map(h=>'<th scope="col">'+h+'</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
}
function pcDashGroup(key,body,data,context=''){
 const label=pcMetricGroups[key]?.label??'本期上新产品结构';
 const source=pcMetricGroupRules[key],rule=typeof source==='function'?source(data):source;
 const help=rule?qcRuleHelpButton('查看'+label+'指标口径',rule):'';
 return `<section class="pc-metric-group" data-pc-metric-group="${key}" aria-label="${label}">
  <div class="pc-group-title"><h4>${pcMetricIcon(key)}${label}${help}</h4>${context?'<span>'+context+'</span>':''}</div>${body}</section>`;
}
function pcDashBusiness(d){
 const items=[
  ['sales','新品 GSV','w',1],['margin','新品利润率','%',1],
  ['efficiency','单品品效','w',1,'全部产品 GSV ÷ 动销 SPU 数'],
  ['price','平均单价','元',2,'全部产品 GSV ÷ 去退后销量']
 ];
 return '<div class="pc-dash-business">'+items.map(([key,title,unit,digits,formula])=>{
  const value=d[key],target=d.targets[key],rate=target>0?msRatio(value,target):null;
  const text=Number.isFinite(value)?value.toFixed(digits)+(unit==='元'?'<small>元</small>':unit):'—';
  const goal=Number.isFinite(target)?(key==='margin'||key==='sales'?target.toFixed(1):String(target))+unit:'—';
  const label=key==='efficiency'&&d.mode!=='year'&&Number.isFinite(target)?'年度目标':'目标';
  return `<div class="pc-dash-kpi" data-pc-metric="${key}" data-result="${pcTargetResult(value,target)}">
   <div class="pc-dash-name">${title}${formula?nspKpiHelp(title,formula):''}</div>
   <div class="pc-dash-reading"><strong>${text}</strong>${rate===null?'':'<span>达成率 '+upPercent(rate)+'</span>'}</div>
   <div class="pc-dash-target">${label} ${goal}</div></div>`;
 }).join('')+'</div>';
}

function pcDashLaunch(d,launch){
 const items=[...pcMetricGroups.launch.rows[0],['returns','新品目标退货率达成率','达标'],['sa','SA目标达成率','达成']];
 const rows=items.map(([key,label,verb])=>{
  const {passed,total,rate}=key==='sa'?{passed:d.sa,total:d.saGoal,rate:d.saGoal>0?msRatio(d.sa,d.saGoal):null}:key==='returns'?d.returns:launch[key];
  const target=key==='sa'?100:key==='returns'?d.returnGoal:launch.targets[key];
  const rule={salesSuccess:'new.successRate',onTimeLaunch:'new.deliveryRate',costPass:'new.costRate',returns:'new.returnAchievementRate'}[key];
  const result=rate===null?'empty':rule?brcRateResult(rule,rate):pcTargetResult(rate,target);
  const help=key==='salesSuccess'?nspAssessmentHelpButton():nspKpiHelp(label);
  const name=key==='sa'?`SA 目标达成率 <em>(<span>${pcDashNumber(passed)}</span>/${pcDashNumber(total)})</em>`:label;
  const detail=`${verb} ${pcDashNumber(passed)} / ${pcDashNumber(total)}`;
  return `<tr data-pc-metric="${key}" data-result="${result}"><td><span>${name}${help}</span></td>
   <td title="${detail}"><div class="pc-dash-track"><i style="width:${Math.min(100,Math.max(0,rate??0))}%"></i><b style="left:${Math.min(100,target)}%"></b></div></td>
   <td class="pc-dash-rate">${rate===null?'—':upPercent(rate)}</td><td class="pc-dash-goal">${target}%</td></tr>`;
 });
 return pcDashGroup('launch',pcDashTable(['指标','完成进度','实际','目标'],rows,'progress')+
  `<div class="pc-dash-foot"><span>新品上市数</span>${pcDashPair(d.listed,d.listedGoal)}</div>`);
}

function pcDashStructure(d){
 const rows=[...kpmGradeOrder,'合计'].map(level=>{
  const total=level==='合计',a=total?nspStructureTotal(d.levels):d.levels[level];
  const b=total?pcDashSum(kpmGradeOrder.map(k=>d.structureGoals[k])):d.structureGoals[level];
  const gap=Number.isFinite(b)?a-b:null;
  return `<tr data-result="${pcTargetResult(a,b)}"><td>${total?level:pcDashGrade(level)}</td>
   <td class="pc-dash-actual">${a}</td><td class="pc-dash-goal">${pcDashNumber(b)}</td>
   <td class="pc-dash-actual">${gap>0?'+':''}${pcDashNumber(gap)}</td><td>${pcDashRate(a,b)}</td></tr>`;
 });
 const hits=['S','A'].map(k=>`<div>${pcDashGrade(k)}${pcDashPair(d.hits[k],d.hitGoals?.[k])}</div>`).join('');
 return pcDashGroup('structure',pcDashTable(['等级','实际','目标','差额','达成率'],rows,'structure')+
  `<div class="pc-dash-foot pc-dash-hits"><div><b>全部产品爆品数</b><small>（含新品和老品）</small><small>实际 / 目标（个）</small></div>${hits}</div>`,d,'单位（个）');
}

function pcDashProjects(d,projects){
 const values={...pcProjectTotals(projects),innovationStarted:d.innovation};
 const goals={...pcProjectTotals(projects.targets),innovationStarted:d.innovationGoal};
 const keys=['self','selected','iteration','innovation'];
 for(const row of [values,goals])row.totalStarted=pcDashSum(keys.map(k=>row[k+'Started']));
 const pair=key=>`<td data-pc-metric="${key}">${pcDashPair(values[key],goals[key])}</td>`;
 const rows=[...keys,'total'].map((key,i)=>{
  const started=key+'Started',launched=key+'Launched';
  return `<tr><td>${['自研','自选','迭代','创新','合计'][i]}</td>
   ${pair(started)}<td>${pcDashRate(values[started],goals[started])}</td>
   ${i===2||i===3?'<td><span class="pc-data-pending">—</span></td>':pair(launched)}</tr>`;
 });
 const foot=`<dl class="pc-dash-foot"><dt>下市 SKU 数</dt><dd data-pc-metric="delisted">${pcDashPair(values.delisted,goals.delisted)}</dd></dl>`;
 return pcDashGroup('projects',pcDashTable(['类型','立项数','立项达成率','上品数'],rows,'projects')+foot,{...values,targets:goals},'实际 / 目标');
}
function pcDashboardSections(values){
 const d=values.dashboard;
 const support=['planning','operations','risk','system'].map(key=>{
  const records=key==='system'?{...values.system,timeliness:values.planning.timeliness}:values[key];
  const items=pcMetricGroups[key].rows.flat().map(metric=>pcMetricItem(metric,records,key==='planning'?'reports':key)).join('');
  const legend='<span class="pc-risk-legend"><i class="is-red">红灯</i><i class="is-yellow">黄灯</i></span>';
  const context=key==='risk'?legend:key==='planning'?'实际 / 目标':'';
  return pcDashGroup(key,`<dl class="${key==='risk'?'pc-project-lights':'pc-dash-list'}">${items}</dl>`,records,context);
 }).join('');
 return `<div class="pc-kpi-board" data-period-mode="${d.mode}" data-assessment-label="${esc(values.launch.label)}">
  ${pcDashBusiness(d)}<div class="pc-dash-core">${pcDashLaunch(d,values.launch)}${pcDashStructure(d)}${pcDashProjects(d,values.projects)}</div>
  <div class="pc-dash-support">${support}</div></div>`;
}
