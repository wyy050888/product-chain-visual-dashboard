import assert from 'node:assert/strict';

export async function businessTargetTables(page){
 await page.clock.setFixedTime(new Date('2026-12-29T04:00:00Z'));
 await page.goto(new URL('index.html#system-product-business',page.url()).href);
 const host=page.locator('#pt-business-table');
 const tables=host.locator('table'),annual=tables.first(),grades=tables.last();
 await grades.waitFor({state:'visible'});
 assert.equal(await tables.count(),2);
 assert.equal(await annual.locator('input[data-pt-period="year1"]').count(),2);
 assert.equal(await grades.locator('input').count(),20);
 assert.deepEqual(await grades.locator('thead th').allTextContents(),['全部产品等级数量（个）','Q1','Q2','Q3','Q4','年度目标']);
 for(const width of [1920,1280,390]){
  await page.setViewportSize({width,height:850});
  assert(await tables.evaluateAll(nodes=>document.documentElement.scrollWidth<=innerWidth+1&&nodes.every(t=>
   (innerWidth<900||t.scrollWidth<=t.parentElement.clientWidth+1)&&
   [...t.querySelectorAll('input')].every(input=>input.clientWidth>75))));
 }
 await page.setViewportSize({width:1920,height:1080});
 const cell=(key,period='year1')=>host.locator('[data-field="'+key+'"][data-pt-period="'+period+'"]');
 const edit=async(el,val)=>{await el.fill(String(val));await el.blur()};
 await edit(cell('efficiency'),'1700.123');
 assert.equal(await cell('efficiency').getAttribute('aria-invalid'),'true');
 await edit(cell('efficiency'),'1700.12');
 assert.equal(await cell('efficiency').locator('..').locator('.pt-sales-reading').innerText(),'1700.12w');
 await edit(cell('price'),'185.00');
 assert.equal(await cell('price').locator('..').locator('.pt-sales-reading').innerText(),'185元');
 await edit(cell('price'),185.55);
 await edit(cell('hitS','quarter1'),0);
 await edit(cell('hitA','quarter1'),0);
 await edit(cell('hitB','quarter4'),0);
 await edit(cell('hitC','quarter4'),'');
 for(const [period,s,a] of [['quarter4',10,6],['year1',42,32]]){
  await edit(cell('hitA',period),'');
  await edit(cell('hitS',period),s);
  assert.equal(await grades.locator('[data-pt-sa="'+period+'"]').textContent(),'—');
  await edit(cell('hitA',period),a);
 }
 await page.reload();
 assert.equal(await cell('efficiency').inputValue(),'1700.12');
 assert.equal(await cell('price').inputValue(),'185.55');
 assert.deepEqual(await grades.locator('[data-pt-sa]').allTextContents(),['0','30','30','16','74']);
 await page.goto(new URL('产品中心.html#dp-management',page.url()).href);
 const summary=page.locator('#pc-people-metrics .pc-department-summary');
 for(const [mode,values] of [['quarter',['10','6','0','—','—']],['month',['3','2','0','—','—']],['year',['42','32','16','14','104']]]){
  await page.locator('[data-pc-people-mode="'+mode+'"]').click();
  const rows=await summary.locator('.pc-dash-structure tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].slice(-3).map(td=>td.textContent)));
  assert.deepEqual(rows.map(row=>row[1]),values);
  assert.equal(Number(rows.at(-1)[0]),rows.slice(0,4).reduce((n,row)=>n+Number(row[0]),0));
  for(const [actual,goal,gap] of rows){
   const delta=Number(actual)-Number(goal);
   assert.equal(gap,goal==='—'?'—':(delta>0?'+':'')+delta);
  }
  if(mode==='year'){
   const goal=key=>summary.locator('[data-pc-metric="'+key+'"] .pc-dash-goal').textContent();
   assert.equal((await goal('efficiency')).replaceAll(',',''),'1700.12w');
   assert.equal(await goal('price'),'185.55元');
  }
 }
}
