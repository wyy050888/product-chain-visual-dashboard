const pcMetricDivider='<span class="ms-value-divider">/</span>';
function pcMetricValue(key,value,format){
 if(Array.isArray(value)){
  const slash=' '+pcMetricDivider+' ';
  if(pcProjectRiskMetrics.some(([riskKey])=>key===riskKey)){
   return value.map((number,index)=>`<span class="pc-metric-light ${number===0?'neutral':index===0?'is-red':'is-yellow'}">${esc(fmt(number))}</span>`).join(slash);
  }
  return value.map(number=>esc(fmt(number))).join(slash);
 }
 if(!Number.isFinite(value))return '<span class="pc-data-pending">—</span>';
 if(format==='percent')return esc(msPercent(value));
 const unit=format?` <small class="pc-metric-unit">${esc(format)}</small>`:'';
 return esc(fmt(value))+unit;
}

const pcRiskShortLabels={lights:'项目数',newLights:'新增风险',closedLights:'闭环风险'};
function pcMetricItem([key,name,,format],data,group){
 const value=data[key];
 let content=pcMetricValue(key,value,format);
 if(key==='archive'&&Number.isFinite(value)){
  content=`<button type="button" class="pc-archive-rate" data-pc-archive-review aria-haspopup="dialog" aria-label="查看未关联产品档案的项目，完成率 ${content}"><span data-drill-value>${content}</span></button>`;
 }
 if(Number.isFinite(data.targets?.[key])){
  const target=data.targets[key];
  const unit=format&&group!=='planning'?'<small>'+esc(format)+'</small>':'';
  const paired=group==='reports';
  content=`<span class="pc-planning-comparison" data-result="${pcTargetResult(value,target)}" aria-label="实际 ${value??'—'}，目标 ${target??'未配置'}"><span><b>${pcMetricValue(key,value)}</b>${paired&&Number.isFinite(value)?unit:''}</span><span><b>${pcMetricValue(key,target)}</b>${paired?unit:''}</span>${paired?'':unit}</span>`;
 }
 // 企划台账仅提供总实际，分项目标独立展示，避免用总实际判定自研、自选达成。
 const parts=data.typeTargets?.filter(({values})=>Number.isFinite(values[key]));
 if(parts?.length){
  const goals=parts.map(({type,values})=>`<span>${type}目标 ${fmt(values[key])}份</span>`).join('');
  content+=`<span class="pc-planning-type-goals">${goals}</span>`;
 }
 const label=group==='risk'?pcRiskShortLabels[key]:esc(name);
 return `<div data-pc-metric="${esc(key)}"><dt>${label}</dt><dd>${content}</dd></div>`;
}

function pcLaunchStrip(metrics,data,compact){
 return '<dl class="pc-launch-strip" data-metric-help-disabled>'+metrics.map(([key,name,verb])=>{
  const {rate,passed,total}=data[key],target=data.targets[key];
  const rule={salesSuccess:'new.successRate',onTimeLaunch:'new.deliveryRate',costPass:'new.costRate'}[key];
  const targetText='目标 '+target+'%';
  const status=brcRateResult(rule,rate);
  // 按卡片显示精度计算，避免浮点尾差或出现 -0%。
  const gap=status==='below'?Number((Number(fmt(rate,1))-target).toFixed(2)):0;
  const badge=status==='below'?`<em class="pc-launch-gap">${gap?'差额 '+(gap>0?'+':'')+gap+'%':'未达标'}</em>`:'';
  const detail=total?verb+' '+passed+' / '+total:'暂无考核对象';
  return `<div data-pc-metric="${key}" data-result="${status}" title="${detail}">
   <dt>${compact?'':esc(data.label)+' '}${name}</dt><dd><strong>${rate===null?'—':msPercent(rate)}</strong><span>${targetText}</span>${badge}</dd>
   <div class="pc-launch-track" aria-hidden="true"><i style="width:${rate??0}%"></i><b style="left:${target}%"></b></div>
   <small>${detail}</small>
  </div>`;
 }).join('')+'</dl>';
}
function pcMetricGroupBody(group,rows,data){
 const items=row=>row.map(metric=>pcMetricItem(metric,data,group)).join('');
 if(group==='planning')return `<div class="pc-plan-matrix" data-metric-help-disabled>
  <div aria-hidden="true"><span>实际</span>${data.targets?'<span>目标</span>':''}</div>
  <dl>${items(rows[0])}</dl></div><dl class="pc-metric-grid">${items(rows[1])}</dl>`;
 if(group==='risk')return `<dl class="pc-project-lights">${items(rows[0])}</dl>`;
 if(group!=='projects')return rows.map(row=>`<dl class="pc-metric-grid">${items(row)}</dl>`).join('');
 // 共用行列标题，保留每个 dt 的完整指标名，方便读屏。
 const wideTotal=[data.targets.totalStarted,data.targets.totalLaunched].some(value=>value>=1000);
 return `<div class="pc-life-body${wideTotal?' has-wide-total':''}"><div><div class="pc-project-matrix-head" aria-hidden="true"><span></span><span>自研</span><span>自选</span><span>合计</span></div>
  ${['立项数','上品数'].map((label,index)=>`<dl class="pc-project-matrix-row" data-label="${label}">${items(rows[index])}</dl>`).join('')}
  </div><dl class="pc-life-extras">${items(rows[2])}</dl></div>`;
}

