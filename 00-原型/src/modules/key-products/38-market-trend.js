let kpmSelectedMarket='';
const kpmRankText=rank=>rank==null?'—':'第 '+rank+' 名';
const kpmMarketMiss=p=>p?.rank!=null&&p.limit!=null&&p.rank>p.limit;
function kpmMountMarket(root,period,end){
 const model=kpmMarketModel(period,end);
 root.hidden=!model;
 if(!model)return;
 const {cards,latest}=model;
 const date=latest?'数据更新至 '+latest.slice(0,4)+' 年 '+Number(latest.slice(5,7))+' 月':'';
 const help=nspKpiHelp('市占率排名','取数智罗盘「竞品洞察 · 品牌份额」。日和月按月展示，季、年按期间销售额汇总。名次不超过当年目标即达标。');
 const name=c=>esc(c.brand)+' · '+esc(c.category);
 const key=c=>JSON.stringify([c.brand,c.category]);
 root.innerHTML=`<h4>市占率排名${help}<span class="pt-market-period">${date}</span></h4>
  <dl>${cards.map((c,i)=>`<div><dt><button type="button" data-market-card="${i}">${name(c)}</button></dt>
   <dd><b class="${kpmMarketMiss(c.current)?'target-missed':''}">${kpmRankText(c.current?.rank)}</b>
   <small>${c.current?.limit!=null?'年度目标 TOP '+c.current.limit:''}</small></dd></div>`).join('')}</dl>
  <div class="kpm-market-chart" data-metric-help-disabled></div>`;
 const buttons=root.querySelectorAll('[data-market-card]');
 function select(i){
  const card=cards[i];
  kpmSelectedMarket=key(card);
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
  const chart=root.querySelector('.kpm-market-chart');
  chart.innerHTML=`<div class="km-head"><strong>市占率趋势</strong><span>${name(card)}</span>
   <div class="km-legend"><i></i>市占率<i></i>排名未达年度目标</div></div>
   <div class="km-scroll">${card.points.length?kpmMarketPlot(card.points):'<div class="km-empty">暂无市占率数据</div>'}</div>`;
  if(card.points.length)kpmMarketHover(chart.querySelector('.km-scroll'),card.points);
 }
 root.onclick=e=>{
  const button=e.target.closest('[data-market-card]');
  if(button)select(+button.dataset.marketCard);
 };
 select(Math.max(0,cards.findIndex(c=>key(c)===kpmSelectedMarket)));
}

function kpmMarketPlot(points){
 const axis=kpmTrendAxis({market:['市占率','%',1]},points.map(p=>({values:{market:p.share}})),['market'],0,240);
 const paths=[];
 let segment=[];
 const finish=()=>{if(segment.length)paths.push(segment);segment=[]};
 points.forEach((p,i)=>{
  if(p.share==null)return finish();
  segment.push([i*100+50,axis.y(p.share)]);
 });
 finish();
 const curves=paths.map(pts=>{
  const d=kpmTrendPath(pts);
  return `<path d="${d} V240 H${pts[0][0]} Z" fill="url(#km-area)"/><path d="${d}" fill="none" stroke="#2876ff" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`;
 }).join('');
 const singleYear=points[0].start.slice(0,4)===points.at(-1).end.slice(0,4);
 return `<div class="km-plot" style="--km-count:${points.length}">
  <div class="km-grid">${axis.ticks.map(t=>`<span style="top:${t.y}px">${t.label}</span>`).join('')}
   <svg width="100%" height="240" aria-hidden="true" viewBox="0 0 ${points.length*100} 240" preserveAspectRatio="none">
    <defs><linearGradient id="km-area" x2="0" y2="1"><stop stop-color="#468aff" stop-opacity=".2"/><stop offset="1" stop-color="#468aff" stop-opacity=".01"/></linearGradient></defs>
    ${curves}</svg>
   ${paths.length?'':'<div class="km-empty">暂无市占率数据</div>'}
  </div>
  <div class="km-labels"><span>${singleYear?points[0].start.slice(0,4)+' 年':'周期'}</span><span>排名</span></div>
  <div class="km-points">${points.map((p,i)=>`<div tabindex="0" role="img" data-market-point="${i}" aria-label="${p.caption} 市占率 ${kpmShareText(p.share)}，排名 ${kpmRankText(p.rank)}">
   ${p.share==null?'':`<i style="top:${axis.y(p.share)}px"></i>`}
   <span>${p.label}</span><span class="${kpmMarketMiss(p)?'target-missed':''}">${kpmRankText(p.rank)}</span></div>`).join('')}</div>
  <div class="kpt-tip" hidden></div></div>`;
}
function kpmShareText(value){return value==null?'—':fmt(value,1)+'%'}
function kpmMarketHover(viewport,points){
 const tip=viewport.querySelector('.kpt-tip');
 const cells=viewport.querySelectorAll('[data-market-point]');
 const hide=()=>{tip.hidden=true};
 const show=cell=>{
  const i=+cell.dataset.marketPoint,p=points[i],prev=points[i-1];
  const rows=[['market','市占率',kpmShareText(p.share)],['margin','排名',kpmRankText(p.rank)]];
  if(p.limit!=null)rows.push(['share','年度目标','TOP '+p.limit]);
  if(prev&&p.share!=null&&prev.share!=null){
   const delta=Math.round(p.share*10)-Math.round(prev.share*10);
   rows.push(['market','市占率环比',delta?(delta>0?'↑ ':'↓ ')+fmt(Math.abs(delta)/10,1)+' 个百分点':'持平']);
  }
  if(prev&&p.rank!=null&&prev.rank!=null){
   const gain=prev.rank-p.rank;
   rows.push(['margin','排名环比',gain?(gain>0?'↑ ':'↓ ')+Math.abs(gain)+' 名':'持平']);
  }
  const center=cell.getBoundingClientRect().left-viewport.getBoundingClientRect().left+viewport.scrollLeft+cell.offsetWidth/2;
  kpmShowTrendTip(tip,viewport,cell,center,p,rows);
 };
 for(const cell of cells){
  cell.onpointerenter=cell.onfocus=()=>show(cell);
  cell.onpointerleave=cell.onblur=hide;
 }
 viewport.onkeydown=e=>{if(e.key==='Escape')hide()};
 viewport.onscroll=()=>{
  const active=viewport.querySelector('[data-market-point]:focus-visible');
  if(active)show(active);else hide();
 };
 viewport.scrollLeft=viewport.scrollWidth;
}
