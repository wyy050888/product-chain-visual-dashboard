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
 assert.deepEqual(await roles.allTextContents(),['部门','PQM 品质链主','PQE 质改工程师','实验室工程师','体系工程师']);
 assert.equal(await roles.first().getAttribute('aria-selected'),'true');
 const director=home.locator('#qc-board-director');
 assert.deepEqual(await matrixHeaderStyles(),referenceHeader);
 assert(await director.locator('#matrix .sectionhead .sub').isHidden());
 assert.deepEqual(await sharedTitleHints([...globalModules,...productModules]),{...globalHints,...productHints},'共用模块沿用对应看板的标题提示');
 assert.deepEqual(await nav.getByRole('link').allTextContents(),['风险预警','AI 总诊断','部门管理','新品专项','项目进度','品质经营','产品规划','产品管理','降本增效']);
 const roleCount=await roles.count();
 for(let i=1;i<roleCount;i++){
  if(i>1)await openBoardMenu();
  const tab=roles.nth(i);
  const key=await tab.getAttribute('data-qc-board'),panel=home.locator('#'+await tab.getAttribute('aria-controls'));
  await tab.click();
  assert(await panel.isVisible());if(i<=2)assert.equal(await panel.locator('section#risk').count(),1);else if(key==='lab')assert(await panel.locator('#qc-lab-samples .qc-cost-summary').isVisible());else if(key==='system')assert(await panel.locator('#qc-system-audit .qc-cost-summary').isVisible());else assert.equal(await panel.textContent(),'');assert(await director.isHidden());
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
 const ratingRole=management.getByRole('combobox',{name:'岗位',exact:true});
 assert.equal(await ratingRole.inputValue(),'all');
 assert.deepEqual(await ratingRole.locator('option').allTextContents(),
  ['全部','PQM 品质链主','PQE 质改工程师','实验室工程师','SQE 供应商质量工程师','体系工程师']);
 await ratingRole.selectOption({label:'PQM 品质链主'});
 const ratedNames=await scoreTable.locator('[data-pc-rating-person]').evaluateAll(rows=>rows.map(row=>row.dataset.pcRatingPerson).sort());
 assert.deepEqual(ratedNames,['王明洋','程相杰','窦辉身','张茗淳','魏涛'].sort());
 assert.match(await scores.innerText(),/5 \/ 5 人/);
 await ratingRole.selectOption('all');
 assert.match(await scores.innerText(),/22 \/ 27 人/);
 await management.getByRole('tab',{name:'关键指标大盘'}).click();
 const metrics=management.getByRole('tabpanel',{name:'关键指标大盘'});
 assert.deepEqual(await metrics.locator('.qc-metric-block-title small').allTextContents(),['不包含老品整改项目']);
 assert.equal((await metrics.locator('.qc-metric-block-title:has(.qc-metric-section-note) h3').innerText()).trim(),'项目管理');
 const grid=metrics.getByRole('tabpanel',{name:'PQM',exact:true}).getByRole('region',{name:'新品开发',exact:true});
 assert.equal(await grid.getByRole('rowheader',{name:'王明洋'}).count(),2);
 assert.deepEqual(await grid.locator('tbody[data-qc-metric-chain]').evaluateAll(groups=>groups.map(group=>{
  const cell=group.querySelector('th.qc-fixed-chain[scope="rowgroup"]');
  return [cell.textContent,cell.rowSpan,[...group.querySelectorAll('.qc-fixed-person')].map(person=>person.textContent)];
 })),[['清洁',2,['魏涛','窦辉身']],['厨电',1,['王明洋']],['个护&健康',1,['王明洋']],['环境',2,['程相杰','张茗淳']]]);
 await page.setViewportSize({width:1440,height:720});
 const sticky=await grid.evaluate(async host=>{
  const measure=()=>Object.fromEntries(['thead .qc-fixed-person','thead .qc-fixed-chain','tbody .qc-fixed-person','tbody .qc-fixed-chain','thead tr:nth-child(2) th'].map(selector=>
   [selector,host.querySelector(selector).getBoundingClientRect().left]));
  const gaps=()=>['thead','tbody[data-qc-metric-chain]'].map(selector=>{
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
 assert(Math.abs(sticky.before['thead tr:nth-child(2) th']-sticky.after['thead tr:nth-child(2) th']-sticky.x)<=1,'其余指标随表格横向滚动');
 const headerScroll=await grid.evaluate(async host=>{
  const head=host.querySelector('thead'),before=head.getBoundingClientRect().top,initial=window.scrollY;
  window.scrollBy({top:before-60,behavior:'instant'});
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  return {distance:window.scrollY-initial,header:before-head.getBoundingClientRect().top};
 });
 assert(headerScroll.distance>0&&Math.abs(headerScroll.header-headerScroll.distance)<2,'表头应随页面纵向滚动');
 await page.setViewportSize({width:1920,height:1080});
 for(const [tab,name,column] of [
  ['PQE','王志振','销售量Top50 老品退货率达标率'],['实验室工程师','刘炜','店铺拍单测试'],
  ['SQE','裴龙飞','红线审核'],['体系工程师','冯一丹','内审稽查']
 ]){
  await management.getByRole('tab',{name:tab,exact:true}).click();
  assert(await metrics.getByRole('rowheader',{name,exact:true}).first().isVisible());
  const visible=metrics.getByRole('tabpanel',{name:tab,exact:true});
  const headers=(await visible.locator('.qc-metric-block-title h3,thead th').allTextContents()).map(text=>text.trim());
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
 await nav.getByRole('link',{name:'品质经营',exact:true}).click();
 assert(await cost.getByRole('heading',{name:'品质经营中心',exact:true}).isVisible());
 assert.equal(await cost.locator('[data-qc-cost-metric]').count(),5);
 const header=cost.locator('.sectionhead');
 const typeTabs=cost.getByRole('tablist',{name:'整改项目类型'});
 const typeCounts=await typeTabs.getByRole('tab').evaluateAll(tabs=>tabs.map(tab=>Number(tab.querySelector('span').textContent)));
 const correctionTypeLabels=['新品普通','新品专项','老品普通','老品专项'];
 assert.deepEqual(await typeTabs.getByRole('tab').evaluateAll(tabs=>tabs.map(tab=>tab.firstChild.textContent)),['全部',...correctionTypeLabels]);
 assert.equal(await typeTabs.getByRole('tab',{name:'全部',exact:true}).getAttribute('aria-selected'),'true');
 assert.deepEqual(typeCounts,[8,2,2,2,2]);
 await typeTabs.getByRole('tab',{name:'新品专项',exact:true}).click();
 const period=header.locator('.qc-cost-time');
 const year=period.getByRole('combobox',{name:/年份/});
 const periodValue=period.getByRole('combobox',{name:/月份|季度/});
 const modes=period.getByRole('button');
 assert.deepEqual(await modes.allTextContents(),['月','季','年']);
 assert.match(await year.innerText(),/2026/);
 assert.equal(await periodValue.inputValue(),'4');
 const charts=cost.locator('.qc-cost-chart');
 const summary=cost.locator('.qc-cost-summary');
 assert.deepEqual(await summary.locator('dt').allInnerTexts(),['整改立项','整改总产出','整改总盈亏']);
 assert.deepEqual(await charts.locator('h3').allTextContents(),['立项与执行','整改闭环与有效']);
 async function verifyTrend(last,length,counts){
  for(const [index,keys] of [['planned','started','active'],['closed','effective']].entries()){
   const chart=charts.nth(index),points=chart.locator('.qc-trend-point');
   assert.equal(await chart.locator('.qc-trend-bars i').count(),length*2);
   assert.deepEqual(await points.first().locator('.qc-trend-bars i').evaluateAll(nodes=>nodes.map(node=>node.dataset.qcTrendSeries)),keys.slice(0,2));
   assert.equal(await chart.locator('path[data-qc-trend-series]').getAttribute('data-qc-trend-series'),index?'rate':'active');
   if(index)for(const point of await points.all()){
    const [closed,effective,rate]=await point.locator('.qc-trend-tip b').allTextContents();
    const n=parseInt(closed),k=parseInt(effective);
    assert.equal(rate,n?(100*k/n).toFixed(1)+'%':'—');
    assert.equal(await point.locator('.qc-trend-marker').count(),n?1:0);
   }
   assert.equal(await chart.locator('.qc-trend-x').last().textContent(),last);
   if(counts){
    const labels=index===0?['计划立项','实际立项','进行中']:['整改闭环','整改有效'];
    const tip=await points.last().getAttribute('aria-label');
    for(const [i,label] of labels.entries()){
     if(label==='计划立项')assert.match(tip,/计划立项 —/,'新老品筛选无独立计划');
     else assert.match(tip,new RegExp(label+'\\s*'+counts[index===0?i:i+3]+'\\s*项'));
    }
   }
  }
 }
 await verifyTrend('26Q4',8,[2,2,0,2,1]);
 const productCells=cost.locator('.qc-cost-table tbody td:first-child');
 const investments=await cost.locator('.qc-cost-table tbody td:nth-child(2)').allInnerTexts();
 assert.deepEqual(investments,[...investments].sort());
 assert(investments.length>0&&investments.every(date=>/^26\/(10|11)\/\d{2}$/.test(date)),'整改投入日期格式正确');
 const sortButtons=cost.locator('[data-qc-cost-sort]');
 assert.equal(await sortButtons.count(),12);
 assert.equal(await cost.locator('[data-qc-cost-sort="actualReduction"]').count(),0);
 const statusFilter=cost.getByRole('tablist',{name:'整改效果'});
 assert.equal(await statusFilter.locator('.pp-scope-label').innerText(),'整改效果');
 const gainMarks=cost.locator('.qc-cost-table tbody .qc-gain-mark');
 const expectedTabs=['全部2','整改有效1','整改无效1'];
 assert.deepEqual(await statusFilter.getByRole('tab').allTextContents(),expectedTabs);
 assert(await statusFilter.evaluate(el=>el.parentElement.matches('.qc-cost-filters')&&el.previousElementSibling.matches('.qc-cost-category-tabs')),'整改效果紧接顶部类目筛选');
 await statusFilter.getByRole('tab',{name:'整改无效'}).click();
 assert.deepEqual(await statusFilter.getByRole('tab').allTextContents(),expectedTabs);
 assert.deepEqual(await gainMarks.allTextContents(),['×']);
 await statusFilter.getByRole('tab',{name:'整改无效',selected:true}).press('Home');
 assert(await statusFilter.getByRole('tab',{name:'全部',exact:true,selected:true}).evaluate(tab=>tab===document.activeElement));
 const productActions=productCells.locator('a,button,[role="link"],[role="button"],[tabindex]');
 assert.equal(await productActions.count(),0,'新品名称以普通文本展示');
 const categoryTabs=cost.getByRole('group',{name:'整改台账类目'});
 assert.equal(await typeTabs.locator('[aria-selected="true"]>span').innerText(),'2');
 assert.equal(await categoryTabs.locator('[data-qc-cost-category="all"]>span').innerText(),'2');
 assert(await cost.evaluate(section=>{
  const [types,time,categories]=['.qc-cost-type-tabs','.qc-cost-time','.qc-cost-category-tabs'].map(selector=>section.querySelector(selector).getBoundingClientRect());
  return types.top>time.bottom&&Math.abs(categories.top-types.top)<2&&categories.left>types.right;
 }));
 await typeTabs.getByRole('tab',{name:'新品专项',selected:true}).press('ArrowRight');
 assert(await typeTabs.getByRole('tab',{name:'老品普通',selected:true}).isVisible());
 await typeTabs.getByRole('tab',{name:'老品普通',selected:true}).press('End');
 assert(await typeTabs.getByRole('tab',{name:'老品专项',selected:true}).isVisible());
 await verifyTrend('26Q4',8,[3,3,1,2,1]);
 await categoryTabs.getByRole('button',{name:'清洁',exact:true}).click();
 assert(await categoryTabs.getByRole('button',{name:'清洁',pressed:true}).isVisible());
 await verifyTrend('26Q4',8,[2,2,0,2,1]);
 const sumMoney=async column=>{
  const values=await cost.locator('.qc-cost-table tbody td:nth-child('+column+')').allInnerTexts();
  return values.reduce((sum,value)=>sum+Math.round(Number.parseFloat(value.replaceAll(',',''))*100),0)/100;
 };
 const totals=await Promise.all([sumMoney(10),sumMoney(12)]);
 assert.deepEqual((await summary.locator('dd').allInnerTexts()).slice(1),
  totals.map(total=>(total/10000).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})+' 万元'));
 const correctionSource=await readFile(new URL('../../src/modules/quality-center/04-correction-model.js',import.meta.url),'utf8');
 const correctionSamples=Array.from(runInNewContext(correctionSource+'\nqcCorrectionSamples'));
 const cleaningTypes=correctionSamples.filter(row=>['o01','o06'].includes(row.id)).map(row=>row.correctionType);
 assert.deepEqual((await cost.locator('.qc-cost-table td:first-child small').allTextContents()).sort(),cleaningTypes.sort());
 await cost.locator('[data-qc-cost-metric="effective"]').click();
 assert(await cost.getByRole('heading',{name:/整改有效明细/}).isVisible());
 assert.deepEqual(await productCells.locator('.qc-cost-product-name').allTextContents(),['康佳家用吸尘器KXCQ57']);
 assert.deepEqual(await gainMarks.allTextContents(),['✓']);
 assert.equal(await productActions.count(),0,'老品名称以普通文本展示');
 assert.equal(await cost.getByRole('columnheader',{name:/^操作/}).count(),1);
 assert.deepEqual(await cost.locator('.qc-cost-table thead th').allTextContents(),['产品名称','整改投入日期','改前已收退','改后已收退','浮动','盈亏线','单量','单品投入','总投入','总产出','单品盈亏','总盈亏','工厂承担比例','品质问题根因','整改方案简述','品质','操作']);
 const scrubberRow=cost.getByRole('row').filter({has:page.getByText('康佳家用吸尘器KXCQ57',{exact:true})});
 const scrubber=correctionSamples.find(row=>row.id==='o01');
 assert.equal(await scrubberRow.locator('td:nth-child(17)').innerText(),'查看');
 assert.equal(await scrubberRow.locator('td:nth-child(5)').innerText(),'-7.50%');
 assert.deepEqual(await scrubberRow.locator('td:is(:nth-child(14),:nth-child(15)) [data-ui-cell-content]').allTextContents(),[scrubber.cause,scrubber.plan]);
 await scrubberRow.getByRole('button',{name:'查看'}).click();
 const productDrawer=page.locator('#dialogbody .up-detail');
 assert.equal(await productDrawer.locator('h2').innerText(),await scrubberRow.locator('.qc-cost-product-name').innerText());
 assert.equal(await productDrawer.locator('[data-up-identity] dd').first().innerText(),scrubber.spuCode);
 assert(await page.getByRole('tab',{name:'品质退货',selected:true}).isVisible());
 assert(await productDrawer.locator('[data-up-panel="quality"]').isVisible());
 // 等产品抽屉首次渲染稳定后再按 Escape。
 await page.waitForTimeout(650);
 await page.keyboard.press('Escape');
 const ledgerUrl=page.url();
 await scrubberRow.getByText('康佳家用吸尘器KXCQ57',{exact:true}).click();
 assert.equal(page.url(),ledgerUrl);
 assert(await page.locator('#overlay').isHidden(),'点击产品名称留在整改收益明细表');
 await period.getByRole('button',{name:'月',exact:true}).click();
 await periodValue.selectOption('11');
 await verifyTrend('26/11',12);
 await period.getByRole('button',{name:'季',exact:true}).click();
 await periodValue.selectOption('3');
 await verifyTrend('26Q3',7);
 await period.getByRole('button',{name:'年',exact:true}).click();
 assert.equal(await periodValue.count(),0);
 await verifyTrend('2026年',2);
 await year.click();
 await period.locator('[data-ui-year-value="2025"]').click();
 await verifyTrend('2025年',1);
 await page.clock.setFixedTime(new Date('2026-12-02T04:00:00Z'));
 await year.click();
 await period.locator('[data-ui-year-value="2026"]').click();
 await categoryTabs.getByRole('button',{name:'全部',exact:true}).click();
 await cost.locator('[data-qc-cost-clear]').click();
 for(const [type,count] of correctionTypeLabels.map((label,index)=>[label,index%2===0?7:5])){
  await typeTabs.getByRole('tab',{name:type,exact:true}).click();
  assert.equal(await cost.locator('.qc-cost-list-heading h3').innerText(),`整改收益明细（${count}个）`);
  assert.equal(Number(await typeTabs.locator('[aria-selected="true"]>span').innerText()),count,'收益台账仅统计已有整改结论的项目');
 }
 await typeTabs.getByRole('tab',{name:'全部',exact:true}).click();
 await period.getByRole('button',{name:'季',exact:true}).click();
 await periodValue.selectOption('4');
 const notes=cost.locator('.qc-cost-table tbody td:is(:nth-child(14),:nth-child(15))');
 // 用长文本检查展开交互，不依赖未出结论的样例项目进入明细。
 await notes.first().locator('[data-ui-cell-content]').evaluate(el=>{el.textContent=el.textContent.repeat(6)});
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
 await cost.locator('[data-qc-product]').first().click();
 assert(await productDrawer.isVisible());
 await page.waitForTimeout(650);
 await page.keyboard.press('Escape');
 await page.setViewportSize({width:1920,height:1080});
}
