// 同一项目和自然日生成相同的样例销量、退货数，切换截止日时重叠日期一致。
function qcReturnDays(row,end){
 const seed=Number(row.id.slice(1))+(row.type==='old'?23:0);
 return Array.from({length:60},(_,index)=>{
  const date=shiftDate(end,index-59),day=Date.parse(date)/86400000;
  const elapsed=row.started?day-Date.parse(row.started)/86400000:-1;
  const baseline=elapsed<0?row.before:row.before+(row.trend.at(-1)-row.before)*Math.min(1,elapsed/20);
  const sales=130+(day*17+seed*31)%190;
  const returns=Math.round(sales*Math.max(0,baseline+1.1*Math.sin(day*.64+seed)+.6*Math.sin(day*.19))/100);
  return {date,sales,returns};
 });
}
function qcReturnMonths(days){
 const months=new Map();
 for(const {date,sales,returns} of days){
  const key=date.slice(0,7),bucket=months.get(key)||{date:key,sales:0,returns:0};
  bucket.sales+=sales;bucket.returns+=returns;months.set(key,bucket);
 }
 return [...months.values()];
}
function qcReturnPlot(points,mini=false,popupWidth=0){
 const rates=points.map(p=>100*p.returns/p.sales);
 const max=Math.max(2,Math.ceil(Math.max(...rates)/2)*2);
 const width=mini?104:popupWidth||440,height=mini?32:popupWidth?234:170;
 const left=mini?2:40,right=width-(mini?2:17),top=mini?3:12,bottom=height-(mini?3:28);
 const x=i=>left+(right-left)*i/(points.length-1),y=v=>bottom-(bottom-top)*v/max;
 const line=rates.map((v,i)=>x(i).toFixed(1)+','+y(v).toFixed(1)).join(' ');
 const axes=mini?'':[0,max/2,max].map(v=>`<path d="M${left} ${y(v)}H${right}" stroke="#e1e8f1"/><text x="33" y="${y(v)+4}" text-anchor="end">${v}%</text>`).join('');
 const ticks=mini?'':points.map((p,i)=>{
  if(points.length>5&&i%15!==0&&i!==points.length-1)return '';
  const anchor=i===0?'start':i===points.length-1?'end':'middle';
  return `<text x="${x(i)}" y="${height-8}" text-anchor="${anchor}">${p.date.length===7?p.date:p.date.slice(5)}</text>`;
 }).join('');
 const dots=mini?'':rates.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="${rates.length>5?3:4}" fill="#3079cb" fill-opacity="${rates.length>5?.12:1}">${popupWidth?'':`<title>${points[i].date} · ${fmt(v,1)}%</title>`}</circle>`).join('');
 // 每个数据点占据左右相邻点中线之间的区域，鼠标无需对准圆点。
 const hitZones=popupWidth?points.map((_,i)=>{
  const from=x(Math.max(0,i-.5)),to=x(Math.min(points.length-1,i+.5));
  return `<rect data-return-index="${i}" x="${from}" y="${top}" width="${to-from}" height="${bottom-top}" fill="transparent"/>`;
 }).join(''):'';
 const guide=popupWidth?`<line class="qc-return-guide" y1="${top}" y2="${bottom}"/>`:'';
 return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="退货率趋势">${axes}<polygon points="${left},${bottom} ${line} ${right},${bottom}" fill="#e9f3ff"/>${guide}<polyline points="${line}" fill="none" stroke="#327dca" stroke-width="2" stroke-linejoin="round"/>${dots}${ticks}${hitZones}</svg>`;
}
function qcMountReturnPlot(popup,points){
 const plot=popup.querySelector('.qc-return-plot'),id=popup.id+'-tip';
 plot.innerHTML=qcReturnPlot(points,false,plot.clientWidth)+`<span id="${id}" class="qc-return-tip" role="tooltip" data-metric-help-disabled hidden><time></time>退货率 <b></b></span>`;
 const tip=plot.querySelector('[role="tooltip"]'),guide=plot.querySelector('line'),dots=plot.querySelectorAll('circle');
 const dateText=tip.querySelector('time').appendChild(document.createTextNode(''));
 const rateText=tip.querySelector('b').appendChild(document.createTextNode(''));
 const view=plot.querySelector('svg').viewBox.baseVal;
 plot.style.aspectRatio=view.width+' / '+view.height;
 plot.removeAttribute('aria-describedby');
 let index=-1;
 function hide(){
  if(index===-1)return;
  dots[index].classList.remove('is-current');index=-1;tip.hidden=true;
  guide.style.visibility='hidden';plot.removeAttribute('aria-describedby');
 }
 function inspect(next){
  if(index===next)return;
  if(index===-1){
   tip.hidden=false;guide.style.visibility='visible';plot.setAttribute('aria-describedby',id);
  }else dots[index].classList.remove('is-current');
  index=next;
  const dot=dots[index],point=points[index];
  dot.classList.add('is-current');
  const cx=dot.getAttribute('cx'),x=100*Number(cx)/view.width,y=100*Number(dot.getAttribute('cy'))/view.height;
  guide.setAttribute('x1',cx);guide.setAttribute('x2',cx);
  dateText.data=presentationDateText(point.date);
  rateText.data=fmt(100*point.returns/point.sales,1)+'%';
  // 使用图内坐标定位，避免移动鼠标时同步测量整个页面布局。
  tip.style.left=x+'%';tip.style.top=y+'%';
  tip.style.transform=`translate(${x>50?'calc(-100% - 12px)':'12px'}, -${y}%)`;
 }
 plot.onpointerover=event=>{
  const zone=event.target.closest('[data-return-index]');
  if(zone)inspect(Number(zone.dataset.returnIndex));else hide();
 };
 plot.onpointerleave=plot.onblur=hide;
 plot.onfocus=()=>inspect(points.length-1);
 plot.onkeydown=event=>{
  if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
  event.preventDefault();inspect(Math.max(0,Math.min(points.length-1,index+(event.key==='ArrowRight'?1:-1))));
 };
}
function qcReturnCell(row,end){
 const id='qc-return-'+row.id;
 return `<span class="qc-return-cell" data-ui-cell-inline data-qc-return-id="${row.id}" data-end="${end}"><button type="button" class="qc-return-trigger" aria-haspopup="dialog" aria-controls="${id}" aria-label="查看${esc(row.product)}近60天退货率">${qcReturnPlot(qcReturnDays(row,end),true)}</button><span id="${id}" popover="auto" role="dialog" aria-label="近60天退货率" class="qc-return-popup"></span></span>`;
}
function qcBindReturnCharts(host){
 let active,days,closeTimer;
 function show(cell){
  clearTimeout(closeTimer);
  const popup=cell.querySelector('.qc-return-popup');
  if(popup.matches(':popover-open'))return;
  if(active?.matches(':popover-open'))active.hidePopover();
  const row=qcCorrectionSamples.find(item=>item.id===cell.dataset.qcReturnId);
  days=qcReturnDays(row,cell.dataset.end);
  popup.innerHTML=`<span class="qc-return-header">
   <span class="qc-return-heading"><strong>${esc(row.product)} · 退货率</strong><small>${days[0].date} — ${days.at(-1).date}</small></span>
   <span class="period-segment" role="group" aria-label="退货率趋势周期"><button type="button" data-return-mode="day" aria-pressed="true">日</button><button type="button" data-return-mode="month" aria-pressed="false">月</button></span>
  </span><span class="qc-return-plot" tabindex="0" role="group" aria-label="退货率数据点，使用左右方向键查看"></span>`;
  active=popup;popup.showPopover();
  qcMountReturnPlot(popup,days);
  const rect=cell.getBoundingClientRect(),bounds=popup.getBoundingClientRect();
  popup.style.left=Math.max(6,Math.min(rect.right-bounds.width,document.documentElement.clientWidth-bounds.width-6))+'px';
  popup.style.top=(rect.bottom+bounds.height+4<=innerHeight?rect.bottom+3:Math.max(4,rect.top-bounds.height-3))+'px';
 }
 for(const event of ['pointerover','focusin'])host.addEventListener(event,e=>{
  const cell=e.target.closest('.qc-return-cell');if(cell)show(cell);
 });
 for(const event of ['pointerout','focusout'])host.addEventListener(event,e=>{
  const cell=e.target.closest('.qc-return-cell');
  if(cell&&!cell.contains(e.relatedTarget)){
   clearTimeout(closeTimer);
   closeTimer=setTimeout(()=>cell.querySelector('.qc-return-popup:popover-open')?.hidePopover(),200);
  }
 });
 host.addEventListener('click',event=>{
  const mode=event.target.closest('[data-return-mode]');
  if(mode){
   const popup=mode.closest('.qc-return-popup');
   qcMountReturnPlot(popup,mode.dataset.returnMode==='month'?qcReturnMonths(days):days);
   for(const b of popup.querySelectorAll('[data-return-mode]'))b.setAttribute('aria-pressed',String(b===mode));
  }else if(event.target.closest('.qc-return-trigger'))show(event.target.closest('.qc-return-cell'));
 });
}
