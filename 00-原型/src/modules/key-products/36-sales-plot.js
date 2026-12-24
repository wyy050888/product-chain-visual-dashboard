// 同一份指标定义驱动图例、双轴、提示及明细。空值断线，零值正常绘制。
const kpmTrendMetrics={
 spu:['动销 SPU 数','个',0,'月均 SPU 数'],sku:['动销 SKU 数','个',0,'月均 SKU 数'],fresh:['新品上市数','个',0],
 gsv:['GSV','w',1],eff:['单品品效','w',2],price:['平均客单价','元',2],margin:['利润率','%',1],share:['新品 GSV 占比','%',1]
};
const kpmTrendSeries=['gsv','margin','share'];
function salesTrendMetricName(metrics,key,monthlyAverage){
 if(monthlyAverage&&metrics[key][3])return metrics[key][3];
 return metrics[key][0];
}
function salesTrendValue(metrics,point,key,withUnit=false){
 const value=point.values[key],[,unit,digits]=metrics[key];
 if(!Number.isFinite(value))return '—';
 return fmt(value,digits)+(withUnit||unit==='%'?unit:'');
}
function kpmTrendAxis(metrics,points,keys,top,bottom){
 const values=points.flatMap(p=>keys.map(k=>p.values[k])).filter(Number.isFinite);
 const low=Math.min(0,...values),high=Math.max(0,...values);
 const rough=(high-low||4)/4,scale=10**Math.floor(Math.log10(rough));
 const unit=metrics[keys[0]][1];
 const step=Math.max(unit==='个'?1:.01,Math.ceil(rough/scale)*scale);
 const from=Math.floor(low/step),to=Math.max(Math.ceil(high/step),from+4);
 const y=value=>bottom-(value/step-from)*(bottom-top)/(to-from);
 const ticks=Array.from({length:to-from+1},(_,i)=>{
  const v=(from+i)*step;
  return {y:y(v),label:fmt(v,step>=1?0:step>=.1?1:2)+unit};
 });
 return {y,ticks};
}
function kpmTrendPath(pts){
 let d='M'+pts[0].join(' ');
 for(let i=1;i<pts.length;i++){
  const [x,y]=pts[i-1],[u,v]=pts[i],before=pts[i-2]||pts[i-1],after=pts[i+1]||pts[i];
  const d1=(y-before[1])*(v-y)>0?(v-before[1])/6:0,d2=(after[1]-v)*(v-y)>0?(after[1]-y)/6:0;
  d+=' C'+(x+(u-x)/3)+' '+(y+d1)+' '+(u-(u-x)/3)+' '+(v-d2)+' '+u+' '+v;
 }return d;
}

function kpmTrendLine(key,points,x,axis,mark){
 const share=key==='share',color=share?'var(--kpt-share)':'var(--kpt-line)';
 const paths=[],dots=[];
 let segment=[];
 const finish=()=>{if(segment.length)paths.push(kpmTrendPath(segment));segment=[]};
 points.forEach((point,i)=>{
  const {values}=point;
  if(!Number.isFinite(values[key])){finish();return}
  const cx=x(i),y=axis.y(values[key]);
  segment.push([cx,y]);
  dots.push(`<circle ${mark(i)} cx="${cx}" cy="${y}" r="3.3"/>`);
 });
 finish();
 return `<g class="kpt-${key}" fill="white" stroke="${color}" stroke-width="2">
  <path d="${paths.join(' ')}" fill="none" stroke-width="2.4"/>
  ${dots.join('')}</g>`;
}

