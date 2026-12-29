import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

export async function newSalesGoals(page){
 const ctx=vm.createContext({ptRead:()=>null,upIdentity:m=>m,boundedCache:()=>new Map(),qrPlatforms:['抖音','天猫']});
 const source=file=>readFileSync(new URL('../../src/modules/'+file+'.js',import.meta.url),'utf8');
 vm.runInContext(source('product-targets/07-new-sales').split('const newSalesSettings=')[0],ctx);
 vm.runInContext(source('unified-product/01-aggregates'),ctx);
 vm.runInContext(source('risk-presentation/01-return'),ctx);
 vm.runInContext(source('new-products/02-achievement'),ctx);
 const plan={start:'2026-10-01',end:'2026-12-26'};
 ctx.upSummary=(member,start,end,platform)=>{
  assert.deepEqual({start,end},plan);
  if(platform==='all')return {gsvCents:ctx.qrPlatforms.reduce((total,p)=>total+member[p].gsvCents,0)};
  assert(ctx.qrPlatforms.includes(platform));
  return {platform,...member[platform]};
 };
 ctx.qrbReturnTargets=(member,platform)=>({returnTarget:member[platform].target});
 const metric=(...groups)=>({...ctx.nspReturnAchievement(groups.map(members=>({members})),plan)});
 const fact=(gsvCents,returnRate,target)=>({gsvCents,returnRate,target});
 const pass={spuId:'1',抖音:fact(20,10,10),天猫:fact(10,50,null)};
 const miss={spuId:'2',抖音:fact(10,1,90),天猫:fact(20,12,10)};
 const leader={spuId:'7',抖音:fact(16,5,10),天猫:fact(17,16,15)};
 assert.deepEqual(metric([pass,leader]),{total:1,passed:0,rate:0},'先取全平台合计 33 的 SPU，再按该 SPU 的天猫判定，不能选单渠道最高的 20 或合并各型号');
 assert.deepEqual(metric([pass,pass],[miss]),{total:2,passed:1,rate:50},'每个简称计一次，实际等于目标也达标');
 assert.deepEqual(metric([pass,miss]),{total:1,passed:1,rate:100},'全平台 GSV 并列时沿用简称内的成员顺序');
 assert.deepEqual(metric([{spuId:'3',抖音:fact(20,0,0),天猫:fact(20,20,5)}]),
  {total:1,passed:1,rate:100},'GSV 并列按平台顺序，零目标有效');
 assert.deepEqual(metric(
  [pass,{spuId:'4',抖音:fact(25,1,null),天猫:fact(10,1,10)}],
  [pass,{spuId:'5',抖音:fact(10,1,10),天猫:fact(25,null,10)}],
  [{spuId:'6',抖音:fact(10,0,10),天猫:fact(-10,1,10)}]
 ),{total:0,passed:0,rate:null},'缺少主销渠道目标、实际总退率或全平台 GSV 非正时排除，不改选其他渠道或型号');
 assert.equal(ctx.newSalesAggregate([{gsv:0,margin:10}]).margin,null);
 assert.equal(ctx.newSalesAggregate([{gsv:null,margin:10}]).gsv,null);
 assert.equal(ctx.newSalesAggregate([{gsv:20,margin:15},{gsv:0,margin:null}]).margin,15);
 assert.equal(ctx.newSalesAggregate([]).gsv,null);
 vm.runInContext(source('product-center/07-metrics-model').match(/function pcPeoplePeriod\([^]*?\n\}/)[0],ctx);
 ctx.ltCategories=['环境','清洁'];
 ctx.ptDashboardKey=(_,chain)=>chain;
 ctx.ptRead=key=>key==='new-sales/2026'?{months:[{gsv:7000,margin:12}]}:null;
 assert.equal(ctx.newSalesPlan(2026).months[0].gsv,7000);
 assert.equal(ctx.newSalesPlan(2026,['环境']).months[0].gsv,null);
 assert.equal(ctx.nspPeriodGoal('quarter','2026-12-29').gsv,18000);
 assert.equal(ctx.nspPeriodGoal('quarter','2026-12-29').margin,15);
 assert.equal(ctx.nspPeriodGoal('quarter','2027-12-29').gsv,null);
 await page.clock.setFixedTime(new Date('2026-12-26T04:00:00Z'));
 await page.evaluate(()=>{
  const prefix='product-chain-targets-v1/';
  // 旧公司总额不参与分摊。四条链群的历史月目标应当保留。
  localStorage.setItem(prefix+'new-sales/2026',JSON.stringify({months:[{gsv:90000,margin:77}]}));
  for(const chain of ['环境','清洁','厨电','个护&健康']){
   const data=Object.fromEntries(Array.from({length:12},(_,i)=>[
    'month'+(i+1),{gsv:i===11?(chain==='环境'?12000:0):1500,margin:i===11&&chain==='环境'?21:15}
   ]));
   localStorage.setItem(prefix+'dashboard/2026/'+chain+'/汇总',JSON.stringify(data));
  }
 });
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.evaluate(()=>location.hash='#system-business-rules');
 await page.locator('[data-brc-new-tab="new-sales-goals"]').click();
 const form=page.locator('#new-sales-goals-page');
 // 历史月表仍用于初始化，之后按独立的季度、年度目标配置。
 const cycle=key=>form.locator('[data-sales-cycle="'+key+'"]').click();
 const field=key=>form.locator('[data-scope=""][data-key="'+key+'"]');
 const set=async(key,value)=>{
  await field(key).fill(String(value));await field(key).blur();
 };
 await cycle('quarter1');
 assert.equal(await field('gsv').inputValue(),'18000');
 assert.equal(await field('margin').inputValue(),'15');
 await cycle('quarter4');
 assert.equal(await field('gsv').inputValue(),'24000');
 assert.equal(await field('margin').inputValue(),'18');
 await set('margin','');
 assert.equal(await field('margin').inputValue(),'');
 await cycle('year1');
 assert.equal(await field('gsv').inputValue(),'78000');
 assert.equal(Number(Number(await field('margin').inputValue()).toFixed(2)),15.92);
 await cycle('quarter4');
 assert.equal(await field('margin').inputValue(),'');
 await set('margin',18);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.evaluate(()=>location.hash='#new');
 const root=page.locator('#newtop');
 const launch=root.locator('[data-nsp-operating="spu"]');
 const goal=key=>root.locator('[data-nsp-operating="'+key+'"] .nsp-goal-line');
 await goal('sales').waitFor();
 assert.match(await goal('sales').innerText(),/Q4目标/);
 assert.equal(await goal('sales').getAttribute('data-goal-value'),'24000000000');
 await page.locator('[data-nsp-category="环境"]').click();
 assert.equal(await goal('sales').getAttribute('data-goal-value'),'15000000000');
 assert.equal(await goal('margin').getAttribute('data-goal-value'),'19.8');
 await page.locator('[data-nsp-category="清洁"]').click();
 assert.equal(await goal('sales').getAttribute('data-goal-value'),'18000000000');
 assert.equal(await goal('margin').getAttribute('data-goal-value'),'19');
 await page.locator('[data-nsp-category="all"]').click();
 for(const mode of ['day','month']){
  await page.locator('#time-new [data-time-mode="'+mode+'"]').click();
  assert.equal(await root.locator('[data-nsp-operating] .nsp-goal-line').count(),0);
  for(const key of ['gsvRate','scale']){
   const metric=root.locator('[data-nsp-operating="'+key+'"]');
   assert.equal(await metric.locator('.num').innerText(),'—');
   assert.equal(await metric.locator('.nsp-goal-deviation').count(),0);
  }
  assert.equal(await root.locator('.nsp-kpis .nsp-period:visible').count(),5);
  if(mode==='day'){
   assert.equal(await launch.locator('.nsp-success-target,.nsp-goal-badge,.num.target-missed').count(),0);
  }else assert.equal(await launch.locator('.nsp-success-target').innerText(),'目标 72个');
 }
 for(const [mode,gsv,margin,launchTarget] of [['quarter',24000,18,216],['year',78000,15.923076923076923,864]]){
  await page.locator('#time-new [data-time-mode="'+mode+'"]').click();
  const launchGap=Number(await launch.getAttribute('data-value'))-launchTarget;
  assert.equal(await launch.locator('.nsp-success-target').innerText(),'目标 '+launchTarget+'个');
  assert.equal(await launch.locator('.nsp-goal-badge').innerText(),'差额 '+(launchGap>0?'+':'')+launchGap+'个');
  assert.equal(await launch.locator('.nsp-goal-badge').getAttribute('data-status'),launchGap<0?'missed':'met');
  assert.equal(await launch.locator('.num').evaluate(el=>el.classList.contains('target-missed')),launchGap<0,'新品上市数未达目标时主数字标红');
  assert.match(await root.locator('[data-nsp-operating="sold"] .num').innerText(),/^\d+个$/);
  assert.equal(Number(await goal('sales').getAttribute('data-goal-value')),gsv*1e6);
  assert(Math.abs(Number(await goal('margin').getAttribute('data-goal-value'))-margin)<1e-8);
  assert.deepEqual(await root.locator('.nsp-period').allTextContents(),Array(6).fill(mode==='year'?'2026年':'Q4'));
  assert.equal(await root.locator('.nsp-kpis .nsp-period:visible').count(),0);
  for(const key of ['sales','margin']){
   const badge=goal(key).locator('.nsp-goal-badge');
   assert.equal(await badge.getAttribute('data-status'),'missed');
   assert.match(await badge.innerText(),key==='sales'?/^差额 -[\d.]+(w|元)$/:/^差额 -[\d.]+%$/);
  }
  const gsvRate=root.locator('[data-nsp-operating="gsvRate"]');
  const scale=root.locator('[data-nsp-operating="scale"]');
  const actualSales=Number(await root.locator('[data-nsp-operating="sales"]').getAttribute('data-value'));
  const profit=Number(await root.locator('[data-nsp-operating="margin"]').getAttribute('data-value'));
  assert.equal(await gsvRate.locator('.num').innerText(),(actualSales/(gsv*1e6)*100).toFixed(1)+'%');
  assert.equal(await scale.locator('.num').innerText(),Math.min(100,actualSales*profit/(gsv*1e6*margin)*100).toFixed(2)+'%');
  assert.equal(await goal('margin').locator('.nsp-goal-comparison b').count(),0);
  assert.equal(await goal('margin').locator('.nsp-goal-deviation').count(),0);
  const sales=root.locator('[data-nsp-operating="sales"]');
  const progress={quarter:87/92,year:360/365}[mode];
  const delta=(Number(await sales.getAttribute('data-value'))/(gsv*1e6)-progress)*100;
  assert.equal(await gsvRate.locator('.nsp-goal-deviation').innerText(),'偏差 '+(delta>0?'+':'')+delta.toFixed(1)+'%');
  if(mode==='quarter'){
   for(const width of [1920,1440,1280,390,320]){
    await page.setViewportSize({width,height:1080});
    assert(await launch.evaluate(card=>{
     const rect=s=>card.querySelector(s).getBoundingClientRect();
     const badge=rect('.nsp-goal-badge'),target=rect('.nsp-success-target');
     return card.scrollWidth<=card.clientWidth+1&&rect('.num').right<=Math.min(target.left,badge.left)
      &&(target.right<=badge.left||target.bottom<=badge.top);
    }),'上市数差额及目标靠右且不重叠 '+width);
    for(const metric of [sales,gsvRate,scale])assert(await metric.evaluate(card=>{
     const value=card.querySelector('.num').getBoundingClientRect();
     const badge=card.querySelector('.nsp-goal-badges b').getBoundingClientRect();
     return card.scrollWidth<=card.clientWidth+1&&value.right<=badge.left;
    }),'差额、偏差与数值不重叠 '+width);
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
