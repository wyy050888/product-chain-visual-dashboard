import {verifyGradeTrend} from './detail-grade-trend.mjs';
import assert from 'node:assert/strict';
export async function operatingEnhancements(page){
 const panel=page.locator('[data-up-panel="operating"]'),table=panel.locator('.up-platform-performance table');
 const rows=()=>table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(cell=>cell.textContent)));
 const baseline=await rows();
 const platformHeader=table.locator('thead th').first();
 assert.equal((await platformHeader.innerText()).trim(),'平台');
 assert.equal(await platformHeader.locator('.rp-sort-header,.rp-sort-arrows,[data-up-channel-sort]').count(),0);
 assert.equal(await platformHeader.getAttribute('aria-sort'),null);
 const keys=['gsvCents','netSales','expenseCents','profitRate','returnRate','receivedRate'];
 assert.deepEqual(await table.locator('[data-up-channel-sort]').evaluateAll(buttons=>buttons.map(button=>button.dataset.upChannelSort)),keys);
 assert.equal(await table.locator('th:has([data-up-channel-sort="netSales"]) .net-sales-help').getAttribute('data-metric-rule'),'此处为去退后销量');
 const numeric=text=>text==='—'?null:parseFloat(text.replaceAll(',',''))*(text.includes('w')?10000:1);
 for(const [index,key] of keys.entries()){
  for(let n=0;n<3;n++){
   const button=panel.locator('[data-up-channel-sort="'+key+'"]');await button.click();const direction=await button.getAttribute('data-direction');if(!direction)continue;
   const data=await rows(),values=data.map(row=>numeric(row[index+1]));
   assert.deepEqual(await panel.locator('[data-up-contribution-channel]').evaluateAll(es=>es.map(e=>e.dataset.upContributionChannel)),data.map(row=>row[0]),'排序同步右侧渠道贡献顺序');
   const valid=values.filter(v=>v!==null);
   assert(values.slice(valid.length).every(v=>v===null));
   assert(valid.every((v,i)=>!i||(direction==='asc'?valid[i-1]<=v:valid[i-1]>=v)),'排序 '+key);
  }
 }
 const defaultHeader=panel.locator('[data-up-channel-sort="gsvCents"]');if(await defaultHeader.getAttribute('data-direction')!=='desc')await defaultHeader.click();assert.equal(await defaultHeader.getAttribute('data-direction'),'desc');assert.deepEqual(await rows(),baseline,'恢复默认GSV排序');
 await verifyGradeTrend(page);
 for(const width of [1920,1100,390]){
  await page.setViewportSize({width,height:1080});assert.equal(await page.locator('#dialogbody').evaluate(e=>e.scrollWidth>e.clientWidth+1),false,'正文溢出 '+width);
  const boxes=await panel.evaluate(panel=>{const table=panel.querySelector('.up-platform-performance table'),host=table.parentElement;return{table:table.getBoundingClientRect().right,host:host.getBoundingClientRect().right,scroll:host.scrollWidth>host.clientWidth+1,borders:[...panel.querySelectorAll('.up-metric,.up-sales-trend,.up-channel-contribution,.up-platform-performance')].map(e=>getComputedStyle(e).borderLeftWidth)}});
  assert(boxes.borders.every(value=>value==='0px'));if(width===1920)assert(Math.abs(boxes.table-boxes.host)<2);else if(width===390)assert(boxes.scroll);
 }
 await page.setViewportSize({width:1920,height:1080});
}
