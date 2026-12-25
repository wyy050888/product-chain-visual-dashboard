// 销售明细共用字段格式，兼容原部门入口。
function msDeltaContent(label,value,tone=''){
 return '<span class="ms-delta-label">'+esc(label)+'</span> <span class="'+tone+'">'+esc(value)+'</span>';
}
function msRateProgress(r,key='scale'){
 const rate=r[key+'Rate'],deviation=r[key+'Deviation'],label=key==='gsv'?'GSV 达成率':'规模达成率';
 const clamp=n=>Math.max(0,Math.min(100,n)),width=Number.isFinite(rate)?clamp(rate):0;
 const hint='时间进度 '+msDisplay(r.progress,'%')+'；'+label+' '+msDisplay(rate,'%')+'；偏差 '+msDisplay(deviation,'%',true);
 return `<div class="ms-progress" role="progressbar" aria-label="${label}" ${Number.isFinite(rate)?'aria-valuenow="'+width+'"':''} aria-valuemin="0" aria-valuemax="100" aria-valuetext="${hint}"><i style="width:${width}%;background:var(--${msTone(deviation)})"></i><b class="ms-time-marker" style="left:${clamp(r.progress)}%" aria-hidden="true"></b></div>`;
}
function msScaleCell(r,rowspan=1){
 return '<td class="ms-scale-cell" rowspan="'+rowspan+'"><div class="ms-scale-main"><strong class="'+msTone(r.scaleDeviation)+'">'+msPercent(r.scaleRate)+'</strong>'+msRateProgress(r)+'</div><small>'+msDeltaContent('偏差',msDeviation(r.scaleDeviation),msTone(r.scaleDeviation))+'</small></td>';
}
function msGsvPair(r){
 return '<div class="ms-gsv-pair"><strong class="ms-gsv-actual'+(r.saleMissed?' target-missed':'')+'">'+esc(msMoney(r.sale))+'</strong><span class="ms-value-divider" aria-hidden="true"> / </span><strong class="ms-gsv-target">'+esc(goalPrefix(r.gsvOp)+msMoney(r.target))+'</strong></div>';
}
function msGsvCell(r,rowspan=1){
 return '<td class="ms-gsv-cell" rowspan="'+rowspan+'">'+msGsvPair(r)+'<small>'+msDeltaContent('差额',msMoney(r.gap,true),msTone(r.gsvDeviation))+'</small></td>';
}
function msMarginCell(r,rowspan=1){
 return '<td class="ms-margin-cell" rowspan="'+rowspan+'"><div class="ms-margin-pair"><strong class="ms-margin-actual'+(r.marginMissed?' target-missed':'')+'">'+esc(msPercent(r.actualMargin))+'</strong><span class="ms-value-divider" aria-hidden="true"> / </span><strong class="ms-margin-target">'+esc(goalPrefix(r.marginOp)+msPercent(r.targetMargin))+'</strong></div><small>'+msDeltaContent('差额',msDeviation(r.marginGap),msTone(r.marginGap))+'</small></td>';
}
function msSalesMetricHeaders(period){
 const label=period?msPeriodText(period):'';
 return [label+'实际 / 目标GSV',label+'实际 / 目标利润率','规模达成'];
}
function msTable(head,body,label,kind){
 return '<div class="ms-table-scroll" tabindex="0" aria-label="'+label+'，窄屏可横向滚动"><table class="ms-data-table '+kind+'" aria-label="'+label+'"><thead><tr>'+head.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}
