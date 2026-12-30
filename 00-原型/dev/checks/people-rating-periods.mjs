import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const loadModel=(file,globals={})=>runInNewContext(readFileSync(new URL('../../src/modules/'+file,import.meta.url),'utf8')+'\n;this',globals);

function verifyProductRating(){
 const shiftDate=(start,days)=>new Date(Date.parse(start)+days*86400000).toISOString().slice(0,10);
 const month={mode:'month',year:2026,value:10},week='2026-10-19';
 const globals={
  shiftDate,DATA_CUTOFF:'2026-11-30',dateRangeWeek:start=>({start,end:shiftDate(start,6)}),
  uiNaturalPeriodRange:()=>({start:'2026-10-01',end:'2026-10-31'}),uiNaturalPeriodLabel:()=>'2026年10月'
 };
 const partsRoot=new URL('../../src/modules/product-center/',import.meta.url);
 const source=['13-rating-basis.js','13-product-rating.js','13-people-score-model.js']
  .map(file=>readFileSync(new URL(file,partsRoot),'utf8')).join('\n');
 const {pcScoreProductEvidence,pcPeopleRatingData,scoring}=runInNewContext(
  source+'\n;({pcScoreProductEvidence,pcPeopleRatingData,scoring:pcProductRatingScoring})',globals);
 const records=(...statuses)=>statuses.map((status,i)=>({id:String(i+1),status}));
 const evidence={
  submission:records('按时','迟交','漏交'),disclosure:records('已披露','只写标题','未披露'),
  tracking:records('已说明过程','只有结果','无跟进信息'),closure:records('按期闭环','逾期有说明','逾期无说明')
 };
 assert.deepEqual(Array.from(pcScoreProductEvidence(evidence).parts,p=>p.points),[14,15,10,10]);
 assert.equal(pcScoreProductEvidence({...evidence,submission:records(...Array(6).fill('漏交'))}).parts[0].points,0);
 assert.equal(pcScoreProductEvidence({...evidence,disclosure:[...evidence.disclosure,evidence.disclosure[1]]}).parts[1].points,15);
 assert.equal(pcScoreProductEvidence({...evidence,closure:undefined}).score,null);
 assert.equal(pcScoreProductEvidence({...evidence,closure:[]}).parts[3].points,25);
 assert.equal(pcScoreProductEvidence({...evidence,closure:[{id:'1',status:'逾期待核对'}]}).parts[3].points,null);
 assert.equal(pcScoreProductEvidence({...evidence,closure:[{id:'1',status:'逾期有说明'},{id:'1',status:'逾期无说明'}]}).parts[3].points,null);
 const state={mode:'month',week,month};
 const context={state,scoring,weeks:()=>[{monday:week},{monday:shiftDate(week,7)}],
  peopleForWeek:()=>[{personId:'u01',name:'同一人员'}],
  evidenceForPerson(person,range){
   assert.equal(person.personId,'u01');
   if(range.start==='2026-10-01'&&range.end==='2026-10-31')return evidence;
   if(range.start==='2026-10-19'&&range.end==='2026-10-25')return {...evidence,closure:[]};
  }};
 const monthly=pcPeopleRatingData(context).people;
 assert.equal(monthly.length,1);
 assert.equal(monthly[0].score,49,'月分按当月记录独立扣分');
 assert.match(monthly[0].parts[0].records[0],/迟交，扣 2 分/);
 state.mode='week';
 assert.equal(pcPeopleRatingData(context).people[0].score,64);
}

async function verifyKpiSaveRetry(page,{entryButton,upload,source,department}){
 const key='people-rating.kpi.v1.'+department+'.2026-Q4';
 // 旧版只保存解析结果；保留有效、但不匹配当周人员的旧依据以检验替换。
 await page.evaluate(key=>{
  const {profiles,issues}=JSON.parse(localStorage.getItem(key));
  localStorage.setItem(key,JSON.stringify({file:'旧版季度依据.xlsx',profiles:profiles.map(p=>({...p,owner:'旧版样例岗位'})),issues}));
 },key);
 const reopen=async()=>{
  await page.reload();
  await page.locator('[data-rd-nav=management]').click();
  await entryButton.click();
 };
 await reopen();
 assert.match(await upload.locator('.pc-kpi-current').innerText(),/旧版季度依据/);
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
 await reopen();
 await upload.locator('.pc-kpi-current').filter({hasText:expectedName}).waitFor();
 await upload.getByRole('button',{name:'取消'}).click();
}

