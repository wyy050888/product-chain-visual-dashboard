import assert from 'node:assert/strict';

export async function verifyNewProductChannelLayout(page){
 for(const width of [1920,1440,1280,1024,390,320]){
  await page.setViewportSize({width,height:1080});
  const groups=await page.locator('#newtop').evaluate(overview=>{
   const measure=selector=>Array.from(overview.querySelectorAll(selector),el=>el.getBoundingClientRect().toJSON());
   const cards=[...overview.querySelectorAll('.newmetric')];
   const balanced=cards.every(card=>{
    const label=card.firstElementChild.getBoundingClientRect(),value=card.querySelector('.num').getBoundingClientRect();
    const link=card.querySelector('.nsp-kpi-link')?.getBoundingClientRect();
    const badge=card.querySelector('.nsp-goal-badge')?.getBoundingClientRect();
    const change=card.querySelector(':scope>small')?.getBoundingClientRect();
    const target=card.querySelector('.nsp-goal-comparison span,.nsp-kpi-details>.nsp-success-target,.nsp-rate-goal')?.getBoundingClientRect();
    const rect=card.getBoundingClientRect(),style=getComputedStyle(card);
    const detail=card.querySelector('.nsp-kpi-details small')?.getBoundingClientRect();
    const count=card.closest('[data-nsp-group=launch]');
    const text=document.createRange();
    text.selectNodeContents(card.querySelector('.num'));
    return label.bottom<=value.top&&Math.abs(label.left-value.left)<1
     &&(!link||(label.bottom<=link.top?(!detail||detail.right<=link.left):label.right<=link.left))
     &&(!badge||text.getBoundingClientRect().right<=badge.left)
     &&(!change||(count?change.left>=text.getBoundingClientRect().right:change.top>=value.bottom&&Math.abs(change.left-value.left)<1))
     &&(!target||target.right<=rect.right-parseFloat(style.paddingRight)+1&&
        (target.top>=value.bottom||target.left>=text.getBoundingClientRect().right))
     &&card.scrollWidth<=card.clientWidth+1;
   });
   const frames=[...overview.querySelectorAll('.nsp-charts>section,.nsp-sales-layout>section')].every(panel=>{
    const style=getComputedStyle(panel);
    const background=panel.closest('.nsp-sales-layout')?style.backgroundColor==='rgb(255, 255, 255)':style.backgroundImage.includes('linear-gradient');
    return panel.scrollWidth<=panel.clientWidth+1&&style.borderTopWidth==='1px'&&style.borderTopLeftRadius==='10px'&&background;
   });
   const divider=node=>getComputedStyle(node).borderTopWidth==='1px'&&parseFloat(getComputedStyle(node).paddingTop)>=16;
   return {cards:measure('.nsp-kpis .newmetric'),
    charts:[...measure('.nsp-charts>.nsp-price-distribution'),...measure('.nsp-charts>.kpm-structure-targets')],sales:measure('.nsp-sales-kpis,.nsp-sales-layout>section'),balanced,frames,
    divided:divider(overview.nextElementSibling)};
  });
  assert.equal(groups.cards.length,15);
  const sizes=groups.cards.filter((_,i)=>i%5!==0).map(rect=>rect.width);
  assert(Math.max(...sizes)-Math.min(...sizes)<1,width+'px 各组次要指标等宽');
  if(width===1920){
   assert(groups.cards[0].width>sizes[0],'宽屏突出首列指标');
   assert.deepEqual([0,5,10].map(i=>Math.round(groups.cards[i].height)),[140,140,88],'各行内容高度');
  }
  if(width>=1280){
   assert.equal(new Set(groups.cards.map(rect=>rect.top)).size,3,'桌面每行五个指标');
   assert.equal(new Set(groups.cards.map(rect=>rect.left)).size,5);
  }
  assert(groups.balanced&&groups.frames&&groups.divided,'卡片标题数值分离，图表无溢出，明细独立分区 '+width);
  assert(groups.charts[0].top>groups.sales[2].bottom);
  const [cards,trend,platforms]=groups.sales,[price,structure]=groups.charts;
  assert.equal(groups.sales.length,3);
  assert(trend.top>cards.bottom&&Math.abs(trend.width-platforms.width)<1,width+'px 卡片下方两图等宽');
  if(width>=1024)assert(trend.right<=platforms.left&&trend.top===platforms.top&&trend.height===platforms.height,width+'px 新品趋势在左，平台在右');
  else assert(platforms.top>=trend.bottom,width+'px 趋势与平台上下排列');
  assert(groups.cards.every((card,i)=>i<5||width<1280||Math.abs(card.left-groups.cards[i%5].left)<1),width+'px 桌面三组指标对齐');
  assert(Math.abs(structure.width-price.width)<1,width+'px 结构与价格带等宽');
  if(width>=1024)assert(price.right<=structure.left&&structure.top===price.top&&Math.abs(structure.height-price.height)<1,width+'px 并排等高');
  else assert(structure.top>=price.bottom,width+'px 上下排列');
  const layout=await page.locator('#newtop').evaluate(root=>{
   const sides=['.nsp-channels','.nsp-price-distribution'].map(sel=>[...root.querySelectorAll(sel+' button')]);
   const fits=sides.flat().every(row=>{
    const track=row.querySelector('.nsp-gsv-track'),label=row.querySelector('.nsp-price-empty')||row.querySelector('.nsp-gsv-text'),bar=track.firstElementChild;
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
