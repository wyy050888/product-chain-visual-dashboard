const qcSystemDocumentLevels=['流程','SOP','表单'];
const qcSystemAuditCategories=['清洁','环境','个护','健康','厨电'];
const qcSystemTrainingDimensions=['风险控制','新品提质','存量整改'];

function qcSystemRevision(label,levels){
 return {label,columns:['实际/计划数','按时受控数','按时完成率'],help:[
  '来源为品质全流程SOP与流程清单的「文件清单」。按文件负责人、预计完成日期统计'+levels+'文件，统一排除取消文件。',
  '实际/计划数：本期计划中已受控的文件数 / 本期计划文件总数。实际数包含按时和逾期受控的文件。',
  '受控时间不晚于预计完成时间的文件计入按时受控数。按时完成率＝按时受控数 ÷ 计划数 × 100%。'
 ]};
}
const qcSystemMetrics={
 showChain:false,
 groups:[
  qcSystemRevision('流程修订落地','流程层级'),
  qcSystemRevision('配套 SOP / 表单修订落地','SOP 和表单层级'),
  {label:'受控分类归档数量',columns:qcSystemDocumentLevels,help:[
   '按文件负责人和实际受控日期统计所选时段内归档的文件，排除取消文件。',
   '按文件层级分别统计流程、SOP 和表单的份数。'
  ]},
  {label:'内审稽核',columns:['执行情况抽查覆盖率','体系核查不符合项总量','不符合项整改关闭率','不符合项复发率'],help:[
   '来源为内审稽核表。按责任人和稽核日期统计，排除验证状态为取消的记录。',
   '抽查覆盖率＝本期已覆盖类目数 ÷ 5。清洁、环境、个护、健康、厨电在所选月、季或年内各计一次。',
   '不符合项总量按记录行计数。整改关闭率＝验证状态为闭环的行数 ÷ 本期不符合项总量。',
   '复发率＝本期与上一自然周期类目和问题分类均相同的行数 ÷ 本期不符合项总量。月比上月、季比上季、年比上年。'
  ]},
  {label:'企业标准',columns:['总任务','按时完成率'],help:[
   '来源为「最新-企业标准」。按文件负责人和预计完成日期统计企业标准层级的非取消文件。',
   '按时完成率＝有受控时间且受控时间不晚于预计完成时间的任务数 ÷ 总任务。'
  ]},
  {label:'品质培训',columns:['组织次数',...qcSystemTrainingDimensions,'参训覆盖率','培训考核通过率'],help:[
   '来源为「最新-部门培训」。按培训讲师和实际培训日期统计课程行数，同名课程每次分别计数。',
   '组织次数可按风险控制、新品提质、存量整改拆分。',
   '参训覆盖率＝实际参训总人数 ÷ 应参训总人数。培训考核通过率＝考试通过总人数 ÷ 实际参训总人数。分母为 0 时留空。'
  ]}
 ],
 values(person,range){return qcSystemValues([person],range)},
 summary:qcSystemValues
};
