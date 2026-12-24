import assert from 'node:assert/strict';

export async function verifyNewProductChannelLayout(page){
 for(const width of [1920,1440,1280,1024,390,320]){
  await page.setViewportSize({width,height:1080});
  const groups=await page.locator('#newtop').evaluate(overview=>{
   const measure=selector=>Array.from(overview.querySelectorAll(selector),el=>el.getBoundingClientRect().toJSON());
   const cards=[...overview.querySelectorAll('.newmetric')];
   const balanced=cards.every(card=>{
    const label=card.firstElementChild.getBoundingClientRect(),value=card.querySelector('.num').getBoundingClientRect();
    return label.right<=value.left&&card.scrollWidth<=card.clientWidth+1;
   });
   const frames=[...overview.querySelectorAll('.nsp-charts>section,.nsp-sales-layout>section')].every(panel=>{
    const style=getComputedStyle(panel);
    const background=panel.closest('.nsp-sales-layout')?style.backgroundColor==='rgb(255, 255, 255)':style.backgroundImage.includes('linear-gradient');
    return panel.scrollWidth<=panel.clientWidth+1&&style.borderTopWidth==='1px'&&style.borderTopLeftRadius==='10px'&&background;
   });
   const divider=node=>getComputedStyle(node).borderTopWidth==='1px'&&parseFloat(getComputedStyle(node).paddingTop)>=16;
   return {operating:measure('.nsp-sales-kpis .newmetric'),assessment:measure('.nsp-project-kpis .newmetric'),
    charts:[...measure('.nsp-charts>.nsp-price-distribution'),...measure('.nsp-charts>.kpm-structure-targets')],sales:measure('.nsp-sales-kpis,.nsp-sales-layout>section'),balanced,frames,
    divided:divider(overview.querySelector('.nsp-overview-section+section'))&&divider(overview.nextElementSibling)};
  });
  for(const group of [groups.operating,groups.assessment]){
   assert.equal(group.length,6);
   const sizes=group.map(rect=>rect.width);
   assert(Math.max(...sizes)-Math.min(...sizes)<1,width+'px 指标卡等宽');
   if(width>=1280)assert.equal(new Set(group.map(rect=>rect.top)).size,2,'桌面每行三张卡');
  }
  assert(groups.balanced&&groups.frames&&groups.divided,'卡片标题数值分离，图表无溢出，明细独立分区 '+width);
  assert(groups.assessment[0].top>groups.sales[1].bottom);
  assert(groups.charts[0].top>groups.assessment.at(-1).bottom);
  const [cards,trend,platforms]=groups.sales,[price,structure]=groups.charts;
  assert.equal(groups.sales.length,3);
  assert(trend.top>cards.bottom&&Math.abs(trend.width-platforms.width)<1,width+'px 卡片下方两图等宽');
  if(width>=1024)assert(trend.right<=platforms.left&&trend.top===platforms.top&&trend.height===platforms.height,width+'px 新品趋势在左，平台在右');
  else assert(platforms.top>=trend.bottom,width+'px 趋势与平台上下排列');
  assert(groups.operating.every((card,i)=>{
   const other=groups.assessment[i];
   return Math.abs(card.left-other.left)<1&&Math.abs(card.width-other.width)<1&&(width<1280||Math.abs(card.height-other.height)<1);
  }),width+'px 两组卡片列对齐，桌面等高');
  assert(Math.abs(structure.width-price.width)<1,width+'px 结构与价格带等宽');
  if(width>=1024)assert(price.right<=structure.left&&structure.top===price.top&&Math.abs(structure.height-price.height)<1,width+'px 并排等高');
  else assert(structure.top>=price.bottom,width+'px 上下排列');
  const layout=await page.locator('#newtop').evaluate(root=>{
   const sides=['.nsp-channels','.nsp-price-distribution'].map(sel=>[...root.querySelectorAll(sel+' button')]);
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
   return {fits,proportional,counts:sides.map(rows=>rows.length),bounded:root.scrollWidth<=root.clientWidth+1&&root.getBoundingClientRect().right<=innerWidth+1&&(innerWidth<390||document.documentElement.scrollWidth<=innerWidth+1)};
  });
  assert.deepEqual(layout,{fits:true,proportional:true,counts:[6,6],bounded:true},width+'px 按 GSV 等比绘制且数据完整');
 }
 await page.setViewportSize({width:1920,height:1080});
}
