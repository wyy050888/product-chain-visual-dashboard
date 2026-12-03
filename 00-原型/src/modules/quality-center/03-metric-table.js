const qcMetricModels={pqm:qcPqmMetrics,pqe:qcPqeMetrics,sqe:qcSqeMetrics,lab:qcLabMetrics,system:qcSystemMetrics};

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
 const link=rule.href?` data-rule-href="${esc(rule.href)}"`:'';
 return ` <button type="button" class="metric-help" aria-label="${esc(name)}" data-preserve-terms data-metric-rule-title="${esc(heading)}" data-qc-rule="${rule.items?esc(JSON.stringify(rule.items)):''}" data-metric-emphasis="${esc(rule.emphasis??emphasis)}" data-metric-rule="${esc(rule.summary??rule)}"${link}></button>`;
}
function qcMetricHeaders(groups,range,showChain){
 const riskHelp=pcProjectRiskHelp(...range);
 const ruleButton=(group,label)=>{
  if(group.projectRiskKey)return ppHelp(label,riskHelp[group.projectRiskKey]);
  return qcRuleHelpButton('查看'+label+'指标口径',group.help,group.label);
 };
 const singleHeading=group=>group.columns.length===1&&group.columns[0]===group.label;
 const sectionRows=groups.every(singleHeading)?2:3;
 const sections=qcMetricSections(groups).map(section=>{
  const {label,note,size,help}=section;
  if(section.standalone)return `<th scope="col" rowspan="${sectionRows}">${esc(label)}${ruleButton(section,label)}</th>`;
  return `<th scope="colgroup" colspan="${size}"><span class="qc-metric-section-label">${esc(label)}${help?ruleButton(section,label):''}${note?` <small class="qc-metric-section-note">${esc(note)}</small>`:''}</span></th>`;
 }).join('');
 const singleSpan=sections&&sectionRows===2?'scope="col"':'scope="col" rowspan="2"';
 const labels=groups.filter(group=>!sections||!group.standalone).map(group=>`<th ${singleHeading(group)?singleSpan:`scope="colgroup" colspan="${group.columns.length}"`}${group.hideGroupHelp?' data-metric-help-disabled':''}>${esc(group.label)}${group.hideGroupHelp?'':ruleButton(group,group.label)}</th>`).join('');
 const columns=groups.filter(group=>!singleHeading(group)).flatMap(group=>group.columns.map((label,index)=>{
  // 通用指标也沿用所在分组的计算口径。
  const hasDefaultHelp=Boolean(metricDefinition(label));
  return `<th scope="col"${index===0?' class="qc-group-start"':''}>${esc(label)}${hasDefaultHelp?ruleButton(group,label):''}</th>`;
 })).join('');
 const firstRow=sections?`<tr class="qc-metric-sections">${qcMetricFixedHeaders(sectionRows,showChain)}${sections}</tr><tr>${labels}</tr>`:`<tr>${qcMetricFixedHeaders(2,showChain)}${labels}</tr>`;
 return columns?firstRow+`<tr>${columns}</tr>`:firstRow;
}

function qcMetricColumnTotal(values){
 const first=values[0];
 if(values.length===1)return first;
 const sum=read=>values.reduce((total,value)=>total+read(value),0);
 if(first?.denominator!==undefined)return qcMetricRatio(sum(v=>v.numerator),sum(v=>v.denominator));
 if(first?.completed!==undefined)return {total:sum(v=>v.total),completed:sum(v=>v.completed)};
 if(first?.lights)return {lights:[sum(v=>v.lights[0]),sum(v=>v.lights[1])]};
 if(first?.action==='ledger')return {action:'ledger',count:sum(v=>v.count)};
 if(first?.minutes)return {minutes:values.flatMap(v=>v.minutes)};
 if(first?.amount!==undefined)return {amount:sum(v=>v.amount)};
 if(values.every(Number.isFinite))return sum(v=>v);
 // 只有个人百分比或缺失计数时，无法还原岗位汇总。
 return '—';
}

function qcMetricValueCell(value,person){
 if(value?.denominator!==undefined)return `<td>${qcMetricPercent(value)}</td>`;
 if(value?.amount!==undefined)return `<td>${esc(fmt(value.amount))} 元</td>`;
 if(value?.minutes)return value.minutes.length?`<td><button type="button" class="link" data-qc-minutes-person="${esc(person.name)}" data-qc-minutes-chain="${esc(person.chain||'')}" aria-controls="qc-pqe-supplier-tasks" aria-label="查看${person.name==='汇总'?'全部人员':esc(person.name)}的供应商复盘待办">${value.minutes.length}</button></td>`:'<td>0</td>';
 if(value?.lights){
  const [red,yellow]=value.lights;
  return `<td><span class="red">${esc(fmt(red))}</span> ${pcProjectSlash} <span class="orange">${esc(fmt(yellow))}</span></td>`;
 }
 if(value?.action==='ledger')return `<td><button type="button" class="link" data-qc-ledger-person="${esc(person.name)}" data-qc-ledger-chain="${esc(person.chain||'')}" aria-label="查看${esc(person.name)}${person.chain?' · '+esc(person.chain):''}的新品整改立项数跳转说明">${esc(value.count)} 个</button></td>`;
 if(value?.completed!==undefined)return `<td class="qc-metric-progress">${esc(value.total)} / ${esc(value.completed)}</td>`;
 return `<td>${esc(value)}</td>`;
}

