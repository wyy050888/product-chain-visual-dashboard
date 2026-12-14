import assert from 'node:assert/strict';

function money(cents,compact=false){
 if(!Number.isFinite(cents))return '--';
 const inWan=Math.abs(cents)>1000000;
 const amount=(cents/(inWan?1000000:100)).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
 return (compact?amount.replace(/\.00$/,''):amount)+(inWan?'万元':'元');
}
function mark({actual,challenge}){
 return Number.isFinite(actual)&&Number.isFinite(challenge)?(actual>=challenge?'✓':'×'):'';
}
export async function verifyCostCards(page){
 const {period,totals,rows}=await page.evaluate(()=>window.costControlAudit());
 const host=page.locator('#costcards'),table=page.locator('#costtable');
 const anchor=period.mode==='month'?period.value:period.mode==='quarter'?period.value*3:12;
 const headers=await table.locator('th').allTextContents();
 assert.equal(await host.locator('.ms-progress,.ms-attainment').count(),0);
 for(const card of await host.locator('[data-cc-card]').all()){
  const mode=await card.getAttribute('data-cc-card'),year=mode==='year';
  const label=mode==='month'?anchor+'月':mode==='quarter'?'Q'+Math.ceil(anchor/3):String(period.year).slice(-2)+'年';
  assert.equal(await card.locator('h3').innerText(),label+'降本');
  assert(headers.includes(label+'实际/目标降本')&&headers.includes(label+'差额'));
  assert.equal(headers.includes(label+'挑战目标'),year);
  const values=totals[mode];
  const expected=[money(values.actual,true),money(values.target,true),(values.gap>0?'+':'')+money(values.gap,true)];
  if(year)expected.push(money(values.challenge,true)+(values.challengeComplete?mark(values):''));
  assert.deepEqual(await card.locator('.cc-card-metrics strong').allTextContents(),expected);
 }
 for(const row of rows){
  const values=row.values.year;
  assert.equal(await table.locator(`[data-cc-row="${row.id}"] [data-cc-value="year-challenge"]`).textContent(),money(values.challenge)+mark(values));
 }
 if(Number.isFinite(totals.year.challenge))assert.equal(rows.reduce((sum,row)=>sum+row.values.year.challenge,0),totals.year.challenge);
 const heights=await host.locator('[data-cc-card]').evaluateAll(cards=>cards.map(card=>card.getBoundingClientRect().height));
 assert.equal(new Set(heights).size,1,'同排降本卡片等高');
}
