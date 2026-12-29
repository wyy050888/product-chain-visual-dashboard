import assert from 'node:assert/strict';

export async function productDashboardGoals(page){
 await page.clock.setFixedTime(new Date('2026-12-27T04:00:00Z'));
 const go=async url=>{
  await page.goto(new URL(url,page.url()).href);
  await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 };
 const edit=async(input,value)=>{await input.fill(String(value));await input.blur()};
 await go('产品中心.html#dp-management');
 const board=page.locator('#pc-people-metrics'),dept=board.locator('.pc-department-summary');
 const salesGoals=async scope=>(await scope.locator('.pc-dash-target').allTextContents()).slice(0,2);
 const manager=name=>board.getByRole('article',{name,exact:true});
 await dept.waitFor();
 assert.deepEqual(await salesGoals(dept),['目标 18000w','目标 15.0%']);
 for(const key of ['sales','margin']){
  const card=dept.locator('.pc-dash-kpi[data-pc-metric="'+key+'"]');
  assert.match(await card.locator('.pc-dash-goals>span').innerText(),/^达成率 [\d.]+%$/);
 }
 for(const name of ['张晓阳','孟森祥'])assert.deepEqual(await salesGoals(manager(name)),['目标 —','目标 —']);
 await go('index.html#system-business-rules');
 await page.evaluate(()=>{
  const prefix='product-chain-targets-v1/dashboard/2026/';
  const set=(key,gsv,margin)=>localStorage.setItem(prefix+key,JSON.stringify(
   Object.fromEntries([10,11,12].map(i=>['month'+i,{gsv,margin}]))));
  set('环境/张晓阳',9999,90);
  // 旧的个人数据不应覆盖链群目标，也不能与链群目标重复相加。
  const legacy=prefix+'环境/张晓阳';
  localStorage.setItem(legacy,JSON.stringify({...JSON.parse(localStorage.getItem(legacy)),year1:{efficiency:333,price:777},quarter4:{S:99,A:99,hitS:90,hitA:80}}));
  set('清洁/汇总',100,10);
  set('厨电/汇总',300,20);
  set('个护&健康/汇总',0,null);
 });
 await page.locator('[data-brc-new-tab="new-sales-goals"]').click();
 const salesForm=page.locator('#new-sales-goals-page');
 for(const [i,sales] of [100,200,100].entries()){
  const fields=salesForm.locator('[data-new-chain="环境"][data-month="'+(9+i)+'"]');
  await edit(fields.first(),sales);
  await edit(fields.last(),i===1?20:10);
 }
 await go('index.html#system-product-business');
 const panel=page.locator('#pt-business-page');
 const scope=(chain='')=>'tr[data-pt-chain="'+chain+'"]';
 let active=panel.locator(scope());
 const field=(period,key)=>active.locator('[data-pt-period="'+period+'"][data-field="'+key+'"]');
 const put=(period,key,value)=>edit(field(period,key),value);
 await panel.waitFor();
 assert.equal(await panel.locator('[data-field="gsv"],[data-field="margin"],[data-field="S"],[data-pt-source]').count(),0);
 const hitsPeriod=panel.locator('#pt-hit-period');
 await put('year1','hitS',25);
 await hitsPeriod.selectOption('quarter4');
 await put('quarter4','hitS',12);
 await put('quarter4','hitA',0);
 await hitsPeriod.selectOption('month12');
 await put('month12','hitS',5);
 await hitsPeriod.selectOption('quarter4');
 assert.equal(await field('quarter4','hitS').inputValue(),'12');
 active=panel.locator(scope('环境'));
 assert.equal(await field('quarter4','hitS').inputValue(),'');
 await put('quarter4','hitS',3.5);
 assert.equal(await field('quarter4','hitS').getAttribute('aria-invalid'),'true');
 await put('quarter4','hitS',7);
 await put('quarter4','hitA',6);
 await put('year1','efficiency',680);
 await put('year1','price',123.45);
 for(const [chain,hitS,hitA,price,efficiency] of [['清洁',2,0,157,720],['厨电',3,4,237.01,811.1]]){
  active=panel.locator(scope(chain));
  await put('quarter4','hitS',hitS);
  await put('quarter4','hitA',hitA);
  await put('year1','price',price);
  await put('year1','efficiency',efficiency);
 }
 await hitsPeriod.selectOption('month12');
 assert.equal(await field('month12','hitS').inputValue(),'');
 assert.equal(await field('year1','price').inputValue(),'237.01');
 await hitsPeriod.selectOption('quarter4');
 active=panel.locator(scope('清洁'));
 assert.equal(await field('year1','price').inputValue(),'157');
 assert.equal(await field('quarter4','hitA').inputValue(),'0');
 active=panel.locator(scope('环境'));
 assert.equal(await field('quarter4','hitS').inputValue(),'7');
 await go('index.html#system-business-rules');
 await page.locator('[data-brc-new-tab="structure-plan"]').click();
 const form=page.locator('#structure-plan-page');
 const structurePeriod=form.locator('#pt-structure-period');
 assert.deepEqual(await form.locator('[data-pt-chain] th[scope=row]').allTextContents(),['环境','清洁','厨电','个护&健康']);
 assert.equal(await form.locator('[data-pt-person],[data-pt-expand]').count(),0);
 await structurePeriod.selectOption('quarter4');
 for(const [chain,counts] of Object.entries({环境:[2,3,4,5],清洁:[1,2,3,4],厨电:[1,0,3,1]})){
  active=form.locator('tr[data-pt-chain="'+chain+'"]');
  for(const [i,key] of ['S','A','B','C'].entries())await put('quarter4',key,counts[i]);
 }
 await structurePeriod.selectOption('quarter1');
 assert.equal(await field('quarter1','S').inputValue(),'');
 await structurePeriod.selectOption('quarter4');
 assert.equal(await field('quarter4','A').inputValue(),'0');
 await go('index.html#system-lifecycle-targets');
 const people=page.locator('#lt-target-page');
 const input=label=>people.getByLabel(label+'目标数',{exact:true});
 for(const [chain,value] of [['环境',4],['清洁',3],['厨电',2],['个护&健康',0]]){
  await people.getByRole('tab',{name:chain,exact:true}).click();
  await edit(input('创新研发立项 Q4'),value);
  await edit(input('创新研发立项 年度'),value+10);
  await edit(input('自研立项 Q4'),value+2);
  assert.equal(await people.locator('#lt-error').textContent(),'');
 }
 await go('产品中心.html#dp-management');
 const person=manager('张晓阳');
 const hits=scope=>scope.locator('.pc-dash-hits em').allTextContents();
 assert.deepEqual(await hits(dept),['12','0']);
 assert.deepEqual(await hits(person),['7','6']);
 assert.deepEqual(await person.locator('.pc-dash-target').allTextContents(),['目标 400w','目标 15.0%','年度目标 680w','目标 123.45元']);
 assert.deepEqual(await salesGoals(dept),['目标 1600w','目标 16.9%']);
 assert.deepEqual(await salesGoals(manager('刘萱')),await salesGoals(dept));
 assert.deepEqual(await salesGoals(manager('孟森祥')),['目标 1200w','目标 17.5%']);
 const grades=scope=>scope.locator('.pc-dash-structure .pc-dash-goal').allTextContents();
 const shared=manager('孟森祥');
 const annualGoals=async card=>(await card.locator('.pc-dash-target').allTextContents()).slice(2);
 assert.deepEqual(await annualGoals(dept),['年度目标 1700w','目标 185元']);
 assert.deepEqual(await hits(shared),['5','4']);
 assert.deepEqual(await annualGoals(shared),['年度目标 765.6w','目标 197.01元']);
 assert.deepEqual(await hits(manager('刘萱')),['—','—']);
 assert.deepEqual(await annualGoals(manager('刘萱')),['目标 —','目标 —']);
 assert.deepEqual(await grades(dept),['4','8','12','8','32']);
 assert.deepEqual(await grades(person),['2','3','4','5','14']);
 assert.deepEqual(await grades(shared),['2','2','6','5','15']);
 assert.equal(await shared.locator('[data-pc-metric=sa] em').textContent(),'4');
 assert.equal(await shared.locator('[data-pc-metric=listed] .pc-dash-goal').textContent(),'15');
 assert.deepEqual(await grades(manager('刘萱')),Array(5).fill('—'));
 assert.equal(await person.locator('[data-pc-metric=sa] em').textContent(),'5');
 const planGoal=(card,key)=>card.locator('[data-pc-metric='+key+'] em').textContent();
 assert.equal(await planGoal(person,'innovationStarted'),'4');
 assert.equal(await planGoal(shared,'innovationStarted'),'5');
 assert.equal(await planGoal(shared,'selfStarted'),'9');
 assert.equal(await planGoal(dept,'innovationStarted'),'9');
 assert.equal(await planGoal(dept,'selfStarted'),'17');
 await page.locator('#dp-management [data-pc-people-mode=year]').click();
 assert.equal(await planGoal(shared,'innovationStarted'),'25');
 assert.equal(await planGoal(dept,'innovationStarted'),'49');
 assert.deepEqual(await salesGoals(person),['目标 —','目标 —']);
 assert.deepEqual(await hits(dept),['25','—']);
 assert.deepEqual(await grades(shared),Array(5).fill('—'));
 await page.locator('#dp-management [data-pc-people-mode=month]').click();
 assert.deepEqual(await salesGoals(person),['目标 100w','目标 10.0%']);
 assert.deepEqual(await hits(dept),['5','—']);
 assert.deepEqual(await grades(shared),['0','1','2','1','4']);
 assert.equal(await shared.locator('[data-pc-metric=sa] em').textContent(),'4');
 await page.locator('#dp-management [data-pc-people-mode=quarter]').click();
 await page.locator('#dp-management [data-pc-metric-chain="环境"]').click();
 assert.deepEqual(await salesGoals(dept),['目标 400w','目标 15.0%']);
 assert.deepEqual(await grades(dept),['2','3','4','5','14']);
 for(const card of [person,manager('刘萱'),manager('豆振宇')]){
  assert.deepEqual(await salesGoals(card),await salesGoals(dept));
  assert.deepEqual(await grades(card),await grades(dept));
 }
 assert.deepEqual(await hits(dept),['7','6']);
 assert.deepEqual(await hits(manager('刘萱')),await hits(dept));
 assert.deepEqual(await annualGoals(manager('刘萱')),['年度目标 680w','目标 123.45元']);
 await page.locator('#dp-management [data-pc-metric-chain="清洁"]').click();
 assert.deepEqual(await hits(shared),['2','0']);
 assert.deepEqual(await annualGoals(shared),['年度目标 720w','目标 157元']);
}
