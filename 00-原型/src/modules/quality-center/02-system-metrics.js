const qcSystemDocumentLevels=['流程','SOP','表单','制度'];
const qcSystemRevisionSection='文件修订';
const qcSystemArchiveLabel='受控分类归档数';
const qcSystemPlanControlledLabel='计划数 / 已受控';
const qcSystemPlanTrainedLabel='计划数 / 已培训';
const qcSystemCompletionColumns=[qcSystemPlanControlledLabel,'按时完成率'];
const qcSystemCompletionFormula='按时完成率 = 按时完成数 ÷ 计划数 × 100%';
const qcSystemDocumentCounts=[
 '计划数：预计完成日期 ∈ 筛选日期',
 '已受控：本期计划中，实际受控日期 ∈ 筛选日期',
 '按时完成数：本期已受控中，实际受控日期 ≤ 预计完成日期'
].join('\n');
const qcSystemAuditCategories=['清洁','环境','个护','健康','厨电'];
const qcSystemTrainingDimensions=['风险控制','新品提质','存量整改'];
const qcSystemDocumentSource={emphasis:'《品质全流程SOP与流程清单》',href:'https://www.kdocs.cn/l/chnwti2aqf6A'};
const qcSystemAuditSource={emphasis:'《内部稽核缺失项改善追踪表》',href:'https://alidocs.dingtalk.com/i/nodes/0eMKjyp813MqrDRYhZKBD0lEVxAZB1Gv?utm_scene=person_space&iframeQuery=sheet_range%3Dkgqie6hm_7_1_1_1'};

function qcSystemDocumentHelp(summary,sheet='文件清单'){
 return {...qcSystemDocumentSource,summary:`${summary}\n数据源：${qcSystemDocumentSource.emphasis} · ${sheet}`};
}

const qcSystemMetrics={
 showChain:false,
 groups:[
  {section:qcSystemRevisionSection,label:'文件修订落地',columns:qcSystemCompletionColumns,
   summaryLayout:'cardsByColumn',summaryTone:'blue',hideGroupHelp:true,sectionHelp:{
   ...qcSystemDocumentHelp(qcSystemCompletionFormula),
   items:[
    ['文件修订落地',qcSystemDocumentCounts+'\n按文件负责人统计，排除已取消文件'],
    [qcSystemArchiveLabel,`归档份数 = 实际受控日期 ∈ 筛选日期的文件数\n按文件负责人及${qcSystemDocumentLevels.join('、')}分类统计，排除已取消文件`]
   ]
  }},
  {section:qcSystemRevisionSection,label:qcSystemArchiveLabel,columns:qcSystemDocumentLevels,
   summaryLayout:'inlineGroup',summaryTone:'green',hideGroupHelp:true},
  {label:'内审稽核',columns:['体系核查不符合项总量','不符合项整改关闭率','不符合项复发率'],summaryLayout:'cardsByColumn',help:{
   summary:'稽核日期 ∈ 筛选日期，且未取消\n按责任人统计\n数据源：《内部稽核缺失项改善追踪表》',
   ...qcSystemAuditSource,
   items:[
    ['体系核查不符合项总量','符合统计条件的记录，每行计 1 项'],
    ['不符合项整改关闭率','关闭率 = 验证状态为「闭环」的项数 ÷ 本期不符合项总量 × 100%'],
    ['不符合项复发率','复发率 = 复发项数 ÷ 本期不符合项总量 × 100%\n复发：上一自然月、季或年出现相同类目及问题分类']
   ]}},
  {label:'企业标准',columns:qcSystemCompletionColumns,halfWidth:true,summaryLayout:'cardsByColumn',help:{
   ...qcSystemDocumentHelp(qcSystemCompletionFormula,'企业标准'),
   items:[
    ['计数条件',qcSystemDocumentCounts],
    ['统计范围','按文件负责人统计企业标准文件，排除已取消文件']
   ]
  }},
  {label:'品质培训',columns:[qcSystemPlanTrainedLabel,'按时完成率'],halfWidth:true,summaryLayout:'cardsByColumn',help:{
   ...qcSystemDocumentHelp(qcSystemCompletionFormula,'部门培训'),
   items:[
    ['计数条件','计划数：计划培训日期 ∈ 筛选日期\n已培训：本期计划中，实际培训日期 ∈ 筛选日期\n按时完成数：本期已培训中，实际培训日期 ≤ 计划培训日期'],
    ['统计范围','按讲师统计场次，排除已取消场次']
   ]}}
 ],
 values(person,range){return qcSystemValues([person],range)},
 summary:qcSystemValues
};
