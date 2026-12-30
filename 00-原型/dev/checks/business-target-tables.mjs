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
 assert.deepEqual(await grades.locator('[data-pt-sa]').allTextContents(),['63','69','75','84','87']);
 await edit(cell('efficiency'),'1700.123');
 assert.equal(await cell('efficiency').getAttribute('aria-invalid'),'true');
 await edit(cell('efficiency'),'1700.12');
 assert.equal(await cell('efficiency').locator('..').locator('.pt-sales-reading').innerText(),'1700.12w');
 await edit(cell('price'),'185.00');
 assert.equal(await cell('price').locator('..').locator('.pt-sales-reading').innerText(),'185元');
 await edit(cell('price'),185.55);
 await edit(cell('hitS','quarter1'),0);
 await edit(cell('hitA','quarter1'),0);
 for(const [period,s,a] of [['quarter4',10,6],['year1',42,32]]){
  await edit(cell('hitA',period),'');
  await edit(cell('hitS',period),s);
  assert.equal(await grades.locator('[data-pt-sa="'+period+'"]').textContent(),'—');
  await edit(cell('hitA',period),a);
 }
 await page.reload();
 assert.equal(await cell('efficiency').inputValue(),'1700.12');
 assert.equal(await cell('price').inputValue(),'185.55');
 assert.deepEqual(await grades.locator('[data-pt-sa]').allTextContents(),['0','69','75','16','74']);
 await verifyGradeDistribution(page);
 await page.goto(new URL('产品中心.html#dp-management',page.url()).href);
 const summary=page.locator('#pc-people-metrics .pc-department-summary .pc-dash-hits');
 for(const [mode,values] of [['quarter',['10','6','30','36','16']],['month',['3','2','10','12','5']],['year',['42','32','32','37','74']]]){
  await page.locator('[data-pc-people-mode="'+mode+'"]').click();
  assert.deepEqual(await summary.locator('em').allTextContents(),values);
  if(mode==='year'){
   const goals=page.locator('#pc-people-metrics .pc-department-summary .pc-dash-target');
   assert((await goals.allTextContents()).includes('目标 1700.12w'));
   assert((await goals.allTextContents()).includes('目标 185.55元'));
  }
 }
}

async function verifyGradeDistribution(page){
 for(const center of ['产品中心','品质中心']){
  await page.goto(new URL(center+'.html#matrix',page.url()).href);
  const root=page.locator('#matrix'),summary=root.locator('.kpm-grade-summary');
  const table=summary.locator('table').first(),line=summary.locator('.pt-sa-line');
  for(const [mode,targets] of [['month',[3,2,10,12]],['quarter',[10,6,30,36]],['year',[42,32,32,37]]]){
   await page.locator('#time-matrix [data-time-mode="'+mode+'"]').click();
   await table.locator('.kpm-grade-goal').first().waitFor();
   assert.deepEqual(await table.locator('thead th').allTextContents(),['等级','GSV','GSV占比','SPU 数','目标','差额','销量','利润率']);
   const counts=await table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>
    [...row.cells].slice(3,6).map(cell=>parseInt(cell.textContent,10))));
   assert.deepEqual(counts.map(row=>row[1]),targets);
   for(const [actual,target,gap] of counts)assert.equal(gap,actual-target);
   const actual=counts[0][0]+counts[1][0],target=targets[0]+targets[1];
   assert.deepEqual(await line.locator(':scope > span').evaluateAll(nodes=>nodes.map(n=>Number(n.textContent.match(/[-+]?\d+/)[0]))),[actual,target,actual-target]);
   assert.equal(await summary.locator('table').last().locator('.kpm-grade-goal').count(),0);
  }
  await root.locator('[data-kpm-scope="retail"]').click();
  assert.equal(await table.locator('.kpm-grade-goal').count(),0);
  assert.doesNotMatch(await line.textContent(),/目标|差额/);
  await root.locator('[data-kpm-scope="all"]').click();
  assert.equal(await table.locator('.kpm-grade-goal').count(),4);
 }
}
