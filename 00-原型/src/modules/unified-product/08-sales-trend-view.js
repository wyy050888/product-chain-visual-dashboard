// 产品管理只切换可见系列，表格始终保留其余五项。
function salesTrendControls(state){
 const legend=kpmTrendSeries.map(key=>`<button type="button" data-kpt-series="${key}" aria-pressed="${!state.hidden.includes(key)}"><i></i><span>${kpmTrendMetrics[key][0]}</span><b></b></button>`).join('');
 return `<div class="kpt-card">
  <header class="kpm-statistics-heading"><h3 id="kpm-sales-heading">产品经营趋势</h3><span class="kpt-date"></span>
   <div class="kpt-pickers" data-metric-help-disabled>${legend}</div>
  </header>
  <div class="kpt-scroll"><div class="kpt-plot" data-metric-help-disabled></div></div>
  <button type="button" class="kpt-more" aria-expanded="${state.more}" aria-controls="kpt-extra">${state.more?'收起':'展开'}更多指标</button>
 </div>`;
}

function mountSalesTrend(trend,state,points,options){
 dashboardRenderMarkup(trend,salesTrendControls(state));
 function renderTrend(){
  const plot=trend.querySelector('.kpt-plot');
  plot.style.setProperty('--kpt-count',points.length);
  trend.kptObserver?.disconnect();
  const viewport=plot.parentElement;
  let width=0;
  // 首次绘制和容器缩放共用尺寸通知，避免插入卡片时同步布局整页。
  trend.kptObserver=new ResizeObserver(()=>{
   if(!viewport.isConnected||width===viewport.clientWidth)return;
   width=viewport.clientWidth;
   if(!width)return;
   const overflow=plot.clientWidth-width;
   kpmDrawSalesPlot(plot,points,state,options);
   // 窄屏首次进入时露出最新一期。
   if(overflow>0)viewport.scrollLeft=overflow;
  });
  trend.kptObserver.observe(viewport);
 }
 trend.onclick=event=>{
  const button=event.target.closest('button');
  if(!button)return;
  const {kptPoint:index,kptSeries:key}=button.dataset;
  if(button.matches('.kpm-spu-link'))return options.openSpu?.(points[index]);
  if(key){
   const visible=state.hidden.includes(key);
   if(!visible&&state.hidden.length===kpmTrendSeries.length-1)return;
   state.hidden=visible?state.hidden.filter(id=>id!==key):[...state.hidden,key];
   button.setAttribute('aria-pressed',visible);
   kpmDrawSalesPlot(trend.querySelector('.kpt-plot'),points,state,options);
  }else if(button.matches('.kpt-more')){
   state.more=!state.more;
   button.setAttribute('aria-expanded',state.more);
   button.textContent=(state.more?'收起':'展开')+'更多指标';
   trend.querySelector('#kpt-extra').hidden=!state.more;
  }
 };
 renderTrend();
}
