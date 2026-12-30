function qcRoleMetricHelp(group,label,range){
 if(group.detail==='returns')return nspKpiHelp(group.label);
 if(group.projectRiskKey)return ppHelp(label,qcProjectRiskHelp(group.projectRiskKey,range));
 if(group.help&&!group.hideGroupHelp)return qcRuleHelpButton('查看'+label+'指标口径',group.help,group.label);
 return '';
}

// 图标与业务分区对应，汇总和个人明细共用。
function qcSectionIcon(label){
 const paths={
  整机:'M3 4h18v13H3zM12 17v3m-5 0h10',
  零部件:'M10 3h4l.6 2.5 2 .9L19 5l2 3.5-1.9 1.7.2 2.2 2 1.8-2 3.5-2.5-.8-2 1-.8 2.6h-4l-.7-2.6-2-1-2.5.8-2-3.5 2-1.8.2-2.2L3 8.5 5 5l2.4 1.4 2-.9zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  研发创新:'M9 18h6m-5 3h4M9 15c0-2-4-3-4-7a7 7 0 1 1 14 0c0 4-4 5-4 7M10 9l2 2 3-3',
  结构人效:'M3 20v-8m6 8v-5m6 5V10m6 10V7M3 6l6 4 6-6 5-2',
  新品开发:'M4 7 12 3l8 4-8 4zM4 12l8 4 8-4M4 17l8 4 8-4',
  新品测试:'M9 3h6M10 3v6L4 19q-.5 2 2 2h12q2.5 0 2-2L14 9V3M8 13h8M11 17h.1',
  竞品测试:'M4 19h16M6 15V8h4v7M14 15V4h4v11',
  店铺拍单测试:'M4 8h16l1 13H3L4 8zM8 10V7a4 4 0 0 1 8 0v3M9 15l2 2 4-4',
  市场问题机分析:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zM15 15l6 6M10 7v3m0 3h.01',
  项目管理:'M3 7h18v13H3zM8 7V4h8v3M3 11l9 2 9-2m-9 1v3',
  整改总投入:'M19 8V4H6a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h15V8H6a2 2 0 0 1-2-2M21 12h-5a2 2 0 0 0 0 4h5',
  整改总盈亏:'M3 20h18M5 16v-3m6 3v-5m6 5V9M3 9l5-4 5 2 7-5m-5 0h5v5',
  专利管理:'M12 3a6 6 0 1 0 0 12 6 6 0 1 0 0-12M9 9l2 2 4-4M8 14l-1 7 5-3 5 3-1-7',
  交付文件:'M3 20V4h7l2 3h9v13zM3 10h18',
  管理文件:'M5 3h10l4 4v14H5zM14 3v6h5M9 13h6m-6 4h4',
  企标文件:'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14',
  内审稽查:'M8 5H5v16h14V5h-3M9 3h6v4H9zM8 13l3 3 5-6',
  品质培训:'M2 8l10-5 10 5-10 5zM6 10v6q6 5 12 0v-6M21 9v7'
 };
 const icon={交付管理:'新品开发',测试管理:'新品测试',专利管理与风险防控:'管理文件',交付成果:'交付文件',专利排查报告:'交付文件',测试交付:'交付文件'}[label]??label;
 const path=paths[icon]||'M12 3l8 3v6q0 6-8 9-8-3-8-9V6zM8 12l3 3 5-6';
 return `<svg class="pc-metric-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`;
}