// 方形品牌素材保持原比例，来源见 assets/brand-logos/sources.json。
const dashboardBrandLogos={苏泊尔:'supor-square.png',美的:'midea-square.jpg',创维:'skyworth-square.png',海尔:'haier-square.png',康佳:'konka-square.png'};
function dashboardBrandLogo(name,size){
 const logo=Object.hasOwn(dashboardBrandLogos,name)?dashboardBrandLogos[name]:null;
 return logo?`<img src="assets/brand-logos/${logo}?v=20261027-square" width="${size}" height="${size}" alt="" aria-hidden="true" decoding="async">`:'';
}
function msBrandLabel(name){
 if(name==='其他'||name==='其他品牌')return '<span class="ms-brand-other" data-ms-brand="其他">'+name+'</span>';
 const logo=dashboardBrandLogo(name,32);
 return logo?`<span class="ms-brand-label" data-ms-brand="${esc(name)}">${logo}<span>${esc(name)}</span></span>`:esc(name);
}
function msPlatformLabel(name){
 const logo=drawerPlatformLogos[name];
 return logo?'<span class="ms-platform-label"><img src="assets/platform-logos/'+logo+'.png" width="32" height="32" alt="" aria-hidden="true" decoding="async"><span>'+esc(name)+'</span></span>':esc(name);
}
function msBreakdownTable(data,view,name,{period,heading,names=view==='brand'?msVisibleBrands:msChannels}={}){
 const facts=new Map(data.map(row=>[row.name,row]));
 const rows=names.map(name=>{
  const r=facts.get(name);
  if(!r)return '<tr><th scope="row">'+(view==='platform'?msPlatformLabel(name):msBrandLabel(name))+'</th><td colspan="3" class="muted">暂无数据</td></tr>';
  return '<tr><th scope="row">'+(view==='platform'?msPlatformLabel(name):msBrandLabel(name))+'</th>'+msGsvCell(r)+msMarginCell(r)+msScaleCell(r)+'</tr>';
 }).join('');
 const dimension=view==='brand'?'品牌':'平台';
 return msTable([heading??dimension,...msSalesMetricHeaders(period)],rows,name+' · '+dimension+'明细','ms-detail-table');
}
siTable=function(index,view){return '<section class="ms-detail-panel" data-ms-breakdown-view="'+view+'" id="si-panel-'+index+'" role="tabpanel" aria-labelledby="si-tab-'+index+'-'+view+'">'+msBreakdownTable(msBreakdown(index,view).map(row=>msFacts(row)),view,index<0?'公司整体':chains[index],{period:periodFor('sales')})+'</section>'};
siCardDetails=function(index){
 const view=siView,name=index<0?'公司整体':chains[index];
 return '<div class="ms-detail-header"><h3>'+esc(name)+' · 经营明细</h3><div class="si-switch" role="tablist" aria-label="销售明细维度">'+[['brand','分品牌'],['platform','分平台']].map(([key,label])=>'<button type="button" role="tab" id="si-tab-'+index+'-'+key+'" data-si-toggle="'+index+'" data-si-mode="'+key+'" aria-controls="si-panel-'+index+'" aria-selected="'+(view===key)+'" tabindex="'+(view===key?0:-1)+'">'+label+'</button>').join('')+'</div></div>'+siTable(index,view);
};
const msLegacyRender=renderSales;
renderSales=function(){
 if(dpState.view==='department'&&!pcIsActive())return msLegacyRender();
 withPeriod('sales',()=>{
  salesDimension='chain';
  const chain=pcChain();
  const sections=msSalesSections();
  const root=$('#sales');root.classList.add('ms-section');
  const title=root.querySelector('.sectionhead .titlegroup');
  title.querySelector('h2').textContent=msPeriodText()+'销售达成管控';
  let progressLabel=title.querySelector('.ms-time-progress');
  if(!progressLabel){progressLabel=document.createElement('span');progressLabel.className='ms-time-progress';title.append(progressLabel)}
  progressLabel.textContent='时间进度 '+msDisplay(msProgress(),'%');
  msRenderSections(chain===null?sections:sections.filter(section=>section.index===chain));
  root.querySelector('.twocol').hidden=true;$('#sales-dimension-tabs').hidden=true;
  root.querySelector('.sectionhead .note')?.setAttribute('hidden','');
  root.querySelector('.sales-actions')?.setAttribute('hidden','');
  for(const button of root.querySelectorAll('.sectionhead #sales-targets,.sectionhead [data-sales-targets],.sectionhead #sales-config'))button.hidden=true;
 });
};
