import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {businessRuleContext} from './business-rules-context.mjs';

function verifyGradePeriods(){
 let period={mode:'day',start:'2026-12-23',end:'2026-12-24'};
 const calls=[],ctx=businessRuleContext({window:{},boundedCache:()=>new Map(),upRuleRevision:0,
  shiftDate:(date,days)=>new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10),
  periodFor:()=>period,riskRange:()=>period,upIdentity:p=>p,upProduct:p=>p,
  upSummary:(p,start,end,platform)=>{
   calls.push([start,end,platform]);return {sales:p.sales,gsvCents:650000000};
  }});
 for(const file of ['key-products/07-grade-model.js','risk-presentation/03-product-grade.js'])
  vm.runInContext(fs.readFileSync(new URL('../../src/modules/'+file,import.meta.url),'utf8'),ctx);
 const p={spuId:'new',actualLaunch:'2026-12-22',sales:1};
 assert.equal(ctx.rpRankingGrade(p),'S','新老品均按实际累计 GSV 定级');
 assert.deepEqual(calls.pop(),['2026-11-25','2026-12-24','all']);
 assert.equal(ctx.rpRankingGradeMarkup({...p,spuId:'none',sales:0}),'');
 for(const [mode,start,prevStart,prevEnd,grade] of [
  ['day','2026-11-25','2026-10-26','2026-11-24','S'],
  ['month','2026-12-01','2026-11-01','2026-11-30','S'],
  ['quarter','2026-10-01','2026-07-01','2026-09-30','B'],
  ['year','2026-01-01','2025-01-01','2025-12-31','C']
 ]){
  period={...period,mode};
  const {current,previous}=ctx.kpmGradeComparison(p,period.end,'天猫',ctx.kpmGradeMode(period));
  assert.deepEqual([current.start,previous.start,previous.end,current.level],[start,prevStart,prevEnd,grade]);
  assert.deepEqual(calls.at(-2),[start,period.end,'天猫']);
  assert.equal(ctx.rpRankingGrade(p),grade);
 }
 for(const [comparisonMode,start] of [['week','2026-11-09'],['month','2026-12-01']]){
  period={mode:'day',comparisonMode,start:comparisonMode==='month'?start:'2026-12-02',end:'2026-12-08'};
  assert.equal(ctx.rpRankingGrade(p),'S');
  assert.deepEqual(calls.at(-1),[start,period.end,'all'],'退货周、月即使结束日相同也不能复用评级');
 }
}

export async function drawerGradeOptions(page){
 verifyGradePeriods();
 // 浏览器返回旧抽屉时，不应保留已取消的筛选值而使产品被静默隐藏。
 const box=vm.createContext({rpListState:{filters:{0:{grade:'unrated'},2:{grade:['S','unrated']},3:{grade:['S']},4:{grade:['A']}}},
  pfSelected:value=>Array.isArray(value)?value:value==='all'?[]:[value],rpProduct:row=>row,pfMatches:()=>true,
  rpRankingGrade:()=>{throw new Error('缺货、呆滞预警榜无需计算等级')}});
 vm.runInContext(fs.readFileSync(new URL('../../src/modules/risk-presentation/03-filters.js',import.meta.url),'utf8'),box);
 assert.equal(box.rpSavedFilters(0).grade,'all');assert.deepEqual([...box.rpSavedFilters(2).grade],['S']);
 const skuRows=[{skuId:'sample'}];
 for(const kind of [3,4]){
  assert.deepEqual(Array.from(box.rpFilterRows(kind,skuRows,{grade:['S']})),skuRows,'旧等级条件不影响库存预警榜结果');
  assert.equal(box.rpSavedFilters(kind).grade,'all');
 }
 await page.clock.setFixedTime(new Date('2026-10-28T04:00:00Z'));await page.reload();
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 for(const kind of [0,6,8,4,3,2]){
  await page.locator('#riskrail [data-risk="'+kind+'"]').first().click();
  const grade=page.locator('#dialogbody select[data-rp-filter="grade"]');
  if(kind===3||kind===4){
   assert.equal(await grade.count(),0);
   assert.equal(await page.locator('#dialogbody [data-rp-grade]').count(),0);
   const rows=await page.evaluate(()=>dashboardRankingGradeSnapshot().rows);
   assert(rows.length>0&&rows.every(row=>row.grade===null),'缺货、呆滞预警榜有数据且不判级');
   await page.locator('#close').click();
   continue;
  }
  assert.deepEqual(await grade.locator('option').evaluateAll(nodes=>nodes.map(node=>node.value)),['all','S','A','B','C']);
  assert.equal(await page.locator('#dialogbody [data-rp-grade="unrated"]').count(),0);
  const take=()=>page.evaluate(()=>dashboardRankingGradeSnapshot().rows.map(r=>[r.spuId,r.grade]));
  const original=await take();
  assert(original.every(([,grade])=>['S','A','B','C','unrated'].includes(grade)));
  const pick=async value=>{
   const menu=page.locator('#dialogbody .pf-multi[data-pf-multi-label="产品分级"]');
   if(await menu.getAttribute('open')===null)await menu.locator(':scope>summary,:scope>[data-pf-multi-trigger]').click();
   await menu.locator('[data-pf-multi-option][value="'+value+'"]').check();
  };
  await pick('S');assert.deepEqual(await take(),original.filter(([,level])=>level==='S'),'筛选使用与徽标相同的等级');
  await pick('all');assert.deepEqual(await take(),original,'全部仍包含原有产品，取消选项不删记录');
  await page.locator('#close').click();
 }
 console.log('通过：自定义日期、自然周期、退货双榜判级、产品榜SABC筛选、缺货和呆滞榜不分级。');
}
