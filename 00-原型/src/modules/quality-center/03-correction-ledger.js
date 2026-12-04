function qcCorrectionLedgerToast([start,end],{qcLedgerCycle:cycle,qcLedgerPerson:person,qcLedgerChain:chain}){
 if(cycle==='新品'&&qcOnPqmBoard()){person=qcPqmProfile.name;chain=qcPqmProfile.chain}
 toast([
  '跳转至项目列表-表格式',
  '筛选项：',
  '项目状态 = 全部',
  `项目类型 = 品质整改-${cycle}专项整改、${cycle}普通整改`,
  `立项日期 = ${pcRiskDate(start)} 至 ${pcRiskDate(end)}`,
  ...(chain?[`链群 = ${chain}`,`项目经理 = ${person}`]:[]),
  '项目列表-表格式改造需求：',
  '1、品质整改下拉支持多选：新品专项整改、新品普通整改、老品专项整改、老品普通整改。',
  '2、在原有搜索项后增加「立项日期」日期范围筛选器。'
 ].join('\n'));
}