function kpmDrawSalesPlot(host,points,state,{monthlyAverage,openSpu}){
 const width=host.clientWidth,height=340,bottom=height-10,top=38;
 if(!width)return;
 const metrics=kpmTrendMetrics,keys=kpmTrendSeries.filter(k=>!state.hidden.includes(k));
 const title=key=>salesTrendMetricName(metrics,key,monthlyAverage);
 const caption=key=>title(key)+(['元','w'].includes(metrics[key][1])?' ('+metrics[key][1]+')':'');
 const a=kpmTrendAxis(metrics,points,['gsv'],top,bottom);
 const b=kpmTrendAxis(metrics,points,['margin','share'],top,bottom);
 const measure=document.createElement('canvas').getContext('2d');
 const font=getComputedStyle(host);
 measure.font=font.fontSize+' '+font.fontFamily;
 const textWidth=s=>Math.ceil(measure.measureText(s).width);
 const axisSpace=axis=>Math.max(...axis.ticks.map(t=>textWidth(t.label)))+10;
 const gridStart=axisSpace(a),right=axisSpace(b);
 const left=Math.max(gridStart,...Object.keys(metrics).map(key=>textWidth(caption(key))+18));
 const columnWidth=(width-left-right)/points.length,barWidth=Math.min(52,columnWidth*.46);
 const latest=points.length-1;
 const mark=i=>`data-kpt-mark="${i}" class="${i===latest?'is-current':''}"`;
 const column=i=>`data-kpt-point="${i}"${i===latest?' data-latest':''}`;
 const x=i=>left+columnWidth*(i+.5);
 const bars=keys.includes('gsv')?points.map(({values},i)=>{
  if(!Number.isFinite(values.gsv))return '';
  const y=a.y(values.gsv),zero=a.y(0);
  return `<rect x="${x(i)-barWidth/2}" y="${Math.min(y,zero)}" width="${barWidth}" height="${Math.abs(zero-y)}" rx="4" ${mark(i)}/>`;
 }).join(''):'';
 const plot=`<svg width="100%" height="${height}" aria-hidden="true">
  <defs>
   <linearGradient id="kpt-fill" x2="0" y2="1"><stop stop-color="#70aaff"/><stop offset="1" stop-color="#c4deff"/></linearGradient>
   <linearGradient id="kpt-fill-latest" x2="0" y2="1"><stop stop-color="#5093f7"/><stop offset="1" stop-color="#afcfff"/></linearGradient>
  </defs>
  <line x1="${x(latest)}" x2="${x(latest)}" y1="${top-6}" y2="${bottom}" stroke="#abc3ec" stroke-dasharray="3 3"/>
  ${a.ticks.map(t=>`<path d="M${gridStart} ${t.y}H${width-right}" stroke="#e3ebf6" stroke-dasharray="${t.y===bottom?'none':'4 4'}"/>
   <text x="0" y="${t.y+4}" text-anchor="start">${t.label}</text>`).join('')}
  ${b.ticks.map(t=>`<text x="${width-1}" y="${t.y+4}" text-anchor="end">${t.label}</text>`).join('')}
  ${bars}
  ${keys.filter(key=>key!=='gsv').map(key=>kpmTrendLine(key,points,x,b,mark)).join('')}</svg>`;
 const year=points[0].start.slice(0,4);
 const row=key=>{
  const name=key?caption(key):points.at(-1).end.startsWith(year)?year+' 年':'周期';
  const link=key==='spu'&&openSpu;
  return `<div class="kpt-row"><span>${name}</span>${points.map((p,i)=>{
   const label=p.caption+(key?title(key)+salesTrendValue(metrics,p,key,true):'');
   const value=key?salesTrendValue(metrics,p,key):p.label;
   const cell=column(i)+(key&&p.values[key]===0?' data-zero':'');
   return link?`<button type="button" class="kpm-spu-link" ${cell} aria-label="${label}，查看商品明细跳转说明">${value}</button>`
    :`<span ${cell}>${value}</span>`;
  }).join('')}</div>`;
 };
 const zones=points.map((p,i)=>`<span role="img" tabindex="0" ${column(i)} aria-label="${p.caption} ${keys.map(k=>title(k)+salesTrendValue(metrics,p,k,true)).join(' ')}"></span>`).join('');
 host.style.setProperty('--kpt-cols',`${left}px repeat(${points.length},minmax(0,1fr)) ${right}px`);
 host.style.setProperty('--kpt-right',right+'px');
 host.style.setProperty('--kpt-step',columnWidth+'px');
 host.innerHTML=`<div class="kpt-graph">${plot}<div class="kpt-zones">${zones}</div><div class="kpt-tip" hidden></div></div>
  ${['','spu','sku','fresh','eff','price'].map(row).join('')}
  <div id="kpt-extra" ${state.more?'':'hidden'}>${kpmTrendSeries.map(row).join('')}</div>`;
 kpmTrendHover(host,points,keys,x);
}

function kpmTrendHover(host,points,keys,x){
 const tip=host.querySelector('.kpt-tip'),viewport=host.parentElement;
 const card=host.closest('.kpt-card'),date=card.querySelector('.kpt-date');
 const legend=card.querySelectorAll('[data-kpt-series]');
 function showSummary(point){
  date.textContent=salesComboDate(point);
  for(const button of legend){
   button.querySelector('b').textContent=salesTrendValue(kpmTrendMetrics,point,button.dataset.kptSeries,true);
  }
 }
 function resetHover(){
  tip.hidden=true;
  host.querySelectorAll('.kpt-hover').forEach(el=>el.classList.remove('kpt-hover'));
 }
 function clear(){
  resetHover();
  showSummary(points.at(-1));
 }
 clear();
 function show(target){
  if(!target)return clear();
  resetHover();
  const i=+target.dataset.kptPoint,p=points[i];
  showSummary(p);
  host.querySelectorAll('[data-kpt-point="'+i+'"]').forEach(el=>el.classList.add('kpt-hover'));
  if(!target.closest('.kpt-zones'))return;
  tip.innerHTML=`<header><b>${p.caption}</b>${p.partial?'截至 '+p.end.slice(5).replace('-','/'):''}</header>`+
   keys.map(k=>`<div data-series="${k}"><span>${kpmTrendMetrics[k][0]}</span><b>${salesTrendValue(kpmTrendMetrics,p,k,true)}</b></div>`).join('');
  tip.hidden=false;
  const {scrollLeft,clientWidth}=viewport;
  const delta=target.offsetWidth/2+8,limit=scrollLeft+clientWidth-tip.offsetWidth;
  const position=x(i)+delta<=limit?x(i)+delta:x(i)-delta-tip.offsetWidth;
  tip.style.left=Math.max(scrollLeft,Math.min(position,limit))+'px';
 }
 host.onpointerover=event=>show(event.target.closest('[data-kpt-point]'));
 host.onpointerleave=clear;
 for(const cell of host.querySelectorAll('.kpt-zones [tabindex],.kpm-spu-link')){
  cell.onfocus=()=>show(cell);
  cell.onblur=clear;
 }
 // 窄屏键盘切换触发自动横滚后，按新的可视区域重新放置提示。
 viewport.onscroll=()=>show(host.querySelector('[data-kpt-point].kpt-hover:focus-visible'));
 host.onkeydown=event=>{if(event.key==='Escape')clear()};
}
