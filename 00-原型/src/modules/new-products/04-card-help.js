// 首行给出公式或定义，下面只解释影响结果的范围和条件。
function nspCardRule(title,mode){
 const annual=mode==='year',period=annual?'本年':'本季';
 switch(title){
  case '新品GSV占比':return [
   '新品 GSV ÷ 同期全部产品 GSV × 100%',
   ['统计范围','仅统计所选链群'],
   ['自研 / 自选','各类型新品 GSV ÷ 同期全部产品 GSV']
  ];
  case '新品成本达成率':return [
   '达成项目数 ÷ 纳入项目总数 × 100%',
   ['项目范围',period+'已上市的自研、自选项目，不含暂停或取消的项目'],
   ['达成条件','各版本最终工厂供价均 ≤ 目标供价，缺价算未达成']
  ];
  case '新品目标退货率达成率':return [
   '达标新品数 ÷ 纳入统计的新品数 × 100%',
   ['统计范围',period+'新品池中有目标且可计算总退货率的 SPU'],
   ['达标条件','实际总退货率 ≤ 该 SPU 的目标退货率']
  ];
  case 'SA目标达成率':return [
   'S、A 级新品数合计 ÷ 两级目标合计 × 100%',
   ['统计范围',period+'首次上市的 S、A 级新品，按 SPU 去重']
  ];
  case '新品上市数':return [
   '所选期间首次上市的新品数，按 SPU 去重',
   ['动销新品','期末在池且本期净销量 > 0，含往期上市新品'],
   ['上市目标','S、A、B、C 四级目标合计'+(annual||mode==='quarter'?'':'，季度目标均分到月，余数从首月起分配')]
  ];
  case '新品品效':return [
   '新品 GSV ÷ 动销新品数',
   ['动销新品数','期末在新品池内且本期净销量大于 0 的新品，按 SPU 去重']
  ];
  case '新品平均单价':return ['新品 GSV ÷ 去退后销量'];
  case '新品上线及时率':return [
   '按期完成项目数 ÷ 应上市项目数 × 100%',
   ['应上市',period+'计划交付大货的项目'],
   ['按期完成','截至统计日，'+period+'交付任务全部完成，每项完成日 ≤ 计划日 + '+brcNumber('new.deliveryDays')+' 天']
  ];
  case '已提货未销售':return [
   '已提货、有库存且尚无渠道订单的 SPU 数',
   ['统计时间','取最新库存快照，不随日期筛选变化']
  ];
 }
}
function renderNewKpiTooltip(help){
 const title=help.dataset.nspKpi;
 const [formula,...lines]=nspCardRule(title,help.closest('[data-period-mode]').dataset.periodMode);
 const body=metricRuleCard(metricTooltip,title);
 metricRuleNode(body,'div',formula,'nsp-tip-formula');
 if(!lines.length)return;
 const list=metricRuleNode(body,'dl','','nsp-tip-definitions');
 for(const [label,text] of lines){
  metricRuleNode(list,'dt',label);
  metricRuleNode(list,'dd',text);
 }
}
