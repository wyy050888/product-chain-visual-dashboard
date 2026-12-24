// 按所选截止日回看，自定义日期区间逐日展示，当前月、季、年累计到截止日。
function salesComboPeriods(mode,start,end,windowSize){
 if(mode==='day'){
  return Array.from({length:aiFlowDayDiff(start,end)+1},(_,i)=>{
   const date=shiftDate(start,i);
   return {start:date,end:date,label:date.slice(5).replace('-','/')};
  });
 }
 const step={month:1,quarter:3,year:12}[mode];
 const limit=windowSize??{month:12,quarter:8,year:5}[mode],firstYear=dashboardYears()[0];
 // 固定窗口以截止日所在的自然月、季、年为末期，跨年时保留全部刻度。
 const monthIndex=Number(end.slice(5,7))-1;
 const anchor=windowSize?dateRangeMonthShift(end.slice(0,7),-(monthIndex%step)):start.slice(0,7);
 const periods=[];
 for(let i=0;i<limit;i++){
  const month=dateRangeMonthShift(anchor,-i*step),year=month.slice(0,4);
  if(!windowSize&&+year<firstYear)break;
  const label=mode==='year'?year+'年':mode==='quarter'?year.slice(2)+'Q'+Math.ceil(+month.slice(5)/3):month.slice(2).replace('-','/');
  periods.unshift({start:month+'-01',end:i?shiftDate(dateRangeMonthShift(month,step)+'-01',-1):end,label});
 }
 return periods;
}

function salesComboModel(mode,points,newProducts=false){
 const title=newProducts?'新品销售趋势':'销售趋势';
 const series=[
  {key:'gsv',name:newProducts?'新品GSV':'GSV',unit:'万',digits:1},
  ...(newProducts?[{key:'share',name:'新品GSV占比',unit:'%',digits:1}]:[]),
  {key:'margin',name:'利润率',unit:'%',digits:1}
 ];
 return {mode,points,title,series,newProducts,scale:points.length?salesComboScale(points):null};
}

function salesComboText(value,{unit,digits}){
 if(value===null)return '—';
 return fmt(value,digits)+unit;
}
function salesComboDate({start,end}){
 const show=date=>date.slice(2).replaceAll('-','/');
 return start===end?show(end):show(start)+' — '+show(end);
}

// 左轴为万元，占比和利润率共用右侧百分比轴。
function salesComboScale(points){
 const amounts=points.map(p=>p.gsv??0),lines=points.flatMap(p=>[p.margin??0,p.share??0]);
 function nice(value){
  if(value<=0)return 1;
  const base=10**Math.floor(Math.log10(value));
  return [1,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*base>=value)*base;
 }
 const span=values=>{
  const min=Math.min(...values,0),max=Math.max(0,...values);
  return max-min?-min/(max-min):0;
 };
 const below=Math.min(4,Math.ceil(Math.max(span(amounts),span(lines))*5));
 const step=values=>nice(Math.max(Math.max(...values)/(5-below),-Math.min(...values)/(below||1))*1.04);
 const money=step(amounts),right=Math.ceil(step(lines)),zero=100-20*below;
 const y=(p,key)=>p[key]===null?null:+(zero-p[key]*20/(key==='gsv'?money:right)).toFixed(3);
 return {money,right,zero,below,y};
}

// 上市数与动销数共用图表的周期列。
function salesComboSpuAxis(mode,points,crossYear){
 const columns=points.map((p,i)=>{
  const month=Number(p.start.slice(5,7));
  const year=crossYear&&(i===0||month===1)?`<time>${p.start.slice(2,4)}年</time>`:'';
  const label=mode==='month'?year+month+'<small>月</small>':p.label;
  const cell=(key,value)=>`<b data-nsp-${key}${value===0?' class="is-zero"':''}>${value}</b>`;
  return `<div class="nsp-trend-period"><span>${label}</span>${cell('fresh',p.fresh)}${cell('sold',p.count)}</div>`;
 });
 return `<div class="nsp-trend-axis nsp-spu-axis">${columns.join('')}</div>`;
}

