import {verifyLifecycleFacts} from './lifecycle-facts.mjs';
import {verifyTargetHeader} from './target-header.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {verifyLifecycleTargetValues} from './lifecycle-target-values.mjs';
export async function lifecycleTargets(page){
 verifyLifecycleFacts();
 const sources=['00-samples.js','01-model.js'].map(name=>fs.readFileSync(new URL('../../src/modules/lifecycle-targets/'+name,import.meta.url),'utf8')).join('\n');
 const ctx=vm.createContext({window:{},localStorage:{getItem:()=>null}});vm.runInContext(fs.readFileSync(new URL('../../src/modules/period/01.js',import.meta.url),'utf8').split('const moduleIds=')[0]+'\n'+fs.readFileSync(new URL('../../src/data/filter-catalog.js',import.meta.url),'utf8')+'\n'+sources,ctx);
 for(const total of [0,1,2,3,5,8,14,31,99999]){
  const values=Array.from({length:3},(_,m)=>ctx.ltMonthValue(total,m+1));
  assert.equal(values.reduce((a,b)=>a+b,0),total);assert(values.every(Number.isInteger));assert(values[0]>=values[1]&&values[1]>=values[2]);assert(values[0]-values[2]<=1);
 }
 assert.equal(ctx.ltAggregate([0,0]).state,'complete');assert.equal(ctx.ltAggregate([0,0]).value,0);assert.equal(ctx.ltAggregate([0,5]).state,'complete');assert.equal(ctx.ltAggregate([3,5]).value,8);
 assert.equal(ctx.ltTargetFor(0,[0,1,2,3],{year:2026,mode:'month',value:10}).value,28);
 assert.equal(ctx.ltTargetFor(5,[0,1,2,3],{year:2026,mode:'month',value:10}).value,30,'品质整改合计包含普通和专项');
 const correctionPlans=vm.runInContext('ltPlans.filter(plan=>plan.stage===5).map(plan=>plan.name)',ctx);
 assert.deepEqual(Array.from(correctionPlans),['品质整改立项（普通）','品质整改立项（专项）']);
 vm.runInContext(fs.readFileSync(new URL('../../src/modules/lifecycle-targets/01-transactions.js',import.meta.url),'utf8'),ctx);
 const plans=Array.from(vm.runInContext('ltPlans.map(p=>p.name)',ctx));
 assert.deepEqual(plans,['自研上品','自选上品','自研立项','自选立项','产品迭代立项','品质整改立项（普通）','品质整改立项（专项）','创新研发立项','SKU下市']);
 const previous=['自研上品计划','自选上品计划','自研立项规划','自选立项规划','产品迭代规划','品质普通整改目标','品质专项整改目标','研发创新规划','产品下市规划'];
 const parse=names=>ctx.ltParseTargetImport([['年度','链群','计划','Q1','Q2','Q3','Q4'],...names.map(name=>[2026,'环境',name,1,'','',''])],2026);
 for(const names of [plans,previous]){
  const batch=parse(names);
  assert.equal(batch.errors.length,0);
  assert.deepEqual(Array.from(batch.entries,r=>r.plan),plans.map((_,i)=>i));
 }
 assert.match(parse([previous[7],plans[7]]).errors[0].message,/重复/);
 const goals=(mode,value)=>[2,3,4,6,7].map(stage=>ctx.ltTargetFor(stage,[0,1,2,3],{year:2026,mode,value}).value);
 assert.deepEqual(goals('year',1),[24,36,20,10,80]);
 for(const q of [1,2,3,4]){
  assert.deepEqual(goals('quarter',q),[6,9,5,3,20]);
  assert.equal(ctx.ltTargetFor(6,[0,1,2,3],{year:2026,mode:'quarter',value:q},true).value,10);
 }
 assert.equal(ctx.ltTargetFor(0,[0,1,2,3],{year:2027,mode:'year',value:1}).state,'missing');
 const grid=vm.runInContext('ltEmptyGrid()',ctx);grid[0][0]=[1,0,0,0];
 assert.equal(ctx.ltTargetFor(0,[0],{year:2026,mode:'quarter',value:1},false,grid).state,'complete','季度已配置时不把月度拆分中的0当作缺失季度');
 assert.equal(ctx.ltTargetFor(0,[0],{year:2026,mode:'month',value:2},false,grid).state,'complete','季度分摊出的零目标仍是有效目标');
 grid[0][0]=[9,'none',null,'draft'];
 const legacy=vm.createContext({window:{},localStorage:{getItem:()=>JSON.stringify({version:1,years:{2026:{values:grid.map(row=>row.slice(0,9)),revision:2}}})}});vm.runInContext(fs.readFileSync(new URL('../../src/modules/period/01.js',import.meta.url),'utf8').split('const moduleIds=')[0]+'\n'+fs.readFileSync(new URL('../../src/data/filter-catalog.js',import.meta.url),'utf8')+'\n'+sources,legacy);
 assert.deepEqual(Array.from(vm.runInContext('ltYearValues(2026)[0][0]',legacy)),[9,null,null,null],'旧数值保留，旧缺失状态保留null');
 verifyLifecycleTargetValues(ctx);
 const audit=()=>page.evaluate(()=>lifecycleTargetsAudit());
 const open=()=>page.locator('#lt-open-targets').evaluate(element=>element.click());
 const back=async()=>{await page.locator('#chain-menu-trigger').click();await page.locator('#chain-menu').getByRole('menuitem',{name:'总看板',exact:true}).click()};
 await page.clock.setFixedTime(new Date('2026-11-17T04:00:00Z'));
 await page.evaluate(()=>localStorage.removeItem('lifecycle-quarter-targets-v1'));await page.reload();
 const actuals=(await audit()).dashboard.map(d=>[d.actual,d.yearActual]);assert.deepEqual(actuals,(await audit()).sourceActuals);
 assert((await audit()).dashboard.every(d=>d.targetMeta.state==='complete'));
 assert.deepEqual(await page.locator('#lifecards .lifecard h3').allTextContents(),['自研立项','自选立项','产品迭代立项','品质整改立项','创新研发立项','自研上品','自选上品','SKU下市']);
 const card=page.locator('#lifecards [data-life="0"]');
 assert.match(await card.locator('.lt-card-completion').innerText(),/^\d+\s*个$/);
 assert.equal(await page.locator('#lifecards .lifecard.active').getAttribute('data-life'),'2');
 assert.equal(await card.locator('[data-lt-card-target]').innerText(),'28');
 assert.deepEqual(await card.locator('.lt-card-label').allTextContents(),['目标','差额']);
 assert.equal(await card.locator('[data-lt-card-deviation]').innerText(),String(actuals[0][0]-28));
 await card.click();
 const lifecycleTable=page.locator('#lifetable');
 assert.deepEqual((await lifecycleTable.locator('th').allTextContents()).slice(1),['月度目标','月度实际完成','月度达成率','年度目标','年度累计完成','年度达成率']);
 const summaryCounts=await lifecycleTable.locator('[data-life-summary] td').evaluateAll(cells=>cells.filter((_,i)=>i%3!==0).map(cell=>{
  const unit=cell.querySelector('.lt-count-unit'),value=cell.querySelector('button')||cell;
  if(!unit)return null;
  const unitStyle=getComputedStyle(unit),valueStyle=getComputedStyle(value);
  return {text:unit.textContent,inline:unitStyle.display==='inline',smaller:parseFloat(unitStyle.fontSize)<parseFloat(valueStyle.fontSize),muted:unitStyle.color!==valueStyle.color};
 }));
 assert.deepEqual(summaryCounts,Array.from({length:4},()=>({text:'个',inline:true,smaller:true,muted:true})), '汇总表的目标和完成值使用同一行的小号单位');
 const totals=(await audit()).dashboard[0];
 const rates=await lifecycleTable.locator('[data-life-summary] .lt-achievement').evaluateAll(nodes=>nodes.map(node=>[node.textContent,node.title]));
 assert.deepEqual(rates,[totals.actual*100/totals.target,totals.yearActual*100/totals.yearTarget].map(rate=>[
  rate.toLocaleString('zh-CN',{minimumFractionDigits:1,maximumFractionDigits:1})+'%',rate>=100?'绿灯':rate>=80?'黄灯':'红灯'
 ]));
 assert.match(await lifecycleTable.locator('[data-life-summary] [data-life-completed]').first().getAttribute('aria-label'),/[\d,]+个$/);
 const correctionCard=page.locator('#lifecards [data-life="5"]');
 assert.deepEqual(await correctionCard.locator('.lt-card-completion .lt-card-label').allTextContents(),['普通','专项']);
 assert.equal(await correctionCard.locator('[data-lt-card-target]').innerText(),'18 / 12');
 await page.locator('#lt-open-targets').evaluate(el=>el.click());
 assert.equal(await page.evaluate(()=>location.hash),'#system-lifecycle-targets');assert(await page.locator('main.page').isHidden());
 assert.equal(await page.locator('#lt-system-nav').getAttribute('aria-current'),'page');await verifyTargetHeader(page,'#lt-target-page','产品链目标',['产品规划目标','降本增效','新品','产品','店铺','库存'],['环境','清洁','厨电','个护&健康']);
 assert.equal(await page.locator('#lt-table tbody tr').count(),9);assert.equal(await page.locator('#lt-table input[type=number]').count(),37);
 const annualInnovation=page.getByRole('spinbutton',{name:'创新研发立项 年度目标数',exact:true});
 const original=await annualInnovation.inputValue();
 await annualInnovation.fill(String(Number(original)+1));
 assert.equal((await audit()).dashboard[6].yearTarget,11);
 await annualInnovation.fill(original);
 assert.equal((await audit()).dashboard[6].yearTarget,10);
 assert.equal(await page.locator('#lt-save,#lt-table select,#lt-view,#lt-updated,#lt-dirty,#lt-return,#lt-discard,.lt-breadcrumb,#lt-system h1').count(),0);
 assert.deepEqual(await page.locator('#lt-table thead th').allTextContents(),['计划展开品牌','Q1','Q2','Q3','Q4','年度目标']);
 const ordinary=page.getByRole('spinbutton',{name:'品质整改立项（普通） Q4目标数',exact:true});
 const special=page.getByRole('spinbutton',{name:'品质整改立项（专项） Q4目标数',exact:true});
 assert.equal(await ordinary.inputValue(),'15');assert.equal(await special.inputValue(),'9');
 await special.fill('');
 await ordinary.fill('0');
 assert.equal((await audit()).dashboard[5].targetMeta.state,'partial','仅配置一种整改目标时，合计不能显示成零目标');
 await special.fill('30');
 await page.reload();
 assert.equal(await ordinary.inputValue(),'0');assert.equal(await special.inputValue(),'30');
 await page.locator('[data-lt-category="1"]').click();
 assert.equal(await ordinary.inputValue(),'15');assert.equal(await special.inputValue(),'12');
 await back();
 await page.locator('#lt-chain-tabs').getByRole('tab',{name:'环境',exact:true}).click();
 assert.equal(await correctionCard.locator('[data-lt-card-target]').innerText(),'0 / 10');
 const correctionActuals=(await correctionCard.locator('.lt-card-split strong').allTextContents()).map(Number);
 assert.deepEqual((await correctionCard.locator('[data-lt-card-deviation]').innerText()).split(' / '),correctionActuals.map((actual,index)=>{
  const difference=actual-[0,10][index];return (difference>0?'+':'')+difference;
 }));
 await correctionCard.locator('h3').click();
 assert.equal(await lifecycleTable.locator('tbody tr').first().locator('td').nth(1).innerText(),'10个');
 await page.locator('#lt-chain-tabs').getByRole('tab',{name:'全部',exact:true}).click();
 await open();
 await page.locator('[data-lt-category="0"]').click();
 await ordinary.fill('');await special.fill('');
 assert.equal((await audit()).dashboard[5].target,null,'清空两种目标后不回填旧配置');
 const input=page.locator('[data-lt-number="0:3"]');
 assert.equal(await input.inputValue(),'18');assert.equal(await page.locator('[data-lt-row-total="0"]').innerText(),'72');
 await input.fill('20');
 assert.equal(await page.locator('[data-lt-row-total="0"]').innerText(),'74');
 assert.equal((await audit()).saved.years[2026].values[0][0][3],20,'输入时即生效，无须失焦或保存');
 assert.equal((await audit()).dashboard[0].target,29);assert(await input.evaluate(e=>e===document.activeElement));
 assert.equal(parseInt(await card.locator('[data-lt-card-actual]').innerText()),actuals[0][0],'隐藏看板的项目事实完成数不变');assert.equal(parseInt(await card.locator('[data-lt-card-target]').innerText()),29,'目标同步刷新');
 for(const invalid of ['-1','1.5','100000']){
  await input.fill(invalid);assert.match(await page.locator('#lt-error').innerText(),/整数/);
  assert.equal((await audit()).saved.years[2026].values[0][0][3],20,'非法输入不能覆盖已生效目标');
 }
 await input.fill('21');assert.equal(await page.locator('#lt-error').innerText(),'');
 await page.locator('[data-lt-category="1"]').click();await page.locator('[data-lt-category="0"]').click();assert.equal(await input.inputValue(),'21');
 await page.locator('#lt-year').selectOption('2027');
 assert.equal(await page.locator('[data-lt-number="0:0"]').inputValue(),'');
 await page.locator('[data-lt-number="0:0"]').fill('11');assert.equal((await audit()).saved.years[2027].values[0][0][0],11);
 await page.locator('#lt-year').selectOption('2026');assert.equal(await page.locator('[data-lt-number="0:0"]').inputValue(),'17','切换年份不能把上一年输入写入新年份');await input.fill('20');
 await page.evaluate(()=>{window.ltNativeSet=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='lifecycle-quarter-targets-v1')throw Error('blocked');return ltNativeSet.call(this,key,value)}});
 await input.fill('24');assert.match(await page.locator('#lt-error').innerText(),/自动保存失败/);assert.equal((await audit()).saved.years[2026].values[0][0][3],20);assert.equal((await audit()).dashboard[0].target,29);
 await page.evaluate(()=>{Storage.prototype.setItem=window.ltNativeSet;delete window.ltNativeSet});
 await input.fill('24');assert.equal((await audit()).saved.years[2026].values[0][0][3],24);assert.equal((await audit()).dashboard[0].target,30);
 assert.deepEqual((await audit()).dashboard.map(d=>[d.actual,d.yearActual]),actuals);
 await page.reload();assert(await page.locator('#lt-system').isVisible());assert.equal(await input.inputValue(),'24');assert.equal((await audit()).saved.years[2026].values[0][0][0],17);assert.equal((await audit()).saved.years[2027].values[0][0][0],11);
 await input.fill('0');assert.equal((await audit()).saved.years[2026].values[0][0][3],0);assert.equal((await audit()).dashboard[0].targetMeta.state,'complete');
 await page.reload();assert.equal(await input.inputValue(),'0');assert.equal((await audit()).saved.years[2026].values[0][0][3],0);
 await input.fill('');assert.equal((await audit()).saved.years[2026].values[0][0][3],null);assert.equal((await audit()).dashboard[0].targetMeta.state,'partial');
 await page.locator('[data-lt-number="0:2"]').focus();assert.equal(await input.inputValue(),'');
 await back();assert(await page.locator('#lt-system').isHidden());assert(await page.locator('#overlay').isHidden());
 assert.equal(await card.locator('[data-lt-card-target]').innerText(),'—');
 assert.equal(await card.locator('[data-lt-card-deviation]').innerText(),'—');
 await open();await input.fill('20');await back();assert(await page.locator('#overlay').isHidden());assert.equal((await audit()).dashboard[0].target,29);
 await open();await input.fill('21');await page.goBack();assert(await page.locator('#lt-system').isHidden());assert(await page.locator('#overlay').isHidden());assert.equal((await audit()).saved.years[2026].values[0][0][3],21);
 await open();
 for(const width of [1920,1280,600]){await page.setViewportSize({width,height:1080});assert(await page.locator('#lt-system').evaluate(e=>e.scrollWidth<=innerWidth+1));assert.equal(await page.locator('#lt-save').count(),0);}
 await page.setViewportSize({width:1920,height:1080});await page.screenshot({path:fileURLToPath(new URL('../../outputs/lifecycle-target-auto-apply.png',import.meta.url))});
 await back();
 for(const mode of ['month','quarter','year']){await page.locator(`#time-lifecycle [data-time-mode="${mode}"]`).click();for(let stage=0;stage<8;stage++){await page.locator(`#lifecards [data-life="${stage}"]`).locator('h3').click();const snapshot=await audit(),data=snapshot.dashboard[stage],cells=page.locator('#lifetable [data-life-summary] td');assert.deepEqual([data.actual,data.yearActual],snapshot.sourceActuals[stage]);if(data.targetMeta.state==='complete')assert.equal(await cells.nth(1).innerText(),data.target.toLocaleString('zh-CN')+'个');else{assert.equal(await cells.nth(1).innerText(),'—');assert.equal(await cells.nth(3).innerText(),'—')}}}
 await page.evaluate(()=>localStorage.removeItem('lifecycle-quarter-targets-v1'));await page.reload();
}
