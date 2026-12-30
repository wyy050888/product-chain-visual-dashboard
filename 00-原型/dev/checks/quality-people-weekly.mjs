import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {editImportWorkbookCells,inspectImportWorkbook} from './import-template-workbook.mjs';

const cases=[
 ['pqm',{D31:'试产复核',E31:'检查首批样品',I31:'完成检查',K31:'已完成',F4:4,G11:0,G13:1},'D31'],
 ['pqe',{C39:'复核整改记录',E39:'完成复核',I39:'已完成',D8:2,D9:3,C13:'测试老品',I24:'仅备注',E29:0},'C39'],
 ['sqe',{B6:2,C6:1,E6:1,F6:1,H6:0,B7:0,E7:0,A9:'本周审核结论：通过一家',
  B14:'整机',C14:'测试工厂',F14:'现场审核通过',I14:'通过',A27:'本周来料合计 3 批',
  B29:'测试工厂',C29:'电机',D29:3,E29:3,F29:3,G29:0,B38:'首批来料确认',I38:'2026-12-04',
  C47:'样件未到',C55:'安排复审',A60:'主管周核查栏：已核对'},'B38'],
 ['lab',{A5:'测试样机',B5:2,C5:2,D5:1,E5:0,B6:0,F22:'补充抽检说明'},'A5'],
 ['system',{C45:'文件修订',E45:'修订流程',I45:'完成受控',L45:'已完成',E17:3},'C45']
];
const labAnalysisTitle='④ 市场问题机分析';
const workbook=role=>readFile(new URL('../../assets/templates/quality-weekly/'+role+'.xlsx',import.meta.url));

async function checkWeeklyDock(toolbar){
 const result=await toolbar.evaluate(async bar=>{
  const header=bar.closest('.pc-personnel-header'),title=header.querySelector('.sectionhead');
  const table=document.querySelector('#qc-weekly-report .qc-weekly-table');
  const settle=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const start=scrollY,top=table.getBoundingClientRect().top;
  window.scrollBy({top:360,behavior:'instant'});
  await settle();
  const rect=bar.getBoundingClientRect(),head=header.getBoundingClientRect();
  const visible=[...bar.querySelectorAll('[aria-selected="true"],.qc-weekly-actions button')].every(button=>{
   const r=button.getBoundingClientRect();
   return button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  });
  const pinned=Math.abs(head.top-parseFloat(getComputedStyle(header).top))<1&&
   Math.abs(rect.top-title.getBoundingClientRect().bottom)<1;
  const moved=top-table.getBoundingClientRect().top;
  window.scrollTo({top:start,behavior:'instant'});
  await settle();
  return {visible,pinned,moved};
 });
 assert(result.moved>250&&result.visible&&result.pinned,'周报表格滚动时，岗位、人员与操作按钮紧贴标题并保持可见');
}