function pcMetricIcon(group){
 const paths={
  structure:'m12 3 10 5-10 5L2 8l10-5M2 12l10 5 10-5M2 16l10 5 10-5',
  department:'M3 21h18M6 21V3h12v18M9 7h1m4 0h1M9 11h1m4 0h1M10 21v-5h4v5',
  launch:'M4 16l6-6 4 4 7-9m-6 0h6v6M3 20h18',
  projects:'M5 7a8.5 8.5 0 0 1 15 3M5 3v4h4M19 17a8.5 8.5 0 0 1-15-3m15 7v-4h-4M9 10l3-2 3 2v4l-3 2-3-2z',
  risk:'M12 2l9 4v6q-1 6-9 10-8-4-9-10V6zM12 7v5m0 4v.1',
  planning:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6M7 12V9m3 3V6m3 6v-2',
  system:'M3 20V4h7l2 3h9v13zM3 10h18',
  operations:'M3 4h15v11H9l-5 4v-4H3zM7 8h7m-7 3h4m10-3v10h-2v3l-5-3h-3'
 };
 return `<svg class="pc-metric-icon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[group]}"/></svg>`;
}
function pcMetricSections(values,rules=pcMetricGroupRules,{compactLaunch=!!values.projects}={}){
 const sections=Object.entries(pcMetricGroups).map(([group,{label,rows}])=>{
  const raw=values[group];
  if(!raw)return '';
  const data=group==='projects'?{...pcProjectTotals(raw),targets:pcProjectTotals(raw.targets)}:
   group==='system'?{...raw,timeliness:values.planning.timeliness}:raw;
  // 产品、研发把周期放在标题中，品质沿用逐项周期。
  const compact=group==='launch'&&compactLaunch;
  const title=compact?data.label+' '+label:label;
  const body=group==='launch'?pcLaunchStrip(rows[0],data,compact):pcMetricGroupBody(group,rows,data);
  const definition=rules[group];
  const rule=typeof definition==='function'?definition(data):definition;
  const help=rule?qcRuleHelpButton('查看'+label+'指标口径',rule):'';
  const context=group==='projects'?(pcPeopleState.mode==='week'?'本周实际 / 本月目标':'实际 / 目标'):group==='planning'?'单位（份）':'';
  const legend=group==='risk'?'<span class="pc-risk-legend"><i class="is-red">红灯</i><i class="is-yellow">黄灯</i></span>':'';
  return `<section class="pc-metric-group" data-pc-metric-group="${group}" aria-label="${esc(label)}">
   <div class="pc-group-title"><h4>${pcMetricIcon(group)}${esc(title)}${help}</h4>${context?'<span>'+context+'</span>':legend}</div>${body}
  </section>`;
 }).join('');
 return `<div class="pc-department-groups">${sections}</div>`;
}

function pcDepartmentCard(values,chain){
 const name=chain===null?'':esc(chains[chain]);
 const title=name?'链群汇总':'部门汇总';
 return `<article class="pc-department-summary" aria-label="${name}${title}">
  <h3>${pcMetricIcon('department')}${name?`<span class="pc-summary-chain">${name}</span>`:''}${title}</h3>
  ${pcDashboardSections(values,'department')}
 </article>`;
}

function pcMetricScoreBadge(scores,name){
 const score=scores.get(name);
 const grade=Number.isFinite(score)?pcProductRatingBands.find(band=>score>=band.min):null;
 return `<span class="pc-metric-score" data-score-tone="${grade?.tone??'neutral'}">${grade?fmt(score,1)+'分':'—'}</span>`;
}

function pcMetricCard({name,displayName,chains},values,index,scores){
 return `<article id="pc-metric-person-${index}" class="pc-metric-card" tabindex="-1" aria-label="${esc(displayName)}" data-pc-member-index="${index}" data-pc-metric-person="${esc(displayName)}">
  <header class="pc-metric-card-head">${totalPeopleRatingAvatar(displayName)}<div><h3>${esc(displayName)}</h3>${pcMetricScoreBadge(scores,name)}<div class="pc-metric-chains">${chains.map(chain=>`<span>${esc(chain)}</span>`).join('')}</div></div></header>
  ${pcDashboardSections(values,'person-'+index)}
 </article>`;
}

function pcMetricCardGrid(people,render){
 return `<div class="pc-metric-cards" role="region" aria-label="员工指标">${people.map(render).join('')||'<div class="empty">暂无匹配记录</div>'}</div>`;
}
