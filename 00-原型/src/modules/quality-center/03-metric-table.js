const qcMetricModels={pqm:qcPqmMetrics,pqe:qcPqeMetrics,sqe:qcSqeMetrics,lab:qcLabMetrics,system:qcSystemMetrics};
const qcMetricSlashText=value=>String(value).replace(/\s*\/\s*/g,' / ');
const qcMetricDivider=' <span class="qc-metric-divider">/</span> ';

function qcMetricSections(groups){
 if(groups.every(group=>!group.section))return [];
 const sections=[];
 for(const group of groups){
  if(group.standalone){
   sections.push(group);
   continue;
  }
  if(sections.at(-1)?.label!==group.section)sections.push({label:group.section,note:group.sectionNote,help:group.sectionHelp,size:0});
  sections.at(-1).size+=group.columns.length;
 }
 return sections;
}

function qcMetricFixedHeaders(rows,showChain){
 return `<th scope="col" rowspan="${rows}" class="qc-fixed-person">人员</th>`+
  (showChain?`<th scope="col" rowspan="${rows}" class="qc-fixed-chain">链群</th>`:'');
}

function qcRuleHelpButton(name,rule,emphasis='',heading='计算规则'){
 const link=Array.isArray(rule.href)?` data-rule-links="${esc(JSON.stringify(rule.href))}"`:rule.href?` data-rule-href="${esc(rule.href)}"`:'';
 return ` <button type="button" class="metric-help" aria-label="${esc(name)}" data-preserve-terms data-metric-rule-title="${esc(heading)}" data-qc-rule="${rule.items?esc(JSON.stringify(rule.items)):''}" data-metric-emphasis="${esc(rule.emphasis??emphasis)}" data-metric-rule="${esc(rule.summary??rule)}"${link}></button>`;
}
function qcMetricHeaders(groups,range,showChain,{showSections=true,columnsOnly=false}={}){
 const ruleButton=(group,label)=>{
  if(group.detail==='first'||group.detail==='returns'||group.goalKey==='topReturn')return nspKpiHelp(group.label);
  if(group.projectRiskKey)return ppHelp(label,qcProjectRiskHelp(group.projectRiskKey,range));
  return qcRuleHelpButton('查看'+label+'指标口径',group.help,group.label);
 };
 const singleHeading=group=>group.columns.length===1&&group.columns[0]===group.label;
 const columnHeaders=group=>group.columns.map((label,index)=>{
  const hasDefaultHelp=group.columns.length>1&&Boolean(metricDefinition(label));
  const heading=group.columnHeading||label;
  return `<th scope="col"${index===0?' class="qc-group-start"':''}>${esc(qcMetricSlashText(heading))}${hasDefaultHelp?ruleButton(group,label):''}</th>`;
 });
 if(columnsOnly)return `<tr>${qcMetricFixedHeaders(1,showChain)}${groups.flatMap(columnHeaders).join('')}</tr>`;
 const sectionRows=groups.every(singleHeading)?2:3;
 const sections=(showSections?qcMetricSections(groups):[]).map(section=>{
  const {label,note,size,help}=section;
  if(section.standalone&&section.columns.length>1){
   return `<th scope="colgroup" colspan="${section.columns.length}" rowspan="${sectionRows-1}" class="qc-metric-merged-group"${section.hideGroupHelp?' data-metric-help-disabled':''}>${esc(qcMetricSlashText(label))}${section.hideGroupHelp?'':ruleButton(section,label)}</th>`;
  }
  if(section.standalone)return `<th scope="col" rowspan="${sectionRows}">${esc(qcMetricSlashText(label))}${ruleButton(section,label)}</th>`;
  return `<th scope="colgroup" colspan="${size}"><span class="qc-metric-section-label">${esc(qcMetricSlashText(label))}${help?ruleButton(section,label):''}${note?` <small class="qc-metric-section-note">${esc(qcMetricSlashText(note))}</small>`:''}</span></th>`;
 }).join('');
 const singleSpan=sectionRows===2?'scope="col"':'scope="col" rowspan="2"';
 const labels=groups.filter(group=>!sections||!group.standalone).map(group=>`<th ${singleHeading(group)?singleSpan:`scope="colgroup" colspan="${group.columns.length}"`}${group.hideGroupHelp?' data-metric-help-disabled':''}>${esc(qcMetricSlashText(group.label))}${group.hideGroupHelp?'':ruleButton(group,group.label)}</th>`).join('');
 const columns=groups.filter(group=>!singleHeading(group)).flatMap(columnHeaders).join('');
 const firstRow=sections?`<tr class="qc-metric-sections">${qcMetricFixedHeaders(sectionRows,showChain)}${sections}</tr><tr>${labels}</tr>`:`<tr>${qcMetricFixedHeaders(columns?2:1,showChain)}${labels}</tr>`;
 return columns?firstRow+`<tr>${columns}</tr>`:firstRow;
}

