// 规模与经营标签分开说明，与六卡使用同一份运行规则。
function kpmIsGradeHelp(help){return help.matches('#matrix.kpm-main>.sectionhead h2>.metric-help')}
function kpmGradePeriodLabel(period){
 const {mode,year,value}=period;
 if(mode==='year')return year+'年 · 年度门槛';
 if(mode==='quarter')return year+'年 Q'+value+' · 季度门槛';
 if(mode==='month')return year+'年'+value+'月 · 月度门槛';
 if(mode==='recent30'||isRecent30DayRange(period,DATA_CUTOFF,shiftDate))return '近30天 · 月度门槛';
 const {start,end}=upWindow(period);
 const dates=[...new Set([start,end])].map(date=>date.slice(2).replaceAll('-','/'));
 return dates.join(' – ')+' · 月度门槛';
}
function kpmGradeHelpModel(){
 const period=periodFor('matrix');
 const grades=kpmGradeOrder.map(level=>{
  const ranges=brcGradeSalesRanges(level,null,period.mode);
  return [brcConditionText(brcRangesCondition(ranges)),level+'级'];
 });
 const labels=kpmGradeOrder.map(level=>[level+'级',brcDescribe(brcGradeKeys(level).profit),kpmGrades[level]]);
 return {
  period:kpmGradePeriodLabel(period),
  steps:[
   {title:'① 仅按 GSV 定级',headers:['累计 GSV（万元）','等级'],rows:grades},
   {title:'② 按等级和利润率判定经营标签',headers:['等级','利润率条件','经营标签'],rows:labels}
  ],
  note:'新老品规则相同，无销量不分级。利润率不满足条件时，保留等级，不显示经营标签。'
 };
}
function kpmGradeHelpText(){
 const {period,steps,note}=kpmGradeHelpModel();
 return [period,...steps.flatMap(({title,headers,rows})=>[title,...[headers,...rows].map(row=>row.join(' | '))]),note].join('\n');
}
function kpmRenderGradeHelp(host){
 const {period,steps,note}=kpmGradeHelpModel();
 const body=metricRuleCard(host,'规模等级与经营标签',period);
 const grid=metricRuleNode(body,'div','','metric-grade-steps');
 for(const {title,headers,rows} of steps){
  const section=metricRuleNode(grid,'section');
  metricRuleNode(section,'h5',title);
  metricRuleTable(section,headers,rows).setAttribute('aria-label',title);
 }
 metricRuleNode(body,'p',note,'metric-rule-note');
}
