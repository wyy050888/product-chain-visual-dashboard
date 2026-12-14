// 坐标保持等比缩放，绘图区按屏幕像素保留边距。
function nspFitChannelTypography(svg){
 dashboardQueueLayout(svg,nspMeasureChannelTypography);
}
function nspMeasureChannelTypography(svg){
 const width=svg.viewBox.baseVal.width,scale=svg.clientWidth/width;
 if(!(scale>0&&svg.clientHeight>0))return;
 const pixel=1/scale,height=svg.clientHeight*pixel;
 const size=(Math.max(9,Math.min(13,svg.clientWidth/28))*pixel)+'px';
 if(Math.abs(svg.viewBox.baseVal.height-height)<.01&&svg.style.getPropertyValue('--nsp-svg-label-size')===size)return;
 return ()=>{
  svg.setAttribute('viewBox','0 0 '+width+' '+height);
  svg.style.setProperty('--nsp-svg-label-size',size);
  const baseline=height-8*pixel,available=Math.max(2*pixel,height-40*pixel);
  for(const group of svg.querySelectorAll('[data-nsp-chart-ratio]')){
   const bar=group.querySelector('rect:not(.nsp-channel-hit)'),text=group.querySelector('text');
   const hit=group.querySelector('.nsp-channel-hit');
   const barHeight=bar?Math.max(2*pixel,Number(group.dataset.nspChartRatio)*available):0;
   if(bar){bar.setAttribute('y',baseline-barHeight);bar.setAttribute('height',barHeight)}
   text?.setAttribute('y',baseline-10*pixel-barHeight);
   hit.setAttribute('y',8*pixel);
   hit.setAttribute('height',Math.max(0,height-12*pixel));
  }
 };
}
const nspChartTypographyObserver=new ResizeObserver(entries=>{
 for(const {target} of entries)nspFitChannelTypography(target);
});
function nspObserveChartTypography(host){
 nspChartTypographyObserver.disconnect();
 const svg=host.querySelector('.new-channel-chart');
 if(svg){nspFitChannelTypography(svg);nspChartTypographyObserver.observe(svg)}
}
