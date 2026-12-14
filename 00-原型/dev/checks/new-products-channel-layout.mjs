import assert from 'node:assert/strict';

export async function verifyNewProductChannelLayout(page){
 for(const width of [1920,1440,1024,390]){
  await page.setViewportSize({width,height:1080});
  const groups=await page.locator('#newtop').evaluate(overview=>{
   const measure=selector=>Array.from(overview.querySelectorAll(selector),element=>element.getBoundingClientRect().toJSON());
   return {operating:measure('.nsp-operating-kpis .newmetric'),assessment:measure('.nsp-assessment-kpis .newmetric'),charts:measure('.nsp-price-distribution,.nsp-channels')};
  });
  for(const [name,rects,count] of [['经营指标',groups.operating,3],['考核指标',groups.assessment,4]]){
   assert.equal(rects.length,count);
   const sizes=rects.map(rect=>rect.width);
   assert(Math.max(...sizes)-Math.min(...sizes)<1,width+'px '+name+'等宽');
  }
  assert.equal(groups.charts.length,2);
  const [price,channel]=groups.charts;
  if(width>=1024)assert(Math.abs(price.width-channel.width*1.5)<1,width+'px 图表左六右四');
  else assert(channel.top>=price.bottom&&Math.abs(price.width-channel.width)<1,width+'px 图表上下排列且等宽');
  assert(Math.min(...groups.assessment.map(card=>card.top))>Math.max(...groups.operating.map(card=>card.bottom)),'考核指标位于经营指标下方');
  assert(Math.min(...groups.charts.map(chart=>chart.top))>Math.max(...groups.assessment.map(card=>card.bottom)),'图表区域位于全部指标卡下方');
  assert(Math.abs(price.height-channel.height)<1,'两张图等高 '+width);
  const chartFrames=await page.locator('#newtop>.nsp-charts>*').evaluateAll(cards=>cards.every(card=>{
   const style=getComputedStyle(card);
   const contentHeight=card.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
   return contentHeight>=304&&style.borderTopWidth==='1px'&&style.borderTopLeftRadius==='8px'&&
    style.backgroundImage==='linear-gradient(155deg, rgb(246, 249, 255), rgb(255, 255, 255) 42%)';
  }));
  assert(chartFrames,'两张图沿用内审图表的圆角渐变框并保留绘图空间 '+width);
  const spacing=await page.locator('#newtop').evaluate(overview=>{
   const charts=overview.querySelector('.nsp-charts'),details=overview.nextElementSibling;
   const hasDivider=node=>getComputedStyle(node).borderTopWidth==='1px'&&parseFloat(getComputedStyle(node).paddingTop)>=16;
   const cards=[...overview.querySelectorAll('.nsp-kpis>.newmetric')];
   const balanced=cards.every(card=>{
    const bounds=card.getBoundingClientRect(),label=card.firstElementChild.getBoundingClientRect(),value=card.querySelector('.num').getBoundingClientRect();
    return label.right<=value.left&&bounds.right-value.right<=20&&card.scrollWidth<=card.clientWidth+1;
   });
   return {chartsDivider:hasDivider(charts),detailsDivider:hasDivider(details),balanced};
  });
  assert.deepEqual(spacing,{chartsDivider:true,detailsDivider:true,balanced:true},'指标分列占用两侧空间，图表与明细各自分隔 '+width);
  if(width>=1440){
   for(const group of [groups.operating,groups.assessment,groups.charts])assert(group.every(rect=>rect.top===group[0].top),'桌面同组内容保持在同一行');
  }
  for(const end of [false,true]){
   const layout=await page.locator('#newtop .nsp-channels').evaluate((root,end)=>{
    const scroll=root.querySelector('.nsp-channel-scroll');scroll.scrollLeft=end?scroll.scrollWidth:0;
    const groups=[...root.querySelectorAll('svg [data-nsp-channel]')],labels=[...root.querySelectorAll('.nsp-channel-labels button')];
    const names=labels.map(node=>node.dataset.nspChannel),textFits=labels.every(node=>{
     const share=node.querySelector('.nsp-channel-share');
     return node.scrollWidth<=node.clientWidth+1&&share&&share.scrollWidth<=share.clientWidth+1;
    });
    const stacked=labels.every(node=>{
     const icon=node.querySelector('img').getBoundingClientRect(),share=node.querySelector('.nsp-channel-share').getBoundingClientRect();
     return share.top>=icon.bottom&&Math.abs((icon.left+icon.right-share.left-share.right)/2)<1;
    });
    const boxes=labels.map(node=>node.getBoundingClientRect()),svg=root.querySelector('svg'),matrix=svg.getScreenCTM();
    const heading=root.querySelector('h3').getBoundingClientRect(),values=groups.map(g=>g.querySelector('text').getBoundingClientRect()),highest=Math.min(...values.map(b=>b.top));
    const firstBar=svg.querySelector('rect:not(.nsp-channel-hit)');
    return {names,textFits,stacked,fullWidth:Math.abs(svg.clientWidth-scroll.clientWidth)<=1,hasPositive:groups.some(g=>Number.parseFloat(g.querySelector('text').textContent.replaceAll(',',''))>0),titleGap:highest-heading.bottom,labelsNotClipped:values.every(b=>b.top>=svg.getBoundingClientRect().top-1),count:labels.length,aligned:groups.every((group,i)=>{const text=group.querySelector('text'),center=new DOMPoint(+text.getAttribute('x'),0).matrixTransform(matrix).x;return Math.abs(center-(boxes[i].left+boxes[i].width/2))<1}),
     axisGap:firstBar?boxes[0].top-firstBar.getBoundingClientRect().bottom:null,
     singleRow:boxes.every(box=>Math.abs(box.top-boxes[0].top)<1),pageOverflow:document.querySelector('.page').scrollWidth>document.querySelector('.page').clientWidth+1,
     bounded:scroll.clientWidth<=root.clientWidth,canScroll:scroll.scrollWidth>scroll.clientWidth,scrollLeft:scroll.scrollLeft};
   },end);
   assert.equal(layout.count,6);assert.deepEqual(layout.names,['抖音','快手','视频号','天猫','京东','拼多多']);assert(layout.textFits&&layout.stacked,'占比显示在 Logo 下方 '+width);if(layout.hasPositive)assert(layout.titleGap>=4&&layout.titleGap<=26,'标题到最高数值紧凑：'+JSON.stringify({width,...layout}));assert(layout.labelsNotClipped,'图中数值不裁切 '+width);if(layout.axisGap!==null)assert(layout.axisGap>=8&&layout.axisGap<=24,'柱形基线与横坐标间距紧凑：'+JSON.stringify({width,...layout}));assert(layout.aligned&&layout.singleRow&&layout.fullWidth,'六平台等距铺满绘图区：'+JSON.stringify({width,end,...layout}));
   assert(!layout.pageOverflow&&layout.bounded,'横向滚动只在图表内：'+width);assert(!layout.canScroll,'六平台在可用宽度内完整展示');
   assert.equal(layout.scrollLeft,0);
  }
 }
 await page.setViewportSize({width:1920,height:1080});await page.locator('.nsp-channel-scroll').evaluate(node=>node.scrollLeft=0);
}
