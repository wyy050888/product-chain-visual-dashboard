// 《供应商淘汰清单》样例。原表没有审核人、链群，不分摊至个人或单链群。
const qcSqeEliminations=[
 {factory:'余姚市吉佳电器有限公司',type:'整机',appliedOn:'2026-10-29',approval:'签批中',eliminatedOn:''},
 {factory:'宁波欧伦诗智能科技有限公司',type:'整机',appliedOn:'2026-10-28',approval:'签批中',eliminatedOn:''}
];

function qcSqeEliminationStats([start,end],rules,records=qcSqeEliminations){
 const yearStart=end.slice(0,4)+'-01-01';
 const parts=qcSqeSuppliers.map(({sheet,label})=>{
  const annual=new Set(),period=new Set();
  for(const {factory,type,eliminatedOn} of records){
   const name=factory?.trim();
   if(!name||type!==label||!qcPqmWithin(eliminatedOn,[yearStart,end]))continue;
   annual.add(name);
   if(eliminatedOn>=start)period.add(name);
  }
  return {key:sheet,label,annual:annual.size,period:period.size,goal:rules[sheet+'Eliminated']};
 });
 const sum=field=>parts.reduce((total,row)=>total+row[field],0);
 return [{key:'total',label:'合计',annual:sum('annual'),period:sum('period'),goal:sum('goal')},...parts];
}

function qcSqeEliminationSummary(range){
 if(!chains.every(chain=>qcIncludesChain('people-metrics',chain,'sqe')))return '';
 const year=range[1].slice(0,4),rules=qcRoleStandards(year);
 const periodLabel={month:'本月',quarter:'本季'}[qcPeopleState.mode];
 const help=qcRuleHelpButton('查看淘汰供应商统计口径',{
  summary:'数据源：《供应商淘汰清单》',
  emphasis:'《供应商淘汰清单》',href:'https://www.kdocs.cn/l/chpiY3OJgMdV',
  items:[
   ['统计数量','按「淘汰日期」统计。仅有「申请日期」、未填「淘汰日期」的不计入。同一类型内按供应商名称去重。'],
   ['年度累计','从当年 1 月 1 日累计到所选周期截止日。合计为整机与零部件两类之和。']
  ]
 });
 const items=qcSqeEliminationStats(range,rules).map(({key,label,annual,period,goal})=>{
  const ops=qcSqeSuppliers.map(({sheet})=>annualOp(year,sheet+'Eliminated'));
  const op=key==='total'?(ops[0]===ops[1]?ops[0]:null):annualOp(year,key+'Eliminated');
  const bar=goal>0?`<div class="qc-exit-track" aria-hidden="true"><i style="width:${Math.min(100,annual*100/goal)}%"></i></div>`:'';
  return `<div class="qc-exit-item" data-qc-eliminated="${key}">
   <div><strong>${label}</strong><span class="qc-exit-count"><b${op&&goalMissed(annual,goal,op)?' class="target-missed"':''}>${fmt(annual)}</b> / ${goalPrefix(op)}${fmt(goal)} 家</span>
    ${periodLabel?`<small>${periodLabel} ${fmt(period)} 家</small>`:''}</div>${bar}
  </div>`;
 }).join('');
 return `<section class="qc-sqe-exits" aria-label="淘汰供应商">
  <header><h4>淘汰供应商${help}</h4><small>${year} 年累计 / 年度目标</small></header>${items}
 </section>`;
}
