import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({window:{},aiFlowDayDiff:(a,b)=>(Date.parse(b)-Date.parse(a))/86400000});
for(const name of ['02-stale-analysis-model','02-stale-ranking-bands']){
 const path=new URL('../src/modules/inventory-period/'+name+'.js',import.meta.url);
 if(fs.existsSync(path))vm.runInContext(fs.readFileSync(path,'utf8'),ctx);
}
assert.equal(typeof ctx.ipHighestStaleBand,'function','榜单应按批次计算最高库龄区间');
const day='2026-12-04',batch=(age,units)=>({receivedDate:new Date(Date.parse(day)-age*86400000).toISOString().slice(0,10),units});
const check=(ages,units,label,count)=>{const v=ctx.ipHighestStaleBand(ages,day,units,null);assert.equal(v.staleAgeBand,label);assert.equal(v.staleAgeBandUnits,count)};
check([batch(75,100),batch(87,50),batch(450,0)],150,'61–90天',150);
for(const [age,label] of [[59,null],[60,null],[61,'61–90天'],[91,'91–120天'],[121,'121–150天'],[151,'151–450天'],[451,'451天及以上']]){
 check([batch(age-1,3),batch(age,7)],10,label,label?7:null);
}
for(const [age,label] of [[90,'61–90天'],[120,'91–120天'],[150,'121–150天'],[450,'151–450天']]){
 check([batch(age-1,3),batch(age,7)],10,label,10);
}
check([batch(75,10)],12,null,null);
const mixed=ctx.ipSkuRankingBands({},[{skuId:'M',staleUnits:10,staleValueCents:900}],day,null,{batches:[
 {skuId:'M',...batch(60,4),valueCents:250},{skuId:'M',...batch(61,6),valueCents:650}
]})[0];
assert.deepEqual([mixed.staleAgeBand,mixed.staleAgeBandUnits,mixed.staleUnits,mixed.staleValueCents],['61–90天',6,6,650]);
const skuRows=[{skuId:'A',staleUnits:150},{skuId:'B',staleUnits:8}];
const batches=[{skuId:'A',...batch(75,100)},{skuId:'A',...batch(87,50)},{skuId:'B',...batch(150,8)}];
const scoped=ctx.ipSkuRankingBands({},skuRows,day,null,{batches});
assert.deepEqual(Array.from(scoped,v=>v.staleAgeBandUnits),[150,8],'不同 SKU 分别合计');
assert.deepEqual(Array.from(scoped,v=>v.staleAgeBand),['61–90天','121–150天']);
console.log('库龄分档、同档合计、零结余及不完整批次检查通过');
