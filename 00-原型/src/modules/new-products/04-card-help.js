// 首行给出公式或定义，下面只解释影响结果的范围和条件。
function nspCardRule(title,mode){
 const annual=mode==='year',period=annual?'本年':'本季';
 switch(title){
  case '考核区别':return [
   '两项考核均按产品简称统计。',
   ['销售成功','汇总各型号全平台的 GSV、利润率和总退。符合所选季度或年度的成功条件，或获当期特批，即计为成功。'],
   ['退货达标','从期末在池新品中，取各简称期内 GSV 最高的型号及其 GSV 最高的平台，两次均只取正值。该平台实际总退 ≤ 目标总退即为达标，缺少任一值则不纳入统计。']
  ];
  case '新品规模达成率':return [
   '（新品 GSV × 实际利润率）÷（新品 GSV 目标 × 目标利润率）× 100%',
   ['达成率','最高显示 100%，缺少有效目标时不计算'],
   ['偏差','规模达成率减去所选周期的时间进度']
  ];
  case '新品GSV占比':return [
   '在池新品 GSV ÷ 全部商品 GSV × 100%',
   ['统计范围','分子、分母均按所选期间和筛选条件统计'],
   ['自研 / 自选 / 迭代','各类型在池新品 GSV ÷ 同范围全部商品 GSV']
  ];
  case '新品成本达成率':return [
   '达成项目数 ÷ 纳入项目总数 × 100%',
   ['项目范围',period+'已上市的自研、自选、产品迭代项目，不含暂停或取消的项目'],
   ['达成条件','各版本最终工厂供价均 ≤ 目标供价，缺价算未达成']
  ];
  case '新品品质成功率':return [
   '达标新品数 ÷ 应复盘新品数 × 100%',
   ['应复盘新品数','上市日后第 15 天复盘。按项目品质负责人统计本期已到复盘日的新品。'],
   ['首批总退货率','上市日及随后 14 天，全公司退货件数 ÷ 同期销量 × 100%'],
   ['达标新品数','首批总退货率 ≤ 产品目标即达标。']
  ];
  case '新品退货目标达成率':return [
   '达标新品数 ÷ 纳入考核的新品数 × 100%',
   ['统计范围',period+'末在池新品，按产品简称去重。'],
   ['考核对象','按'+period+' GSV，先取全平台合计最高的 SPU，再取该 SPU 的主销平台，两次均须大于 0。'],
   ['达标条件','主销平台实际总退 ≤ 该平台目标总退，缺少实际值或目标则不纳入考核。']
  ];
  case 'SA新品数':
  case '新品SA目标达标率':
  case nspSaRateTitle:return [
   title==='SA新品数'?'S 级新品数 + A 级新品数':'S、A 级新品数合计 ÷ 两级目标合计 × 100%',
   ['统计范围',mode==='month'?'当月首次上市的产品简称':annual?'合并本年各季度考核名单，按产品简称去重，保留年内已出池的新品':'本季上市及往季未成功的新品。首次成功当季计入，下一季起不再计入'],
   ['分级规则','按产品简称汇总各型号的'+(mode==='month'?'本月':period)+'全平台 GSV，按'+(mode==='month'?'月度':annual?'年度':'季度')+'门槛重新判级，只计 S、A 两级']
  ];
  case '新品上市数':return [
   '按产品简称统计首次上市数，同一简称取最早上市日期',
   ['动销新品','期末在池且本期各型号合计净销量大于 0 的产品简称，含往期上市新品'],
   ['上市目标',['产品迭代','-'].includes(nspFilters.developmentType)?'当前项目类型只展示实际上市数':(nspFilters.developmentType==='all'?'自研上品目标 + 自选上品目标':nspFilters.developmentType+'上品目标')+(annual||mode==='quarter'?'':'，季度目标均分到月，余数从首月起分配')]
  ];
  case '新品品效':return [
   '新品 GSV ÷ 动销新品数',
   ['动销新品数','期末在池且本期各型号合计净销量大于 0 的新品，按产品简称去重']
  ];
  case '新品平均单价':return ['新品 GSV ÷ 去退后销量'];
  case '新品上线及时率':return [
   '按期完成项目数 ÷ 应上线项目数 × 100%',
   ['应上线',period+'计划交付大货的项目。全部包括自研开发、自选开发、品质整改、产品迭代和创新研发。'],
   ['按期完成','截至统计日，'+period+'交付任务全部完成，每项完成日 ≤ 计划日 + '+brcNumber('new.deliveryDays')+' 天']
  ];
  case '已提货未销售':return [
   '已提货、有库存且尚无渠道订单的 SPU 数',
   ['统计时间','取最新库存快照，不随日期筛选变化']
  ];
  case qcPqeReturnLabel:return qcPqeReturnRule;
 }
}
function renderNewKpiTooltip(help){
 const title=help.dataset.nspKpi;
 const [formula,...lines]=nspCardRule(title,help.closest('[data-period-mode]')?.dataset.periodMode??(help.closest('#qc-management')?qcPeopleState.mode:periodFor('new').mode));
 const body=metricRuleCard(metricTooltip,title);
 metricRuleNode(body,'div',formula,'nsp-tip-formula');
 if(!lines.length)return;
 const list=metricRuleNode(body,'dl','','nsp-tip-definitions');
 for(const [label,text] of lines){
  metricRuleNode(list,'dt',label);
  metricRuleNode(list,'dd',text);
 }
}
