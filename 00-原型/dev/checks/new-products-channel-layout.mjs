import assert from 'node:assert/strict';

export async function verifyNewProductChannelLayout(page){
 for(const width of [1920,1440,1024,390,320]){
  await page.setViewportSize({width,height:1080});
  const groups=await page.locator('#newtop').evaluate(overview=>{
   const measure=selector=>Array.from(overview.querySelectorAll(selector),element=>element.getBoundingClientRect().toJSON());
   return {operating:measure('.nsp-sales-kpis .newmetric'),assessment:measure('.nsp-project-kpis .newmetric'),charts:measure('.nsp-price-distribution,.nsp-channels')};
  });
  for(const [name,rects,count] of [['销售指标',groups.operating,4],['项目指标',groups.assessment,4]]){
   assert.equal(rects.length,count);
   const sizes=rects.map(rect=>rect.width);
   assert(Math.max(...sizes)-Math.min(...sizes)<1,width+'px '+name+'等宽');
  }
  assert.equal(groups.charts.length,2);
  const [price,channel]=groups.charts;
  if(width>=1024)assert(Math.abs(price.width-channel.width)<1,width+'px 图表等宽');
  else assert(channel.top>=price.bottom&&Math.abs(price.width-channel.width)<1,width+'px 图表上下排列且等宽');
  assert(Math.min(...groups.assessment.map(card=>card.top))>Math.max(...groups.operating.map(card=>card.bottom)),'项目指标位于销售指标下方');
  assert(Math.min(...groups.charts.map(chart=>chart.top))>Math.max(...groups.assessment.map(card=>card.bottom)),'图表区域位于全部指标卡下方');
  if(width>=1024)assert(Math.abs(price.height-channel.height)<1,'并排两张图等高 '+width);
  assert(await page.locator('#newtop .nsp-price-distribution').evaluate(panel=>{
   const [heading,average,list]=[...panel.children].map(n=>n.getBoundingClientRect());
   return panel.scrollWidth<=panel.clientWidth+1&&average.bottom<=list.top&&(heading.right<=average.left||heading.bottom<=average.top);
  }),'客单价与标题、图表不重叠 '+width);
  const chartFrames=await page.locator('#newtop>.nsp-charts>*').evaluateAll(cards=>cards.every(card=>{
   const style=getComputedStyle(card);
   const contentHeight=card.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
   return contentHeight>=304&&style.borderTopWidth==='1px'&&style.borderTopLeftRadius==='10px'&&style.backgroundImage.includes('linear-gradient');
  }));
  assert(chartFrames,'两张图采用圆角渐变框并保留绘图空间 '+width);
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
  const layout=await page.locator('#newtop .nsp-charts').evaluate(root=>{
   const sides=[...root.children].map(panel=>[...panel.querySelectorAll('button')]);
   const aligned=sides[0].every((row,i)=>Math.abs(row.getBoundingClientRect().top-sides[1][i].getBoundingClientRect().top)<1);
   const fits=sides.flat().every(row=>{
    const track=row.querySelector('.nsp-gsv-track'),label=row.querySelector('.nsp-gsv-text'),bar=track.firstElementChild;
    return row.scrollWidth<=row.clientWidth+1&&track.scrollWidth<=track.clientWidth+1&&
     label.getBoundingClientRect().right<=track.getBoundingClientRect().right+1&&
     bar.getBoundingClientRect().right<=label.getBoundingClientRect().left+1;
   });
   const proportional=sides.every(rows=>{
    const amounts=rows.map(row=>parseFloat(row.querySelector('.nsp-gsv-text b').textContent.replaceAll(',',''))||0);
    const bars=rows.map(row=>row.querySelector('.nsp-gsv-track i').getBoundingClientRect().width);
    return Math.max(...bars)>0&&bars.every((w,i)=>Math.abs(w-amounts[i]/Math.max(...amounts)*Math.max(...bars))<1);
   });
   return {aligned,fits,proportional,counts:sides.map(rows=>rows.length),bounded:root.scrollWidth<=root.clientWidth+1&&root.getBoundingClientRect().right<=innerWidth+1&&(innerWidth<390||document.documentElement.scrollWidth<=innerWidth+1)};
  });
  assert.deepEqual(layout,{aligned:width>=1024,fits:true,proportional:true,counts:[6,6],bounded:true},width+'px 按 GSV 等比绘制且数据完整');
 }
 await page.setViewportSize({width:1920,height:1080});
}
