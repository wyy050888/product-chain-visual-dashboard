import assert from 'node:assert/strict';

export async function keyProductTableLayout(page){
 await page.goto(new URL('品质中心.html',page.url()).href);
 const grid=page.locator('#matrix #matrixtable:visible');
 await grid.locator('[data-kpm-metric="gsv"]').first().waitFor();
 for(const width of [1920,390]){
  await page.setViewportSize({width,height:918});
  const layout=await grid.evaluate(host=>{
   const metric=host.querySelector('[data-kpm-metric="gsv"] .rp-list-value');
   const cell=metric.closest('td'),row=cell.parentElement;
   return {
    padding:parseFloat(getComputedStyle(cell).paddingRight),gap:parseFloat(getComputedStyle(metric).rowGap),
    height:row.getBoundingClientRect().height,scrolls:host.scrollWidth>host.clientWidth,
    fits:host.getBoundingClientRect().right<=innerWidth+1
   };
  });
  assert(layout.padding>=22&&layout.gap>=10&&layout.height>=94,JSON.stringify(layout));
  assert(layout.fits&&layout.scrolls,'指标可以在表内横向滚动');
 }
}
