// 每份风险记录只计一次；岗位看板直接汇总链群内的风险。
function ppDepartmentRiskRecords(project,department){
 return project.ledger.filter(r=>r.status!=='已闭环'&&ppRiskLights.includes(r.light)&&ppMatchesRiskDepartment(r,department));
}
function ppDepartmentRiskGroups(rows,dimension,department){
 const keys=dimension==='type'?ppChartProjectTypes():ppProjectChains();
 return keys.map(key=>{
  const records=rows.filter(p=>p[dimension]===key).flatMap(p=>ppDepartmentRiskRecords(p,department));
  return {key,red:records.filter(r=>r.light==='红灯').length,yellow:records.filter(r=>r.light==='黄灯').length};
 });
}
function ppDepartmentRiskActive(dimension,key,department,lights){
 const selected=ppState[dimension],departments=department&&department!=='全部'?[department]:[];
 return selected.length===1&&selected[0]===key&&ppState.department.length===departments.length&&departments.every(value=>ppState.department.includes(value))
  &&ppState.riskLight.length===lights.length&&lights.every(value=>ppState.riskLight.includes(value));
}
function ppApplyDepartmentRisk(button){
 const {type,value,ppRiskLight}=button.dataset,lights=ppRiskLight?[ppRiskLight]:['红灯','黄灯'];
 // 名称、柱段和数字共用切换：再次点击同一组合，取消该组合联动的筛选。
 const department=ppUsesChainOnly()?null:ppState.riskDepartment;
 const cancel=ppDepartmentRiskActive(type,value,department,lights);
 ppState[type]=cancel?[]:[value];ppState.department=cancel||!department||department==='全部'?[]:[department];
 ppState.riskLight=cancel?[]:lights;ppState.link=null;ppState.stage=[];ppState.page=1;renderProjects();
}
function ppDepartmentRiskRow(group,dimension,department,max){
 const attributes=light=>`data-pp-link="departmentRisk" data-type="${dimension}" data-value="${esc(group.key)}" data-pp-risk-light="${light}" aria-pressed="${ppDepartmentRiskActive(dimension,group.key,department,light?[light]:['红灯','黄灯'])}"`;
 const name=dimension==='type'?ppTypeLabel(group.key):group.key;
 const label=light=>esc([department,name,light+'风险'].filter(Boolean).join(' · '));
 const selected=['红灯','黄灯',''].some(light=>ppDepartmentRiskActive(dimension,group.key,department,light?[light]:['红灯','黄灯']));
 const count=(light,tone,value)=>`<button type="button" class="${tone}${value?' pp-count-action':''}" ${attributes(light)} aria-label="${label(light)} ${value}条" ${value?'':'disabled'}>${value}</button>`;
 return `<div class="pp-link pp-dept-risk-row ${selected?'selected':''}"><button type="button" class="pp-bar-label" ${attributes('')} aria-label="${label('红黄灯')}">${esc(name)}</button>
 <span class="pp-bar-line"><span class="pp-track">${[['红灯','red',group.red],['黄灯','yellow',group.yellow]].map(([light,tone,count])=>`<button type="button" class="pp-risk-segment pp-${tone}" ${attributes(light)} style="width:${count/max*100}%" title="${label(light)} ${count}条" aria-label="${label(light)} ${count}条" ${count?'':'disabled'}></button>`).join('')}</span>
 <span class="pp-risk-counts">${count('红灯','red',group.red)}${ppRiskCountSeparator}${count('黄灯','orange',group.yellow)}</span></span></div>`;
}
// 按与右图相同的风险记录计数；全部只计一条，多部门共责分别计入对应部门。
function ppDepartmentRiskOptions(rows){
 return '<div class="pp-dept-options" role="group" aria-label="责任部门">'+['全部',...ppDepartments].map(name=>{
  const count=rows.reduce((sum,project)=>sum+ppDepartmentRiskRecords(project,name).length,0);
  return '<button type="button" data-pp-risk-department="'+name+'" aria-pressed="'+(ppState.riskDepartment===name)+'" aria-label="'+name+'，'+count+'条风险" title="未闭环红黄灯风险 '+count+'条"><span>'+name+'</span><b class="pp-dept-count" data-pp-dept-count="'+count+'">'+count+'</b></button>';
 }).join('')+'</div>';
}
const ppDepartmentRiskTitle='未关闭风险数';
function ppDepartmentRiskChart(rows){
 const department=ppUsesChainOnly()?null:ppState.riskDepartment;
 const dimension=ppState.distribution,groups=ppDepartmentRiskGroups(rows,dimension,department),max=Math.max(1,...groups.map(g=>g.red+g.yellow));
 return `<article class="pp-card pp-departments"><div class="pp-card-head"><h3 data-pp-department-title>${ppDepartmentRiskTitle}</h3>${department?ppDepartmentRiskOptions(rows):''}</div>
 ${ppChartDimensionTabs('data-pp-dept-dimension')}
 <div class="pp-chart-body">${ppChartColumns(dimension,true)}<div class="pp-bars">${groups.map(group=>ppDepartmentRiskRow(group,dimension,department,max)).join('')}</div></div></article>`;
}
document.addEventListener('click',e=>{
 const button=e.target.closest('#projects.pp-main [data-pp-risk-department]');if(!button)return;
 if(ppState.riskDepartment===button.dataset.ppRiskDepartment)return;
 const chart=button.closest('.pp-departments'),scrollLeft=chart.querySelector('.pp-dept-options').scrollLeft;
 ppState.riskDepartment=button.dataset.ppRiskDepartment;
 // 部门只切换右图，保留左图、明细筛选、分页及滚动位置。
 chart.outerHTML=withPeriod('projects',()=>ppDepartmentRiskChart(ppScope(ppBoardRows())));
 const selected=document.querySelector('#pp-overview [data-pp-risk-department="'+ppState.riskDepartment+'"]');
 selected.closest('.pp-dept-options').scrollLeft=scrollLeft;selected.focus({preventScroll:true});
});