function verifyMetricScores(){
 const months=[0,null,80,100,undefined,60];
 const model=loadModel('product-center/13-people-score-model.js',{
  dashboardSyncDate:()=>'2026-06-20',
  dateRangeMonthShift:key=>key.slice(0,5)+String(+key.slice(5)+1).padStart(2,'0')
 });
 const context={state:{mode:'month',month:{value:5}}};
 model.pcPeopleRatingData=({state})=>{
  assert.equal(state.mode,'month');
  assert(state.month.value<=6);
  return {people:[{name:'甲',score:months[state.month.value-1]},{name:'乙',score:null}]};
 };
 const read=(start,end)=>model.pcMetricScores(context,start,end);
 assert.equal(read('2026-01-01','2026-01-31').get('甲'),0);
 assert.equal(read('2026-01-01','2026-03-31').get('甲'),40);
 const annual=read('2026-01-01','2026-12-31');
 assert.equal(annual.get('甲'),60);
 assert(!annual.has('乙'));
 assert.equal(context.state.month.value,5);
 const productFiles=['13-product-rating.js','19-people-metric-cards.js'];
 const badge=runInNewContext(productFiles.map(file=>readFileSync(new URL('../../src/modules/product-center/'+file,import.meta.url),'utf8')).join('\n')+'\npcMetricScoreBadge',{fmt:(n,d)=>n.toFixed(d)});
 const tone=(scores,name='甲')=>badge(scores,name).match(/data-score-tone="([^"]+)"/)[1];
 for(const [score,expected] of [[0,'red'],[69.9,'red'],[70,'orange'],[79.9,'orange'],[80,'blue'],[89.9,'blue'],[90,'green'],[100,'green']]){
  assert.equal(tone(new Map([['甲',score]])),expected);
 }
 assert.equal(tone(read('2026-04-01','2026-06-30')),'blue');
 assert.equal(tone(annual),'red');
 assert.equal(tone(annual,'乙'),'neutral');
}

