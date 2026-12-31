// 表格和底栏共用目标、差额和空值规则。缺目标不影响实际值。
const pcDashEmpty='<span class="pc-dash-empty">—</span>';
const pcDashNumber=value=>Number.isFinite(value)?fmt(value):pcDashEmpty;
const pcDashSum=values=>values.every(Number.isFinite)?targetSum(values):null;
const pcDashGrade=level=>`<span class="product-grade-label" data-product-grade="${level}">${level}级</span>`;
function pcGapTone(a,b){
 return pcTargetResult(a,b)==='empty'||a===b?'':a>b?'pc-positive':'pc-negative';
}
function pcDashGap(a,b,unit='',digits=0){
 if(pcTargetResult(a,b)==='empty')return pcDashEmpty;
 const diff=Number((a-b).toFixed(digits));
 return `<span class="${pcGapTone(diff,0)}">${diff>0?'+':''}${fmt(diff,digits)}${unit}</span>`;
}
function pcDashPair(a,b){
 const goal=Number.isFinite(b)?` <i>/</i> <em>${pcDashNumber(b)}</em>`:'';
 return `<span class="pc-dash-pair" data-result="${pcTargetResult(a,b)}"><b>${pcDashNumber(a)}</b>${goal}</span>`;
}
function pcDashTable(head,rows,kind,extra=''){
 return `<div class="pc-table-scroll"><table class="pc-dash-table pc-dash-${kind}" data-up-basic><thead data-metric-help-disabled>${extra}<tr>${head.map(h=>'<th scope="col">'+h+'</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}
function pcDashGroup(key,body,context='',label=pcMetricGroups[key].label,rule=pcMetricGroupRules[key]){
 const help=rule?qcRuleHelpButton('查看'+label+'指标口径',rule):'';
 return `<section class="pc-metric-group" data-pc-metric-group="${key}" aria-label="${label}">
  <div class="pc-group-title"><h4>${pcMetricIcon(key)}${label}${help}</h4>${context?'<span>'+context+'</span>':''}</div>${body}</section>`;
}
function pcDashFoot(key,label,actual,goal,fallback=''){
 const value=Number.isFinite(actual)?fmt(actual)+'个':pcDashEmpty;
 const summary=Number.isFinite(goal)
  ?`<small>目标 <em>${fmt(goal)}</em>个</small><small>差额 ${pcDashGap(actual,goal,'个')}</small>`
  :fallback;
 return `<div class="pc-dash-foot" data-pc-metric="${key}">
  <span>${label}</span><b data-result="${pcTargetResult(actual,goal)}">${value}</b>${summary}</div>`;
}
function pcDashLaunch(d){
 const period=d.mode==='month'?`<small class="pc-assessment-period">Q${Math.ceil(d.value/3)}</small>`:'';
 const rows=[];
 const add=(key,label,values,goal,unit,digits,render)=>{
  const actual=values[2],result=pcTargetResult(actual,goal);
  const cells=values.map((value,i)=>`<td${i===2?' class="pc-dash-actual"':''}>${render(value,i)}</td>`).join('');
  rows.push(`<tr data-pc-metric="${key}" data-result="${result}"><td><span>${label}</span></td>${cells}
   <td class="pc-dash-goal">${Number.isFinite(goal)?formatTargetAmount(goal,true)+unit:pcDashEmpty}</td>
   <td class="pc-dash-gap">${pcDashGap(actual,goal,unit,digits)}</td></tr>`);
 };
 const parts=[d.self,d.selected,d],types=['自研','自选','all'];
 const label='新品目标退货率达成率';
 add('returns',label+nspKpiHelp('新品退货目标达成率')+period,parts.map(p=>p.returns.rate),d.returnGoal,'%',1,(v,i)=>
  `<span class="pc-dash-rate" aria-description="达标 ${parts[i].returns.passed} / ${parts[i].returns.total}" data-result="${pcTargetResult(v,d.returnGoal)}">${pcRateDetail('returns',label,types[i],v)}</span>`);
 const listedHelp=ppHelp('新品上市数','按产品简称去重，每个简称只在首次上市（首次销售）的期间计入一次。整体包含未分类新品，产品规划的上品合计只计自研和自选。',{titled:true});
 add('listed','新品上市数（个）'+listedHelp,parts.map(p=>p.listed),d.listedGoal,'',0,(v,i)=>i===2?pcDashNumber(v):pcDashPair(v,parts[i].listedGoal));
 const saLabel='新品SA目标达标率';
 const rates=parts.map(p=>p.saGoal>0?msRatio(p.sa,p.saGoal):null);
 const help=nspKpiHelp(saLabel,d.department?undefined:'SA 新品目标未拆到链群，达标率和差额不参与考核。');
 add('saRate',saLabel+help,rates,d.saGoal>0?100:null,'%',1,(v,i)=>{
  if(!Number.isFinite(v))return pcDashEmpty;
  return i===2?upPercent(v):`<span class="pc-dash-rate" data-result="${pcTargetResult(v,100)}">${upPercent(v)}</span>`;
 });
 for(const [key,name,unit,digits,formula] of [['efficiency','单品品效','w',1,'全部产品 GSV ÷ 动销 SPU 数'],['price','平均单价','元',2,'全部产品 GSV ÷ 去退后销量']]){
  add(key,name+nspKpiHelp(name,formula),parts.map(p=>p[key]),d.targets[key],unit,digits,v=>Number.isFinite(v)?fmt(v,digits)+unit:pcDashEmpty);
 }
 const saHelp=ppHelp('新品SA数','取「产品等级结构」中本期上新的 S 级与 A 级合计。未分类新品计入整体。',{titled:true});
 const foot=pcDashFoot('sa','新品SA数'+saHelp,d.sa,d.saGoal,`<small>S级 ${d.levels.S}个</small><small>A级 ${d.levels.A}个</small>`);
 return pcDashGroup('launch',pcDashTable(['指标','自研','自选','整体','目标','差额'],rows,'progress')+foot,'实际 / 目标','产品表现',null);
}

function pcDashStructure(d){
 const compare=Object.values(d.structureGoals).some(Number.isFinite);
 const rows=[...kpmGradeOrder,'合计'].map(level=>{
  const total=level==='合计',count=part=>total?nspStructureTotal(part.levels):part.levels[level];
  const goal=part=>total?pcDashSum(kpmGradeOrder.map(k=>part.structureGoals[k])):part.structureGoals[level];
  const cells=(actual,target,all=false)=>`<td class="pc-dash-actual${all?' pc-dash-divider':''}" data-result="${pcTargetResult(actual,target)}">${pcDashNumber(actual)}</td>${
   all||compare?`<td class="pc-dash-goal">${pcDashNumber(target)}</td><td class="pc-dash-gap">${pcDashGap(actual,target)}</td>`:''}`;
  const hits=total?nspStructureTotal(d.hits):d.hits[level];
  const hitGoal=total?pcDashSum(kpmGradeOrder.map(k=>d.hitGoals[k])):d.hitGoals[level];
  return `<tr><td>${total?level:pcDashGrade(level)}</td>
   <td>${pcDashPair(count(d.self),goal(d.self))}</td><td>${pcDashPair(count(d.selected),goal(d.selected))}</td>
   ${cells(count(d),goal(d))}${cells(hits,hitGoal,true)}</tr>`;
 });
 const cycle=d.mode==='year'?d.year+'年':periodShortText(d);
 const head=`<tr><th rowspan="2" scope="col">等级</th><th colspan="${compare?5:3}" scope="colgroup">${cycle}上新${compare?'（实际 / 目标）':''}</th><th colspan="3" class="pc-dash-divider" scope="colgroup">全部产品</th></tr>`;
 const scope={month:'只统计当月首次上市的新品。',quarter:'统计本季首次上市和往季未成功的新品，首次成功后从下一季起移出。',year:'合并全年各季度销售考核名单，包含年内已出池的新品，按全年 GSV 重新分级。'};
 const rule={summary:scope[d.mode],items:[
  ['统计范围','按产品简称去重，合并各型号全平台 GSV，只统计本期销量大于 0 的新品。整体含未分类新品，全部产品按 SPU 统计。'],
  ['等级划分',kpmGradeOrder.map(k=>k+'级　'+brcGradeDescription(k,d.mode)).join('\n')]
 ]};
 const totals=['合计','目标','差额'];
 return pcDashGroup('structure',pcDashTable(['自研','自选',...(compare?totals:['合计']),...totals],rows,'structure',head),'单位（个）','产品等级结构',rule);
}
function pcDashProjects(projects){
 const values=pcProjectTotals(projects),goals=pcProjectTotals(projects.targets);
 const cells=key=>{
  const a=values[key],b=goals[key];
  return `<td class="pc-dash-actual" data-result="${pcTargetResult(a,b)}" data-pc-metric="${key}"><b>${pcDashNumber(a)}</b></td>
   <td class="pc-dash-goal">${b==null?pcDashEmpty:'<em>'+fmt(b)+'</em>'}</td><td class="pc-dash-gap">${pcDashGap(a,b)}</td>`;
 };
 const rows=[...pcStartTypes,'total'].map((key,i)=>`<tr><td>${['自研','自选','迭代','创新','合计'][i]}</td>
  ${cells(key+'Started')}${key==='innovation'?`<td class="pc-data-pending">${pcDashEmpty}</td><td class="pc-dash-goal">${pcDashEmpty}</td><td class="pc-dash-gap">${pcDashEmpty}</td>`:cells(key+'Launched')}</tr>`);
 const foot=pcDashFoot('delisted','下市 SKU 数',values.delisted,goals.delisted);
 const context=values.iterationLaunched>0?'上品合计仅含自研、自选　单位（个）':'单位（个）';
 return pcDashGroup('projects',pcDashTable(['项目类型','立项数','立项目标','立项差额','上品数','上品目标','上品差额'],rows,'projects')+foot,context);
}

function pcDashboardSections(values,id){
 const d=values.dashboard,{start,cutoff}=bounds(d);
 const risk=pcProjectRiskMetrics.map(([key,name])=>`<div data-pc-metric="${key}"><dt>${name}${ppHelp(name,qcProjectRiskHelp(key,[start,cutoff]))}</dt><dd>${pcMetricValue(key,values.risk[key])}</dd></div>`).join('');
 const files={...values.system,timeliness:values.planning.timeliness};
 const delivery=pcMetricGroups.system.rows[0].map(metric=>pcMetricItem(metric,files,'system')).join('');
 const progress=pcMetricGroups.system.rows[0].map(([key])=>`<span><i style="width:${Math.max(0,Math.min(100,files[key]??0))}%"></i></span>`).join('');
 const list=(key)=>{
  const data=values[key];
  const items=pcMetricGroups[key].rows.flat().map(metric=>pcMetricItem(metric,data,key==='planning'?'reports':key)).join('');
  const target=key==='planning'&&Object.values(data.targets||{}).some(Number.isFinite);
  return pcDashGroup(key,`<dl class="pc-dash-list">${items}</dl>`,target?'实际 / 目标':'');
 };
 return `<div class="pc-kpi-board" data-period-mode="${d.mode}" data-assessment-label="${esc(d.launch.label)}">
  ${pcDashOverview(d,id)}${ptMarketSummary(d,d.marketChains)}
  <div class="pc-dash-core">${pcDashLaunch(d)}${pcDashProjects(values.projects)}</div>
  <div class="pc-dash-lower">${pcDashStructure(d)}
   <div class="pc-dash-side">
    ${pcDashGroup('risk',`<dl class="pc-project-lights">${risk}</dl>`,'','项目管理')}
    ${pcDashGroup('system',`<div class="pc-dash-delivery"><dl>${delivery}</dl><div aria-hidden="true">${progress}</div></div>`)}
   </div>
  </div>
  <div class="pc-dash-support">${list('planning')}${list('operations')}</div>
 </div>`;
}