function salesComboChart({mode,points,scale,title,series,newProducts}){
 const heading='<h4>'+title+'</h4>';
 if(!points.some(p=>p.count||p.fresh))return `<section class="nsp-sales-trend" aria-label="${title}">${heading}<div class="empty">暂无${newProducts?'新品':''}销售数据</div></section>`;
 const {money,right,zero,below,y}=scale;
 const x=i=>((i+.5)*100/points.length).toFixed(4);
 const legend=series.map(({key,name})=>`<div class="nsp-trend-metric" data-trend-key="${key}"><span>${name}</span><strong></strong></div>`).join('');
 const ticks=Array.from({length:6},(_,i)=>{
  const t=5-below-i,line=t*right;
  return `<div class="nsp-trend-tick${t?'':' zero'}" style="top:${i*20}%">
   <span>${fmt(t*money,money%1?Math.min(4,Math.max(1,1-Math.floor(Math.log10(money)))):0)}万</span>
   <span>${line}%</span>
  </div>`;
 }).join('');
 const bars=points.map((p,i)=>{
  const top=y(p,'gsv');
  return top===null?'':`<i style="left:${x(i)}%;top:${Math.min(top,zero)}%;height:${Math.abs(top-zero)}%"></i>`;
 }).join('');
 const lines=series.slice(1).map(({key})=>{
  let path='',dots='';
  points.forEach((p,i)=>{
   const top=y(p,key);
   if(top===null)return;
   path+=(i&&points[i-1][key]!==null?'L':'M')+x(i)+' '+top;
   if(points.length<=16||(points[i-1]?.[key]==null&&points[i+1]?.[key]==null)){
    dots+=`<i style="left:${x(i)}%;top:${top}%"></i>`;
   }
  });
  return `<div data-trend-key="${key}"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${path}" vector-effect="non-scaling-stroke"/></svg>${dots}<em hidden></em></div>`;
 }).join('');
 const steps=points.length<=12?points.length-1:6;
 const firstYear=points[0].start.slice(0,4);
 const crossYear=mode==='month'&&!points.at(-1).end.startsWith(firstYear);
 const caption=mode==='month'&&!crossYear?firstYear+' 年':'周期';
 const axis=newProducts?salesComboSpuAxis(mode,points,crossYear):'<div class="nsp-trend-axis">'+Array.from({length:steps+1},(_,i)=>{
  const index=Math.round(i*(points.length-1)/(steps||1));
  return '<span style="left:'+x(index)+'%">'+points[index].label+'</span>';
 }).join('')+'</div>';
 return `<section class="nsp-sales-trend" aria-label="${title}" data-trend-mode="${mode}" data-preserve-terms data-metric-help-disabled>
  <div class="nsp-trend-title">${heading}<span></span></div>
  <div class="nsp-trend-body" tabindex="0" role="slider" aria-label="${title}，左右键切换日期" aria-valuemin="1" aria-valuemax="${points.length}" style="--periods:${points.length}">
   <div class="nsp-trend-legend">${legend}</div>
   <div class="nsp-trend-frame${crossYear?' is-cross-year':''}" aria-hidden="true">
    ${ticks}
    ${newProducts?`<div class="nsp-axis-caption">${caption}<b>新品上市数</b><b>新品动销数</b></div>`:''}
    <div class="nsp-trend-window">
     <div class="nsp-trend-plot">
      <div data-trend-key="gsv">${bars}</div>${lines}
      ${axis}
     </div>
    </div>
   </div>
  </div></section>`;
}

function bindSalesCombo(root,{points,scale,series}){
 const body=root.querySelector('.nsp-trend-body');
 if(!body)return;
 const plot=body.querySelector('.nsp-trend-plot'),labels=body.querySelectorAll('strong');
 const markers=plot.querySelectorAll('em'),last=points.length-1;
 const columns=plot.querySelectorAll('.nsp-trend-period');
 let active=-1;
 function select(index){
  const i=Math.max(0,Math.min(last,index));
  if(active===i)return;
  columns[active]?.classList.remove('is-current');
  active=i;
  const p=points[i],date=salesComboDate(p),text=[date];
  root.querySelector('.nsp-trend-title span').textContent=date;
  body.style.setProperty('--cursor',(i+.5)*100/points.length+'%');
  if(columns[i]){
   columns[i].classList.add('is-current');
   text.push('新品上市数 '+p.fresh+'个','新品动销数 '+p.count+'个');
  }
  series.forEach((s,k)=>{
   const value=p[s.key],formatted=salesComboText(value,s);
   labels[k].textContent=formatted;
   text.push(s.name+' '+formatted);
   if(k){
    markers[k-1].hidden=value===null;
    if(value!==null)markers[k-1].style.top=scale.y(p,s.key)+'%';
   }
  });
  body.setAttribute('aria-valuenow',i+1);
  body.setAttribute('aria-valuetext',text.join('，'));
 }
 plot.onpointermove=plot.onpointerdown=e=>{
  const rect=plot.getBoundingClientRect();
  if(rect.width)select(Math.floor((e.clientX-rect.left)*points.length/rect.width));
 };
 plot.onpointerleave=e=>{if(e.pointerType==='mouse')select(last)};
 body.onkeydown=e=>{
  const index={ArrowLeft:active-1,ArrowRight:active+1,Home:0,End:last}[e.key];
  if(Number.isInteger(index)){
   e.preventDefault();select(index);
   const viewport=plot.parentElement;
   if(columns[active]&&viewport.scrollWidth>viewport.clientWidth){
    const cell=columns[active].getBoundingClientRect(),area=viewport.getBoundingClientRect();
    viewport.scrollLeft+=Math.min(0,cell.left-area.left)+Math.max(0,cell.right-area.right);
   }
  }
 };
 select(last);
}
