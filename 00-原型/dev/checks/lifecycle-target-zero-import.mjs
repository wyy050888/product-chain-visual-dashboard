import assert from 'node:assert/strict';

// 验证真实导入流程保留零目标和缺失目标，及整批失败不写入。
export async function lifecycleTargetZeroImport(page){
 const key='lifecycle-quarter-targets-v1',previous=await page.evaluate(key=>localStorage.getItem(key),key);
 const snapshot=()=>page.evaluate(()=>lifecycleTargetsAudit().saved);
 const row=(q1,q2='')=>[2026,'环境','自研上品计划',q1,q2,'',''];
 const upload=(rows,header=['年度','链群','计划','Q1','Q2','Q3','Q4'])=>page.locator('#lt-import-file').setInputFiles({name:'目标.csv',mimeType:'text/csv',buffer:Buffer.from('\uFEFF'+[header,...rows].map(r=>r.join(',')).join('\r\n'))});
 const open=()=>page.locator('[data-lt-import]').click();
 const commit=async()=>{await page.locator('#lt-import-confirm').click();await page.locator('#lt-import-dialog').waitFor({state:'hidden'})};
 try{
  await page.evaluate(key=>localStorage.removeItem(key),key);await page.reload();
  await page.locator('#lt-open-targets').evaluate(element=>element.click());await page.locator('#lt-year').selectOption('2026');
  const actuals=await page.evaluate(()=>lifecycleTargetsAudit().sourceActuals);
  const before=await snapshot();
  const annual=page.locator('#lt-table [data-lt-number="0:annual"]');
  const initialAnnual=await annual.inputValue();
  assert.equal(initialAnnual,'72');
  await open();await upload([row(30,0),row(-1)]);await page.locator('#lt-import-confirm').click();
  await page.locator('.ui-import-feedback.is-error').waitFor();
  assert.deepEqual(await snapshot(),before,'失败整批不修改目标');
  await page.locator('.ui-import-feedback button:has-text("查看失败明细")').click();
  assert.match(await page.locator('[data-ui-history-content]').innerText(),/整数/);
  await page.locator('[data-ui-history-close]').first().click();
  await upload([row(30,0)]);await commit();
  assert.deepEqual((await snapshot()).years[2026].values[0][0],[30,0,18,18],'导入0更新为零目标，空白保留旧值');
  assert.equal(await annual.inputValue(),initialAnnual,'导入季度目标不覆盖单独配置的年度目标');
  assert.equal(await page.locator('[data-lt-number="0:1"]').inputValue(),'0');
  await page.locator('[data-lt-number="0:1"]').fill('');
  await page.locator('[data-lt-number="0:1"]').blur();
  assert.equal(await page.locator('[data-lt-number="0:1"] + .pt-sales-reading').innerText(),'未设置');
  assert.equal((await snapshot()).years[2026].values[0][0][1],null);
  await open();await upload([row(31)]);await commit();
  assert.deepEqual((await snapshot()).years[2026].values[0][0],[31,null,18,18],'导入空白保留旧null');
  assert.equal(await annual.inputValue(),initialAnnual);
  assert.equal(await page.locator('[data-lt-number="0:1"]').inputValue(),'');
  await open();await upload([row('',0)]);await commit();
  assert.deepEqual((await snapshot()).years[2026].values[0][0],[31,0,18,18]);
  assert.equal(await annual.inputValue(),initialAnnual);
  assert.equal(await page.locator('[data-lt-number="0:1"]').inputValue(),'0');
  assert.deepEqual(await page.evaluate(()=>lifecycleTargetsAudit().sourceActuals),actuals);
  const header=['年度','链群','计划','品牌','类型','Q1','Q2','Q3','Q4','年度目标'];
  const legacy=(type,q1)=>[2026,'环境','产品迭代立项','',type,q1,'','','',''];
  const current=await snapshot();
  await open();await upload([legacy('',8),legacy('自研',0)],header);
  await page.locator('#lt-import-confirm').click();
  await page.locator('.ui-import-feedback.is-error').waitFor();
  assert.deepEqual(await snapshot(),current,'旧类型目标不能覆盖汇总，即使为零');
  await upload([legacy('',8),legacy('自研',''),legacy('自选','')],header);await commit();
  assert.equal((await snapshot()).years[2026].values[0][4][0],8,'旧模板空白分行不影响汇总导入');
  const saved=await snapshot();await page.reload();assert.deepEqual(await snapshot(),saved,'刷新保留0与null');
 }finally{
  await page.evaluate(({key,previous})=>{if(previous===null)localStorage.removeItem(key);else localStorage.setItem(key,previous)},{key,previous});
 }
}