function qcAuditItems(groups,values,summary,brief=false){
 const attribute=brief?'':summary?'data-qc-overview-value':'data-qc-person-value';
 let index=0;
 const [redLine,final,...reviewers]=groups.map(({label,columns,targetPercent,targetOp})=>{
  const counts=columns.map(()=>values[index++]);
  const rate=targetPercent!=null?counts.pop():null;
  return {label,counts,rate,targetPercent,targetOp};
 });
 const card=({label,rate,targetPercent,targetOp},passed,base)=>`<div class="qc-audit-stats">
  <div class="qc-audit-heading"><span>${esc(label)}通过率</span>${qcTargetPercent(rate,targetPercent,attribute,targetOp)}</div>
  <div class="qc-audit-basis"><span>${passed} <b>${rate.numerator}</b> / ${base} <b>${rate.denominator}</b></span><small>目标 ${targetPercent}%</small></div>
 </div>`;
 if(brief)return `<div class="qc-dept-audit"><h5>${groups[0].auditSupplier.label}</h5>
  ${card(redLine,'通过','提需')}${card({...final,label:'终审'},'最终通过','红线符合')}</div>`;
 // 两方审核各自独立计数，最终结果只用于上方终审通过率。
 const rows=[redLine,...reviewers].map(({label,counts})=>`<tr><th scope="row">${esc(label)}</th>
  ${counts.map(count=>`<td ${attribute}>${esc(count)}</td>`).join('')}</tr>`);
 return `<div class="qc-audit-list">${card(redLine,'通过','提需')}${card(final,'最终通过','红线符合')}</div>
  <div class="qc-stage-scroll"><table class="qc-audit-table" aria-label="${esc(groups[0].section)}审核数量">
   <thead><tr><th scope="col">审核环节</th>${qcSqeAuditCounts.map(title=>`<th scope="col">${title}</th>`).join('')}</tr></thead>
   <tbody>${rows.join('')}</tbody>
  </table></div>`;
}

function qcGradeRateTable(label,value,attribute,goal){
 const row=(name,rate,grade='')=>`<tr><th scope="row"><span data-grade="${esc(grade)}">${esc(name)}</span></th>
  <td>${fmt(rate.denominator)}</td><td>${fmt(rate.numerator)}</td><td ${grade?'':attribute}>${grade?qcMetricPercent(rate):qcTargetPercent(rate,goal)}</td></tr>`;
 return `<table class="qc-grade-rates" aria-label="${esc(label)}">
  <thead><tr><th scope="col">等级</th><th scope="col">老品数</th><th scope="col">达标数</th><th scope="col">达成率</th></tr></thead>
  <tbody>${row('整体',value)}${Object.entries(value.byGrade).map(([grade,rate])=>row(grade+'级',rate,grade)).join('')}</tbody></table>`;
}

function qcRoleMetricItems(block,values,person,range,{summary=false}={}){
 if(block.groups[0].summaryLayout==='audit')return qcAuditItems(block.groups,values,summary);
 const split=block.groups[0].detail==='first'?2:block.groups[0].goalKey==='topReturn'?1:0;
 const groups=split?block.groups.slice(0,split):block.groups;
 let index=0;
 const items=groups.flatMap(group=>group.columns.map(column=>{
  const value=values[index++];
  const heading=group.columnHeading||column;
  const label=qcMetricSlashText(group.cardLabel?.(heading)??heading);
  const help=group.detail==='returns'||(summary&&block.section)?qcRoleMetricHelp(group,label,range):'';
  const attribute=summary?'data-qc-overview-value':'data-qc-person-value';
  if(value?.byGrade)return `<div class="qc-grade-metric"><dt><span>${esc(label)}</span>${help}<small>目标 ${group.targetPercent}%</small></dt><dd>${qcGradeRateTable(label,value,attribute,group.targetPercent)}</dd></div>`;
  const [totalLabel,doneLabel]=group.countLabels??(group.detail==='closure'?['应闭环数','已闭环数']:['产品数','成功数']);
  const counts=(group.targetPercent!=null||group.countLabels)&&value?.denominator!=null?
   `<dd class="qc-product-counts"><span>${totalLabel} <b>${fmt(value.denominator)}</b></span><span>${doneLabel} <b>${fmt(value.numerator)}</b></span></dd>`:'';
  const display=()=>value==null?'—':qcMetricValue(value,person,{compactUnits:true,wanAmount:true});
  const result=group.targetPercent==null?`<dd ${attribute}>${group.renderValue?group.renderValue(display(),person):display()}</dd>`:
   `<dd class="qc-metric-result">${qcQualityRateButton(group,value,person,attribute)}<small>目标 ${group.targetPercent}%</small></dd>`;
  const kind=counts?'quality-rate':value?.denominator!=null?'rate':value?.amount!=null?'money':'count';
  const types=value?.byType?`<dd class="qc-quality-types">${Object.entries(value.byType).map(([name,rate])=>
   `<span>${name} <b class="${qcTargetTone(rate,group.targetPercent,group.targetOp)}">${qcMetricPercent(rate)}</b></span>`).join('')}</dd>`:'';
  return `<div data-qc-kind="${kind}"><dt><span>${esc(label)}</span>${help}</dt>${result}${counts}${types}</div>`;
 })).join('');
 const metrics=`<dl class="qc-card-metrics">${items}</dl>`;
 if(!split)return metrics;
 const table=qcPqmCorrectionTable(block.groups.slice(index),values.slice(index),person,range,summary);
 return split===1?`<div class="qc-pqe-quality">${metrics}${table}</div>`:metrics+table;
}

