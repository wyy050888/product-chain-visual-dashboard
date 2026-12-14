import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
export function verifyCostDataStates(){
 const ledger=[],sandbox={ccItems:[{id:'a'},{id:'b'}],ccLedger:ledger,
  cecRecordKey:(id,period)=>id+'|'+period,cecStore:{departmentChallengeTargets:{'a|2026':{challengeCents:1250000},'b|2026':{challengeCents:2000000}}},
  DATA_CUTOFF:'2026-10-10',window:{},bounds:()=>({end:'2026-10-31'}),fmt:(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d})};
 vm.createContext(sandbox);vm.runInContext(fs.readFileSync(new URL('../../src/modules/product-filters/04-display.js',import.meta.url),'utf8'),sandbox);
 vm.runInContext(fs.readFileSync(new URL('../../src/modules/cost-control/01-model.js',import.meta.url),'utf8'),sandbox);
 vm.runInContext(fs.readFileSync(new URL('../../src/modules/cost-config/01-department-targets.js',import.meta.url),'utf8'),sandbox);
 // 本组未构造部门月目标，按旧台账目标核对月度金额边界。
 sandbox.cecDepartmentTargetTotal=undefined;
 const totals=(mode='month')=>JSON.parse(JSON.stringify(sandbox.ccTotals([{id:'a'},{id:'b'}],{year:2026,mode:'month',value:10},mode))),empty={target:null,actual:null,gap:null,rate:null};
 const row=(target,actual,date='2026-10-10')=>({itemId:'a',month:'2026-10',targetCents:target,actualMissing:actual===null,confirmations:actual===null?[]:[{date,cents:actual}]});
 assert.deepEqual(totals(),empty,'没有记录不产生0');assert.equal(sandbox.ccMoney(null),'--');assert.equal(sandbox.ccRate(null),'--');assert.equal(sandbox.ccAmount(null),'--');
 ledger.push(row(10000,null));assert.deepEqual(totals(),{target:10000,actual:null,gap:null,rate:null});
 ledger.splice(0,ledger.length,row(10000,0));assert.deepEqual(totals(),{target:10000,actual:0,gap:-10000,rate:0},'明确填报0正常计算');assert.equal(sandbox.ccAmount(0),'0.00<span class="cc-money-unit">元</span>');
 assert.equal(sandbox.ccAmount(1000000),'10,000.00<span class="cc-money-unit">元</span>');
 assert.equal(sandbox.ccAmount(1234567),'1.23<span class="cc-money-unit">万元</span>');
 assert.match(sandbox.ccGap(-1234567),/>-1\.23<span class="cc-money-unit">万元<\/span>/);
 ledger.splice(0,ledger.length,row(-10000,0));assert.equal(sandbox.ccRate(totals().rate),'0.0%');assert.equal(Object.is(totals().rate,-0),false,'负目标不能产生负零达成');
 ledger.splice(0,ledger.length,row(null,5000));assert.deepEqual(totals(),{target:null,actual:5000,gap:null,rate:null},'缺少目标不计算差额');
 ledger.splice(0,ledger.length,row(0,0));assert.deepEqual(totals(),{target:0,actual:0,gap:0,rate:null},'目标为零保留金额但不除零');
 ledger.splice(0,ledger.length,row(10000,0,'2026-10-17'));assert.equal(totals().actual,null,'未到确认日期不当作已导入0');
 ledger.splice(0,ledger.length,row(10000,null),{...row(null,null),itemId:'b'});assert.deepEqual(totals('quarter'),{target:10000,actual:null,gap:null,rate:null});
 ledger[0]=row(10000,0);ledger.push({...row(20000,null),month:'2026-11'});assert.equal(totals('quarter').actual,0,'部分有明确零值的汇总保持0');ledger.pop();ledger[0]=row(10000,null);
 ledger.push({...row(20000,2500),month:'2026-09',confirmations:[{date:'2026-09-30',cents:2500}]});assert.equal(totals('year').actual,2500,'年汇总累计已知实际，不把空值混入计算');assert.equal(totals('quarter').actual,null,'季度无值独立显示缺失');
 const scope=['a','a','b'];
 assert.equal(sandbox.cecChallengeSummary(scope,2026).challenge,3250000,'同一部门的多个指标只计一次挑战目标');
 assert.equal(sandbox.cecChallengeSummary(scope,2025).challenge,null,'未配置年份不借用其他年份目标');
 const partial=sandbox.cecChallengeSummary([...scope,'unknown'],2026);
 assert.equal(partial.challenge,3250000);assert.equal(partial.challengeComplete,false,'保留已填金额，仅完整填报后允许汇总判定');
 const cleared={departmentChallengeTargets:{'research|2026':{challengeCents:null}}};
 assert.equal(sandbox.cecMigrateChallengeTargets(cleared),cleared,'升级不得覆盖已清空的挑战目标');
 vm.runInContext(fs.readFileSync(new URL('../../src/modules/cost-control/02-view.js',import.meta.url),'utf8'),sandbox);
 for(const [actual,goal,mark] of [[99,100,'×'],[100,100,'✓'],[101,100,'✓'],[0,0,'✓']]){
  assert(sandbox.ccChallengeAmount(actual,goal).includes(mark));
 }
 assert.equal(sandbox.ccChallengeAmount(100,null),'--');
 assert.equal(sandbox.ccChallengeAmount(null,100),sandbox.ccAmount(100),'缺少实际时显示金额但不判断达成');
 console.log('通过：未导入/明确零/部分导入、零目标/负目标、确认日期与月季年汇总边界');
}