function qcMetricColumnTotal(values){
 const first=values[0];
 if(values.length===1)return first;
 const sum=read=>values.reduce((total,value)=>total+read(value),0);
 if(first?.denominator!==undefined){
  const total=qcMetricRatio(sum(v=>v.numerator),sum(v=>v.denominator));
  if(first.byGrade)total.byGrade=Object.fromEntries(Object.keys(first.byGrade).map(grade=>
   [grade,qcMetricColumnTotal(values.map(v=>v.byGrade[grade]))]));
  if(first.byType)total.byType=Object.fromEntries(Object.keys(first.byType).map(type=>
   [type,qcMetricColumnTotal(values.map(v=>v.byType[type]))]));
  return total;
 }
 if(first?.completed!==undefined)return {total:sum(v=>v.total),completed:sum(v=>v.completed)};
 if(first?.lights)return {lights:[sum(v=>v.lights[0]),sum(v=>v.lights[1])]};
 if(first?.action==='ledger'||first?.amount!==undefined){
  const result=first.action==='ledger'?{...first,count:sum(v=>v.count)}:{amount:sum(v=>v.amount)};
  for(const key of ['gradeCounts','byKind']){
   if(first[key])result[key]=Object.fromEntries(Object.keys(first[key]).map(k=>[k,sum(v=>v[key][k])]));
  }
  return result;
 }
 if(values.every(Number.isFinite))return sum(v=>v);
 // 只有个人百分比或缺失计数时，无法还原岗位汇总。
 return '—';
}

function qcTargetTone(value,targetPercent,targetOp){
 if(!(value?.denominator>0)||!Number.isFinite(value.numerator))return 'muted';
 // 用原始分子分母判断达标，避免显示值四舍五入后误判。
 return goalMissed(value.numerator*100,value.denominator*targetPercent,targetOp)?'red':'green';
}
function qcTargetPercent(value,targetPercent,attribute='',targetOp){
 const tone=qcTargetTone(value,targetPercent,targetOp);
 return `<span class="${tone}" ${attribute}>${tone==='muted'?'—':qcMetricPercent(value)}</span>`;
}

function qcMetricValue(value,person,{compactUnits=false,wanAmount=false,targetPercent,targetOp}={}){
 if(targetPercent!=null&&value?.denominator!==undefined)return qcTargetPercent(value,targetPercent,'',targetOp);
 const unit=label=>compactUnits?` <span class="qc-metric-summary-unit">${label}</span>`:` ${label}`;
 if(value?.denominator!==undefined)return qcMetricPercent(value);
 if(value?.amount!==undefined){
  // 卡片按万元展示，人员对比表仍精确到分。
  if(!wanAmount)return `${fmt(value.amount,2)}${unit('元')}`;
  const wan=Math.abs(value.amount)<50?0:value.amount/10000;
  return `${fmt(wan,2)}w<span class="qc-metric-summary-unit">元</span>`;
 }
 if(value?.unit&&Number.isFinite(value.count))return `${esc(fmt(value.count))}${unit(esc(value.unit))}`;
 if(value?.lights){
  const [red,yellow]=value.lights;
  return `<span class="red">${esc(fmt(red))}</span>${qcMetricDivider}<span class="orange">${esc(fmt(yellow))}</span>`;
 }
 if(value?.action==='ledger'){
  const scope=person.chain?`${person.name} · ${person.chain}`:person.name;
  return `<button type="button" class="link" data-qc-ledger-cycle="${esc(value.cycle)}" data-qc-ledger-person="${esc(person.name)}" data-qc-ledger-chain="${esc(person.chain||'')}" aria-label="查看${esc(scope)}的${esc(value.cycle)}整改立项数跳转说明"><span><span data-drill-value>${esc(value.count)}</span>${unit('个')}</span></button>`;
 }
 if(value?.completed!==undefined)return [value.total,value.completed].map(esc).join(qcMetricDivider);
 if(typeof value==='string'&&/^-?\d[\d,.]*(?:\s*\/\s*-?\d[\d,.]*)+$/.test(value))return value.split(/\s*\/\s*/).map(esc).join(qcMetricDivider);
 return esc(value);
}