function qcRoleStageTable(block,values,{summary=false}){
 const labels=block.groups.map(group=>group.label);
 const [counts,...rates]=block.groups[0].columns;
 const stageData=labels.map((_,index)=>values.slice(index*(rates.length+1),(index+1)*(rates.length+1)));
 const rateText=rate=>rate?.denominator===undefined?'—':qcMetricPercent(rate);
 const header=label=>`<th scope="col">${esc(label)}</th>`;
 const attribute=summary?' data-qc-overview-value':'';
 const valueCell=value=>`<td${attribute}>${esc(value??'—')}</td>`;
 const rateCell=(rate,index)=>{
  const text=rateText(rate);
  const bar=rate?.denominator>0?`<i aria-hidden="true" style="--rate:${text}"></i>`:'';
  return `<td${attribute}><span class="qc-stage-rate${index?' qc-stage-pass':''}">${bar}${text}</span></td>`;
 };
 const rows=stageData.map(([progress,...values],index)=>
  `<tr><th scope="row">${esc(labels[index])}</th>${valueCell(progress?.total)}${valueCell(progress?.completed)}${values.map(rateCell).join('')}</tr>`);
 return `<div class="qc-stage-scroll" tabindex="0" role="region" aria-label="${esc(block.label)}${summary?'环节汇总':'个人明细'}"><table class="qc-stage-table">
  <thead><tr>${['环节',...counts.split(/\s*\/\s*/),...rates].map(header).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

function qcRoleCardSection(block,values,person,range,{summary=false}={}){
 const first=block.groups[0],matrix=first.summaryLayout==='taskChart'||!!first.stageTable;
 const rule=first.sectionHelp??(!block.section?first.help:null);
 const help=summary&&rule?qcRuleHelpButton('查看'+block.label+'指标口径',rule,block.label):'';
 const note=block.headerMetric?.(person,summary)??(first.sectionNote?`<small>${esc(first.sectionNote)}</small>`:'');
 const body=matrix?(first.stageTable??qcRoleStageTable)(block,values,{summary}):qcRoleMetricItems(block,values,person,range,{summary});
 return `<section class="qc-card-section${matrix?' qc-card-stages':''}${first.projectRiskKey||first.riskGroup?' qc-card-risks':''}" data-qc-card-section="${esc(block.label)}">
  <header><h4>${qcSectionIcon(block.label)}${esc(qcMetricSlashText(block.label))}${help}</h4>${note}</header>${body}</section>`;
}

// 岗位只汇总授权链群，不沿用产品经理的个人归属。
function qcRoleLaunchSummary(role,[start,end],chain,state,compactLaunch=false){
 const period=pcPeoplePeriod(state.mode,state.date);
 const scope=row=>qcPqmVisibleChain({group:role,chain},pfCategory(row));
 const launch=pcLaunchOutcomes(period,{start,end},scope)();
 const items=pcMetricGroupRules.launch.items.filter(([name])=>name!=='人员归属');
 return pcMetricSections({launch},{launch:{summary:'按当前岗位可见链群统计，月视图显示截至当月的季度表现。',items}},{compactLaunch});
}

function qcRoleOverview(role,blocks,range,roleName,chain='',intro=''){
 if(['pqm','pqe'].includes(role)){
  const body=qcFocusRole(role,blocks,range,chain,intro);
  if(body)return `<article id="qc-role-${role}-summary" class="qc-role-overview pc-department-summary" data-chain="${esc(chain)}" tabindex="-1" data-preserve-terms>
   <h3>${pcMetricIcon('department')}<span class="qc-summary-role">${esc(roleName)}</span>岗位汇总</h3>${body}</article>`;
  if(role==='pqm')intro='';
 }
 const layout=['pqm','lab'].includes(role)||blocks.some(block=>block.groups[0].stageTable)?'qc-card-groups':'qc-overview-grid';
 const sections=blocks.filter(block=>block.summary).map(block=>
  qcRoleCardSection(block,block.summary,{name:'汇总',chain},range,{summary:true}));
 if(chain&&!sections.length)return '';
 return `<article id="qc-role-${role}-summary" class="qc-role-overview pc-department-summary" data-chain="${esc(chain)}" tabindex="-1" data-preserve-terms>
  <h3>${pcMetricIcon('department')}<span class="qc-summary-role">${esc(roleName)}</span>岗位汇总</h3>
  ${intro}
  <div class="${layout}">${sections.join('')||'<div class="empty">当前范围内暂无指标数据</div>'}</div>
  ${role==='sqe'&&!chain&&sections.length?qcSqeEliminationSummary(range):''}</article>`;
}

// 同一人在不同链群可能只有部分测试分区。按分区合并可见记录，比例先汇总分子和分母。
function qcPersonAllChains(name,blocks){
 const person={name,chain:''};
 return blocks.flatMap(block=>{
  const rows=block.rows.flatMap(([,members])=>members.filter(row=>row.person.name===name));
  if(!rows.length)return [];
  // 每人每链群在本分区只有一行，重复缺陷按所属链群的闭环数和缺陷数合并。
  const values=block.columns.map((_,i)=>qcMetricColumnTotal(rows.map(row=>row.values[i])));
  return [{block,person,values}];
 });
}

function qcRolePeopleCards(role,blocks,range,personIntro,panelIntro){
 const people=new Map();
 for(const block of blocks)for(const [chain,members] of block.rows)for(const row of members){
  const {name}=row.person;
  if(name==='—')continue;
  if(!people.has(name))people.set(name,{title:row.person.cardTitle,byChain:new Map()});
  const {byChain}=people.get(name);
  if(!byChain.has(chain))byChain.set(chain,[]);
  byChain.get(chain).push({block,...row});
 }
 const cards=[...people].map(([name,{title,byChain}],index)=>{
  const id=`qc-role-${role}-person-${index}`;
  const panels=[...byChain];
  if(panels.length>1)panels.unshift(['全部',qcPersonAllChains(name,blocks)]);
  const tabs=panels.map(([chain],i)=>!chain?'':panels.length===1?`<span>${esc(chain)}</span>`:
   `<button type="button" data-qc-card-chain="${i}" aria-pressed="${i===0}" aria-controls="${id}-chain-${i}">${esc(chain)}</button>`).join('');
  const groups=panels.map(([chain,sections],i)=>`<div class="qc-card-groups qc-person-groups" data-period-mode="${qcPeopleState.mode}" id="${id}-chain-${i}" data-qc-card-chain-panel="${i}"${i?' hidden':''}>
   ${panelIntro?.(chain==='全部'?[...byChain.keys()]:[chain])??''}
   ${sections.map(({block,person,values})=>qcRoleCardSection(block,values,person,range)).join('')}</div>`).join('');
  return `<article class="qc-role-person pc-metric-card" id="${id}" tabindex="-1" data-qc-role-person="${esc(name)}" data-preserve-terms>
   <header class="pc-metric-card-head">${totalPeopleRatingAvatar(name)}<div><h3>${esc(name)}</h3><div class="qc-person-chains pc-metric-chains">${title?`<span>${esc(title)}</span>`:''}${tabs}</div></div></header>${personIntro?.(name)??''}${groups}</article>`;
 });
 return `<div class="qc-role-people">${cards.length?cards.join(''):'<div class="empty">当前范围内暂无人员指标</div>'}</div>`;
}

function qcMeasureRoleAnchors(section){
 const navigation=section.querySelector('.qc-role-anchors nav');
 if(!navigation?.firstElementChild||navigation.closest('[hidden]'))return;
 const dock=navigation.closest('.pc-personnel-header').getBoundingClientRect();
 if(dock.bottom<=0||dock.top>=innerHeight)return;
 const pin=Math.min(dock.bottom+48,innerHeight);
 let active=navigation.firstElementChild,rowTop;
 for(let link=active.nextElementSibling;link;link=link.nextElementSibling){
  const top=document.getElementById(link.hash.slice(1)).getBoundingClientRect().top;
  if(top>pin)break;
  // 同排默认定位第一人，手动选择后保留当前人员。
  if(top!==rowTop||link.getAttribute('aria-current')==='location')active=link;
  rowTop=top;
 }
 if(active.getAttribute('aria-current')!=='location')return ()=>pcSetMetricLocation(active);
}
