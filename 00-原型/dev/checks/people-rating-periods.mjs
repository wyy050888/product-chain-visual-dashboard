import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const loadModel=(file,globals={})=>runInNewContext(readFileSync(new URL('../../src/modules/'+file,import.meta.url),'utf8')+'\n;this',globals);

async function verifyKpiSaveRetry(page,{entryButton,upload,source,matched}){
 const key='people-rating.kpi.v1.product.2026-Q4';
 // 旧版只保存解析结果；保留有效、但不匹配当周人员的旧依据以检验替换。
 await page.evaluate(key=>{
  const {profiles,issues}=JSON.parse(localStorage.getItem(key));
  localStorage.setItem(key,JSON.stringify({file:'旧版季度依据.xlsx',profiles:profiles.map(p=>({...p,owner:'旧版样例岗位'})),issues}));
 },key);
 const reopen=async()=>{
  await page.reload();
  await page.locator('.jumpnav a[href="#dp-management"]').click();
  await entryButton.click();
 };
 await reopen();
 assert.match(await upload.locator('.pc-kpi-current').innerText(),/旧版季度依据/);
 assert.equal(await matched.count(),0);
 await upload.locator('input').setInputFiles(source);
 const result=upload.getByRole('heading',{name:'文件检查结果'});
 await result.waitFor();
 const expectedName=await upload.locator('input').evaluate(el=>el.files[0].name);
 await page.evaluate(key=>{
  const set=Storage.prototype.setItem,put=IDBObjectStore.prototype.put;
  Storage.prototype.setItem=function(k,v){
   if(k===key)throw new DOMException('test quota','QuotaExceededError');
   return set.call(this,k,v);
  };
  IDBObjectStore.prototype.put=function(){throw new DOMException('test write denied','UnknownError')};
  window.restoreKpiDbWrite=()=>{IDBObjectStore.prototype.put=put};
 },key);
 await upload.getByRole('button',{name:'确认导入'}).click();
 await upload.getByRole('alert').filter({hasText:/重试|保存/}).waitFor();
 assert(await result.isVisible(),'保存失败后保留文件检查结果');
 assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).file,key),'旧版季度依据.xlsx');
 await page.evaluate(()=>window.restoreKpiDbWrite());
 await upload.getByRole('button',{name:'重试保存'}).click();
 await upload.waitFor({state:'hidden'});
 await matched.waitFor();
 await reopen();
 await upload.locator('.pc-kpi-current').filter({hasText:expectedName}).waitFor();
 await upload.getByRole('button',{name:'取消'}).click();
 await matched.waitFor();
}

