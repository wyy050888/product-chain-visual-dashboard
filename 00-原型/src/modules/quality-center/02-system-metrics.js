const qcSystemDocumentLevels=['流程','SOP','表单'];
const qcSystemAuditCategories=['清洁','环境','个护','健康','厨电'];
const qcSystemTrainingDimensions=['风险控制','新品提质','存量整改'];

function qcSystemDocumentHelp(summary,sheet='文件清单'){
 const workbook='《品质全流程SOP与流程清单》';
 return {summary:`${summary}（取自${workbook}的「${sheet}」工作表）`,emphasis:workbook,href:'https://www.kdocs.cn/l/chnwti2aqf6A'};
}

function qcSystemRevision(label,levels){
 return {label,columns:['实际/计划数','按时受控数','按时完成率'],help:{
  ...qcSystemDocumentHelp('按时完成率 = 按时受控数 ÷ 计划数 × 100%'),
  items:[
   ['实际 / 计划数',`按文件负责人统计预计本期完成的${levels}文件，排除已取消文件；其中已受控的计入实际数。`],
   ['按时受控数','受控时间 ≤ 预计完成时间的文件数。']
  ]
 }};
}
const qcSystemMetrics={
 showChain:false,
 groups:[
  qcSystemRevision('流程修订落地','流程层级'),
  qcSystemRevision('配套 SOP / 表单修订落地','SOP 和表单层级'),
  {label:'受控分类归档数量',columns:qcSystemDocumentLevels,help:qcSystemDocumentHelp('按文件负责人和实际受控日期，分别统计本期归档的流程、SOP 和表单份数，排除已取消文件。')},
  {label:'内审稽核',columns:['执行情况抽查覆盖率','体系核查不符合项总量','不符合项整改关闭率','不符合项复发率'],help:{
   summary:'按责任人和稽核日期统计《内部稽核缺失项改善追踪表》中本期未取消的不符合项。',
   emphasis:'《内部稽核缺失项改善追踪表》',href:'https://alidocs.dingtalk.com/i/nodes/0eMKjyp813MqrDRYhZKBD0lEVxAZB1Gv?utm_scene=person_space&iframeQuery=sheet_range%3Dkgqie6hm_7_1_1_1',
   items:[
    ['执行情况抽查覆盖率','已覆盖类目数 ÷ 5 × 100%，清洁、环境、个护、健康、厨电各计一次。'],
    ['体系核查不符合项总量','稽核日期 ∈ 所选期间且未取消的不符合项，每行计 1 项。',{highlightTitle:true}],
    ['不符合项整改关闭率','验证状态 =「闭环」的项数 ÷ 本期不符合项总量 × 100%。'],
    ['不符合项复发率','与上一自然月、季或年相比，类目和问题分类均相同的项数 ÷ 本期不符合项总量 × 100%。']
   ]}},
  {label:'企业标准',columns:['总任务','按时完成率'],help:{
   ...qcSystemDocumentHelp('按时完成率 = 按时受控数 ÷ 总任务数 × 100%','企业标准'),
   items:[
    ['总任务数','按文件负责人统计预计完成时间在所选期间内且未取消的企业标准文件数。'],
    ['按时受控数','上述文件中，已受控且受控时间 ≤ 预计完成时间的文件数。']
   ]
  }},
  {label:'品质培训',columns:['总次数',...qcSystemTrainingDimensions,'参训覆盖率','培训考核通过率'],help:{
   ...qcSystemDocumentHelp('按讲师和实际培训日期统计培训总次数，每场计一次，并按风险控制、新品提质和存量整改分类。','部门培训'),
   items:[
    ['参训覆盖率','实际参训总人数 ÷ 应参训总人数 × 100%，应参训总人数 = 0 时留空。'],
    ['培训考核通过率','考试通过总人数 ÷ 实际参训总人数 × 100%，实际参训总人数 = 0 时留空。']
   ]}}
 ],
 values(person,range){return qcSystemValues([person],range)},
 summary:qcSystemValues
};
