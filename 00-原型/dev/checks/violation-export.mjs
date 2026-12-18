import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspectImportWorkbook} from './import-template-workbook.mjs';

export async function violationExport(page){
 await page.clock.setFixedTime(new Date('2026-12-16T04:00:00Z'));
 await page.goto(new URL('产品中心.html',page.url()).href);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 const platforms=['抖音','快手','视频号','天猫','京东','拼多多'];
 const snapshot=await page.evaluate(()=>qualityViolationRankingSnapshot());
 const shopCounts=await page.evaluate(()=>shopRiskAudit().map(({channel,qualityPenaltyCount})=>({channel,qualityPenaltyCount})));
 await page.locator('#riskrail [data-risk="1"]').click();
 await page.locator('#rf-list-table tbody [data-riskitem]').first().click();
 await page.locator('[data-drawer-tab="violations"]').click();
 const shopNote=page.locator('#dialogbody [data-violation-note]').first();
 const shopText='店铺处罚复核';
 await shopNote.fill(shopText);
 await shopNote.press('Tab');
 await shopNote.locator('xpath=ancestor::tr').locator('[data-violation-reviewed]').click();
 await page.locator('#close').click();
 await page.locator('#close').click();
 await page.locator('#riskrail [data-risk="0"]').click();
 const button=page.locator('#rp-download-violations'),config=page.locator('#qrb-list-config');
 const download=async()=>{
  const [file]=await Promise.all([page.waitForEvent('download'),button.click()]);
  assert.equal(file.suggestedFilename(),`全平台店铺及产品违规明细_${snapshot.start}_${snapshot.end}.xlsx`);
  return readFileSync(await file.path());
 };
 const [a,b]=await Promise.all([button.boundingBox(),config.boundingBox()]);
 assert(a.x+a.width<=b.x&&Math.abs(a.y-b.y)<2,'下载位于配置按钮左侧');
 const selected=()=>page.locator('#qr-list-platform').evaluate(node=>[...node.selectedOptions].map(o=>o.value));
 const before=await selected();
 await page.locator('#qr-list-table tbody [data-qr-detail]').first().click();
 await page.locator('[data-drawer-tab="quality"]').click();
 const note=page.locator('#dialogbody [data-violation-note]').first();
 const text='=复核 <样例> & 订单核实';
 const row=note.locator('xpath=ancestor::tr');
 const linkId=(await row.locator('.up-violation-object small').innerText()).split('：').at(-1);
 const number=(await row.locator('td').allTextContents()).find(v=>/^V\d+$/.test(v));
 await note.fill(text);
 await note.press('Tab');
 await row.locator('[data-violation-reviewed]').click();
 await page.locator('#close').click();
 assert(await page.locator('#dialogbody [data-rp-filter="excludeReviewed"]').isChecked());
 const buffer=await download();
 assert.equal(buffer.toString('utf8').match(/<pane [^>]*xSplit="3"[^>]*topLeftCell="D2"[^>]*state="frozen"/g)?.length,platforms.length,'各平台冻结首行和前三列');
 assert.deepEqual(await selected(),before);
 let reviewed=0,shopReviewed=0,unmapped=0,linked=0;
 for(const [i,platform] of platforms.entries()){
  const book=inspectImportWorkbook(buffer,{sheet:i+1});
  assert.deepEqual(book.sheetNames,platforms);
  const [headers,...rows]=book.rows.map(r=>r.values);
  assert.deepEqual(headers.slice(0,3),['产品名称','SPU码','风险类型']);
  assert.deepEqual(headers.slice(-2),['排查说明','复核非品质违规']);
  const count=snapshot.candidates.filter(r=>r.platform===platform).reduce((sum,r)=>sum+r.facts.totalCount,0);
  const shopCount=shopCounts.filter(r=>r.channel===platform).reduce((sum,r)=>sum+r.qualityPenaltyCount,0);
  assert.equal(rows.filter(row=>row[3]==='产品违规').length,count,platform+'产品违规所有分页');
  assert.equal(rows.filter(row=>row[3]==='店铺违规').length,shopCount,platform+'店铺处罚全量');
  assert.equal(rows.length,count+shopCount);
  for(const values of rows){
   const read=key=>values[headers.indexOf(key)];
   assert(['平台罚款','资金冻结','链接下架','链接掉权','店铺限单'].includes(read('风险类型')));
   assert.equal(read('风险类型'),read('处罚类型'));
   assert(read('店铺ID')&&read('店铺名称'));
   const shop=read('记录来源')==='店铺违规';
   if(shop&&!['链接下架','链接掉权'].includes(read('风险类型'))){
    unmapped++;
    for(const key of ['产品名称','SPU码','型号','链接ID','链接标题'])assert(!read(key),key+'不能误挂主营产品');
   }else{
    if(shop)linked++;
    for(const key of ['链接ID','链接标题','产品名称','SPU码'])assert(read(key),key);
   }
   if(values.at(-1)==='是'&&shop){
    shopReviewed++;
    assert.equal(values.at(-2),shopText);
   }else if(values.at(-1)==='是'){
    reviewed++;
    assert.equal(values.at(-2),text);
    assert.equal(read('链接ID'),linkId);
    assert(values.includes(number));
   }else assert.equal(values.at(-1),'否');
  }
 }
 assert.equal(reviewed,1);
 assert.equal(shopReviewed,1);
 assert(unmapped>0&&linked>0,'同时包含店铺级和链接级处罚');
 await page.locator('#dialogbody [data-rp-filter="query"]').fill('无匹配产品__');
 const empty=await download();
 assert.equal(inspectImportWorkbook(empty).rows.length,1,'无数据时只保留表头');
}
