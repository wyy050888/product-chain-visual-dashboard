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
 const meter=group==='system'&&Number.isFinite(value)
  ?`<span class="pc-metric-track" aria-hidden="true"><i style="width:${Math.max(0,Math.min(100,value))}%"></i></span>`:'';
 return `<div data-pc-metric="${esc(key)}"><dt>${esc(name)}</dt><dd>${pcMetricValue(key,value,format)}</dd>${meter}</div>`;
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

function pcMetricSections(values){
 return Object.entries(pcMetricGroups).map(([group,{label,rows}])=>{
  const data=values[group];
  if(!data)return '';
  const rule=pcMetricGroupRules[group];
  const help=rule?qcRuleHelpButton('查看'+label+'指标口径',rule):'';
  return `<section class="pc-metric-group" data-pc-metric-group="${group}" aria-label="${esc(label)}">
   <h4>${esc(label)}${help}</h4>${pcMetricGroupBody(group,rows,data)}
  </section>`;
 }).join('');
}

function pcMetricCard({displayName,chains},values,index){
 return `<article id="pc-metric-person-${index}" class="pc-metric-card" tabindex="-1" aria-label="${esc(displayName)}" data-pc-metric-person="${esc(displayName)}">
  <header class="pc-metric-card-head">${totalPeopleRatingAvatar(displayName)}<div><h3>${esc(displayName)}</h3><div class="pc-metric-chains">${chains.map(chain=>`<span>${esc(chain)}</span>`).join('')}</div></div></header>
  ${pcMetricSections(values)}
 </article>`;
}

function pcMetricCardGrid(people,render){
 return `<div class="pc-metric-cards" role="region" aria-label="员工指标">${people.map(render).join('')||'<div class="empty">暂无匹配记录</div>'}</div>`;
}
