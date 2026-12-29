// 项目数只取整数刻度，优先将纵轴控制在四段以内。
function qcCostTrendScale(peak,dualAxis){
 // 双轴按四等分对齐项目数和闭环率刻度。
 if(dualAxis){
  const unit=peak>20?5:1;
  const step=Math.max(1,Math.ceil(peak/4/unit)*unit);
  return [0,step,2*step,3*step,4*step];
 }
 const rough=Math.max(1,peak/4);
 const magnitude=10**Math.floor(Math.log10(rough));
 const step=[1,2,5,10].find(value=>value*magnitude>=rough)*magnitude;
 const top=Math.max(step,Math.ceil(peak/step)*step);
 return Array.from({length:top/step+1},(_,index)=>index*step);
}

const qcCostClosureTrendTitle='整改完成与闭环';
const qcCostTrendSources={
 '立项与执行':{summary:'计划数和执行进度分别取自以下两个模块。',items:[
  ['计划立项','取产品链整体普通和专项整改年度目标，按季、月均分。'],
  ['实际立项、进行中','两项数量均取自运营罗盘的「项目管理」模块。']
 ]},
 [qcCostClosureTrendTitle]:{summary:`按整改完成日期统计${qcAccountSource.emphasis}中的项目，其中整改有效的计入闭环数。`,...qcAccountSource}
};
// 无完成项目时没有闭环率，折线在该处断开。
function qcCostTrendLine(levels,key){
 let command='M',path='';
 levels.forEach((level,i)=>{
  if(level==null){command='M';return}
  path+=command+(i+.5)*100/levels.length+','+(100-level)+' ';
  command='L';
 });
 return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
  <path data-qc-trend-series="${key}" d="${path}" vector-effect="non-scaling-stroke"/></svg>`;
}

function qcCostTrendChart(title,series,points,selected){
 if(!points.length)return '';
 const visible=item=>item.key!=='planned'||points.some(p=>Number.isFinite(p.values.planned));
 const bars=series.slice(0,2).filter(visible);
 const line=series[2]??{key:'rate',label:'整改闭环率'};
 const rate=line.key==='rate';
 const ticks=qcCostTrendScale(Math.max(...points.flatMap(({values})=>series.map(({key})=>values[key]))),rate);
 const maximum=ticks.at(-1);
 const levels=points.map(({values})=>{
  if(rate)return values.closed?values.effective*100/values.closed:null;
  return values[line.key]==null?null:values[line.key]*100/maximum;
 });
 const grid=ticks.map(tick=>`<div class="qc-trend-gridline" style="bottom:${tick/maximum*100}%"><span>${tick}</span></div>`).join('');
 const axis=rate?[0,25,50,75,100].map(tick=>`<span class="qc-trend-percent" style="bottom:${tick}%">${tick}%</span>`).join(''):'';
 const legend=[...bars,line].map(({key,label})=>{
  const mark=`<i class="${key===line.key?'qc-line-key':'qc-bar-key'}" data-qc-trend-series="${key}" aria-hidden="true"></i>${label}`;
  if(key==='rate')return `<span title="整改闭环率 = 整改闭环数 ÷ 整改完成数 × 100%">${mark}</span>`;
  return `<button type="button" data-qc-cost-metric="${key}" aria-pressed="${selected===key}" aria-label="查看${label}明细">${mark}</button>`;
 }).join('');
 const columnsHtml=points.map((point,index)=>{
  const {label,values}=point,date=salesComboDate(point);
  const level=levels[index];
  const items=series.filter(visible).map(({key,label})=>[key,label,values[key]==null?'—':values[key]+' 项']);
  if(rate)items.push([line.key,line.label,level==null?'—':fmt(level,1)+'%']);
  const accessible=[label,date,...items.map(([,label,value])=>label+' '+value)].join('，');
  const tooltipRows=items.map(([key,label,value])=>
   `<span><i data-qc-trend-series="${key}"></i>${label}<b>${value}</b></span>`
  ).join('');
  const columns=bars.map(({key})=>`<i data-qc-trend-series="${key}" style="height:${(values[key]??0)*100/maximum}%"></i>`).join('');
  const marker=level==null?'':`<i class="qc-trend-marker" data-qc-trend-series="${line.key}" style="bottom:${level}%"></i>`;
  return `<div class="qc-trend-point" tabindex="0" role="group" aria-label="${esc(accessible)}">
   <div class="qc-trend-bars" aria-hidden="true">${columns}</div>${marker}
   <span class="qc-trend-x" aria-hidden="true">${label}</span>
   <div class="qc-trend-tip${index>=points.length/2?' qc-trend-tip-end':''}" aria-hidden="true"><strong>${date}</strong>${tooltipRows}</div>
  </div>`;
 }).join('');
 const range=salesComboDate(points.at(-1));
 const help=qcRuleHelpButton('查看'+title+'数据来源',qcCostTrendSources[title],'','数据来源');
 return `<article class="qc-cost-chart"><div class="qc-trend-heading"><div class="qc-trend-title"><h3>${title}</h3>${help}</div><small>${range}</small></div>
  <div class="qc-trend-legend" role="group" aria-label="${title}指标">${legend}</div>
  <div class="qc-trend-unit">项目数（项）${rate?'<span>闭环率</span>':''}</div>
  <div class="qc-trend-plot${rate?' qc-trend-dual':''}">${grid}${axis}
   <div class="qc-trend-points">${columnsHtml}</div>${qcCostTrendLine(levels,line.key)}</div></article>`;
}