function qcMetricSummaryCards(groups,columns,totals,label){
 let index=0;
 const sourceGroups=groups||[{columns,summaryLayout:'cardsByColumn'}];
 const items=sourceGroups.flatMap(group=>group.summaryLayout==='cardsByColumn'
  ?group.columns.map(column=>({label:column,columns:[column],summaryTone:group.summaryTone}))
  :[group]);
 const cards=items.map(group=>{
  const metric=group.columns.length===1?totals[index]:null;
  const kind=metric?.denominator!==undefined?'rate':metric?.amount!==undefined?'money':'count';
  const values=group.columns.map(column=>{
   const heading=group.columnHeading||column;
   const showLabel=group.columns.length>1||heading!==group.label;
   const value=totals[index++];
   return `<div>${showLabel?`<span class="qc-metric-summary-label">${esc(qcMetricSlashText(heading))}</span>`:''}<div class="qc-metric-summary-value" data-qc-summary-value>${qcMetricValue(value,{name:'汇总'},{compactUnits:true,targetPercent:group.targetPercent,targetOp:group.targetOp})}</div></div>`;
  }).join('');
  const layoutClass={fillGroup:' qc-metric-summary-filled',inlineGroup:' qc-metric-summary-inline'}[group.summaryLayout]
   ||(group.columns.length>1?' qc-metric-summary-filled':'');
  const heading=qcMetricSlashText(group.label);
  const wideTitle=heading.replace(/[^\x00-\x7f]/g,'00').length>=25?' qc-metric-summary-wide-title':'';
  const tone=group.summaryTone?` data-qc-summary-tone="${esc(group.summaryTone)}"`:'';
  return `<article class="qc-metric-summary-card${layoutClass}${wideTitle}" data-qc-summary-kind="${kind}"${tone}><h4>${esc(heading)}</h4><div class="qc-metric-summary-values">${values}</div></article>`;
 }).join('');
 return `<div class="qc-metric-summary" style="--qc-summary-columns:${Math.min(8,items.length)}" role="group" aria-label="${esc(label)}汇总">${cards}</div>`;
}

function qcTaskSummaryChart(groups,totals,label){
 const [totalLabel,completedLabel]=groups[0].columns[0].split(/\s*\/\s*/);
 const rateLabels=groups[0].columns.slice(1);
 const stageWidth=rateLabels.length>1?140:95;
 let index=0;
 const stages=groups.map(group=>{
  const progress=totals[index++];
  const rates=rateLabels.map(name=>({name,value:qcMetricPercent(totals[index++])}));
  return {label:group.label,progress,rates};
 });
 const step=Math.max(1,Math.ceil(Math.max(...stages.map(({progress})=>Math.max(progress.total,progress.completed)))/3));
 const height=value=>value/(step*3)*100;
 const column=value=>`<div class="qc-development-bar" style="height:${height(value)}%" aria-hidden="true"><span>${esc(fmt(value))}</span></div>`;
 const axis=[3,2,1,0].map(tick=>`<span>${tick*step}</span>`).join('');
 const bars=stages.map(({label,progress,rates})=>`<li>
  <div class="qc-development-bars">
   <div class="qc-development-bar-pair" role="group" data-qc-summary-value aria-label="${esc(`${totalLabel} ${progress.total}，${completedLabel} ${progress.completed}`)}">${column(progress.total)}<span hidden> / </span>${column(progress.completed)}</div>
  </div>
  <div class="qc-development-caption"><strong>${esc(label)}</strong><div class="qc-task-chart-rates">
   ${rates.map(({name,value})=>`<span class="qc-task-chart-rate">
    <span class="qc-task-chart-rate-label" aria-hidden="true">${esc(name==='按时完成率'?'按时':name==='合格率'?'合格':name)}</span>
    <span data-qc-summary-value aria-label="${esc(name+' '+value)}">${value}</span>
   </span>`).join('')}
  </div></div>
 </li>`).join('');
 return `<div class="qc-metric-summary qc-development-summary" role="group" aria-label="${esc(label)}汇总">
  <div class="qc-development-legend"><span>${esc(totalLabel)}</span><span>${esc(completedLabel)}</span>${rateLabels.map(name=>`<span>${esc(name)}</span>`).join('')}</div>
  <div class="qc-development-scroll" tabindex="0" role="region" aria-label="${esc(['各组任务数',...rateLabels].join('、'))}">
   <div class="qc-development-chart" style="--qc-chart-min-width:${stages.length*stageWidth+30}px"><div class="qc-development-axis" aria-hidden="true">${axis}</div><ul>${bars}</ul></div>
  </div>
 </div>`;
}

