function ppHelp(label,text,{titled=false}={}){
 return `<span class="metric-help" role="button" tabindex="0" aria-label="${esc(label)}说明" data-metric-rule="${esc(text)}"${titled?` data-metric-rule-title="${esc(label)}"`:''}></span>`;
}
function ppLightValues(value){return value==='红黄灯'?['红灯','黄灯']:[value]}
function ppLightActive(value){
 // 手动勾选红、黄灯与合计覆盖同一批项目。
 if(value==='红黄灯')return ['红灯','黄灯'].every(light=>ppState.light.includes(light))&&!ppState.light.includes('绿灯');
 const values=ppLightValues(value);return ppState.light.length===values.length&&values.every(light=>ppState.light.includes(light));
}
function ppLink(kind,value,label,body='',type=''){
 const active=kind==='light'?ppLightActive(value):['type','category'].includes(kind)?ppState[kind].includes(value):ppState.link?.kind===kind&&ppState.link.value===value&&(!type||ppState.link.type===type);
 return `<button type="button" class="pp-link ${active?'selected':''}" data-pp-link="${kind}" data-value="${esc(value)}" data-type="${esc(type)}" aria-pressed="${active}">${label}${body}</button>`;
}
// 列头与各行共用数量列规格；灯色说明直接对应下方数字。
const ppRiskCountSeparator='<span class="pp-risk-count-separator" aria-hidden="true"> / </span>';
function ppChartColumns(dimension,department=false){
 const lights=department?[['red','红灯','红灯风险数'],['orange','黄灯','黄灯风险数']]:[['red','红灯','红灯项目数'],['orange','黄灯','黄灯项目数'],['green','绿灯','绿灯项目数']];
 return `<div class="pp-chart-columns" role="group" aria-label="${department?ppDepartmentRiskTitle:'进行中项目分布'}列头"><span>${dimension==='type'?'项目类型':'链群'}</span><span class="pp-chart-columns-line"><span class="pp-chart-column-bar" aria-hidden="true"></span><span class="${department?'pp-risk-counts':'pp-distribution-counts'} pp-chart-count-head">${lights.map(([tone,label,title])=>`<b class="${tone}" title="${title}">${label}</b>`).join(department?ppRiskCountSeparator:'')}</span></span></div>`;
}
function ppChartTabs(attribute,options,selected,label=''){
 return `<div class="pp-tabs"${label?' role="group" aria-label="'+esc(label)+'"':''}>${options.map(([key,text])=>`<button type="button" ${attribute}="${esc(key)}" aria-pressed="${selected===key}" class="${selected===key?'active':''}">${esc(text)}</button>`).join('')}</div>`;
}
function ppChartDimensionTabs(attribute,extra=''){
 if(ppUsesChainOnly())return '';
 return `<div class="pp-card-tools">${ppChartTabs(attribute,[['type','项目类型'],['category','链群']],ppState.distribution)}${extra}</div>`;
}
function ppBlockerDepartmentChart(projects){
 const title='红黄灯项目数（按卡点部门）';
 const help=ppHelp(title,'按卡点任务的负责部门统计红灯、黄灯项目数。切换「项目类型」或「链群」，可查看所选部门的卡点分布。');
 const dimension=ppState.distribution,byType=dimension==='type';
 const counts=ppBlockerDepartmentCounts(projects,dimension);
 const ranked=[...counts.keys()].sort((a,b)=>counts.get(b).total-counts.get(a).total||a.localeCompare(b,'zh-CN'));
 const departments=[...ppDepartments,...ranked.filter(name=>!ppDepartments.includes(name))];
 const selected=departments.includes(ppState.blockerDepartment)?ppState.blockerDepartment:'产品中心';
 const groups=counts.get(selected)?.groups;
 const options=departments.map(name=>{
  const total=counts.get(name)?.total??0;
  return `<button type="button" data-pp-blocker-department="${esc(name)}" aria-pressed="${selected===name}" aria-label="${esc(name)}，${total}个卡点项目"><span>${esc(name)}</span><b class="pp-dept-count">${total}</b></button>`;
 }).join('');
 const rows=(byType?ppChartProjectTypes():ppProjectChains()).map(group=>{
  const counts=groups?.get(group);
  return `<tr><th scope="row">${esc(byType?ppTypeLabel(group):group)}</th><td class="red">${counts?.['红灯']??0}</td><td class="orange">${counts?.['黄灯']??0}</td></tr>`;
 }).join('');
 return `<article class="pp-card pp-blocker-departments">
  <div class="pp-card-head">
   <div class="pp-blocker-heading"><h3>${title}</h3>${help}</div>
   <div class="pp-dept-options" role="group" aria-label="切换任务负责部门">${options}</div>
  </div>
  ${ppChartDimensionTabs('data-pp-blocker-dimension')}
  <div class="tablewrap pp-blocker-table-wrap"><table aria-label="${esc(selected||'')}卡点项目数">
   <thead><tr><th scope="col">${byType?'项目类型':'链群'}</th><th scope="col" class="red">红灯</th><th scope="col" class="orange">黄灯</th></tr></thead>
   <tbody>${rows}</tbody>
  </table></div>
 </article>`;
}
function ppChartProjectTypes(){return Object.keys(ppStages)}
function ppDistributionRowParts(label,segments,counts,summary,clickable){
 return [`<span class="pp-bar-label">${esc(label)}</span>`,`<span class="pp-bar-line"><span class="pp-track">${segments}</span><span class="pp-distribution-counts${clickable?' pp-count-action':''}" aria-label="${esc(summary)}">${counts}</span></span>`];
}
function ppOverview(rows,allRows){
 const ongoing=rows.filter(p=>p.projectState==='进行中'),dimension=ppState.distribution;
 const keys=dimension==='type'?ppChartProjectTypes():ppProjectChains();
 const groups=keys.map(key=>({key,...ppCounts(ongoing.filter(p=>p[dimension]===key))}));
 const share=(group,count)=>count/Math.max(1,group.red+group.yellow+group.green)*100;
 const groupMarkup=group=>{
  const parts=[['red','red','红灯'],['yellow','orange','黄灯'],['green','green','绿灯']];
  const segments=parts.map(([key,,label])=>`<i class="pp-${key}" style="width:${share(group,group[key])}%" title="${label} ${group[key]} 个"></i>`).join('');
  const counts=parts.map(([key,color,label])=>`<b class="${color}" title="${label}">${group[key]}</b>`).join('');
  const summary=parts.map(([key,,label])=>`${label} ${group[key]}`).join('，');
  return ppLink(dimension,group.key,...ppDistributionRowParts(dimension==='type'?ppTypeLabel(group.key):group.key,segments,counts,summary,group.total));
 };
 return ` <article class="pp-card pp-distribution"><div class="pp-card-head"><h3>进行中项目分布</h3></div>
 ${ppChartDimensionTabs('data-pp-distribution')}
 <div class="pp-chart-body">${ppChartColumns(dimension)}<div class="pp-bars">${groups.map(groupMarkup).join('')}</div></div></article>
 ${ppUsesChainOnly()?'':ppBlockerDepartmentChart(ongoing)}${ppDepartmentRiskChart(rows)}${ppRiskEventsTable(allRows)}`;
}