export async function qualityPeopleWeekly(page){
 await page.clock.setFixedTime(new Date('2026-12-01T04:00:00Z'));
 const href=new URL('品质中心.html',page.url()).href;
 const open=async()=>{
  await page.goto(href);
  await page.locator('.jumpnav a[href="#qc-management"]').click();
  await page.locator('[data-qc-people-view="weekly"]').click();
 };
 await open();
 const panel=page.locator('#qc-people-weekly'),toolbar=page.locator('[data-qc-weekly-toolbar]');
 const roles=toolbar.locator('[data-qc-weekly-role]'),persons=toolbar.locator('[data-qc-weekly-person]');
 const questionHelp=panel.locator('.metric-help,[data-metric-rule],[data-metric-text-label],[data-qc-rule]');
 const value=key=>panel.locator('[data-qc-cell="'+key+'"]');
 const downloadButton=toolbar.getByRole('button',{name:'下载周报',exact:true});
 const downloadReport=async(address)=>{
  const pending=page.waitForEvent('download');
  await downloadButton.click();
  const file=await pending,name=file.suggestedFilename();
  assert(name.includes(await toolbar.locator('[data-qc-weekly-person][aria-selected="true"]').innerText()));
  assert.match(name,/2026-11-30 至 2026-12-06\.xlsx$/);
  const bytes=await readFile(await file.path()),book=inspectImportWorkbook(bytes);
  assert(book.rows.find(item=>item.row===Number(address.match(/\d+$/)[0])).values.includes(await value(address).innerText()));
  return bytes;
 };
 const dialog=page.locator('dialog[open]').filter({has:page.locator('input[type="file"]')});
 const upload=async(buffer,show=true)=>{
  if(show)await toolbar.locator('[data-qc-weekly-upload]').click();
  await dialog.locator('input[type="file"]').setInputFiles({name:'本周填报.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer});
  await dialog.getByRole('button',{name:'确认导入',exact:true}).click();
 };
 assert.deepEqual(await roles.evaluateAll(nodes=>nodes.map(node=>node.dataset.qcWeeklyRole)),cases.map(([key])=>key));
 assert.deepEqual(await roles.allTextContents(),['PQM','PQE','SQE','实验室工程师','体系工程师']);
 assert(await page.locator('[data-qc-weekly-week]').isVisible());
 for(const [role,edits,address] of cases){
  await toolbar.locator('[data-qc-weekly-role="'+role+'"]').click();
  assert(await persons.count()>0);
  if(role==='sqe'){
   assert.equal(await persons.first().innerText(),'裴龙飞');
   assert(await downloadButton.isDisabled());
   const source=await workbook(role);
   await upload(source);
   await dialog.locator('.ui-import-feedback.is-error').waitFor();
   await dialog.getByRole('button',{name:'查看失败明细'}).click();
   const history=page.locator('#ui-import-history');
   assert.match(await history.innerText(),/没有本周填报数据/);
   await history.locator('[data-ui-history-close]').first().click();
   await upload(editImportWorkbookCells(source,edits),false);
   await dialog.waitFor({state:'hidden'});
  }
  assert((await value(address).innerText()).trim(),'默认人员应展示本岗位的周报内容');
  await downloadReport(address);
  const table=panel.locator('.qc-weekly-table');
  assert.equal(await questionHelp.count(),0,`${role} 周报面板不显示问号提示`);
  const detailRow=row=>table.locator('[data-qc-row="'+row+'"]');
  const firstSection={pqm:'1.1 新品项目四阶段节点进度',pqe:'一、指标与项目总览',sqe:'一、供应商审核情况汇总',lab:'一、本周检验与测试情况',system:'一、内部审核'}[role];
  assert.equal((await table.locator('tr').first().innerText()).replace(/\s+/g,''),firstSection.replace(/\s+/g,''));
  const columns=await table.locator('col').count();
  assert(await table.locator('.qc-weekly-note').evaluateAll((rows,count)=>rows.every(row=>
   row.cells.length===1&&row.cells[0].colSpan===count&&row.cells[0].textContent.trim()),columns));
  if(role==='pqm'){
   await checkWeeklyDock(toolbar);
   const lines=await value('B26').evaluate(cell=>{
    const range=document.createRange();range.selectNodeContents(cell);return range.getClientRects().length;
   });
   assert.equal(lines,1,'宽屏下的整改关闭口径应横向排成一行');
  }
  const buffer=await workbook(role);
  if(role==='pqm')assert.match(await value('B2').innerText(),/在池产品简称.*全平台累计 GSV 最高的 SPU.*主销平台的总退是否达标/);
  if(role==='system')assert.match(inspectImportWorkbook(buffer).rows.find(row=>row.row===8).values.join(''),/新品退货达标/);
  if(role==='pqe'){
   for(const row of [15,16,17,18,19,20,21,22,23,24,28,29,30,31])assert.equal(await detailRow(row).count(),0);
  }
  if(role==='lab'){
   assert.equal(await value('G4').innerText(),'完成率');
   assert.equal(await value('A25').innerText(),labAnalysisTitle);
   assert.equal(inspectImportWorkbook(buffer).rows.find(row=>row.row===25).values[0],labAnalysisTitle);
   assert((await panel.locator('.qc-weekly-chart').first().innerText()).includes('市场问题机分析'));
   assert.match(await panel.locator('.qc-weekly-bar').first().getAttribute('title'),/^竞品测试 · /);
   for(const row of [6,7,21,22])assert.equal(await table.locator('[data-qc-row="'+row+'"]').count(),0);
  }
  await toolbar.locator('[data-qc-weekly-upload]').click();
  const gettingTemplate=page.waitForEvent('download');
  await dialog.getByRole('button',{name:'下载岗位模板'}).click();
  assert((await readFile(await (await gettingTemplate).path())).equals(buffer));
  await upload(editImportWorkbookCells(buffer,edits),false);
  await dialog.waitFor({state:'hidden'});
  await value(address).waitFor();
  assert.equal(await value(address).innerText(),edits[address]);
  if(role==='pqm'){
   const note=inspectImportWorkbook(buffer).rows.find(row=>row.row===2).values[0];
   assert.match(note,/总退是否达标/);
   await upload(editImportWorkbookCells(buffer,{...edits,B2:note.replace('总退','总退率')}));
   await dialog.waitFor({state:'hidden'});
   assert.match(await value('B2').innerText(),/总退是否达标/);
  }
  if(role==='pqm'||role==='system'){
   const prior=role==='pqm'?{B2:'判定口径见第二列；卡点只写一句话，不写过程。节点按期完成的只填数字。'}:{D8:'企标、立项、复盘、90天管控'};
   await upload(editImportWorkbookCells(buffer,{...edits,...prior}));
   await dialog.waitFor({state:'hidden'});
   assert.equal(await value(address).innerText(),edits[address]);
  }
  await upload(await downloadReport(address));
  await dialog.waitFor({state:'hidden'});
  assert.equal(await questionHelp.count(),0,`${role} 重新导入后不显示问号提示`);
  if(role==='sqe'){
   for(const [key,text] of Object.entries({...edits,I38:'26/12/04',D6:'50%',G7:'—',D8:'50%',G8:'100%'})){
    assert.equal(await value(key).innerText(),String(text),key);
   }
   assert.equal(await detailRow(15).count(),0);
   await upload(editImportWorkbookCells(buffer,{I14:'待定',E29:-1}));
   await dialog.locator('.ui-import-feedback.is-error').waitFor();
   await dialog.locator('[data-ui-import-close]').first().click();
   await page.locator('[data-upload-cancel-confirm] [data-leave]').click();
   assert.equal(await value('B38').innerText(),edits.B38);
  }
  if(role==='pqm'){
   assert.equal(await detailRow(7).count(),0);
   assert.equal(await detailRow(12).count(),0);
   assert.equal(await detailRow(11).locator('[data-qc-cell="B7"]').getAttribute('rowspan'),'2');
   assert.equal(await value('G11').innerText(),'0');
  }
  if(role==='pqe'){
   assert.equal(await value('D10').innerText(),'5');
   assert.equal(await detailRow(14).count(),0);
   assert.equal(await value('I24').innerText(),'仅备注');
   assert.equal(await detailRow(27).count(),0);
   assert.equal(await value('E29').innerText(),'0');
  }
  if(role==='lab'){
   assert.equal(await value('B6').innerText(),'0');
   assert.equal(await value('F22').innerText(),'补充抽检说明');
   assert.match(await value('G5').innerText(),/^50(?:\.0+)?%$/);
   assert.equal(await panel.locator('.qc-weekly-chart').count(),2);
   assert.equal(await panel.locator('.qc-weekly-chart').first().locator('.qc-weekly-bar b').last().innerText(),'1');
   await upload(editImportWorkbookCells(buffer,{A27:'手持吸尘器',B27:'尘杯松脱',C27:-1,E27:2,F27:1,C34:'正常的工作记录'}));
   await dialog.locator('.ui-import-feedback.is-error').waitFor();
   assert.equal(await value(address).innerText(),edits[address]);
   const pending=page.waitForEvent('download');
   await dialog.getByRole('button',{name:'下载失败报告'}).click();
   const failed=await readFile(await (await pending).path());
   const failedRows=inspectImportWorkbook(failed).rows;
   assert.equal(failedRows.find(row=>row.row===25).values[0],labAnalysisTitle);
   assert(failedRows.find(row=>row.row===27).values.includes('校验失败'));
   assert(failedRows.find(row=>row.row===34).values.includes('正常的工作记录'));
   assert(failedRows.find(row=>row.row===34).values.includes('未导入'));
   await upload(editImportWorkbookCells(failed,{A25:'④ 客退问题机分析',C27:2}),false);
   await dialog.waitFor({state:'hidden'});
   assert.equal(await value('A25').innerText(),labAnalysisTitle);
   assert.equal(await value('A27').innerText(),'手持吸尘器');
   assert.equal(await value('G27').innerText(),'1');
  }
  if(role==='system'){
   assert.equal(await value('P17').innerText(),'3');
   assert.equal(await value('B2').count(),0);
  }
 }
 await toolbar.locator('[data-qc-weekly-role="pqm"]').click();
 assert.equal(await value('D31').innerText(),'试产复核');
 await persons.nth(1).click();
 assert(await downloadButton.isDisabled());
 assert.equal(await panel.locator('.qc-weekly-table').count(),0);
 await persons.first().click();
 const week=page.locator('[data-qc-weekly-week]');
 const pick=async date=>{
  await week.click();
  let item=page.locator('[data-range-date="'+date+'"]');
  if(!await item.count()){
   const selected=await page.locator('.risk-calendar-week-row[aria-selected="true"]').getAttribute('data-range-date');
   await page.locator('[data-range-month="'+(selected<date?1:-1)+'"]').click();
  }
  await item.click();
 };
 await pick('2026-11-23');
 assert(await downloadButton.isDisabled());
 assert.equal(await panel.locator('.qc-weekly-table').count(),0);
 await pick('2026-11-30');
 assert.equal(await value('D31').innerText(),'试产复核');

 const base=await workbook('pqm');
 await upload(base);
 await dialog.locator('.ui-import-feedback.is-error').waitFor();
 await upload(await workbook('pqe'),false);
 await dialog.locator('.ui-import-feedback.is-error').waitFor();
 const invalid=editImportWorkbookCells(base,{D31:'修正后周报',F4:-1,G5:'无效数量'});
 await upload(invalid,false);
 await dialog.locator('.ui-import-feedback.is-error').waitFor();
 assert.equal(await value('D31').innerText(),'试产复核');
 const pending=page.waitForEvent('download');
 await dialog.getByRole('button',{name:'下载失败报告'}).click();
 const download=await pending;
 assert.match(download.suggestedFilename(),/\.xlsx$/i);
 const full=await readFile(await download.path()),report=inspectImportWorkbook(full);
 assert(report.rows.find(row=>row.row===31).values.includes('修正后周报'));
 assert(report.rows.find(row=>row.row===31).values.includes('未导入'));
 for(const rowNumber of [4,5])assert(report.rows.find(row=>row.row===rowNumber).values.includes('校验失败'));
 await upload(editImportWorkbookCells(full,{F4:3,G5:2}),false);
 await dialog.waitFor({state:'hidden'});
 assert.equal(await value('D31').innerText(),'修正后周报');
 await open();
 assert.equal(await value('D31').innerText(),'修正后周报');
}
