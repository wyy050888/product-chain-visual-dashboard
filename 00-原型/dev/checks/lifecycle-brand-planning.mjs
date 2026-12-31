import assert from 'node:assert/strict';
import {setProductCenterRole} from './product-center-role-fixture.mjs';

export async function lifecycleBrandPlanning(page){
 const url=new URL('产品中心.html',page.url()).href;
 await page.clock.setFixedTime(new Date('2026-11-17T04:00:00Z'));
 await page.goto(url);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 const period=page.locator('#time-lifecycle');
 assert.equal(await period.locator('[data-time-mode][aria-pressed="true"]').getAttribute('data-time-mode'),'quarter');
 assert.equal(await period.locator('[data-time-value]').inputValue(),'4');
 assert.match(await page.locator('#lifetable thead').innerText(),/季度目标/);
 await period.locator('[data-time-mode="month"]').click();
 const table=page.locator('#lifetable'),toggle=table.getByRole('button',{name:/展开品牌|收起品牌/});
 const brands=table.locator('[data-pc-life-brand-row]'),card=stage=>page.locator('#lifecards [data-life="'+stage+'"]');
 const brand=table.locator('[data-pc-life-brand-row][data-chain="2"][data-brand="创维"]');
 const chain=table.locator('[data-pc-life-chain="2"]'),icon=button=>button.locator('.ui-dropdown-icon').evaluate(el=>getComputedStyle(el).maskImage);
 const rotation=button=>button.locator('.ui-dropdown-icon').evaluate(el=>getComputedStyle(el).transform);
 const right='matrix(0, -1, 1, 0, 0, 0)';
 const parentInput=page.locator('[data-lt-number="0:3"][data-lt-brand-name=""]');
 const input=page.locator('[data-lt-number="0:3"][data-lt-brand-name="创维"]'),planToggle=page.locator('[data-lt-plan-toggle="0"]');
 const lines=page.locator('[data-lt-brand-row]'),bulk=page.locator('[data-lt-plan-bulk]');
 const year=()=>page.evaluate(()=>lifecycleTargetsAudit().saved.years[2026]);
 const open=()=>page.locator('#lt-open-targets').click();
 assert.equal(await page.locator('#pc-brand-plan').count(),0);
 assert.equal(await brands.count(),0);
 assert.equal(await toggle.locator('..').textContent(),'链群展开品牌');
 const aligned=()=>toggle.evaluate(button=>{
  const cell=button.closest('th'),padding=parseFloat(getComputedStyle(cell).paddingRight);
  return Math.abs(cell.getBoundingClientRect().right-padding-button.getBoundingClientRect().right)<=2;
 });
 assert(await aligned(),'展开入口贴合表头单元格右侧');
 assert.equal(await table.locator('[data-pc-life-chain]>.ui-dropdown-icon').count(),4);
 const down=await icon(chain);
 assert.notEqual(down,'none');
 assert.equal(await icon(toggle),down);
 assert.equal(await rotation(chain),right);
 await chain.press('Enter');
 assert.equal(await chain.getAttribute('aria-expanded'),'true');
 assert(await chain.evaluate(button=>button===document.activeElement));
 const up=await icon(chain);
 assert.notEqual(up,down);
 assert.equal(await rotation(chain),'none');
 assert.deepEqual(await brands.evaluateAll(rows=>[...new Set(rows.map(row=>row.dataset.chain))]),['2']);
 assert.equal(await toggle.innerText(),'展开品牌');
 await toggle.click();
 assert.equal(await toggle.getAttribute('aria-expanded'),'true');
 assert.equal(await icon(toggle),up);
 assert.deepEqual(await brands.evaluateAll(rows=>[...new Set(rows.map(row=>row.dataset.chain))]),['0','1','2','3']);
 const logos=table.locator('[data-pc-life-brand-row] .pc-life-brand-name img');
 assert((await logos.count())>0);
 assert(await logos.evaluateAll(async images=>(await Promise.all(images.map(img=>img.decode().then(()=>img.naturalWidth>0,()=>false)))).every(Boolean)));
 assert.equal(await table.locator('[data-brand="MR.EGO"] .pc-life-brand-initial').textContent(),'M');
 await chain.click();
 assert.equal(await icon(chain),down);
 assert.equal(await rotation(chain),right);
 assert.deepEqual(await brands.evaluateAll(rows=>[...new Set(rows.map(row=>row.dataset.chain))]),['0','1','3']);
 await toggle.click();
 for(const stage of [0,1,2,3,4,5,6,7]){
  await card(stage).locator('h3').click();
  const reconciled=await table.locator('tbody tr').evaluateAll(rows=>{
   let parent=null;
   const groups=[];
   const headers=[...rows[0].closest('table').tHead.rows[0].cells].map(cell=>cell.textContent);
   const period=headers.findIndex(h=>h.includes('实际完成')),year=headers.indexOf('年度累计完成');
   const number=cell=>Number((cell.querySelector('button')||cell).firstChild.textContent.replaceAll(',',''));
   for(const row of rows){
    if(row.hasAttribute('data-life-summary'))continue;
    if(!row.hasAttribute('data-pc-life-brand-row')){
     parent={actual:number(row.cells[period]),annual:number(row.cells[year]),brandActual:0,brandAnnual:0};groups.push(parent);
    }else{
     parent.brandActual+=number(row.cells[period]);parent.brandAnnual+=number(row.cells[year]);
    }
   }
   return groups.length===4&&groups.every(group=>group.actual===group.brandActual&&group.annual===group.brandAnnual);
  });
  assert(reconciled,'品牌完成数与链群完成数一致，规划 '+stage);
 }
 await page.locator('#lt-chain-tabs [data-lt-chain="2"]').click();
 assert.deepEqual(await brands.evaluateAll(rows=>[...new Set(rows.map(row=>row.dataset.chain))]),['2']);
 await card(6).click();
 assert.equal(await toggle.count(),1);
 assert.deepEqual(await brands.evaluateAll(rows=>[...new Set(rows.map(row=>row.dataset.chain))]),['2']);
 assert.equal(await brand.locator('td').nth(1).innerText(),'—','创新未设品牌目标不使用链群目标');
 await card(0).click();
 await page.locator('#lt-chain-tabs [data-lt-chain="all"]').click();
 assert.equal(await brand.locator('td').nth(1).innerText(),'3个','品牌月目标沿用季度拆月');
 await brand.getByRole('button').first().click();
 assert.match(await page.locator('#toast').innerText(),/链群 = 环境[\s\S]*品牌 = 创维/);
 await toggle.click();
 assert.equal(await brands.count(),0);
 await open();
 assert.equal(await lines.count(),0);
 assert.equal(await page.locator('[data-lt-plan-toggle="7"]').count(),1);
 const parent=await parentInput.inputValue();
 assert.equal(await rotation(planToggle),right);
 await planToggle.press('Enter');
 assert.equal(await planToggle.getAttribute('aria-expanded'),'true');
 assert.equal(await icon(planToggle),up);
 assert.equal(await rotation(planToggle),'none');
 assert(await planToggle.evaluate(button=>button===document.activeElement));
 assert.deepEqual(await lines.locator('th').allTextContents(),['创维','美的','苏泊尔','康佳','海尔']);
 assert.equal(await input.inputValue(),'9');
 assert.equal(await page.locator('#lt-table').getByRole('rowheader',{name:'创新研发立项'}).count(),1);
 const priorYear=await year();
 await input.fill('42');
 await input.press('Escape');
 assert.equal(await input.inputValue(),'9');
 assert.deepEqual(await year(),priorYear,'取消编辑不写入品牌目标');
 await input.fill('42');
 await input.press('Enter');
 assert.equal(await input.locator('..').locator('.pt-sales-reading').innerText(),'42个');
 assert.equal((await year()).brandValues[0]['创维'][0][3],42);
 assert.equal((await year()).values[0][0][3],Number(parent));
 assert.equal(await input.locator('xpath=ancestor::tr').locator('[data-lt-row-total] input').inputValue(),'35');
 assert.equal(await parentInput.locator('xpath=ancestor::tr').locator('[data-lt-row-total] input').inputValue(),'72');
 await bulk.click();
 assert.equal(await lines.count(),35);
 await bulk.click();
 assert.equal(await lines.count(),0);
 await page.reload();
 await planToggle.click();
 assert.equal(await input.inputValue(),'42');
 for(const q of ['3','annual'])await page.locator('[data-lt-number="7:'+q+'"][data-lt-brand-name=""]').fill('');
 await page.locator('[data-lt-import]').click();
 const download=page.waitForEvent('download');
 await page.locator('[data-lt-template]').click();
 assert.equal((await download).suggestedFilename(),'产品规划目标导入模板.xlsx');
 const csv=['年度,链群,计划,Q1,Q2,Q3,Q4,品牌,年度目标',
  '2026,环境,自研上品计划,,,,39,创维,','2026,环境,自研上品计划,,,,12,新增品牌,',
  '2026,环境,产品迭代立项,,,,21,创维,43','2026,环境,创新研发立项,,,,24,创维,56',
  '2026,环境,SKU下市,,,,27,创维,62','2026,环境,创新研发立项,,,,,仅年度品牌,79'].join('\n');
 await page.locator('#lt-import-file').setInputFiles({name:'品牌目标.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 await page.locator('#lt-import-confirm').click();
 await page.locator('#lt-import-dialog').waitFor({state:'hidden'});
 assert.equal(await input.inputValue(),'39');
 assert.equal(await parentInput.inputValue(),parent);
 await page.goto(url);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await card(0).click(); // 返回自研上品，默认选中的是自研立项。
 await toggle.click();
 assert.equal(await brand.locator('td').nth(1).innerText(),'39个','重新进入显示季度目标');
 await period.locator('[data-time-mode="month"]').click();
 assert.equal(await brand.locator('td').nth(1).innerText(),'13个');
 const added=table.locator('[data-pc-life-brand-row][data-chain="2"][data-brand="新增品牌"]');
 assert.equal(await added.locator('td').nth(1).innerText(),'4个','新增品牌在看板的对应链群显示目标');
 await page.locator('#lt-chain-tabs [data-lt-chain="2"]').click();
 for(const [stage,monthly,annual] of [[4,7,43],[7,9,62],[6,8,56]]){
  await card(stage).locator('h3').click();
  assert.equal(await brand.locator('td').nth(1).innerText(),monthly+'个');
  assert.equal(await brand.locator('td').nth(4).innerText(),annual+'个');
 }
 assert.equal(await table.locator('[data-brand="仅年度品牌"] td').nth(4).innerText(),'79个');
 await toggle.click();
 assert.equal(await table.locator('thead th').count(),3,'无链群目标且收起品牌时只显示实际完成');
 await toggle.click();
 assert.equal(await brand.locator('td').nth(4).innerText(),'56个');
 await page.locator('#lt-chain-tabs [data-lt-chain="all"]').click();
 await card(0).click();
 await setProductCenterRole(page,'owner');
 assert.deepEqual(await brands.evaluateAll(rows=>[...new Set(rows.map(row=>row.dataset.chain))]),['2']);
}