export async function peopleRatingPeriods(page){
 verifyMetricScores();
 verifyProductRating();
 const base=page.url();
 const {pcKpiParseSheet}=loadModel('product-center/13-quarter-kpi.js');
 const roster={names:new Set(['梁勋进','孟森祥']),roles:new Set()};
 const sheet={name:'清洁-孟森祥',rows:[['产品中心2026年Q4绩效考核表-梁勋进'],['KPI指标','权重','指标定义','Q4目标值']]};
 assert.throws(()=>pcKpiParseSheet(sheet,'product','2026-Q4',roster),/姓名冲突/);
 assert.throws(()=>pcKpiParseSheet(sheet,'product','2026-Q3',roster),/所选季度/);
 await page.addInitScript(()=>{
  localStorage.setItem('people-rating.columns.qc-people-ratings-pager',JSON.stringify({selected:['submission','match','closure','advice','work']}));
 });
 await page.clock.setFixedTime(new Date('2026-11-30T04:00:00Z'));
 for(const [entry,anchor,metrics] of [
  ['品质中心.html','qc-management','关键指标大盘']
 ]){
  await page.goto(new URL(entry,base).href);
  await page.locator(`.jumpnav a[href="#${anchor}"]`).click();
  const section=page.locator('#'+anchor);
  const ratings=section.getByRole('tabpanel',{name:'员工评级'});
  const monthPicker=section.getByRole('button',{name:'选择人员评分所在月'});
  await ratings.waitFor();
  assert.equal(await section.locator('[data-pc-rating-mode],[data-pc-rating-week]').count(),0);
  assert.match(await monthPicker.innerText(),/2026年\s*11月/);
  assert.equal(await section.locator('.pc-kpi-entry,[data-quarter-kpi],[aria-label="导入绩效说明"]').count(),0);
  assert(await section.locator('[data-qc-rating-role]').isVisible());
  const work=['月重点工作','下月计划','月工作偏差'];
  const headers=()=>ratings.getByRole('columnheader').allTextContents();
  const config=ratings.getByRole('button',{name:'指标配置'});
  const boxes=ratings.getByRole('checkbox');
  const defaults=['整改建议',...work];
  assert.deepEqual(await headers(),['姓名/岗位','人员评分',...defaults,'操作']);
  assert(await ratings.locator('[data-gd-preview-label="整改建议"]').count()>0);
  await config.click();
  assert.equal(await boxes.count(),4);
  assert.deepEqual(await boxes.evaluateAll(nodes=>nodes.filter(box=>box.checked).map(box=>box.parentElement.textContent.trim())),defaults);
  assert(await ratings.getByRole('checkbox',{name:'整改建议'}).isChecked());
  const lastOption=boxes.last();
  const priorOption=boxes.nth(-2);
  await lastOption.click();
  await priorOption.hover();
  const pointerStyle=await lastOption.evaluate(box=>{
   const style=getComputedStyle(box);
   return [style.width,style.height,style.boxShadow];
  });
  assert.deepEqual(pointerStyle,['14px','14px','none'],entry+' 点击后复选框应为方形，移开鼠标后无残留光晕');
  await page.keyboard.press('Shift+Tab');
  assert(await priorOption.evaluate(box=>box.matches(':focus-visible')&&getComputedStyle(box).outlineStyle!=='none'));
  for(const box of await boxes.all())await box.check();
  assert.deepEqual(await headers(),['姓名/岗位','人员评分',...defaults,'操作']);
  const metricWidth=name=>ratings.getByRole('columnheader').filter({hasText:name}).evaluate(cell=>cell.getBoundingClientRect().width);
  const checkTextWidths=async names=>{
   const standard=await metricWidth(names[0]);
   for(const name of names){
    const actual=await metricWidth(name);
    assert(Math.abs(actual-standard)<1,`${entry} ${name} 列宽 ${actual} 应与其他内容列一致`);
   }
  };
  await checkTextWidths(defaults);
  await page.keyboard.press('Escape');
  const viewport=page.viewportSize();
  await page.setViewportSize({width:1280,height:viewport.height});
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
  await page.setViewportSize(viewport);
  // 用固定行数测试五行刚好完整显示、六行才截断。
  const cells=ratings.locator('.pc-rating-table tbody tr').first().locator('.gd-task-cell');
  assert.equal(await cells.count(),4);
  await cells.evaluateAll(nodes=>nodes.forEach((cell,i)=>{
   const lines=Array.from({length:i%2?6:5},(_,j)=>'第'+(j+1)+'行');
   cell.querySelector('.gd-task-preview').innerHTML=lines.join('<br>');
  }));
  const expand=cells.nth(1).getByRole('button');
  await expand.waitFor();
  for(const [i,cell] of (await cells.all()).entries()){
   assert.equal(await cell.locator('.gd-task-more').isVisible(),Boolean(i%2));
   assert.equal(await cell.locator('.gd-task-preview').evaluate(el=>el.clientHeight),110);
  }
  await expand.click();
  await page.waitForFunction(()=>document.querySelector('.pc-rating-table .is-expanded:not(.is-transitioning) .gd-task-preview')?.clientHeight===132);
  await expand.click();
  await page.waitForFunction(()=>!document.querySelector('.pc-rating-table .is-transitioning,.pc-rating-table .is-expanded'));
  assert.equal(await cells.nth(1).locator('.gd-task-preview').evaluate(el=>el.clientHeight),110);
  await config.click();
  await priorOption.uncheck();
  await checkTextWidths([work[0],work[2]]);
  for(const box of await boxes.all())await box.uncheck();
  assert.deepEqual(await headers(),['姓名/岗位','人员评分','操作']);
  await page.reload();
  await page.locator(`.jumpnav a[href="#${anchor}"]`).click();
  await config.waitFor();
  assert.deepEqual(await headers(),['姓名/岗位','人员评分','操作']);
  await config.click();
  for(const box of await boxes.all())await box.check();
  await page.keyboard.press('Escape');
  assert(await ratings.getByRole('heading',{name:'本月评分',exact:true}).isVisible());
  await monthPicker.click();
  const calendar=section.getByRole('dialog',{name:'选择人员评分所在月'});
  await calendar.getByRole('button',{name:'10月',exact:true}).click();
  assert.match(await monthPicker.innerText(),/2026年\s*10月/);
  assert(await ratings.locator('[data-pc-score-value]').count()>0);
  await section.getByRole('tab',{name:metrics,exact:true}).click();
  assert.equal(await monthPicker.isVisible(),false);
  await section.getByRole('tab',{name:'员工评级',exact:true}).click();
  assert.match(await monthPicker.innerText(),/2026年\s*10月/);
  assert.equal(await section.locator('.pc-kpi-entry,[data-quarter-kpi]').count(),0);
  const {pcSubmissionPart,pcClosurePart}=loadModel('product-center/13-rating-basis.js');
  for(const length of [5,6]){
   assert.deepEqual([0,1,length].map(n=>pcSubmissionPart(Array.from({length},(_,i)=>({status:i<n?'漏交':'按时'}))).points),[20,16.67,0]);
  }
  assert.equal(pcClosurePart([{status:'风险已报备',text:'已说明原因'}]).points,40);
  const projectAnchor=anchor.replace('management','projects');
  const projects=page.locator('#projects');
  await page.locator(`.jumpnav a[href="#${projectAnchor}"]`).click();
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('projects')).contentVisibility==='visible');
  assert(await projects.locator('.sectionhead').isVisible());
 }
 await verifyResearchKpiImport(page,base);
}