export async function peopleRatingPeriods(page){
 const base=page.url();
 const {pcKpiParseSheet}=loadModel('product-center/13-quarter-kpi.js');
 const roster={names:new Set(['梁勋进','孟森祥']),roles:new Set()};
 const sheet={name:'清洁-孟森祥',rows:[['产品中心2026年Q4绩效考核表-梁勋进'],['KPI指标','权重','指标定义','Q4目标值']]};
 assert.throws(()=>pcKpiParseSheet(sheet,'product','2026-Q4',roster),/姓名冲突/);
 assert.throws(()=>pcKpiParseSheet(sheet,'product','2026-Q3',roster),/所选季度/);
 await page.addInitScript(()=>{
  localStorage.setItem('people-rating.columns.qc-people-ratings-pager',JSON.stringify({selected:['submission','match','closure','advice','work']}));
  localStorage.setItem('people-rating.columns.pc-people-ratings-pager',JSON.stringify({selected:['advice','work','plans','deviations']}));
 });
 await page.clock.setFixedTime(new Date('2026-11-30T04:00:00Z'));
 for(const [entry,anchor,score,metrics] of [
  ['产品中心.html','dp-management','—','关键指标大盘'],
  ['品质中心.html','qc-management','88.2','关键指标大盘']
 ]){
  await page.goto(new URL(entry,base).href);
  await page.locator(`.jumpnav a[href="#${anchor}"]`).click();
  const section=page.locator('#'+anchor);
  const ratings=section.getByRole('tabpanel',{name:'人员评分'});
  const period=section.getByRole('group',{name:'人员评分时间粒度'});
  const week=period.getByRole('button',{name:'周',exact:true});
  const month=period.getByRole('button',{name:'月',exact:true});
  const weekPicker=section.getByRole('button',{name:'选择人员评分所在周'});
  const monthPicker=section.getByRole('button',{name:'选择人员评分所在月'});
  await ratings.waitFor();
  await page.waitForFunction(anchor=>{
   const section=document.getElementById(anchor);
   return [...section.parentElement.children].some(node=>node!==section&&getComputedStyle(node).contentVisibility==='auto');
  },anchor);
  assert.equal(await week.getAttribute('aria-pressed'),'true',entry+' 默认按周');
  assert.match(await weekPicker.innerText(),/26\/10\/19 — 26\/10\/25/);
  const quality=anchor==='qc-management';
  const marks=['提交（20分）','匹配（40分）','闭环（40分）'];
  const work=['周重点工作','下周计划','周工作偏差'];
  const headers=()=>ratings.getByRole('columnheader').allTextContents();
  const config=ratings.getByRole('button',{name:'指标配置'});
  const boxes=ratings.getByRole('checkbox');
  const defaults=[...marks,'整改建议'];
  assert.deepEqual(await headers(),['姓名/岗位','人员评分',...defaults,'操作']);
  assert(await ratings.locator('[data-gd-preview-label="整改建议"]').count()>0);
  await config.click();
  assert.equal(await boxes.count(),7);
  assert.deepEqual(await boxes.evaluateAll(nodes=>nodes.filter(box=>box.checked).map(box=>box.parentElement.textContent.trim())),defaults);
  assert(await ratings.getByRole('checkbox',{name:'整改建议'}).isChecked());
  const lastOption=boxes.last();
  await lastOption.click();
  await boxes.nth(5).hover();
  const pointerStyle=await lastOption.evaluate(box=>{
   const style=getComputedStyle(box);
   return [style.width,style.height,style.boxShadow];
  });
  assert.deepEqual(pointerStyle,['14px','14px','none'],entry+' 点击后复选框应为方形，移开鼠标后无残留光晕');
  await page.keyboard.press('Shift+Tab');
  assert(await boxes.nth(5).evaluate(box=>box.matches(':focus-visible')&&getComputedStyle(box).outlineStyle!=='none'));
  for(const box of await boxes.all())await box.check();
  assert.deepEqual(await headers(),['姓名/岗位','人员评分',...marks,'整改建议',...work,'操作']);
  const metricWidth=name=>ratings.getByRole('columnheader').filter({hasText:name}).evaluate(cell=>cell.getBoundingClientRect().width);
  const checkTextWidths=async names=>{
   const standard=await metricWidth(marks[0]);
   for(const name of names){
    const actual=await metricWidth(name);
    assert(Math.abs(actual-2*standard)<1,`${entry} ${name} 列宽 ${actual} 应为普通列 ${standard} 的两倍`);
   }
  };
  await checkTextWidths(['整改建议',...work]);
  const pinned=await ratings.locator('.pc-data-scroll').evaluate(scroller=>{
   const edges=[];
   for(const x of [0,scroller.scrollWidth]){
    scroller.scrollLeft=x;
    const right=scroller.getBoundingClientRect().left+scroller.clientLeft+scroller.clientWidth;
    edges.push(...['thead th:last-child','tbody tr:first-child td:last-child'].map(selector=>
     Math.abs(scroller.querySelector(selector).getBoundingClientRect().right-right)));
   }
   const moved=scroller.scrollLeft>0;scroller.scrollLeft=0;
   return moved&&edges.every(gap=>gap<=1);
  });
  assert(pinned,entry+' 操作表头与按钮列应固定在滚动区右边');
  if(quality)assert.match(await ratings.getByRole('row').filter({hasText:'年雨乐'}).innerText(),/检验 13 批/);
  await page.keyboard.press('Escape');
  // 用固定行数验证临界值，避免人员样例或列宽变化掩盖第四行被截断的情况。
  const cells=ratings.locator('.pc-rating-table tbody tr').first().locator('.gd-task-cell');
  assert.equal(await cells.count(),7);
  await cells.evaluateAll(nodes=>nodes.forEach((cell,i)=>{
   const lines=Array.from({length:i%2?4:3},(_,j)=>'第'+(j+1)+'行');
   cell.querySelector('.gd-task-preview').innerHTML=lines.join('<br>');
  }));
  const expand=cells.nth(1).getByRole('button');
  await expand.waitFor();
  for(const [i,cell] of (await cells.all()).entries()){
   assert.equal(await cell.locator('.gd-task-more').isVisible(),Boolean(i%2));
   assert.equal(await cell.locator('.gd-task-preview').evaluate(el=>el.clientHeight),66);
  }
  await expand.click();
  await page.waitForFunction(()=>document.querySelector('.pc-rating-table .is-expanded:not(.is-transitioning) .gd-task-preview')?.clientHeight===88);
  await expand.click();
  await page.waitForFunction(()=>!document.querySelector('.pc-rating-table .is-transitioning,.pc-rating-table .is-expanded'));
  await config.click();
  await boxes.nth(5).uncheck();
  await checkTextWidths([work[0],work[2]]);
  for(const box of await boxes.all())await box.uncheck();
  assert.deepEqual(await headers(),['姓名/岗位','人员评分','操作']);
  await page.reload();
  await page.locator(`.jumpnav a[href="#${anchor}"]`).click();
  await config.waitFor();
  assert.deepEqual(await headers(),['姓名/岗位','人员评分','操作']);
  await config.click();
  for(const name of defaults)await ratings.getByRole('checkbox',{name,exact:true}).check();
  await page.keyboard.press('Escape');
  await month.click();
  assert.equal(await month.getAttribute('aria-pressed'),'true');
  assert.match(await monthPicker.innerText(),/2026年\s*10月/);
  assert.equal(await weekPicker.isVisible(),false);
  assert.deepEqual(await headers(),['姓名/岗位','人员评分',...defaults,'操作']);
  const scoreCard=ratings.locator('.gd-card').filter({hasText:'本月评分'});
  assert.match(await scoreCard.innerText(),new RegExp(score.replace('.','\\.')));
  await ratings.getByRole('button',{name:'查看明细'}).first().click();
  const modal=page.locator('#dialogbody .pc-score-detail');
  assert.deepEqual(await modal.locator('.pc-score-field h3').allTextContents(),['月度重点工作','周报计划','月工作偏差','整改建议']);
  for(const label of marks)assert(await modal.getByRole('cell',{name:label,exact:true}).isVisible());
  assert.match(await modal.innerText(),/月度总分取当月已完整评分周的平均分/);
  const rubric=modal.locator('.pc-score-rubric');
  assert.deepEqual(await rubric.getByRole('columnheader').allTextContents(),['评分维度','评分标准','得分与扣分说明']);
  for(const criteria of await rubric.locator('tbody tr').all()){
   assert.deepEqual(await criteria.locator('dt').allTextContents(),['评定范围','扣分规则','计分方式']);
  }
  assert.equal(await rubric.getByRole('button').count(),0);
  assert(await rubric.evaluate(table=>table.getBoundingClientRect().right<=document.querySelector('#dialogbody').getBoundingClientRect().right));
  await page.locator('#close').click();

  await week.click();
  await weekPicker.click();
  const weekCalendar=page.getByRole('dialog',{name:'选择人员评分所在周'});
  await weekCalendar.getByRole('button',{name:'下一月',exact:true}).click();
  await weekCalendar.locator('[data-range-date="2026-11-30"]').click();
  await month.click();
  assert.match(await monthPicker.innerText(),/2026年\s*10月/,'切换周后保留原来查看的月份');
  await monthPicker.click();
  const calendar=section.getByRole('dialog',{name:'选择人员评分所在月'});
  await calendar.getByRole('button',{name:'11月',exact:true}).click();
  assert.match(await monthPicker.innerText(),/2026年\s*11月/);
  assert.equal(await ratings.locator('[data-pc-score-value]').count(),0,'无周报依据的月份不产生评分');
  await week.click();
  assert.match(await weekPicker.innerText(),/26\/11\/30 — 26\/12\/06/);
  assert.equal(await ratings.getByRole('heading',{name:'本周评分'}).count(),1);
  await month.click();
  assert.match(await monthPicker.innerText(),/2026年\s*11月/);
  await section.getByRole('tab',{name:metrics,exact:true}).click();
  assert.equal(await period.isVisible(),false);
  await section.getByRole('tab',{name:'人员评分',exact:true}).click();
  assert.match(await monthPicker.innerText(),/2026年\s*11月/);
  const dept=quality?'quality':'product';
  const raw=process.env[quality?'RATING_QUALITY_XLSX':'RATING_PRODUCT_XLSX'];
  await page.reload();
  await page.locator(`.jumpnav a[href="#${anchor}"]`).click();
  const help=section.getByRole('button',{name:'导入绩效说明'});
  await help.hover();
  await page.locator('#metric-tooltip:visible').getByText('用户评定工作内容和绩效指标的匹配程度',{exact:true}).waitFor();
  const entryButton=section.getByRole('button',{name:'导入绩效',exact:true});
  await entryButton.click();
  const upload=page.getByRole('dialog',{name:'导入季度绩效表',exact:true});
  const confirm=upload.getByRole('button',{name:'确认导入'});
  const historyButton=upload.locator('header').getByRole('button',{name:'导入记录',exact:true});
  const history=page.locator('#ui-import-history');
  const closeHistory=history.locator('footer').getByRole('button',{name:'关闭'});
  const badFile=(quality?'品质中心':'产品中心')+'-损坏绩效表.xlsx';
  assert(await confirm.isDisabled());
  await upload.locator('input').setInputFiles({name:badFile,mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from('broken xlsx')});
  await upload.getByText(/文件损坏/).waitFor();
  assert(await confirm.isDisabled());
  await historyButton.click();
  const failedRecord=history.getByRole('row').filter({hasText:badFile});
  assert.match(await failedRecord.innerText(),/导入失败/);
  if(quality)assert.equal(await history.getByRole('cell',{name:'产品中心-损坏绩效表.xlsx',exact:true}).count(),0);
  await failedRecord.getByRole('button',{name:'查看失败明细'}).click();
  await history.getByText(/文件损坏/).waitFor();
  await closeHistory.click();
  await upload.getByRole('button',{name:'移除 '+badFile}).click();
  let source=raw;
  if(!source){
   // 品质样例额外保留一张缺少表头的工作表，覆盖可用数据与失败原因并存的批次。
   const {uiImportWorkbook}=loadModel('file-upload/00-template-workbook.js',{TextEncoder,Blob});
   const title=(quality?'品质中心':'产品中心')+'2026年Q4绩效考核表-'+(quality?'年雨乐':'梁勋进');
   const rows=[['KPI指标','权重（分）','指标定义','Q4目标值'],['新品立项',40,'立项、交付和上线','12项']];
   const sheets=quality?[{name:'年雨乐',rows},{name:'填写说明',rows:[['无绩效指标']]}]:undefined;
   const workbook=uiImportWorkbook([title],rows,{sheets});
   const buffer=await workbook.arrayBuffer();
   source={name:'季度绩效.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(buffer)};
  }
  await upload.locator('input').setInputFiles(source);
  await upload.getByRole('heading',{name:'文件检查结果'}).waitFor();
  assert(await confirm.isEnabled());
  const selectedFile=await upload.locator('input').evaluate(input=>input.files[0].name);
  await historyButton.click();
  assert.equal(await history.getByRole('cell',{name:selectedFile,exact:true}).count(),0,'检查通过、尚未确认的文件不产生成功记录');
  await closeHistory.click();
  assert.equal(await upload.locator('input').evaluate(input=>input.files[0].name),selectedFile);
  await upload.locator('summary').click();
  assert(await upload.getByRole('columnheader',{name:'人员或岗位'}).isVisible());
  await confirm.click();
  await entryButton.click();
  await historyButton.click();
  const imported=history.getByRole('row').filter({has:page.getByRole('cell',{name:selectedFile,exact:true})});
  if(raw)assert.match(await imported.innerText(),/导入成功|部分失败/);
  else{
   const countsAndStatus=(await imported.getByRole('cell').allTextContents()).slice(3,7);
   assert.deepEqual(countsAndStatus,quality?['2','1','1','部分失败']:['1','1','0','导入成功']);
   if(quality){
    await imported.getByRole('button',{name:'查看失败明细'}).click();
    assert.match(await history.innerText(),/缺少 KPI 指标表头/);
   }
  }
  await closeHistory.click();
  await upload.getByRole('button',{name:'取消'}).click();
  await config.click();
  await ratings.getByRole('checkbox',{name:'匹配（40分）',exact:true}).check();
  await page.keyboard.press('Escape');
  const matched=ratings.getByRole('row').filter({hasText:'原型试算'}).first();
  await matched.getByRole('button',{name:'查看明细'}).click();
  assert.deepEqual(await modal.locator('.pc-score-field h3').allTextContents(),[...work,'整改建议']);
  const match=page.locator('#dialogbody tr').filter({has:page.getByRole('cell',{name:'匹配（40分）',exact:true})});
  const trialNote=await matched.locator('.qc-score-deduction').filter({hasText:'原型试算'}).first().textContent();
  assert.equal(await match.locator('.qc-score-deduction').textContent(),trialNote);
  await page.locator('#close').click();
  if(!quality)await verifyKpiSaveRetry(page,{entryButton,upload,source,matched});
  const {pcSubmissionPart,pcClosurePart}=loadModel('product-center/13-rating-basis.js');
  for(const length of [5,6]){
   assert.deepEqual([0,1,length].map(n=>pcSubmissionPart(Array.from({length},(_,i)=>({status:i<n?'漏交':'按时'}))).points),[20,16.67,0]);
  }
  assert.equal(pcClosurePart([{status:'风险已报备',text:'已说明原因'}]).points,40);
  await page.evaluate(dept=>localStorage.removeItem('people-rating.kpi.v1.'+dept+'.2026-Q4'),dept);
  const projectAnchor=anchor.replace('management','projects');
  const projects=page.locator('#projects');
  await page.locator(`.jumpnav a[href="#${projectAnchor}"]`).click();
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('projects')).contentVisibility==='visible');
  assert(await projects.locator('.sectionhead').isVisible());
 }
}