function qcRosterByChain(roster){
 const byChain=new Map();
 for(const [labels,members] of roster)for(const chain of labels){
  if(!byChain.has(chain))byChain.set(chain,new Set());
  for(const member of members)byChain.get(chain).add(member);
 }
 return Array.from(byChain,([chain,members])=>[[chain],[...members]]);
}

function qcMetricGrid(roster,headers,columns,valuesFor,groups,summaryValues,showChain,chainColumns=new Map()){
 const count=columns.length;
 const hasRules=Boolean(groups);
 const wideColumns=groups?groups.flatMap(({label,columns})=>columns.map(column=>
  column===qcMetricProgressColumns[0]||(columns.length===1&&label.length>6))):[];
 const wideCount=wideColumns.filter(Boolean).length;
 const metricCols=columns.map((_,index)=>wideColumns[index]?'<col class="qc-wide-metric">':'<col>').join('');
 const rows=[];
 const merged=chainColumns.size>0;
 const batches=merged?qcRosterByChain(roster):roster;
 const bodies=batches.filter(([,members])=>members.length).map(([chains,members])=>`<tbody>${members.flatMap((member,i)=>chains.map(chain=>{
  const person={...member,chain};
  const span=merged?` rowspan="${members.length}"`:'';
  const chainCell=showChain&&(!merged||i===0)?`<td class="qc-fixed-chain"${span}>${esc(chain)}</td>`:'';
  const cells=valuesFor(person);
  for(const [index,rates] of chainColumns)cells.splice(index,0,rates.get(chain)??qcMetricRatio(0,0));
  rows.push(cells);
  const values=cells.map((value,index)=>chainColumns.has(index)
   ?(i===0?`<td${span} title="已闭环重复缺陷数 / 重复缺陷总数：${value.numerator} / ${value.denominator}">${qcMetricPercent(value)}</td>`:'')
   :qcMetricValueCell(value,person)).join('');
  return `<tr><th scope="row" class="qc-fixed-person">${esc(person.name)}</th>${chainCell}${values}</tr>`;
 })).join('')}</tbody>`).join('');
 const totals=summaryValues||columns.map((_,index)=>qcMetricColumnTotal(chainColumns.has(index)?[...chainColumns.get(index).values()]:rows.map(row=>row[index])));
 const total=rows.length?`<tbody class="pc-data-total"><tr><th scope="row" class="qc-fixed-person">汇总</th>${showChain?'<td class="qc-fixed-chain">全部</td>':''}${totals.map(value=>qcMetricValueCell(value,{name:'汇总'})).join('')}</tr></tbody>`:'';
 const empty=`<tbody><tr><td colspan="${count+(showChain?2:1)}" class="empty">当前范围内暂无人员</td></tr></tbody>`;
 return `<div class="pc-data-scroll qc-metrics-scroll" tabindex="0" role="region" aria-label="岗位指标明细" aria-description="指标数值为样例" data-preserve-terms ${hasRules?'':'data-metric-help-disabled'}><table class="pc-data-table qc-metrics-table${hasRules?' qc-record-metrics':''}" style="--qc-metric-count:${count};--qc-wide-count:${wideCount}"><colgroup><col class="qc-person-width">${showChain?'<col class="qc-chain-width">':''}${metricCols}</colgroup><thead>${headers}</thead>${total}${bodies||(hasRules?empty:'')}</table></div>`;
}

function qcMetricTable(role,range){
 const model=qcMetricModels[role],showChain=model.showChain!==false;
 const allowed=qcMetricRoster(role);
 // 人员型指标沿用现有岗位可见范围，每人仅产生一行。
 const people=[...new Set(allowed.flatMap(([,members])=>members))];
 const roster=showChain?allowed:[[[null],people]];
 const columns=model.groups.flatMap(group=>group.columns);
 const totals=model.summary?.(people,range);
 const chainColumns=new Map();
 for(const group of model.groups)if(group.chainRates)chainColumns.set(columns.indexOf(group.label),group.chainRates(range));
 return qcMetricGrid(roster,qcMetricHeaders(model.groups,range,showChain),columns,person=>model.values(person,range),model.groups,totals,showChain,chainColumns);
}
