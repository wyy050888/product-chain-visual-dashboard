import assert from 'node:assert/strict';

export async function newProductCardHelp(page){
 await page.locator('a[href="#new"]').click();
 const cards=page.locator('#newtop .nsp-kpis .newmetric');
 const tip=page.locator('#metric-tooltip');
 const open=async(help,keyboard=false)=>{
  await page.mouse.move(1,1);
  await help.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  if(keyboard)await help.focus();else await help.hover();
  try{await tip.waitFor({state:'visible'})}
  catch(error){console.error(await help.getAttribute('data-nsp-kpi'),page.viewportSize(),await help.boundingBox());throw error}
 };
 await cards.first().waitFor();
 assert.equal(await cards.count(),15);
 const plain=page.locator('#newtop .nsp-kpis :is([data-nsp-operating="sales"],[data-nsp-operating="margin"],[data-nsp-operating="scale"],.nsp-success-kpi)');
 const checkHelp=async()=>{
  assert.equal(await plain.count(),4);
  assert.equal(await plain.locator('.metric-help').count(),0);
  assert.equal(await cards.locator('.metric-help').count(),9);
  assert.equal(await cards.locator('[data-nsp-kpi]').count(),9);
 };
 await checkHelp();
 for(const width of [1920,390]){
  await page.setViewportSize({width,height:980});
  for(const card of await cards.filter({has:page.locator('[data-nsp-kpi]')}).all()){
   const help=card.locator('[data-nsp-kpi]'),title=await card.evaluate(node=>node.firstElementChild.firstChild.textContent);
   await open(help,width===390);
   assert.equal(await tip.locator('h4').innerText(),title);
   assert.equal(await tip.locator('.nsp-tip-formula').count(),1);
   if(title==='新品退货目标达成率'){
    const text=await tip.innerText();
    assert.equal(await tip.locator('.nsp-tip-formula').innerText(),'达标新品数 ÷ 纳入考核的新品数 × 100%');
    assert.deepEqual(await tip.locator('dt').allTextContents(),['统计范围','考核对象','达标条件']);
    assert.match(text,/本季末在池新品，按产品简称去重。.*按本季 GSV.*全平台合计最高的 SPU.*主销平台.*两次均须大于 0/s);
    assert.match(text,/主销平台实际总退 ≤ 该平台目标总退/);
    assert.doesNotMatch(text,/销量最高|加权|总退率/);
   }
   if(title==='新品GSV占比'){
    assert.equal(await tip.locator('.nsp-tip-formula').innerText(),'在池新品 GSV ÷ 全部商品 GSV × 100%');
    assert.deepEqual(await tip.locator('dd').allTextContents(),[
     '分子、分母均按所选期间和筛选条件统计','各类型在池新品 GSV ÷ 同范围全部商品 GSV'
    ]);
   }
   if(title==='新品品效'){
    assert.equal(await tip.locator('.nsp-tip-formula').innerText(),'新品 GSV ÷ 动销新品数');
    assert.match(await tip.locator('dd').innerText(),/合计净销量大于 0.*产品简称去重/);
   }
   if(title==='新品上市数')assert.match(await tip.innerText(),/产品简称.*最早上市日期/);
   if(title==='新品SA目标达成率'){
    const text=await tip.innerText();
    assert.match(text,/本季上市及往季未成功.*首次成功当季计入，下一季起不再计入/s);
    assert.match(text,/按产品简称汇总.*本季全平台 GSV.*季度门槛重新判级.*只计 S、A 两级/s);
   }
   if(title==='新品平均单价'){
    assert.equal(await tip.locator('.nsp-tip-formula').innerText(),'新品 GSV ÷ 去退后销量');
    assert.equal(await tip.locator('.nsp-tip-definitions').count(),0);
   }else{
    const labels=await tip.locator('dt').count();
    const maxLabels=title==='新品退货目标达成率'?3:2;
    assert(labels>=1&&labels<=maxLabels&&await tip.locator('dd').count()===labels,title);
   }
   assert(await tip.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return r.left>=0&&r.right<=innerWidth+1&&el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1;
   }),title+' 提示应完整可读 '+width);
   await page.keyboard.press('Escape');
   await tip.waitFor({state:'hidden'});
  }
 }
 await page.setViewportSize({width:1920,height:980});
 await page.locator('#time-new [data-time-mode="year"]').click();
 await checkHelp();
 await open(cards.locator('[data-nsp-kpi="新品SA目标达成率"]'));
 assert.match(await tip.innerText(),/本年各季度考核名单.*产品简称去重.*年内已出池.*本年全平台 GSV.*年度门槛重新判级/s);
 await page.keyboard.press('Escape');
 await tip.waitFor({state:'hidden'});
 await open(cards.locator('[data-nsp-kpi="新品成本达成率"]'));
 assert.match(await tip.innerText(),/本年已上市/);
 await page.keyboard.press('Escape');
}
