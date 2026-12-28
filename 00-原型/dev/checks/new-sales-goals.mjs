import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

export async function newSalesGoals(page){
 const ctx=vm.createContext({ptRead:()=>null,upIdentity:m=>m,upSummary:m=>m,rpLossReturnTarget:m=>m.target});
 const source=file=>readFileSync(new URL('../../src/modules/'+file+'.js',import.meta.url),'utf8');
 vm.runInContext(source('product-targets/07-new-sales').split('const newSalesSettings=')[0],ctx);
 vm.runInContext(source('new-products/02-achievement'),ctx);
 const pass={spuId:'1',returnRate:10,target:10};
 const returns=ctx.nspReturnAchievement([{members:[pass,pass,{spuId:'2',returnRate:12,target:10},
  {spuId:'3',returnRate:1,target:null},{spuId:'4',returnRate:null,target:10}]}],{});
 assert.deepEqual({...returns},{total:2,passed:1,rate:50});
 assert.equal(ctx.newSalesAggregate([{gsv:0,margin:10}]).margin,null);
 assert.equal(ctx.newSalesAggregate([{gsv:null,margin:10}]).gsv,null);
 assert.equal(ctx.newSalesAggregate([{gsv:20,margin:15},{gsv:0,margin:null}]).margin,15);
 await page.clock.setFixedTime(new Date('2026-12-26T04:00:00Z'));
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.evaluate(()=>location.hash='#system-business-rules');
 await page.locator('[data-brc-new-tab="new-sales-goals"]').click();
 const form=page.locator('#new-sales-goals-page');
 const set=async(key,i,value)=>{
  const field=form.locator('[data-new-goal="'+key+'"][data-month="'+i+'"]');
  await field.fill(value);await field.blur();
 };
 await set('gsv',11,'12000');await set('margin',11,'21');
 assert.deepEqual(await form.locator('[data-new-total="4"] td').allTextContents(),['24,000.00','18.00%']);
 assert.deepEqual(await form.locator('[data-new-total="year"] td').allTextContents(),['78,000.00','15.92%']);
 await set('margin',11,'');
 assert.equal(await form.locator('[data-new-total="year"] td').last().innerText(),'—');
 await set('margin',11,'21');
 assert.equal(await form.locator('[data-new-goal-op]').count(),0);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.evaluate(()=>location.hash='#new');
 const root=page.locator('#newtop');
 const launch=root.locator('[data-nsp-operating="spu"]');
 const goal=key=>root.locator('[data-nsp-operating="'+key+'"] .nsp-goal-line');
 await goal('sales').waitFor();
 assert.match(await goal('sales').innerText(),/Q4目标/);
 assert.equal(await goal('sales').getAttribute('data-goal-value'),'24000000000');
 await page.locator('#time-new [data-time-mode="day"]').click();
 assert.equal(await launch.locator('.nsp-success-target').innerText(),'12月参考目标 10个');
 assert.equal(await launch.locator('.nsp-goal-badge').count(),0);
 assert.equal(await launch.locator('.num.target-missed').count(),0,'参考目标不标红');
 for(const key of ['sales','margin']){
  assert.match(await goal(key).innerText(),/12月参考目标/);
  assert.equal(await goal(key).locator('.nsp-goal-badges,.nsp-goal-comparison b').count(),0);
 }
 assert.match(await goal('margin').innerText(),/目标 21\.0%/);
 assert.equal(await goal('sales').getAttribute('data-goal-value'),'12000000000');
 assert.equal(await root.locator('[data-nsp-achievement="gsv"]').count(),0);
 for(const [mode,gsv,margin] of [['month',12000,21],['quarter',24000,18],['year',78000,15.923076923076923]]){
  await page.locator('#time-new [data-time-mode="'+mode+'"]').click();
  const launchTarget={month:10,quarter:32,year:128}[mode];
  const launchGap=Number(await launch.getAttribute('data-value'))-launchTarget;
  assert.equal(await launch.locator('.nsp-success-target').innerText(),'目标 '+launchTarget+'个');
  assert.equal(await launch.locator('.nsp-goal-badge').innerText(),'差额 '+(launchGap>0?'+':'')+launchGap+'个');
  assert.equal(await launch.locator('.nsp-goal-badge').getAttribute('data-status'),launchGap<0?'missed':'met');
  assert.equal(await launch.locator('.num').evaluate(el=>el.classList.contains('target-missed')),launchGap<0,'新品上市数未达目标时主数字标红');
  assert.match(await launch.locator('small').innerText(),/^动销新品数 \d+个$/);
  assert.equal(Number(await goal('sales').getAttribute('data-goal-value')),gsv*1e6);
  assert(Math.abs(Number(await goal('margin').getAttribute('data-goal-value'))-margin)<1e-8);
  assert.deepEqual(await root.locator('.nsp-period').allTextContents(),Array(6).fill(mode==='year'?'2026年':'Q4'));
  assert.equal(await root.locator('.nsp-kpis .nsp-period:visible').count(),mode==='month'?5:0);
  for(const key of ['sales','margin']){
   const badge=goal(key).locator('.nsp-goal-badge');
   assert.equal(await badge.getAttribute('data-status'),'missed');
   assert.match(await badge.innerText(),key==='sales'?/^差额 -[\d.]+(w|元)$/:/^差额 -[\d.]+%$/);
  }
  assert.match(await goal('sales').locator('.nsp-goal-comparison b').innerText(),/^达成 [\d.]+%$/);
  assert.equal(await goal('margin').locator('.nsp-goal-comparison b').count(),0);
  assert.equal(await goal('margin').locator('.nsp-goal-deviation').count(),0);
  const sales=root.locator('[data-nsp-operating="sales"]');
  const progress={month:26/31,quarter:87/92,year:360/365}[mode];
  const delta=(Number(await sales.getAttribute('data-value'))/(gsv*1e6)-progress)*100;
  assert.equal(await sales.locator('.nsp-goal-deviation').innerText(),'偏差 '+(delta>0?'+':'')+delta.toFixed(1)+'%');
  if(mode==='quarter'){
   for(const width of [1920,1440,1280,390,320]){
    await page.setViewportSize({width,height:1080});
    assert(await launch.evaluate(card=>{
     const rect=s=>card.querySelector(s).getBoundingClientRect();
     const badge=rect('.nsp-goal-badge'),target=rect('.nsp-success-target');
     return card.scrollWidth<=card.clientWidth+1&&rect('.num').right<=badge.left
      &&rect('small').right<=target.left&&Math.abs(badge.right-target.right)<1&&badge.bottom<=target.top;
    }),'上市数差额及目标靠右且不重叠 '+width);
    assert(await sales.evaluate(card=>{
     const rect=s=>card.querySelector(s).getBoundingClientRect();
     const value=rect('.num'),gap=rect('.nsp-goal-badge'),deviation=rect('.nsp-goal-deviation');
     return card.scrollWidth<=card.clientWidth+1&&value.right<=Math.min(gap.left,deviation.left)
      &&(gap.right<=deviation.left||(innerWidth<1920&&gap.bottom<=deviation.top))
      &&Math.abs(deviation.right-rect('.nsp-goal-comparison span').right)<1;
    }),'新品GSV差额和偏差不重叠且靠右 '+width);
   }
   await page.setViewportSize({width:1920,height:1080});
  }
  const actual=await root.locator('[data-kpm-target-level] td:nth-child(2)').allTextContents();
  const sa=parseInt(actual[0])+parseInt(actual[1]);
  const saTarget=mode==='year'?48:12,saGap=sa-saTarget;
  const saCard=root.locator('[data-nsp-achievement="sa"]'),saBadge=saCard.locator('.nsp-goal-badge');
  assert.equal(await saCard.locator('strong').innerText(),(sa/saTarget*100).toFixed(1)+'%');
  assert.equal(await saBadge.innerText(),'差额 '+(saGap>0?'+':'')+saGap+'个');
  assert.equal(await saBadge.getAttribute('data-status'),saGap<0?'missed':'met');
  assert.equal(await root.locator('[data-nsp-operating="sales"]').count(),1);
 }
}