function qcRosterByChain(roster){
 const byChain=new Map();
 for(const [labels,members] of roster)for(const chain of labels){
  if(!byChain.has(chain))byChain.set(chain,new Set());
  for(const member of members)byChain.get(chain).add(member);
 }
 return Array.from(byChain,([chain,members])=>[chain,[...members]]);
}

function qcMetricRows(roster,valuesFor,chainColumns){
 return qcRosterByChain(roster).map(([chain,members])=>[chain,members.map(member=>{
  const person={...member,chain};
  const values=valuesFor(person).slice();
  for(const [index,rates] of chainColumns)values.splice(index,0,rates.get(chain)??qcMetricRatio(0,0));
  return {person,values};
 })]);
}

function qcMetricTotals(rows,columns,summaryValues,chainColumns){
 const values=rows.flatMap(([,members])=>members.map(member=>member.values));
 if(!values.length)return summaryValues??null;
 return summaryValues??columns.map((_,index)=>qcMetricColumnTotal(chainColumns.has(index)
  ?[...chainColumns.get(index).values()]:values.map(row=>row[index])));
}

function qcMetricGrid(roster,headers,columns,valuesFor,groups,summaryValues,showChain,chainColumns=new Map(),label='岗位指标明细',rows=qcMetricRows(roster,valuesFor,chainColumns)){
 const count=columns.length;
 const hasRules=Boolean(groups);
 const targets=groups?.flatMap(group=>group.columns.map(()=>({targetPercent:group.targetPercent,targetOp:group.targetOp})));
 const metricWidths=(groups||[{columns}]).flatMap(group=>group.columns.map(column=>{
  const heading=qcMetricSlashText(group.columnHeading||column);
  const hasHelp=group.columns.length>1?metricDefinition(column):!group.hideGroupHelp&&(group.help||group.projectRiskKey);
  // 为单行表头预留文字、两侧内边距和问号的位置。
  const textWidth=[...heading].reduce((width,char)=>width+(/[\x00-\x7f]/.test(char)?7:14),0);
  return Math.max(76,textWidth+22+(hasHelp?22:0));
 }));
 const metricsMinWidth=metricWidths.reduce((width,columnWidth)=>width+columnWidth,0);
 const metricCols=metricWidths.map(width=>`<col class="qc-metric-column" style="--qc-column-min-width:${width}px">`).join('');
 const bodies=rows.filter(([,members])=>members.length).map(([chain,members])=>{
  const scope=showChain?` data-qc-metric-chain="${esc(chain)}"`:'';
  const span=` rowspan="${members.length}"`;
  const chainCell=showChain?`<th scope="rowgroup" class="qc-fixed-chain"${span}>${esc(chain)}</th>`:'';
  return `<tbody${scope}>${members.map(({person,values:cells},i)=>{
   const values=cells.map((value,index)=>chainColumns.has(index)
    ?(i===0?`<td${span} title="已闭环重复缺陷数 / 重复缺陷总数：${value.numerator} / ${value.denominator}">${qcMetricPercent(value)}</td>`:'')
    :`<td${value?.completed!==undefined?' class="qc-metric-progress"':''}>${qcMetricValue(value,person,targets?.[index])}</td>`).join('');
   return `<tr><th scope="row" class="qc-fixed-person">${esc(person.name)}</th>${i===0?chainCell:''}${values}</tr>`;
  }).join('')}</tbody>`;
 }).join('');
 const totals=qcMetricTotals(rows,columns,summaryValues,chainColumns);
 const summary=totals?(groups?.[0]?.summaryLayout==='taskChart'?qcTaskSummaryChart(groups,totals,label):qcMetricSummaryCards(groups,columns,totals,label)):'';
 const empty=`<tbody><tr><td colspan="${count+(showChain?2:1)}" class="empty">当前范围内暂无人员</td></tr></tbody>`;
 const fixedPrefix=showChain?'--qc-person-width --qc-chain-width':'--qc-person-width';
 return `${summary}<div class="pc-data-scroll qc-metrics-scroll" tabindex="0" role="region" aria-label="${esc(label)}" aria-description="指标数值为样例" data-preserve-terms ${hasRules?'':'data-metric-help-disabled'}><table class="pc-data-table qc-metrics-table${hasRules?' qc-record-metrics':''}" data-column-fixed-prefix="${fixedPrefix}" style="--qc-metric-count:${count};--qc-metrics-min-width:${metricsMinWidth}px"><colgroup><col class="qc-person-width">${showChain?'<col class="qc-chain-width">':''}${metricCols}</colgroup><thead>${headers}</thead>${bodies||(hasRules?empty:'')}</table></div>`;
}