// 研发中心仍可导入绩效，在这里验证共用的上传和保存逻辑。
async function verifyResearchKpiImport(page,base){
 const dept='research',raw=process.env.RATING_RESEARCH_XLSX;
 await page.goto(new URL('研发中心.html',base).href);
 await page.locator('[data-rd-nav=management]').click();
 const section=page.locator('.rd-workspace #qc-management');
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
 const badFile='研发中心-损坏绩效表.xlsx';
 assert(await confirm.isDisabled());
 await upload.locator('input').setInputFiles({name:badFile,mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from('broken xlsx')});
 await upload.getByText(/文件损坏/).waitFor();
 assert(await confirm.isDisabled());
 await historyButton.click();
 const failedRecord=history.getByRole('row').filter({hasText:badFile});
 assert.match(await failedRecord.innerText(),/导入失败/);
 assert.equal(await history.getByRole('cell',{name:'产品中心-损坏绩效表.xlsx',exact:true}).count(),0);
 await failedRecord.getByRole('button',{name:'查看失败明细'}).click();
 await history.getByText(/文件损坏/).waitFor();
 await closeHistory.click();
 await upload.getByRole('button',{name:'移除 '+badFile}).click();
 let source=raw;
 if(!source){
  // 研发样例额外保留一张缺少表头的工作表，覆盖可用数据与失败原因并存的批次。
  const {uiImportWorkbook}=loadModel('file-upload/00-template-workbook.js',{TextEncoder,Blob});
  const title='研发中心2026年Q4绩效考核表-姜宝坤';
  const rows=[['KPI指标','权重（分）','指标定义','Q4目标值'],['新品立项',40,'立项、交付和上线','12项']];
  const sheets=[{name:'姜宝坤',rows},{name:'填写说明',rows:[['无绩效指标']]}];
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
  assert.deepEqual(countsAndStatus,['2','1','1','部分失败']);
  await imported.getByRole('button',{name:'查看失败明细'}).click();
  assert.match(await history.innerText(),/缺少 KPI 指标表头/);
 }
 await closeHistory.click();
 await upload.getByRole('button',{name:'取消'}).click();
 await verifyKpiSaveRetry(page,{entryButton,upload,source,department:dept});
 await page.evaluate(dept=>localStorage.removeItem('people-rating.kpi.v1.'+dept+'.2026-Q4'),dept);
}
