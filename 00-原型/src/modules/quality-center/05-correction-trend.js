// 项目数只取整数刻度，优先将纵轴控制在四段以内。
function qcCostTrendScale(peak){
 const rough=Math.max(1,peak/4);
 const magnitude=10**Math.floor(Math.log10(rough));
 const step=[1,2,5,10].find(value=>value*magnitude>=rough)*magnitude;
 const top=Math.max(step,Math.ceil(peak/step)*step);
 return Array.from({length:top/step+1},(_,index)=>index*step);
}

const qcCostEffectiveTrendTitle='整改闭环与有效';
const qcCostTrendSources={
 '立项与执行':{summary:'计划数和执行进度分别取自以下两个模块。',items:[
  ['计划立项','项目数取自「产品全生命周期管控」导入的产品整改规划。'],
  ['实际立项、进行中','两项数量均取自运营罗盘的「项目管理」模块。']
 ]},
 [qcCostEffectiveTrendTitle]:{summary:`按整改完成月份统计${qcAccountSource.emphasis}中的闭环项目，实际盈亏大于 0 的计入整改有效。`,...qcAccountSource}
};
function qcCostTrendChart(title,series,months,selected){
 if(!months.length)return '';
 const ticks=qcCostTrendScale(Math.max(...months.flatMap(({values})=>series.map(({key})=>values[key]))));
 const maximum=ticks.at(-1);
 const grid=ticks.map(tick=>`<div class="qc-trend-gridline" style="bottom:${tick/maximum*100}%"><span>${tick}</span></div>`).join('');
 // 计划与实际重合时，虚线画在上层，间隙内仍能看到实际值。
 const paintOrder=[...series].sort((a,b)=>Number(a.key==='planned')-Number(b.key==='planned'));
 const lines=paintOrder.map(({key})=>{
  const points=months.map(({values},i)=>`${(i+.5)*100/months.length},${100-values[key]*100/maximum}`).join(' ');
  return `<polyline data-qc-trend-series="${esc(key)}" points="${points}" vector-effect="non-scaling-stroke"/>`;
 }).join('');
 const legend=series.map(({key,label})=>
  `<button type="button" data-qc-cost-metric="${esc(key)}" aria-pressed="${selected===key}" aria-label="查看${esc(label)}明细"><i data-qc-trend-series="${esc(key)}" aria-hidden="true"></i>${esc(label)}</button>`
 ).join('');
 const monthColumns=months.map(({month,values},index)=>{
  const accessible=[month,...series.map(({key,label})=>label+' '+values[key]+' 项')].join('，');
  const tooltipRows=series.map(({key,label})=>
   `<span><i data-qc-trend-series="${esc(key)}"></i>${esc(label)}<b>${values[key]} 项</b></span>`
  ).join('');
  const markers=series.map(({key})=>`<i class="qc-trend-marker" data-qc-trend-series="${esc(key)}" style="bottom:${values[key]*100/maximum}%"></i>`).join('');
  return `<div class="qc-trend-month" data-qc-trend-month="${esc(month)}" tabindex="0" role="group" aria-label="${esc(accessible)}">
   ${markers}<span class="qc-trend-x" aria-hidden="true">${month.slice(5)}月</span>
   <div class="qc-trend-tip${index>=months.length/2?' qc-trend-tip-end':''}" aria-hidden="true"><strong>${esc(month)}</strong>${tooltipRows}</div>
  </div>`;
 }).join('');
 const range=months[0].month.replace('-','.')+' — '+months.at(-1).month.replace('-','.');
 const help=qcRuleHelpButton('查看'+title+'数据来源',qcCostTrendSources[title],'','数据来源');
 return `<article class="qc-cost-chart"><div class="qc-trend-heading"><div class="qc-trend-title"><h3>${esc(title)}</h3>${help}</div><small>${esc(range)}</small></div>
  <div class="qc-trend-legend" role="group" aria-label="${esc(title)}指标">${legend}</div>
  <div class="qc-trend-unit">项目数（项）</div>
  <div class="qc-trend-plot">${grid}<svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="${esc(title)}近12个月趋势">${lines}</svg>
   <div class="qc-trend-months">${monthColumns}</div></div></article>`;
}
