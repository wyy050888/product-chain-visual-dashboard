import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

export async function planningTaskMatrix(page){
 await page.clock.setFixedTime(new Date('2026-12-29T04:00:00Z'));
 await page.goto(new URL('index.html#system-product-people',page.url()).href);
 const host=page.locator('#pt-people-page'),table=host.locator('.pt-task-table');
 const period=i=>host.locator('[data-pt-period-index="'+i+'"]').click();
 const group=table.locator('tbody').first();
 const fill=async(el,value)=>{await el.fill(value);await el.blur()};
 await table.waitFor({state:'visible'});
 assert.deepEqual(await table.locator('thead th').allTextContents(),['任务（份）','项目类型','链群合计','环境','清洁','厨电','个护&健康']);
 assert.deepEqual(await table.locator('[rowspan="3"]').allTextContents(),['市场分析报告','竞品分析报告','产品线规划']);
 assert.deepEqual(await group.locator('[scope=row]').allTextContents(),['全部','自研','自选']);
 for(const i of [0,1,2,3,4]){
  await period(i);
  assert(await table.locator('tbody').evaluateAll(groups=>groups.every(group=>{
   const [all,self,selected]=group.querySelectorAll('th[scope=row]');
   const color=cell=>getComputedStyle(cell).backgroundColor;
   return color(all)===color(all.nextElementSibling)&&color(all)!==color(self)&&color(self)===color(selected);
  })),'全部单元格与链群合计同底色，区别于自研、自选');
  assert.equal(await table.locator('[data-pt-col="'+(i===4?'annual':i)+'"]').count(),36);
  assert.deepEqual(await table.locator('tbody tr:first-child [data-pt-task-total]').allTextContents(),i===4?['12','12','4']:['3','3','1']);
 }
 const self=group.locator('tr').nth(1),env=self.locator('input').first();
 await fill(env,'14');
 await period(3);
 for(const [i,value] of ['0','2','3','4'].entries())await fill(self.locator('input').nth(i),value);
 assert.deepEqual(await group.locator('[data-pt-task-total]').allTextContents(),['3','9','—']);
 const download=page.waitForEvent('download');
 await host.locator('[data-pt-template]').click();
 const buffer=await readFile(await (await download).path());
 await fill(env,'');
 assert.equal(await self.locator('[data-pt-task-total]').textContent(),'—');
 await host.locator('#pt-file').setInputFiles({name:'企划任务.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer});
 await host.getByText(/已导入/).waitFor({timeout:5000});
 assert.equal(await env.inputValue(),'0');
 await page.reload();
 await period(4);
 assert.equal(await env.inputValue(),'14');
 for(const width of [1920,1280,390]){
  await page.setViewportSize({width,height:900});
  assert(await table.evaluate(t=>{
   const box=t.parentElement;
   box.scrollLeft=box.scrollWidth;
   const rect=sel=>t.querySelector(sel).getBoundingClientRect();
   return document.documentElement.scrollWidth<=innerWidth+1&&
    (innerWidth<1000||box.scrollWidth<=box.clientWidth+1)&&
    Math.abs(rect('tbody th[rowspan]').right-rect('tbody tr:last-child th').left)<2&&
    [...t.querySelectorAll('input')].every(n=>n.clientWidth>=75);
  }),'列对齐与横向滚动 '+width);
 }
 await page.setViewportSize({width:1920,height:1000});
 assert.deepEqual(await host.locator('.sm-page-tabs [role=tab]').allTextContents(),['经营指标','企划任务','市占率排名']);
 await host.getByRole('tab',{name:'经营指标'}).click();
 await page.getByRole('tab',{name:'企划任务'}).click();
 assert.equal(await env.inputValue(),'14');
}
