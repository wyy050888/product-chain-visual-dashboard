// 规则提示共用卡片结构；业务阈值仍由各模块读取，不在组件内定义。
function metricRuleNode(parent,tag,text='',className=''){
 const node=document.createElement(tag);node.textContent=text;
 if(className)node.className=className;parent.append(node);return node;
}
function metricRuleCard(host,title,badge=''){
 host.classList.add('metric-rule-card');
 const heading=metricRuleNode(host,'header','','metric-rule-heading');
 metricRuleNode(heading,'h4',title);
 if(badge)metricRuleNode(heading,'span',badge,'metric-rule-badge');
 return metricRuleNode(host,'div','','metric-rule-body');
}
// 公式名只在行首识别，右侧筛选条件和文档链接保留原样。
function metricRenderFormulaLines(host,text,emphasis,href){
 let named=false;
 text.split('\n').forEach((line,index)=>{
  if(index)host.append('\n');
  const name=line.match(/^([\p{L}\d /]*[率数额量])(?=\s*[=＝])/u)?.[1];
  if(name){
   named=true;
   metricRuleNode(host,'strong',name,'metric-rule-formula-name');
   line=line.slice(name.length);
  }
  if(emphasis&&line.includes(emphasis)&&(!name||href)){
   renderMetricEmphasis(host,line,emphasis,href);
  }else host.append(line);
 });
 return named;
}
function metricRenderStepsCard(host,rule){
 const body=metricRuleCard(host,rule.heading);
 if(rule.summary){
  const summary=metricRuleNode(body,'div','','ip-overview-rule-summary');
  if(rule.highlightFormulas)metricRenderFormulaLines(summary,rule.summary,rule.emphasis,rule.href);
  else renderMetricEmphasis(summary,rule.summary,rule.emphasis,rule.href);
 }
 if(!rule.items?.length)return body;
 const list=metricRuleNode(body,'ol','','ip-overview-rule-steps');
 rule.items.forEach(([title,description,{highlightTitle=false,warningText=''}={}],index)=>{
  const item=metricRuleNode(list,'li');
  metricRuleNode(item,'span',String(index+1).padStart(2,'0'),'ip-overview-rule-index').setAttribute('aria-hidden','true');
  const detail=metricRuleNode(item,'div');
  const heading=metricRuleNode(detail,'h5',title,!rule.plainItems&&highlightTitle?'metric-rule-formula-name':'');
  const paragraph=metricRuleNode(detail,'p');
  const warningIndex=warningText?description.indexOf(warningText):-1;
  if(warningIndex>=0){
   paragraph.append(description.slice(0,warningIndex));
   metricRuleNode(paragraph,'span',warningText,'red');
   paragraph.append(description.slice(warningIndex+warningText.length));
  }else if(rule.highlightFormulas&&!rule.plainItems){
   const named=metricRenderFormulaLines(paragraph,description);
   if(!named&&description.includes('÷'))heading.classList.add('metric-rule-formula-name');
  }else paragraph.textContent=description;
 });
 return body;
}
function metricRuleList(host,items){
 const list=metricRuleNode(host,'ul','','metric-rule-list');
 for(const item of items){
  const row=metricRuleNode(list,'li'),heading=metricRuleNode(row,'div','','metric-rule-line');
  metricRuleNode(heading,'h5',item.title);
  if(item.value)metricRuleNode(heading,'strong',item.value);
  if(item.description)metricRuleNode(row,'p',item.description,'metric-rule-note');
 }
 return list;
}
function metricRuleTable(host,headers,rows,className=''){
 const table=metricRuleNode(host,'table','','metric-rule-table '+className);
 const head=metricRuleNode(metricRuleNode(table,'thead'),'tr');
 for(const label of headers)metricRuleNode(head,'th',label).scope='col';
 const body=metricRuleNode(table,'tbody');
 for(const row of rows){const tr=metricRuleNode(body,'tr');for(const value of row)metricRuleNode(tr,'td',value)}
 return table;
}
// 已有专用渲染器的问号可直接触发，不依赖额外的文字占位字段。
function metricHasRuleCard(help){
 return !!help.dataset.qcRule||kpmIsGradeHelp(help)||help.hasAttribute('data-nsp-assessment-help')||
  !!help.dataset.scpResourceHelp||!!help.dataset.scpMaterialHelp||!!help.dataset.scpCategoryHelp||!!help.dataset.scpSourcingHelp;
}
