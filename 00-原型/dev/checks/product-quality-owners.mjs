import assert from 'node:assert/strict';

import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

export async function productQualityOwners(page){
 const source=await readFile(new URL('../../src/data/sample-spus.js',import.meta.url),'utf8');
 const owners=runInNewContext(source+';Object.fromEntries(sampleSpus.map(p=>[p.spuId,p.qualityOwner]))');
 await page.goto(new URL('品质中心.html',page.url()).href);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 for(const [selector,isNew] of [['#newtable',true],['#matrixtable',false]]){
  const grid=page.locator(selector).first();
  const headers=await grid.locator('th').allTextContents();
  assert.deepEqual(headers.slice(-2),['品质','操作']);
  const rows=await grid.locator('tbody tr').evaluateAll((rows,{isNew,owners})=>rows.map(row=>{
   const ids=isNew?[...row.querySelectorAll('[data-nsp-open-spu]')].map(b=>b.dataset.nspOpenSpu):[row.querySelector('[data-kpm-detail]').dataset.kpmDetail];
   const names=ids.map(id=>owners[id]);
   return {expected:[...new Set(names)].filter(Boolean).join('、'),shown:row.cells[row.cells.length-2].textContent,
    action:row.cells[row.cells.length-1].querySelector('button')?.textContent};
  }),{isNew,owners});
  assert(rows.length>0);
  for(const row of rows){assert(row.expected);assert.equal(row.shown,row.expected);assert.match(row.action,/查看/)}
 }
}