function qcMetricTableGroups(groups){
 const tables=[];
 for(const group of groups){
  const section=group.standalone?null:group.section;
  if(section&&tables.at(-1)?.label===section){
   tables.at(-1).groups.push(group);
  }else{
   tables.push({label:section||group.label,section,groups:[group]});
  }
 }
 return tables;
}

function qcMetricBoard(role,range,chain=''){
 const model=qcMetricModels[role],showChain=model.showChain!==false;
 const allowed=qcMetricRoster(role,{byRecord:Boolean(model.roster||(chain&&model.chainSections))});
 // 记录有类目的岗位，按业务记录分链，不按人员默认链群排除跨链记录。
 const people=[...new Set(allowed.flatMap(([,members])=>members))];
 const records=model.records?.(range);
 const totals=model.summary?.(people,range,chain);
 const personValues=new Map();
 let valueStart=0,columnStart=0;
 const blocks=qcMetricTableGroups(qcApplyRoleTargets(model.groups,role,range)).map(({label,section,groups})=>{
  const [first]=groups;
  const columns=groups.flatMap(group=>group.columns);
  const chainColumns=new Map(groups.filter(group=>group.chainRates)
   .map(group=>[columns.indexOf(group.label),group.chainRates(range,records)]));
  let roster=model.roster?.(people,records,label,chainColumns)??(showChain?allowed:[[[null],people]]);
  // 实验室按测试记录归属链群。先取得各分区名单，再筛选人员和链群共用的指标。
  if(chain){
   roster=roster.filter(([labels])=>labels.includes(chain)).map(([,members])=>[[chain],members]);
   for(const [i,rates] of chainColumns)chainColumns.set(i,new Map([[chain,rates.get(chain)??qcMetricRatio(0,0)]]));
  }
  // 链群指标由表格按链群插入，不占用个人指标数组的位置。
  const valueEnd=valueStart+(first.summaryOnly?0:columns.length-chainColumns.size);
  const valuesFor=person=>{
   const key=JSON.stringify([person.name,person.chain]);
   if(!personValues.has(key))personValues.set(key,model.values(person,range,records));
   return personValues.get(key).slice(valueStart,valueEnd);
  };
  const rows=first.summaryOnly?[]:qcMetricRows(roster,valuesFor,chainColumns);
  const summary=qcMetricTotals(rows,columns,totals?.slice(columnStart,columnStart+columns.length),chainColumns);
  valueStart=valueEnd;
  columnStart+=columns.length;
  return {label,section,groups,columns,rows,chainColumns,summary};
 });
 // 取完原始列区间后再筛分区，避免隐藏前面的分区导致汇总列错位。
 const visible=chain&&model.chainSections?blocks.filter(block=>model.chainSections.includes(block.label)):blocks;
 return {allowed,showChain,blocks:visible};
}

function qcMetricTable({showChain,blocks},range){
 const tables=blocks.map(({label,section,groups,columns,rows,chainColumns,summary})=>{
  const [first]=groups;
  const grid=first.summaryOnly?qcMetricSummaryCards(groups,columns,summary,label):
   qcMetricGrid(null,qcMetricHeaders(groups,range,showChain,{showSections:false,columnsOnly:!section||first.columnsOnly}),
    columns,null,groups,summary,showChain,chainColumns,label,rows);
  const rule=section?first.sectionHelp:first.help;
  const help=rule?qcRuleHelpButton('查看'+label+'指标口径',rule,label):'';
  const note=first.sectionNote?`<small class="qc-metric-section-note">${esc(first.sectionNote)}</small>`:'';
  const widthClass=first.halfWidth?' qc-metric-block-half':'';
  return `<div class="qc-metric-block${widthClass}" data-preserve-terms><header class="qc-metric-block-title"><h3>${esc(qcMetricSlashText(label))}${help}</h3>${note}</header>${grid}</div>`;
 });
 return `<div class="qc-metric-stack">${tables.join('')}</div>`;
}
