// 产品中心独立排版，保留跨中心共用的标题、规则卡、档案入口和风险灯。
const pcDashNumber=value=>Number.isFinite(value)?fmt(value):'—';
const pcDashSum=values=>values.every(Number.isFinite)?targetSum(values):null;
const pcDashGrade=level=>`<span class="product-grade-label" data-product-grade="${level}">${level}级</span>`;
function pcDashPair(a,b){
 if(!Number.isFinite(b))return `<span class="pc-dash-pair"><b>${pcDashNumber(a)}</b></span>`;
 return `<span class="pc-dash-pair" data-result="${pcTargetResult(a,b)}"><b>${pcDashNumber(a)}</b> / <em>${pcDashNumber(b)}</em></span>`;
}
function pcDashTable(head,rows,kind){
 return `<table class="pc-dash-table pc-dash-${kind}" data-up-basic><thead data-metric-help-disabled><tr>${head.map(h=>'<th scope="col">'+h+'</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
}
function pcDashGroup(key,body,context='',label=pcMetricGroups[key].label){
 const rule=pcMetricGroupRules[key];
 const help=rule?qcRuleHelpButton('查看'+label+'指标口径',rule):'';
 return `<section class="pc-metric-group" data-pc-metric-group="${key}" aria-label="${label}">
  <div class="pc-group-title"><h4>${pcMetricIcon(key)}${label}${help}</h4>${context?'<span>'+context+'</span>':''}</div>${body}</section>`;
}
function pcDashBusiness(d){
 const items=[
  ['sales','新品 GSV','w',1],['margin','新品利润率','%',1],
  ['scale','新品规模达成率','%',1],
  ['efficiency','单品品效','w',1,'全部产品 GSV ÷ 动销 SPU 数'],
  ['price','平均单价','元',2,'全部产品 GSV ÷ 去退后销量']
 ];
 return '<div class="pc-dash-business">'+items.map(([key,title,unit,digits,formula])=>{
  const value=d[key],target=d.targets[key],rate=target>0?msRatio(value,target):null;
  const goalText=n=>(unit!=='%'?formatTargetAmount(n):key==='margin'?n.toFixed(1):n.toLocaleString('zh-CN',{useGrouping:false,maximumFractionDigits:digits}))+unit;
  const part=(name,n)=>{
   const subTarget=(name==='自研'?d.self:d.selected).targets[key];
   const subGoal=Number.isFinite(subTarget)&&key!=='scale'?`<small>目标 ${goalText(subTarget)}</small>`:'';
   const share=key==='sales'&&Number.isFinite(n)?`<small>${value>0?upPercent(msRatio(n,value)):'—'}</small>`:'';
   return `<span><span class="pc-dash-kind"><span data-project-type="${name}">${name}</span>${share}</span>
    <b data-result="${pcTargetResult(n,subTarget)}">${Number.isFinite(n)?n.toFixed(digits)+unit:'<span class="pc-data-pending">—</span>'}</b>${subGoal}</span>`;
  };
  const text=Number.isFinite(value)?value.toFixed(digits)+(unit==='元'?'<small>元</small>':unit):'—';
  const goal=Number.isFinite(target)?goalText(target):'—';
  const label=key==='scale'?'时间进度':key==='efficiency'&&d.mode!=='year'&&Number.isFinite(target)?'年度目标':'目标';
  const comparison=key==='scale'?`<span>偏差 ${msDeviation(value-target)}</span>`:rate===null?'':'<span>达成率 '+upPercent(rate)+'</span>';
  return `<div class="pc-dash-kpi" data-pc-metric="${key}" data-result="${pcTargetResult(value,target)}">
   <div class="pc-dash-reading">
    <div class="pc-dash-name">${title}${key==='scale'?nspKpiHelp(title):formula?nspKpiHelp(title,formula):''}</div>
    <strong>${text}</strong>
    <div class="pc-dash-split">${part('自研',d.self[key])}${part('自选',d.selected[key])}</div>
   </div>
   ${!Number.isFinite(target)?'':`<div class="pc-dash-goals"><div class="pc-dash-target">${label} ${goal}</div>
    ${comparison}</div>`}</div>`;
 }).join('')+'</div>';
}

function pcDashBreakdown(label,a,b,total,goal,selfGoal,selectedGoal){
 return `<div class="pc-dash-breakdown">${label}<span>自研 ${pcDashPair(a,selfGoal)}</span>
  <span>自选 ${pcDashPair(b,selectedGoal)}</span><span>合计 ${pcDashPair(total,goal)}</span></div>`;
}

function pcDashLaunch(d){
 const items=[...pcMetricGroups.launch.rows[0],['returns','新品退货目标达成率','达标']];
 const rows=items.map(([key,label,verb])=>{
  const read=part=>key==='returns'?part.returns:part.launch[key];
  const {rate}=read(d),target=key==='returns'?d.returnGoal:d.launch.targets[key];
  const rule={salesSuccess:'new.successRate',onTimeLaunch:'new.deliveryRate',costPass:'new.costRate',returns:'new.returnAchievementRate'}[key];
  const result=rate===null?'empty':brcRateResult(rule,rate);
  const help=key==='salesSuccess'?'':nspKpiHelp(label);
  const cell=(part,type,cls='')=>{
   const {passed,total,rate}=read(part);
   const text=rate===null?'—':upPercent(rate);
   const scope=type==='all'?'整体':type;
   const attrs='data-pc-launch-detail="'+key+'" data-pc-launch-type="'+type+'"';
   return `<td class="${cls}" aria-description="${verb} ${passed} / ${total}">${key==='onTimeLaunch'?text:nspDetailNumber(text,scope+label,attrs)}</td>`;
  };
  return `<tr data-pc-metric="${key}" data-result="${result}"><td${help?'':' data-metric-help-disabled'}><span>${label}${help}</span></td>
   ${cell(d.self,'自研')}${cell(d.selected,'自选')}${cell(d,'all','pc-dash-rate')}<td class="pc-dash-goal">${target}%</td></tr>`;
 });
 rows.push(`<tr data-pc-metric="listed" data-result="${pcTargetResult(d.listed,d.listedGoal)}"><td>新品上市数</td>
  <td>${pcDashPair(d.self.listed,d.self.listedGoal)}</td><td>${pcDashPair(d.selected.listed,d.selected.listedGoal)}</td><td class="pc-dash-actual">${d.listed}</td><td class="pc-dash-goal">${pcDashNumber(d.listedGoal)}</td></tr>`);
 const rate=d.saGoal>0?msRatio(d.sa,d.saGoal):null;
 const sa=`<div class="pc-dash-foot pc-dash-sa" data-pc-metric="sa">
  ${d.saGoal==null?'':`<div class="pc-dash-keyline">SA 目标达成率${nspKpiHelp('SA目标达成率')}
   <b class="pc-dash-rate" data-result="${pcTargetResult(rate,100)}">${rate===null?'—':upPercent(rate)}</b><small>目标 100%</small></div>`}
  ${pcDashBreakdown('<span>SA 新品数'+(d.saGoal==null?nspKpiHelp('SA新品数'):'')+'</span>',d.self.sa,d.selected.sa,d.sa,d.saGoal,d.self.saGoal,d.selected.saGoal)}</div>`;
 const split=[d.self,d.selected].some(part=>Number.isFinite(part.listedGoal)||Number.isFinite(part.saGoal));
 return pcDashGroup('launch',pcDashTable(['指标','自研','自选','整体','目标'],rows,'progress')+sa,split?'数量为实际 / 目标':'');
}

function pcDashStructure(d){
 const compare=Object.values(d.structureGoals).some(Number.isFinite);
 const rows=[...kpmGradeOrder,'合计'].map(level=>{
  const total=level==='合计',count=part=>total?nspStructureTotal(part.levels):part.levels[level];
  const goal=part=>total?pcDashSum(kpmGradeOrder.map(k=>part.structureGoals[k])):part.structureGoals[level];
  const a=count(d),b=goal(d);
  const gap=Number.isFinite(b)?a-b:null;
  return `<tr data-result="${pcTargetResult(a,b)}"><td>${total?level:pcDashGrade(level)}</td>
   <td>${pcDashPair(count(d.self),goal(d.self))}</td><td>${pcDashPair(count(d.selected),goal(d.selected))}</td>
   <td class="pc-dash-actual">${a}</td>${compare?`<td class="pc-dash-goal">${pcDashNumber(b)}</td>
   <td class="pc-dash-actual">${gap>0?'+':''}${pcDashNumber(gap)}</td>`:''}</tr>`;
 });
 const hits=[...kpmGradeOrder,'SA'].map(k=>{
  const count=data=>k==='SA'?pcDashSum([data.S,data.A]):data[k];
  return pcDashBreakdown(k==='SA'?'S + A':pcDashGrade(k),count(d.self.hits),count(d.selected.hits),count(d.hits),count(d.hitGoals));
 }).join('');
 const split=[d.self,d.selected].some(part=>Object.values(part.structureGoals).some(Number.isFinite));
 return pcDashGroup('structure',pcDashTable(['等级','自研','自选','合计',...(compare?['目标','差额']:[])],rows,'structure')+
  `<div class="pc-dash-foot pc-dash-hits"><div class="pc-dash-keyline">全部产品等级数量<small>${Object.values(d.hitGoals).some(Number.isFinite)?'实际 / 目标（个）':'实际（个）'}</small></div>${hits}</div>`,split?'实际 / 目标（个）':'单位（个）',periodShortText(d)+'上新产品结构');
}

function pcDashProjects(d,projects){
 const values={...pcProjectTotals(projects),innovationStarted:d.innovation};
 const goals=pcProjectTotals(projects.targets);
 const keys=['self','selected','iteration','innovation'];
 for(const row of [values,goals])row.totalStarted=pcDashSum(keys.map(k=>row[k+'Started']));
 const pair=key=>`<td data-pc-metric="${key}">${pcDashPair(values[key],goals[key])}</td>`;
 const rows=[...keys,'total'].map((key,i)=>{
  const started=key+'Started',launched=key+'Launched';
  return `<tr><td>${['自研','自选','迭代','创新','合计'][i]}</td>
   ${pair(started)}
   ${key==='innovation'?'<td><span class="pc-data-pending">—</span></td>':pair(launched)}</tr>`;
 });
 const foot=`<dl class="pc-dash-foot"><dt>下市 SKU 数</dt><dd data-pc-metric="delisted">${pcDashPair(values.delisted,goals.delisted)}</dd></dl>`;
 const context=Object.values(goals).some(Number.isFinite)?'实际 / 目标　单位（个）':'单位（个）';
 return pcDashGroup('projects',pcDashTable(['类型','立项数','上品数'],rows,'projects')+foot,context);
}
function pcDashboardSections(values){
 const d=values.dashboard;
 const support=['planning','operations','risk','system'].map(key=>{
  const records=key==='system'?{...values.system,timeliness:values.planning.timeliness}:values[key];
  const items=pcMetricGroups[key].rows.flat().map(metric=>pcMetricItem(metric,records,key==='planning'?'reports':key)).join('');
  const legend='<span class="pc-risk-legend"><i class="is-red">红灯</i><i class="is-yellow">黄灯</i></span>';
  const context=key==='risk'?legend:key==='planning'&&Object.values(records.targets||{}).some(Number.isFinite)?'实际 / 目标':'';
  return pcDashGroup(key,`<dl class="${key==='risk'?'pc-project-lights':'pc-dash-list'}">${items}</dl>`,context);
 }).join('');
 return `<div class="pc-kpi-board" data-period-mode="${d.mode}" data-assessment-label="${esc(d.launch.label)}">
  ${pcDashBusiness(d)}${d.department?ptMarketSummary(d):''}<div class="pc-dash-core">${pcDashLaunch(d)}${pcDashStructure(d)}${pcDashProjects(d,values.projects)}</div>
  <div class="pc-dash-support">${support}</div></div>`;
}
