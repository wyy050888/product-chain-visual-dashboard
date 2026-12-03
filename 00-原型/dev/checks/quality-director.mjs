import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {weeklyReportSampleFiles} from '../prototype-ai-prompts.mjs';

export async function qualityDirector(page){
 await page.clock.setFixedTime(new Date('2026-11-26T04:00:00Z'));
 const sharedTitleHints=ids=>page.evaluate(ids=>Object.fromEntries(ids.map(id=>{
  const header=document.querySelector(`#${id} > .sectionhead`);
  const hints=[...header.querySelectorAll('.sub, .note, .tag, .metric-help')];
  return [id,hints.filter(hint=>hint.checkVisibility({checkVisibilityCSS:true,checkOpacity:true})).map(hint=>hint.classList.contains('metric-help')?'问号':hint.textContent.trim()).filter(Boolean)];
 })),ids);
 const matrixHeaderStyles=()=>page.locator('#matrix > .sectionhead').evaluate(header=>{
  const style=getComputedStyle(header),title=getComputedStyle(header.querySelector('h2'));
  return [style.minHeight,style.paddingInlineStart,style.marginInlineStart,title.fontSize,title.fontWeight,title.lineHeight];
 });
 const referenceHeader=await matrixHeaderStyles();
 const referenceUrl=page.url();
 const globalModules=['risk','new','projects','matrix','cost'],productModules=['ai','lifecycle'];
 const globalHints=await sharedTitleHints(globalModules);
 await page.goto(new URL('产品中心.html',referenceUrl).href);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 const productHints=await sharedTitleHints(productModules);
 await page.goto(new URL('品质中心.html',referenceUrl).href);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 const home=page.locator('#quality-department');
 const chooser=home.getByRole('button',{name:/切换品质中心看板/});
 const nav=home.getByRole('navigation',{name:'品质中心模块导航'});
 const rules=home.getByRole('button',{name:'配置全局规则',exact:true});
 const fullscreen=home.locator('#dashboard-fullscreen');
 const [chooserBounds,navBounds,rulesBounds,fullscreenBounds]=await Promise.all([chooser,nav,rules,fullscreen].map(control=>control.boundingBox()));
 assert(chooserBounds.x+chooserBounds.width<navBounds.x&&navBounds.x+navBounds.width<=rulesBounds.x&&rulesBounds.x+rulesBounds.width<fullscreenBounds.x,'看板切换、模块标签和右侧操作按顺序排列');
 assert.equal(await chooser.evaluate(button=>getComputedStyle(button.parentElement).borderInlineEndWidth),'1px');
 await rules.click();await page.locator('#business-rule-page').waitFor({state:'visible'});
 await page.goBack();await home.waitFor({state:'visible'});
 // 无窗口浏览器模拟系统全屏状态，使用原有按钮处理器验证页面切换。
 await page.evaluate(()=>{
  let fullscreenElement=null;
  Object.defineProperty(document,'fullscreenElement',{configurable:true,get:()=>fullscreenElement});
  const setFullscreen=async element=>{
   fullscreenElement=element;document.dispatchEvent(new Event('fullscreenchange'));
  };
  document.documentElement.requestFullscreen=()=>setFullscreen(document.documentElement);
  document.exitFullscreen=()=>setFullscreen(null);
 });
 await fullscreen.click();assert(await page.locator('.head.portal-header').isHidden());
 await home.getByRole('button',{name:'退出全屏展示',exact:true}).click();
 assert(await page.locator('.head.portal-header').isVisible());
 await page.evaluate(()=>{
  delete document.fullscreenElement;
  delete document.documentElement.requestFullscreen;
  delete document.exitFullscreen;
 });
 async function openBoardMenu(){
  const aligned=await chooser.evaluate(button=>{
   button.click();
   const menu=document.getElementById(button.getAttribute('aria-controls')).getBoundingClientRect();
   const trigger=button.getBoundingClientRect();
   return Math.abs(menu.left-trigger.left)<1&&Math.abs(menu.top-trigger.bottom-4)<1;
  });
  assert(aligned,'岗位菜单打开当帧即与触发按钮对齐');
 }
 await openBoardMenu();
 const roles=home.getByRole('tablist',{name:'品质中心看板',exact:true}).getByRole('tab');
 assert.deepEqual(await roles.allTextContents(),['总监','PQM 品质链主','PQE 质改工程师','实验室工程师','体系工程师']);
 assert.equal(await roles.first().getAttribute('aria-selected'),'true');
 const director=home.locator('#qc-board-director');
 assert.deepEqual(await matrixHeaderStyles(),referenceHeader);
 assert(await director.locator('#matrix .sectionhead .sub').isHidden());
 assert.deepEqual(await sharedTitleHints([...globalModules,...productModules]),{...globalHints,...productHints},'共用模块沿用对应看板的标题提示');
 assert.deepEqual(await nav.getByRole('link').allTextContents(),['风险预警','AI 总诊断','人员管理','新品专项','项目进度','成本收益','产品生命周期','关键产品','降本增效']);
 const roleCount=await roles.count();
 for(let i=1;i<roleCount;i++){
  if(i>1)await openBoardMenu();
  const tab=roles.nth(i);
  const panel=home.locator('#'+await tab.getAttribute('aria-controls'));
  await tab.click();
  assert(await panel.isVisible());assert.equal(await panel.textContent(),'');assert(await director.isHidden());
 }
 await chooser.click();await roles.last().press('Home');await page.keyboard.press('Enter');assert(await director.isVisible());
 const riskRail=director.locator('#riskrail');
 assert.equal(await riskRail.locator('.rp-group-heading').count(),0);
 assert.deepEqual(await riskRail.locator('[data-rp-board]').evaluateAll(nodes=>nodes.map(node=>node.dataset.rpBoard)),['0','6','8','1']);
 const riskHeaderGap=await riskRail.locator('[data-rp-board="0"]').evaluate(board=>
  board.getBoundingClientRect().top-board.closest('#risk').querySelector('.sectionhead').getBoundingClientRect().bottom);
 assert(riskHeaderGap>=0&&riskHeaderGap<=20,'首个榜单应紧接风险预警标题区');
 await director.locator('#riskrail [data-risk="0"]').click();
 assert.deepEqual(await page.locator('#drawer-tabs [role="tab"]').allTextContents(),['产品违规榜','退货恶化榜','退货偏差榜','店铺风险榜']);
 await page.locator('#close').click();

 const ai=director.locator('#ai');
 assert.equal(await ai.locator('h2').textContent(),'品质中心 AI 总诊断');
 await ai.locator('[data-gd-part="execution"]').click();
 const table=ai.getByRole('table',{name:'部门周报下载表'});
 assert.deepEqual(await table.getByRole('columnheader').allTextContents(),['统计周','本周结果','最大风险','品质中心']);
 const report=table.getByRole('row').filter({has:page.getByRole('rowheader',{name:/第43周/})});
 assert.match(await report.textContent(),/首批检验 8 批/);assert.equal(await report.getByRole('listitem').count(),2);
 await report.getByRole('button',{name:/周报操作/}).click();
 await report.getByRole('menuitem',{name:'变更记录'}).click();
 const history=page.getByRole('dialog',{name:'变更记录'});
 assert.match(await history.textContent(),/AI生成/);
 const [download]=await Promise.all([page.waitForEvent('download'),history.getByRole('button',{name:'下载周报'}).click()]);
 const filename='品质中心第43周周报.pdf';
 assert.equal(download.suggestedFilename(),filename);
 const pdf=await readFile(weeklyReportSampleFiles().get(filename));
 assert((await readFile(await download.path())).equals(pdf));
 await history.getByRole('button',{name:'关闭',exact:true}).click();
 const ungenerated=table.getByRole('row').filter({has:page.getByRole('rowheader',{name:/第44周/})});
 await ungenerated.getByRole('button',{name:/周报操作/}).click();
 await ungenerated.getByRole('menuitem',{name:'上传周报'}).click();
 const upload=page.getByRole('dialog',{name:'上传周报'});
 await upload.locator('input[type="file"]').setInputFiles({name:'品质中心第44周周报.pdf',mimeType:'application/pdf',buffer:pdf});
 await upload.getByRole('button',{name:'上传',exact:true}).click();await upload.waitFor({state:'hidden'});
 assert.match(await ai.locator('[data-gd-part="execution"] .gd-card-stats').textContent(),/已上传第44周/);

 const management=director.locator('#qc-management');
 const scores=management.getByRole('tabpanel',{name:'人员评分'});
 const scoreTable=scores.getByRole('table');
 assert.deepEqual(await scoreTable.getByRole('columnheader').allTextContents(),['姓名/岗位','人员评分','提交（20分）','匹配（40分）','闭环（40分）','整改建议','操作']);
 assert.match(await scores.innerText(),/22 \/ 27 人/);
 const person=scoreTable.getByRole('row').filter({hasText:'年雨乐'});
 assert.match(await person.innerText(),/75\.34/);
 assert.match(await person.innerText(),/缺10\/19、10\/20/);
 await person.getByRole('button',{name:'查看明细'}).click();
 assert.match(await page.locator('#dialogtitle').textContent(),/年雨乐/);
 assert.match(await page.locator('#dialogbody').innerText(),/无卡点\/风险\/原因说明/);
 await page.locator('#close').click();
 await management.getByRole('tab',{name:'人员指标大盘'}).click();
 const metrics=management.getByRole('tabpanel',{name:'人员指标大盘'});
 assert.deepEqual(await metrics.locator('thead th small').allTextContents(),['不包含老品整改项目']);
 assert.equal((await metrics.locator('thead th:has(.qc-metric-section-note)').innerText()).trim(),'项目管理 不包含老品整改项目');
 assert.equal(await metrics.getByRole('rowheader',{name:'王明洋'}).count(),2);
 const grid=metrics.getByRole('tabpanel',{name:'PQM 品质链主'}).getByRole('region',{name:'岗位指标明细'});
 assert.deepEqual(await grid.locator('tbody:not(.pc-data-total) tr').evaluateAll(rows=>rows.map(row=>[row.querySelector('.qc-fixed-person').textContent,row.querySelector('.qc-fixed-chain').innerText])),[
  ['魏涛','清洁'],['窦辉身','清洁'],['王明洋','厨电'],['王明洋','个护&健康'],['程相杰','环境'],['张茗淳','环境']
 ]);
 await page.setViewportSize({width:1440,height:720});
 const sticky=await grid.evaluate(async host=>{
  const measure=()=>Object.fromEntries(['thead .qc-fixed-person','thead .qc-fixed-chain','tbody .qc-fixed-person','tbody .qc-fixed-chain','thead tr:nth-child(2) th'].map(selector=>
   [selector,host.querySelector(selector).getBoundingClientRect().left]));
  const gaps=()=>['thead','tbody.pc-data-total','tbody:not(.pc-data-total)'].map(selector=>{
   const group=host.querySelector(selector);
   return group.querySelector('.qc-fixed-chain').getBoundingClientRect().left-group.querySelector('.qc-fixed-person').getBoundingClientRect().right;
  });
  const before=measure(),initialGaps=gaps();host.scrollLeft=500;host.scrollTop=140;
  await new Promise(requestAnimationFrame);
  return {before,after:measure(),gaps:[...initialGaps,...gaps()],x:host.scrollLeft,y:host.scrollTop,height:host.clientHeight,contentHeight:host.scrollHeight};
 });
 assert(sticky.x>0&&sticky.y===0&&sticky.height===sticky.contentHeight,'指标表应展示全部行，容器只可横向滚动');
 assert(sticky.gaps.every(gap=>Math.abs(gap)<1),'横向滚动前后人员与链群列应贴合');
 for(const selector of ['thead .qc-fixed-person','thead .qc-fixed-chain','tbody .qc-fixed-person','tbody .qc-fixed-chain'])
  assert(Math.abs(sticky.before[selector]-sticky.after[selector])<=1,selector+' 应保持固定');
 assert(sticky.before['thead tr:nth-child(2) th']-sticky.after['thead tr:nth-child(2) th']>250,'其余指标随表格横向滚动');
 await grid.evaluate(host=>{
  const toolbar=host.closest('.qc-workspace').querySelector('.qc-navigation-toolbar');
  const title=host.closest('.section').querySelector('.sectionhead');
  const titleBottom=toolbar.getBoundingClientRect().height+parseFloat(getComputedStyle(toolbar).top)+title.getBoundingClientRect().height;
  window.scrollBy({top:host.getBoundingClientRect().top-titleBottom+80,behavior:'instant'});
 });
 await page.waitForFunction(()=>{
  const host=document.querySelector('#qc-metric-pqm .qc-metrics-scroll');
  const title=host.closest('.section').querySelector('.sectionhead').getBoundingClientRect();
  const header=host.querySelector('thead').getBoundingClientRect();
  return header.top-host.getBoundingClientRect().top>50&&Math.abs(header.top-title.bottom)<=2;
 });
 await page.setViewportSize({width:1920,height:1080});
 for(const [tab,name,column] of [
  ['PQE 质改工程师','王志振','销售量Top30 老品退货率达标率'],['实验室工程师','刘炜','店铺拍单测试'],
  ['SQE 供应商质量工程师','裴龙飞','采购提需初审'],['体系工程师','冯一丹','内审稽核']
 ]){
  await metrics.getByRole('tab',{name:tab,exact:true}).click();
  assert(await metrics.getByRole('rowheader',{name,exact:true}).isVisible());
  const visible=metrics.getByRole('tabpanel',{name:tab,exact:true});
  const headers=(await visible.getByRole('columnheader').allTextContents()).map(text=>text.trim());
  assert(headers.includes(column),`${tab} 应显示「${column}」，实际列名：${headers.join('、')}`);
 }

 for(const selector of ['#new .nsp-layout','#projects .pp-layout','#matrix .matrixlayout'])assert(await director.locator(selector).isVisible());
 const analysis=director.locator('#pp-ai');
 const departmentTabs=analysis.getByRole('tablist',{name:'风险分析部门'});
 assert.deepEqual(await departmentTabs.getByRole('tab').allTextContents(),['品质中心']);
 assert(await departmentTabs.getByRole('tab',{name:'品质中心',selected:true}).isVisible());
 await analysis.getByRole('button',{name:/查看全部风险台账/}).click();
 const scopedAnalysis=await page.evaluate(()=>{
  const {facts,records}=projectAnalysisAudit();
  return {departments:records.map(({risk})=>risk.department),share:facts.riskShare};
 });
 assert(scopedAnalysis.departments.length>0);
 assert(scopedAnalysis.departments.every(departments=>departments.length===1&&departments[0]==='品质中心'));
 assert.equal(scopedAnalysis.share.count,scopedAnalysis.share.total,'红灯风险占比使用品质中心的可见台账范围');
 const life=director.locator('#lifecycle');
 await life.getByRole('button',{name:'展开品牌',exact:true}).click();
 assert(await life.locator('[data-pc-life-brand-row]').count()>0);
 const firstBrand=life.locator('[data-pc-life-brand-row] [data-life-completed]').first();
 await firstBrand.click();assert(await page.locator('#dialog').isVisible());
 assert((await page.locator('#qc-life-results th').allTextContents()).includes('品牌'));
 await page.locator('#close').click();
 const savings=director.locator('#cost');
 await savings.locator('[data-cc-view="department"]').click();
 assert.deepEqual(await savings.locator('#costtable [data-cc-row]').evaluateAll(nodes=>nodes.map(node=>node.dataset.ccRow)),['quality']);
 await savings.locator('[data-cc-department="quality"]').click();
 assert.equal(await page.locator('#dialogbody .cc-drawer').getAttribute('data-cc-group'),'quality');
 assert.deepEqual(await page.locator('#drawer-tabs [role="tab"]').allTextContents(),['品质中心']);
 await page.locator('#close').click();

 const cost=director.locator('#qc-cost-benefit');
 await nav.getByRole('link',{name:'成本收益',exact:true}).click();
 assert(await cost.getByRole('heading',{name:'品质整改项目成本收益台账'}).isVisible());
 assert.equal(await cost.locator('[data-qc-cost-metric]').count(),5);
 const header=cost.locator('.sectionhead');
 const typeTabs=cost.getByRole('tablist',{name:'整改项目类型'});
 const period=header.locator('.qc-cost-time');
 const year=period.getByRole('combobox',{name:/年份/});
 const periodValue=period.getByRole('combobox',{name:/月份|季度/});
 const modes=period.getByRole('button');
 assert.deepEqual(await modes.allTextContents(),['季','年']);
 assert.match(await year.innerText(),/2026/);
 assert.equal(await periodValue.inputValue(),'4');
 const charts=cost.locator('.qc-cost-chart');
 assert.deepEqual(await charts.locator('h3').allTextContents(),['立项与执行','整改闭环与成功']);
 async function verifyTrend(end,counts){
  const [y,m]=end.split('-').map(Number);
  const expectedMonths=Array.from({length:12},(_,i)=>new Date(Date.UTC(y,m-12+i,1)).toISOString().slice(0,7));
  for(const [index,keys] of [['planned','started','active'],['closed','success']].entries()){
   const chart=charts.nth(index),months=chart.locator('[data-qc-trend-month]');
   assert.deepEqual(await chart.locator('polyline[data-qc-trend-series]').evaluateAll(lines=>lines.map(line=>line.dataset.qcTrendSeries).sort()),[...keys].sort());
   assert.deepEqual(await months.evaluateAll(nodes=>nodes.map(node=>node.dataset.qcTrendMonth)),expectedMonths);
   if(counts){
    const labels=index===0?['计划立项','实际立项','进行中']:['整改闭环','整改成功'];
    const tip=await months.last().getAttribute('aria-label');
    for(const [i,label] of labels.entries())assert.match(tip,new RegExp(label+'\\s*'+counts[index===0?i:i+3]+'\\s*项'));
   }
  }
 }
 await verifyTrend('2026-11',[4,3,1,3,2]);
 const productCells=cost.locator('.qc-cost-table tbody td:first-child');
 const dates=cost.locator('.qc-cost-table tbody td:nth-child(2)');
 const q4Dates=await dates.allInnerTexts();
 assert.deepEqual(q4Dates,[...q4Dates].sort());
 assert(q4Dates.every(date=>/^26\/(10|11)\//.test(date)),'只展示本季度内已启动的项目');
 const sortButtons=cost.locator('[data-qc-cost-sort]');
 assert.equal(await sortButtons.count(),6);
 const unitSort=cost.locator('[data-qc-cost-sort="unitCost"]');
 for(const direction of [1,-1]){
  await unitSort.click();
  const amounts=(await cost.locator('.qc-cost-table tbody td:nth-child(5)').allInnerTexts()).map(parseFloat);
  assert.deepEqual(amounts,[...amounts].sort((a,b)=>direction*(a-b)));
 }
 await cost.locator('[data-qc-cost-sort="started"]').click();
 const statusFilter=cost.getByRole('tablist',{name:'闭环状态'});
 assert.equal(await statusFilter.locator('.pp-scope-label').innerText(),'闭环状态');
 const statusCounts=await cost.locator('.qc-cost-table tbody td:nth-child(10)').allInnerTexts();
 const expectedTabs=['全部','进行中','已闭环','整改成功'].map((label,i)=>label+(i?statusCounts.filter(state=>state===label).length:statusCounts.length));
 assert.deepEqual(await statusFilter.getByRole('tab').allTextContents(),expectedTabs);
 const listHeadingBox=await cost.locator('.qc-cost-list-heading').boundingBox();
 assert((await statusFilter.boundingBox()).y>=listHeadingBox.y+listHeadingBox.height,'状态标签位于明细标题下方');
 await statusFilter.getByRole('tab',{name:'进行中'}).click();
 assert.deepEqual(await statusFilter.getByRole('tab').allTextContents(),expectedTabs);
 assert.deepEqual(await cost.locator('.qc-cost-table tbody td:nth-child(10)').allInnerTexts(),['进行中']);
 await statusFilter.getByRole('tab',{name:'进行中',selected:true}).press('Home');
 assert(await statusFilter.getByRole('tab',{name:'全部',selected:true}).evaluate(tab=>tab===document.activeElement));
 const productActions=productCells.locator('a,button,[role="link"],[role="button"],[tabindex]');
 assert.equal(await productActions.count(),0,'新品名称以普通文本展示');
 const categoryTabs=cost.getByRole('group',{name:'整改台账类目'});
 assert.equal(await typeTabs.locator('[aria-selected="true"]>span').innerText(),'5');
 assert.equal(await categoryTabs.locator('[data-qc-cost-category="all"]>span').innerText(),'5');
 assert(await cost.evaluate(section=>{
  const [types,time,categories]=['.qc-cost-type-tabs','.qc-cost-time','.qc-cost-category-tabs'].map(selector=>section.querySelector(selector).getBoundingClientRect());
  return types.top>time.bottom&&Math.abs(categories.top-types.top)<2&&categories.left>types.right;
 }));
 await typeTabs.getByRole('tab',{name:'新品整改',selected:true}).press('ArrowRight');
 assert(await typeTabs.getByRole('tab',{name:'老品整改',selected:true}).isVisible());
 await verifyTrend('2026-11',[4,3,1,3,3]);
 await categoryTabs.getByRole('button',{name:'清洁',exact:true}).click();
 assert(await categoryTabs.getByRole('button',{name:'清洁',pressed:true}).isVisible());
 await verifyTrend('2026-11',[1,1,0,2,2]);
 assert((await cost.locator('.qc-cost-table td:first-child small').allTextContents()).every(category=>category==='清洁'));
 await cost.locator('[data-qc-cost-metric="success"]').click();
 assert(await cost.getByRole('heading',{name:/整改成功明细/}).isVisible());
 assert.deepEqual((await productCells.locator(':scope > span').allTextContents()).sort(),['滚刷洗地机','无线除尘吸尘器'].sort());
 assert.equal(await productActions.count(),0,'老品名称以普通文本展示');
 assert.equal(await cost.getByRole('columnheader',{name:'操作',exact:true}).count(),0);
 assert.deepEqual(await cost.locator('.qc-cost-table thead th').allTextContents(),['产品名称','整改启动日期','品质问题根因','整改方案简述','单台整改增加成本','总投入','预期退货率下降值','总收益','整改盈亏','闭环状态','退货率趋势图']);
 const scrubberRow=cost.getByRole('row').filter({has:page.getByText('滚刷洗地机',{exact:true})});
 const correctionSource=await readFile(new URL('../../src/modules/quality-center/04-correction-model.js',import.meta.url),'utf8');
 const scrubber=runInNewContext(correctionSource+'\nqcCorrectionSamples.find(row=>row.id==="o01")');
 assert.equal(await scrubberRow.locator('td:nth-child(2)').innerText(),'26/11/03');
 assert.deepEqual(await scrubberRow.locator('td:is(:nth-child(3),:nth-child(4)) [data-ui-cell-content]').allTextContents(),[scrubber.cause,scrubber.plan]);
 const reductions=await cost.locator('.qc-cost-table tbody td:nth-child(7)').allInnerTexts();
 for(const value of reductions)assert.match(value,/^\d+\.\d%$/);
 const trendTrigger=scrubberRow.locator('.qc-return-trigger');
 const projectToast=page.locator('#toast').filter({hasText:'跳转现有项目详情页'});
 await trendTrigger.hover();
 const preview=cost.getByRole('dialog',{name:'近60天退货率'});
 await preview.waitFor();
 await trendTrigger.click();
 assert(await projectToast.isHidden(),'点击退货率趋势图只查看趋势');
 const plot=preview.locator('.qc-return-plot'),valueTip=plot.getByRole('tooltip');
 const popupBox=await preview.boundingBox();
 assert(popupBox.width>480,'桌面退货率浮窗比原来的 480px 更宽');
 const [titleBox,dateBox,monthBox]=await Promise.all([
  preview.getByText('滚刷洗地机 · 退货率',{exact:true}).boundingBox(),
  preview.getByText('26/09/28 — 26/11/26',{exact:true}).boundingBox(),
  preview.getByRole('button',{name:'月',exact:true}).boundingBox()
 ]);
 const headerGap=dateBox.x-titleBox.x-titleBox.width;
 assert(headerGap>=0&&headerGap<=24,'日期范围应紧随产品标题');
 assert(Math.max(titleBox.y,dateBox.y,monthBox.y)<Math.min(titleBox.y+titleBox.height,dateBox.y+dateBox.height,monthBox.y+monthBox.height),'桌面标题、日期与日/月切换同排');
 assert(monthBox.x>dateBox.x+dateBox.width&&popupBox.x+popupBox.width-monthBox.x-monthBox.width<=32,'日/月切换应靠浮窗右侧');
 async function verifyReturnTip(index,datePattern,returns,sales){
  const point=await plot.locator('circle').nth(index).boundingBox(),area=await plot.boundingBox();
  // 在绘图区域按横坐标取值，鼠标不必命中折线上的小圆点。
  const offset=index===0?1:-1;
  await page.mouse.move(point.x+point.width/2+offset,area.y+area.height*.7);
  await valueTip.waitFor();
  const text=await valueTip.innerText(),percent=text.match(/([\d.]+)\s*%/);
  assert.match(text,datePattern);
  assert.equal(await valueTip.locator('.metric-help,button').count(),0,'日、月视图的数据点提示均不应被自动插入口径问号');
  assert(percent&&Math.abs(Number(percent[1])-100*returns/sales)<.051,'悬浮值匹配对应期间退货件数与销量的比率');
  const box=await valueTip.boundingBox(),windowBox=await preview.boundingBox();
  assert(box.x>=windowBox.x&&box.x+box.width<=windowBox.x+windowBox.width+1,'首末数据点提示完整位于浮窗内');
 }
 assert.equal(await preview.locator('circle').count(),60);
 await verifyReturnTip(0,/0?9[-/.月]28/,24,162);
 const tipFields=await valueTip.evaluateHandle(tip=>[tip.querySelector('time').firstChild,tip.querySelector('b').firstChild]);
 await verifyReturnTip(59,/11[-/.月]26/,22,215);
 assert(await valueTip.evaluate((tip,[date,rate])=>tip.querySelector('time').firstChild===date&&tip.querySelector('b').firstChild===rate,tipFields),'连续悬浮时复用日期和退货率文本节点');
 await tipFields.dispose();
 await preview.getByRole('button',{name:'日',exact:true}).hover();
 await valueTip.waitFor({state:'hidden'});
 assert.equal(await plot.getAttribute('aria-describedby'),null);
 await plot.focus();
 await plot.press('ArrowLeft');
 assert.match(await valueTip.innerText(),/11[-/.月]25/);
 await plot.press('ArrowRight');
 assert.match(await valueTip.innerText(),/11[-/.月]26/);
 await preview.getByRole('button',{name:'月',exact:true}).click();
 assert(await projectToast.isHidden(),'切换趋势周期不触发项目详情提示');
 assert(await valueTip.isHidden(),'切换时间维度后清理上一期的提示');
 assert.equal(await preview.locator('circle').count(),3);
 await verifyReturnTip(1,/26[-/.年]10/,1149,7098);
 await preview.getByRole('button',{name:'日',exact:true}).click();
 assert(await valueTip.isHidden());
 assert.equal(await preview.locator('circle').count(),60);
 await page.keyboard.press('Escape');
 const ledgerUrl=page.url();
 await scrubberRow.getByText('滚刷洗地机',{exact:true}).click();
 assert.equal(page.url(),ledgerUrl);
 assert(await page.locator('#overlay').isHidden(),'点击产品名称留在整改项目明细表');
 await periodValue.selectOption('3');
 await verifyTrend('2026-09');
 await period.getByRole('button',{name:'年',exact:true}).click();
 assert.equal(await periodValue.count(),0);
 await verifyTrend('2026-11');
 await year.click();
 await period.locator('[data-ui-year-value="2025"]').click();
 await verifyTrend('2025-12');
 await page.clock.setFixedTime(new Date('2026-12-02T04:00:00Z'));
 await year.click();
 await period.locator('[data-ui-year-value="2026"]').click();
 await categoryTabs.getByRole('button',{name:'全部',exact:true}).click();
 await cost.locator('[data-qc-cost-clear]').click();
 for(const type of ['老品整改','新品整改']){
  await typeTabs.getByRole('tab',{name:type,exact:true}).click();
  assert.equal(await cost.locator('.qc-cost-list-heading h3').innerText(),'整改项目明细');
  assert.equal(await typeTabs.locator('[aria-selected="true"]>span').innerText(),'19','没有启动日期的计划项目不进入台账');
 }
 await period.getByRole('button',{name:'季',exact:true}).click();
 await periodValue.selectOption('4');
 const notes=cost.locator('.qc-cost-table tbody td:is(:nth-child(3),:nth-child(4))');
 await notes.getByRole('button').first().waitFor();
 const layouts=await notes.evaluateAll(cells=>cells.map(cell=>{
  const content=cell.querySelector('[data-ui-cell-content]'),button=cell.querySelector('button');
  return {width:cell.getBoundingClientRect().width,availableHeight:content.clientHeight,lineHeight:parseFloat(getComputedStyle(content).lineHeight),
   clipped:content.scrollHeight>content.clientHeight+1,hasToggle:button.checkVisibility()};
 }));
 assert(layouts.every(cell=>cell.width>=250),'桌面根因、简述两列均留出足够的阅读宽度');
 assert(layouts.every(cell=>cell.availableHeight<=3*cell.lineHeight+1&&cell.hasToggle===cell.clipped),'两列最多显示三行，仅实际溢出的正文提供展开入口');
 assert(layouts.some(cell=>!cell.clipped),'首屏包含能完整显示的短文案');
 const longIndex=layouts.findIndex(cell=>cell.clipped);
 assert(longIndex>=0,'首屏包含超过三行的测试文案');
 const longCell=notes.nth(longIndex),more=longCell.getByRole('button'),content=longCell.locator('[data-ui-cell-content]');
 assert.equal(await more.innerText(),'更多');
 await more.click();
 assert.equal(await more.getAttribute('aria-expanded'),'true');
 assert.match(await more.innerText(),/收起/);
 assert.equal(await notes.locator('button[aria-expanded="true"]').count(),1,'展开只作用于所点的单元格');
 assert(await content.evaluate(node=>node.scrollHeight<=node.clientHeight+1&&node.clientHeight>3*parseFloat(getComputedStyle(node).lineHeight)),'展开后能阅读全部正文');
 await more.click();
 assert.equal(await more.getAttribute('aria-expanded'),'false');
 await longCell.locator('.is-transitioning').waitFor({state:'hidden'});
 assert.equal(await more.innerText(),'更多');
 assert.equal(await content.evaluate(node=>node.clientHeight),layouts[longIndex].availableHeight,'收起后回到原有行数');
 await page.setViewportSize({width:390,height:900});
 assert(await home.evaluate(node=>node.getBoundingClientRect().right<=391));
 assert(await fullscreen.evaluate(button=>button.getBoundingClientRect().right<=391));
 assert(await cost.locator('.qc-cost-charts').evaluate(node=>node.getBoundingClientRect().right<=391));
 assert(await cost.locator('.qc-cost-filters').evaluate(node=>{
  const [types,categories]=Array.from(node.children,group=>group.getBoundingClientRect());
  return Math.abs(types.top-categories.top)<2&&node.scrollWidth>node.clientWidth;
 }));
 assert(await year.evaluate(node=>node.getBoundingClientRect().right<=391));
 await cost.locator('.qc-return-trigger').first().hover();
 await preview.waitFor();
 assert(await preview.evaluate(popup=>{
  const box=popup.getBoundingClientRect();
  return box.left>=0&&box.right<=document.documentElement.clientWidth+1&&popup.scrollWidth<=popup.clientWidth+1;
 }),'窄屏趋势浮窗在可视区域内，标题栏和图表无横向溢出');
 await page.keyboard.press('Escape');
 await page.setViewportSize({width:1920,height:1080});
}
