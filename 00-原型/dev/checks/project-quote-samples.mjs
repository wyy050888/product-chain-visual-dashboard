import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

export function verifyQuotePhases(ctx){
 const lines=(type,finalQuotes)=>Array.from(ctx.ppQuoteLines({type,finalQuotes},'finalQuotes'));
 assert.deepEqual(lines('产品迭代',[{version:'基础款',before:205.60,after:140},{version:'高配款',before:222.30,after:160}]),
  ['基础款－迭代前工厂供价：205.60元','高配款－迭代前工厂供价：222.30元','基础款－迭代后工厂供价：140.00元','高配款－迭代后工厂供价：160.00元']);
 assert.deepEqual(lines('品质整改',[{before:48.15}]),['整改前成本：48.15元']);
 assert.deepEqual(lines('品质整改',[{before:48.15,after:0}]),['整改前成本：48.15元','整改后成本：0.00元']);
 assert.deepEqual(lines('产品迭代',[]),['迭代前工厂供价：—']);
 assert.deepEqual(lines('品质整改',[{after:12}]),['整改前成本：—','整改后成本：12.00元']);
}

// 覆盖五种项目的实际表格展示，并区分不适用、缺失和真实零值。
export async function verifyProjectQuoteSamples(page,ctx){
 vm.runInContext(fs.readFileSync(new URL('../../src/modules/core/01.js',import.meta.url),'utf8').split('function formatSalesQuantity')[0],ctx);
 vm.runInContext(fs.readFileSync(new URL('../../src/modules/project-panorama/00-samples.js',import.meta.url),'utf8'),ctx);
 verifyQuotePhases(ctx);
 const cases=[['自研开发',[true,true,true]],['自选开发',[true,true,true]],['品质整改',[false,false,true]],['产品迭代',[false,true,true]],['创新研发',[false,false,true]]];
 const keys=['targetCosts','targetPrices','finalQuotes'],labels=['目标成本','目标售价','最终产品报价'];
 for(const [type,applicable] of cases){
  const source={id:1,type,cost:null,price:null},before=JSON.stringify(source),sample=ctx.ppSampleQuotes(source);
  assert.equal(JSON.stringify(source),before,'补充样例不能改原记录');
  keys.forEach((key,i)=>assert.equal(ctx.ppQuoteLines(sample,key).length>0,applicable[i],type+' '+labels[i]));
  await page.locator('[data-pp-reset]').click();
  await page.locator('[data-pp-type-tab="'+type+'"]').click();
  const rows=page.locator('[data-pp-row]');assert(await rows.count()>0,type+'需要有可核对的样例');
  for(const row of await rows.all()){
   for(let i=0;i<keys.length;i++){
    const value=(await row.locator('[data-label="'+labels[i]+'"]').innerText()).trim();
    if(i===2&&['品质整改','产品迭代'].includes(type)){
     const prefix=type==='品质整改'?'整改前成本':'迭代前工厂供价';
     assert(value.includes(prefix),'报价必须标记前值所属阶段');
     const cell=row.locator('[data-label="最终产品报价"] .pp-phase-quotes');
     assert.equal(await cell.getAttribute('title'),value);
     if((await row.getAttribute('data-pp-row'))===(type==='品质整改'?'2':'23')){
      assert.deepEqual(value.split('\n').filter(Boolean),type==='品质整改'?['整改前成本：48.15元']:
       ['基础款－迭代前工厂供价：205.60元','高配款－迭代前工厂供价：222.30元','基础款－迭代后工厂供价：140.00元','高配款－迭代后工厂供价：160.00元']);
      assert.equal(await cell.evaluate(el=>getComputedStyle(el).webkitLineClamp),'none','较长的报价也不能被两行截断');
     }
    }else if(applicable[i])assert.match(value,i===2?/\d+\.\d{2}元/:/\d+(?:\.\d{0,1}[1-9])?元/,type+' '+labels[i]+'显示已有值或适用样例');
    else assert.equal(value,'--',type+' '+labels[i]+'不适用');
   }
  }
 }
 const real={id:2,type:'自研开发',cost:0,price:0,targetCosts:[],finalQuotes:[]};
 const adapted=ctx.ppSampleQuotes(real);
 assert.equal(adapted.cost,0);assert.equal(adapted.price,0);
 assert.equal(adapted.targetCosts,real.targetCosts);assert.equal(adapted.finalQuotes,real.finalQuotes);
 assert.deepEqual(Array.from(ctx.ppQuoteLines({type:'自研',targetCosts:[]},'targetCosts')),[],'适用但空数组仍缺失，不补造');
 assert.equal(ctx.ppQuoteLines({type:'自研',cost:0},'targetCosts')[0],'0元','真实零金额可展示');
 for(const type of ['研发创新','创新开发','创新项目']){
  assert.equal(ctx.ppProjectType(type),'创新研发');
  assert.deepEqual(keys.map(key=>ctx.ppQuoteApplicable({type},key)),[false,false,true]);
 }
 await page.locator('[data-pp-reset]').click();
}
