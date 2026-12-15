function pcMetricValue(key,value,format){
 if(Array.isArray(value)){
  const slash=' <span class="ms-value-divider">/</span> ';
  if(pcProjectRiskMetrics.some(([riskKey])=>key===riskKey)){
   return value.map((number,index)=>`<span class="pc-metric-light ${index===0?'is-red':'is-yellow'}">${esc(fmt(number))}</span>`).join(slash);
  }
  return value.map(number=>esc(fmt(number))).join(slash);
 }
 if(!Number.isFinite(value))return '<span class="pc-data-pending">—</span>';
 if(format==='percent')return esc(msPercent(value));
 const unit=format?` <small class="pc-metric-unit">${esc(format)}</small>`:'';
 return esc(fmt(value))+unit;
}

function pcMetricItem([key,name,,format],data,group){
 const value=data[key];
 let content=pcMetricValue(key,value,format);
 if(key==='archive'&&Number.isFinite(value)){
  content=`<button type="button" class="pc-archive-rate" data-pc-archive-review aria-haspopup="dialog" aria-label="查看未关联产品档案的项目，完成率 ${content}">${content}</button>`;
 }
 if(data.targets&&Object.hasOwn(data.targets,key)){
  const target=data.targets[key];
  const tone=Number.isFinite(value)&&Number.isFinite(target)?(value<target?'is-below':value>target?'is-above':''):'';
  const unit=format?'<small>'+esc(format)+'</small>':'';
  content=`<span class="pc-planning-comparison"><span>实际 <b class="${tone}">${pcMetricValue(key,value)}</b></span><span>目标 <b>${pcMetricValue(key,target)}</b></span>${unit}</span>`;
 }
 const meter=group==='system'&&Number.isFinite(value)
  ?`<span class="pc-metric-track" aria-hidden="true"><i style="width:${Math.max(0,Math.min(100,value))}%"></i></span>`:'';
 return `<div data-pc-metric="${esc(key)}"><dt>${esc(name)}</dt><dd>${content}</dd>${meter}</div>`;
}

function pcMetricGroupBody(group,rows,data){
 const items=row=>row.map(metric=>pcMetricItem(metric,data,group)).join('');
 if(group!=='projects')return rows.map(row=>`<dl class="pc-metric-grid">${items(row)}</dl>`).join('');
 // 共用行列标题，保留每个 dt 的完整指标名，方便读屏。
 const headings=pcProjectTypes.map(([,type])=>`<span>${esc(type)}</span>`).join('');
 return `<div class="pc-project-matrix-head" aria-hidden="true"><span></span>${headings}</div>
  ${['立项数','上品数'].map((label,index)=>`<dl class="pc-project-matrix-row" data-label="${label}">${items(rows[index])}</dl>`).join('')}
  <dl class="pc-project-lights">${items(rows[2])}</dl>`;
}

function pcMetricIcon(group){
 const paths={
  department:'M3 21h18M6 21V3h12v18M9 7h1m4 0h1M9 11h1m4 0h1M10 21v-5h4v5',
  projects:'M3 7h18v13H3zM8 7V4h8v3M3 11l9 3 9-3M12 12v4',
  planning:'M3 3v18h18M7 16v-5m5 5V6m5 10V3',
  system:'M3 20V4h7l2 3h9v13zM3 10h18',
  operations:'M3 4h18v16H3zM3 9h18M8 9v11'
 };
 return `<svg class="pc-metric-icon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[group]}"/></svg>`;
}
function pcMetricSections(values){
 const sections=Object.entries(pcMetricGroups).map(([group,{label,rows}])=>{
  const data=values[group];
  if(!data)return '';
  const rule=pcMetricGroupRules[group];
  const help=rule?qcRuleHelpButton('查看'+label+'指标口径',rule):'';
  return `<section class="pc-metric-group" data-pc-metric-group="${group}" aria-label="${esc(label)}">
   <h4>${pcMetricIcon(group)}${esc(label)}${help}</h4>${pcMetricGroupBody(group,rows,data)}
  </section>`;
 }).join('');
 return `<div class="pc-department-groups">${sections}</div>`;
}

function pcDepartmentCard(values){
 return `<article class="pc-department-summary" aria-label="部门汇总">
  <h3>${pcMetricIcon('department')}部门汇总</h3>
  ${pcMetricSections(values)}
 </article>`;
}

function pcMetricCard({displayName,chains},values,index){
 return `<article id="pc-metric-person-${index}" class="pc-metric-card" tabindex="-1" aria-label="${esc(displayName)}" data-pc-member-index="${index}" data-pc-metric-person="${esc(displayName)}">
  <header class="pc-metric-card-head">${totalPeopleRatingAvatar(displayName)}<div><h3>${esc(displayName)}</h3><div class="pc-metric-chains">${chains.map(chain=>`<span>${esc(chain)}</span>`).join('')}</div></div></header>
  ${pcMetricSections(values)}
 </article>`;
}

function pcMetricCardGrid(people,render){
 return `<div class="pc-metric-cards" role="region" aria-label="员工指标">${people.map(render).join('')||'<div class="empty">暂无匹配记录</div>'}</div>`;
}
