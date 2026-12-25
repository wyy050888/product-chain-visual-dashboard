const rdDeliveryTitle={id:'外观设计交付',structure:'结构设计交付',electronics:'电子设计交付',patent:'专利管理与风险防控',dqe:'测试与问题清单',mold:'模具与工艺交付'};
function rdGrid(headers,rows){
 return `<div class="rd-scroll"><table class="rd-table"><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead>
  <tbody>${rows.map(row=>`<tr>${row.map(value=>`<td>${value}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function rdDeliveryLabel(role,file){return role==='mold'?file.file:file.stage}
function rdFileUnit(stage){
 return ({'专利申请数':'次','专利受理数':'件','专利授权数':'件','专利应用数':'件','实用新型专利':'件','设计质量工程':'项'})[stage]||'份';
}

function rdMetricLink(kind,key,label,content){
 return `<button type="button" class="link" data-rd-detail="${kind}" data-key="${esc(key)}" aria-label="查看${esc(label)}明细">${content}</button>`;
}

function rdTaskHelp(role){
 const scope={
  id:'仅统计 ID 负责的任务。产品立项评审只统计「ID预研」交付份数，不计入任务数。',
  structure:'仅统计研发链主或结构链主负责的任务。产品立项评审、T1 试产评审仅计交付文件。'
 };
 return {summary:scope[role],items:[
  ['总任务','计划结束日期在所选期间内的主责任务数，每项任务只计一次。'],
  ['已完成','上述任务中状态为已完成的任务数，含逾期完成。'],
  ...(role==='id'?[['ID冻结数量','按《ID冻结台账》的冻结日期统计，按方案编号去重，含未关联项目的方案。按季度人均目标计算，含主管。年度目标为四季之和，月度仅显示实际值。']]:[]),
  ['按时完成率','实际结束日期不晚于计划结束日期的已完成任务数 ÷ 总任务数 × 100%。无任务时显示「—」。']
 ]};
}
// 每个项目类型按附件目录顺序列出环节，保留同名环节和当期零交付的文件。
function rdStageGroups(role){
 const sources=[['自研',rdAttachments[role]],['创新研发',rdInnovative[role]]];
 return sources.flatMap(([type,stages])=>stages.map(([label,...files])=>({
  label,type,columns:[type],stageTable:rdDesignFiles,
  read(data){
   const byFile=new Map(files.map(file=>[file,0]));
   for(const item of data.files){
    if(item.stage===label&&item.type===type)byFile.set(item.file,(byFile.get(item.file)||0)+item.qty);
   }
   return [{byFile,count:[...byFile.values()].reduce((sum,n)=>sum+n,0)}];
  }
 })));
}

function rdMetricBlocks(role,targets){
 const groups=[];
 if(rdDeliveryItems[role]){
  const title={patent:'专利排查报告',dqe:'测试交付'}[role]||'交付成果';
  const displayLabel=label=>{
   if(role==='electronics'&&label==='实用新型专利')return '实用新型专利受理';
   return label==='产品可制造性评估DFM'?'DFM评估':role==='dqe'?label.replace(/数$/,''):label;
  };
  const deliveries=rdDeliveryItems[role].map(label=>({
   label,columns:[displayLabel(label)],target:targets?.[label],targetOp:targets?.ops[label],
   sectionNote:role==='electronics'?'':'单位（份）',stageTable:rdDeliveryTable,
   itemHeading:role==='patent'?'报告类型':'交付项',
   sectionHelp:role==='electronics'?{
    summary:'未完成为总任务数减去已完成数量。季度目标按岗位设置，年度目标为四季之和。',
    items:[['迭代升级方案','按台账审核通过日期统计。'],['竞品拆机报告','按拆机报告交付日期统计。'],['实用新型专利受理','按专利受理日期统计，与关联产品首次销售分开计数。']]
   }:'按交付项统计所选期间的应交数量。未完成为总任务数减去已完成数量。',
   read(data){
    const files=data.files.filter(f=>rdDeliveryLabel(role,f)===label);
    return [{count:rdCount(files),completed:files.reduce((sum,f)=>sum+f.completed,0)}];
   }
  }));
  groups.push([title,deliveries]);
  if(role==='patent'){
   groups.push(['专利管理',rdLedger.patent.slice(2).map(label=>({
    label,columns:[label],
    sectionHelp:'申请数按钉钉 OA「FK04-专利申请流程」审批通过次数统计，归属到人和链群。受理数、授权数来自风控台账，应用数来自专利应用台账。',
    renderValue:text=>rdMetricLink('files',label,label,text),
    read:data=>[{count:rdCount(data.files.filter(f=>f.file===label)),unit:rdFileUnit(label)}]
   }))]);
  }
 }
 if(rdQuality[role].length){
  const counts={'按期交付率':'应交付','测试问题按时闭环率':'应闭环','硬件测试一次通过率':'测试数','模具一次试模合格率':'试模数','模具验收一次通过率':'验收数'};
  const metrics=rdQuality[role].map(([label,pass],i)=>({
   label,columns:[label],countLabels:pass?[counts[label]??(pass==='已闭环'?'应闭环':'评审数'),pass]:null,
   sectionHelp:role==='dqe'?'测试问题按时闭环率 = 按时闭环问题数 ÷ 本期应闭环问题数 × 100%。按问题逐条统计，同一份清单可包含多个问题。':'取自质量台账。汇总比例按人员通过或完成的数量之和除以对应总数计算。',
   renderValue:role==='id'||role==='structure'?undefined:text=>rdMetricLink('quality',String(i),label,text),
   read:data=>{const q=data.quality[i];return [pass?qcMetricRatio(q.value,q.total):{count:q.value,unit:q.unit}]}
  }));
  // 比例在前、计数在后，明细仍使用原台账索引。
  metrics.sort((a,b)=>Number(!a.countLabels)-Number(!b.countLabels));
  const title={dqe:'问题闭环',electronics:'硬件测试与评审',mold:'模具验证与问题闭环'}[role];
  groups.push([title||'交付质量',metrics]);
 }
 if(rdInnovative[role]){
  groups.push(['项目管理',['项目红/黄灯数','新增红/黄灯风险数','闭环红/黄灯风险数'].map((label,i)=>({
   label,columns:[label],riskGroup:true,sectionHelp:'项目按期末阻塞任务负责人统计，新增及闭环风险按期间内的责任链主统计。',
   read:data=>[{lights:[data.risks[i].red,data.risks[i].yellow]}]
  }))]);
  groups.push(['交付文件',rdStageGroups(role)]);
 }
 return groups;
}

function rdOpenMetric(role,range,chain,person,{rdDetail,key}){
 const rows=rdPeriodRows(role,range,chain,person);
 if(!rows.length)return;
 const period=range.join(' — ');
 const chainLabel=person=>esc(chain||person.chains.join('、')||'—');
 if(rdDetail==='files'){
  const files=rows.flatMap(row=>row.files).filter(f=>rdDeliveryLabel(role,f)===key);
  const delivery=rdDeliveryItems[role].includes(key);
  const headers=['月份','人员','来源','交付物 / 事项',...(delivery?['总任务数','已完成','未完成']:['数量'])];
  if(role==='mold')headers.push('项目','任务','协同岗位');
  const cells=files.map(f=>[f.month,esc(f.person.name),esc(f.source),f.file,f.qty+rdFileUnit(key),
   ...(delivery?[f.completed,f.qty-f.completed]:[]),...(role==='mold'?[f.project?esc(f.project)+' · '+f.type:'—',f.project?f.stage:'—',f.partner||'—']:[])]);
  openModal(rdDeliveryTitle[role],`<div class="rd-detail">${rdGrid(headers,cells)}</div>`,false,period);
 }else if(rdDetail==='quality'){
  const q=rows[0].quality[key],headers=['人员','链群',...(q.pass?[q.pass,'总数']:[]),q.label];
  openModal(q.label,rdGrid(headers,rows.map(row=>{
   const part=row.quality[key];return [row.person.name,chainLabel(row.person),...(q.pass?[part.value,part.total]:[]),rdValue(part)];
  })),true,period);
 }
}
