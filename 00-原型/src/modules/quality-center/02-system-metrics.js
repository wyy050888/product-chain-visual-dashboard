const qcSystemDocumentLevels=['流程','SOP','表单','制度'];
const qcSystemRevisionSection='管理文件';
const qcSystemAuditSection='内审稽查';
const qcSystemStandardSection='企标文件';
const qcSystemAuditLabels={count:'体系核查不符',closure:'不符整改关闭率',repeat:'不符整改复发率'};
const qcSystemArchiveLabel='受控分类归档数';
const qcSystemPlanControlledLabel='计划数 / 已受控';
const qcSystemPlanTrainedLabel='计划数 / 已培训';
const qcSystemCompletionColumns=[qcSystemPlanControlledLabel,'按时完成率'];
const qcSystemCompletionFormula='按时完成率 = 按时受控数 ÷ 计划数 × 100%';
const qcSystemDocumentCounts=[
 '计划数按预计完成时间筛选，排除取消文件',
 '已受控 = 本期计划中有文件受控时间',
 '按时受控 = 文件受控时间 ≤ 预计完成时间'
].join('\n');
const qcSystemAuditCategories=['清洁','环境','个护','健康','厨电'];
const qcSystemTrainingDimensions=['风险控制','新品提质','存量整改'];
function qcSystemDocumentSource(sheet){
 const sources={
  '文件清单':{emphasis:'《品质中心-文件修订》',href:'https://alidocs.dingtalk.com/i/nodes/NDoBb60VLQGLjErkc5GxmK1AJlemrZQ3'},
  '企业标准':{emphasis:'《品质中心-企业标准》',href:'https://alidocs.dingtalk.com/i/nodes/y20BglGWO2GLQAeXFpXqvNb68A7depqY'},
  '部门培训':{emphasis:'《品质中心-部门培训》',href:'https://alidocs.dingtalk.com/i/nodes/P0MALyR8klnBpm7NURLNDOL1W3bzYmDO'}
 };
 return sources[sheet];
}
const qcSystemAuditSource={emphasis:'《品质中心--内审稽核》',href:'https://alidocs.dingtalk.com/i/nodes/bva6QBXJwaZveA9RIpe9Mwo1Wn4qY5Pr'};

function qcSystemDocumentHelp(summary,sheet='文件清单'){
 const source=qcSystemDocumentSource(sheet);
 return {...source,summary:`${summary}\n数据源：${source.emphasis}`};
}

const qcSystemMetrics={
 showChain:false,
 chainSections:[qcSystemAuditSection,qcSystemStandardSection],
 groups:[
  {section:qcSystemRevisionSection,label:'文件修订落地',columns:qcSystemCompletionColumns,
   summaryLayout:'cardsByColumn',summaryTone:'blue',hideGroupHelp:true,sectionHelp:{
   ...qcSystemDocumentHelp(qcSystemCompletionFormula),
   items:[
    ['文件修订落地',qcSystemDocumentCounts+'\n逾期受控为超出预计时间，未受控为受控时间为空'],
    [qcSystemArchiveLabel,'按文件受控时间筛选，排除取消文件\n按负责人及流程、SOP、表单、制度计数']
   ]
  }},
  {section:qcSystemRevisionSection,label:qcSystemArchiveLabel,columns:qcSystemDocumentLevels,cardLabel:column=>column+'归档数',
   summaryLayout:'inlineGroup',summaryTone:'green',hideGroupHelp:true},
  {section:qcSystemAuditSection,label:qcSystemAuditSection,columns:Object.values(qcSystemAuditLabels),
   summaryLayout:'cardsByColumn',hideGroupHelp:true,sectionHelp:{
   summary:'按稽核时间筛选，排除取消项\n数据源：《品质中心--内审稽核》',
   ...qcSystemAuditSource,
   items:[
    [qcSystemAuditLabels.count,'按责任人和稽核类目所属链群统计，每行计 1 项'],
    [qcSystemAuditLabels.closure,'验证闭环项数 ÷ 本期不符合项数 × 100%'],
    [qcSystemAuditLabels.repeat,'复发项数 ÷ 本期不符合项数 × 100%\n与上月、上季或上年匹配同类目、同问题分类']
   ]}},
  {label:qcSystemStandardSection,columns:qcSystemCompletionColumns,halfWidth:true,summaryLayout:'cardsByColumn',help:{
   ...qcSystemDocumentHelp(qcSystemCompletionFormula,'企业标准'),
   items:[
    ['计数条件',qcSystemDocumentCounts],
    ['统计范围','文件层级 = 企业标准，按文件负责人和文件所属链群统计']
   ]
  }},
  {label:'品质培训',columns:[qcSystemPlanTrainedLabel,'按时完成率'],halfWidth:true,summaryOnly:true,summaryLayout:'cardsByColumn',help:{
   ...qcSystemDocumentHelp('按时完成率 = 按时培训数 ÷ 计划数 × 100%','部门培训'),
   items:[
    ['计数条件','按课程计次，计划数按计划培训时间筛选，排除取消场次\n已培训 = 本期计划中有实际培训时间\n按时培训 = 实际培训时间 ≤ 计划培训时间']
   ]}}
 ],
 values(person,range){return qcSystemValues([person],range)},
 summary(people,range,chain){
  const values=qcSystemValues(people,range,chain);
  if(chain)return values;
  const {plans}=qcSystemTrainingPeriod(range);
  return [...values,...qcSystemCompletionValues(plans,'planned','date')];
 }
};
