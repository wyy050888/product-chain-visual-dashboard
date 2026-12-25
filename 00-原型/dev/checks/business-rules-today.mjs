import assert from 'node:assert/strict';
import vm from 'node:vm';
import {businessRuleContext} from './business-rules-context.mjs';
export async function verifyTodayRules(page){
 const context=businessRuleContext(),values=vm.runInContext('({...brcDefaults})',context);assert.equal(context.brcValidate(values,context.brcDefaultConditions(values)),null);const invalid={...values,'stock.top.minAgeDays':0};assert.equal(context.brcValidate(invalid,context.brcDefaultConditions(invalid)).key,'stock.top.minAgeDays');
 const original=await page.evaluate(()=>localStorage.getItem('dashboard-business-rules-v3'));
 const runtime=()=>page.evaluate(()=>({shortage:shortageRankingSnapshot(),warning:stagnantRankingSnapshot(),top:inventoryControlAudit().stagnantTop,supplier:supplierPlanningAudit(),rules:businessRuleConfigSnapshot()}));
 try{
  await page.locator('a[href="#inventory"]').click();const initial=await runtime();
  // 库存规则入口已撤下，重放历史配置，检查它不会覆盖固定库龄。
  const restore=async sellableDays=>{
   await page.evaluate(({rules,sellableDays})=>{
    const values={...rules.values,'stock.slowDays':85,'stock.shortage.sellableDays':sellableDays};
    const conditions={...rules.conditions,'stock.slowDays':{op:'gte',a:85,metric:'value'},
     'stock.shortage.sellableDays':{op:'lte',a:sellableDays}};
    localStorage.setItem('dashboard-business-rules-v3',JSON.stringify({version:3,revision:0,values,conditions}));
   },{rules:initial.rules,sellableDays});
   await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready',null,{timeout:60000});
   await page.locator('a[href="#inventory"]').click();
   return runtime();
  };
  const state=await restore(15);
  assert.equal(state.rules.values['stock.slowDays'],85);
  assert.deepEqual(state.shortage.rows,initial.shortage.rows);assert.deepEqual(state.warning.rows,initial.warning.rows);
  assert.deepEqual(state.supplier.materialTotal,initial.supplier.materialTotal);
  assert.deepEqual(state.top.rows,initial.top.rows);
  assert.match(state.warning.rule,/61–90天/);assert(state.warning.rows.every(row=>row.warningUnits>0));
  assert.match(state.shortage.rule,/≤15天/);
  assert.match(await page.locator('#inventory-stagnant-top .ip-stagnant-heading .metric-help').getAttribute('data-metric-rule'),/库龄≥91天/);
  assert.match((await restore(12)).shortage.rule,/可售天数≤12天/);
  await page.locator('#configure-global-rules').click();
  assert.equal(await page.locator('[data-brc-tab="suppliers"],[data-brc-tab="cost"]').count(),0,'已移除供应商和降本增效规则页签');
  for(const [group,section,needles] of [['new','新品销售成功率',['新品销售成功率目标','季度考核','年度考核']]]){
   await page.locator('[data-brc-tab="'+group+'"]').click();await page.getByRole('tab',{name:section,exact:true}).click();const text=await page.locator('#brc-cards').innerText();for(const needle of needles)assert(text.includes(needle),group+'补充 '+needle);
  }
  for(const width of [1920,1366,390]){await page.setViewportSize({width,height:900});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'规则页不外溢 '+width)}
  await page.evaluate(()=>location.hash='#system-cost-efficiency');await page.locator('#cec-page').waitFor({state:'visible'});assert.equal(await page.locator('#cec-page h2').innerText(),'产品链目标');assert.equal(await page.locator('#cec-page [data-target-route="#system-cost-efficiency"]').innerText(),'降本增效');
 }finally{await page.evaluate(value=>{if(value===null)localStorage.removeItem('dashboard-business-rules-v3');else localStorage.setItem('dashboard-business-rules-v3',value)},original);await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready',null,{timeout:60000});await page.setViewportSize({width:1920,height:1080})}
 console.log('通过：呆滞与预警按库龄独立判定、非法边界保护、刷新持久化及其他模块口径和菜单');
}
