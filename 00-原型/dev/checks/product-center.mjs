import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {setProductCenterRole} from './product-center-role-fixture.mjs';
import {verifyPeopleMetricCards} from './product-center-people-metrics.mjs';
function verifyInitiationWarningDates(){
 const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
 const context=createContext({
  riskValidDate:validDate,ppDate:value=>validDate(value)?value:null,
  filterCatalog:{normalizeChain:value=>value}
 });
 runInContext(readFileSync(new URL('../../src/modules/project-panorama/00-sales-channels.js',import.meta.url),'utf8'),context);
 runInContext(readFileSync(new URL('../../src/modules/product-center/10-risk-model.js',import.meta.url),'utf8'),context);
 const cloud={id:'cloud',name:'同名产品',category:'环境',targetDate:'2026-11-30',closedAt:''};
 const rows=(date,records=[cloud])=>context.pcRiskInitiationRows(records,date);
 assert.equal(rows('2026-11-24').length,0,'早于预警首日不入榜');
 assert.equal(rows('2026-11-25')[0].daysToTarget,5,'目标立项日期前 5 个自然日开始预警');
 assert.equal(rows('2026-11-28')[0].daysToTarget,2,'剩余天数计入周末');
 assert.equal(rows('2026-11-30')[0].daysToTarget,0,'目标日期仍入榜');
 assert.equal(rows('2026-12-01',[{...cloud,oaNo:'OA-001'}])[0].daysToTarget,-1,'填写单号不解除预警');
 for(const closedAt of ['项目取消',' 项目取消 ','已结束',' 2026-11-27 ','2026/11/27','2026年11月27日','2026-11-27 10:00:00']){
  assert.equal(rows('2026-12-01',[{...cloud,closedAt}]).length,0,'已取消或已闭环的记录不入榜');
 }
 for(const closedAt of ['待确认','2026-11-31','—',null]){
  assert.equal(rows('2026-12-06',[{...cloud,closedAt}])[0].daysToTarget,-6,'未有效闭环继续预警');
 }
 const invalid=[{status:'待立项',approvedAt:'2026-11-16'},{...cloud,targetDate:''},{...cloud,targetDate:'2026-11-31'}];
 assert.equal(rows('2026-12-01',invalid).length,0,'无有效目标立项时间不入榜');
 assert.equal(rows('2026-11-28',[{...cloud,targetDate:'2026-12-03'}])[0].daysToTarget,5,'预警首日为周末也入榜');
 assert.deepEqual(Array.from(rows('2026-11-25',[cloud,{...cloud,id:'late',targetDate:'2026-11-12'},
  {...cloud,id:'today',targetDate:'2026-11-25'},{...cloud,id:'sooner',targetDate:'2026-11-27'}]),row=>row.id),
  ['late','today','sooner','cloud'],'按目标日期排序，同名记录不合并');
}
const common=['#ai .gd-card','#sales .ms-scope-section','#new .nsp-layout','#projects .pp-layout','#matrix .matrixlayout'];
async function ready(page){await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))}
async function styles(page){return page.evaluate(selectors=>Object.fromEntries(selectors.map(selector=>{
 const node=document.querySelector(selector);if(!node)return [selector,null];const style=getComputedStyle(node);
 return [selector,Object.fromEntries(['fontSize','fontWeight','color','backgroundImage','backgroundColor','borderRadius','paddingTop','paddingRight','paddingBottom','paddingLeft','gap','width'].filter(key=>key!=='width'||selector!=='#riskrail .riskcard').map(key=>[key,style[key]]))];
})),common)}
async function riskVisuals(page,card='#riskrail .qr-card'){return page.locator(card).evaluate(root=>{
 const targets={card:['',['border','borderRadius','padding','backgroundImage','backgroundSize','boxShadow']],head:['.rhead',['padding','margin','minHeight','backgroundColor']],title:['.rhead h3',['fontSize','fontWeight','lineHeight','color','letterSpacing']]};
 return Object.fromEntries(Object.entries(targets).map(([key,[selector,fields]])=>{const node=selector?root.querySelector(selector):root;if(!node)return [key,null];const style=getComputedStyle(node);return [key,Object.fromEntries(fields.map(field=>[field,style[field]]))]}));
})}
async function riskRowVisuals(board,wide=false){
 const targets=wide?{
  columns:['.rp-loss-columns',['backgroundColor','borderRadius','color','fontSize','fontWeight']],
  title:['.rp-entry .rp-identity b',['fontSize','fontWeight','lineHeight']]
 }:{
  card:['.rp-entry',['backgroundColor','border','borderRadius','paddingInline']],
  rank:['.rp-entry .rank',['fontSize','fontWeight','height']],
  name:['.rp-entry .rp-identity b',['fontSize','fontWeight','lineHeight']],
  photo:['.rp-entry .risk-thumb',['width','height','borderRadius']],
  label:['.rp-quality-mobile-label',['color','fontSize','fontWeight']],
  action:['.rp-detail-link',['color','fontSize']]
 };
 return board.evaluate((root,targets)=>Object.fromEntries(Object.entries(targets).map(([key,[selector,properties]])=>{
  const style=getComputedStyle(root.querySelector(selector));
  return [key,properties.map(property=>style[property])];
 })),targets);
}
async function facts(page){return page.evaluate(()=>({products:dashboardKeyProductsSnapshot().rows.map(r=>({id:r.spuId,chain:r.chain,sales:r.facts.gsvCents})),newProducts:dashboardNewProductsSnapshot().rows.map(r=>({id:r.spuId,chain:r.chain})),projects:projectPanoramaAudit().scope.map(r=>({id:r.id,chain:r.chain,productDepartment:[r.dept,...(r.departments||[]),...r.ledger.flatMap(r=>Array.isArray(r.department)?r.department:[r.department])].some(d=>['产品部','产品中心'].includes(d))})),inventory:inventoryControlAudit().records.map(r=>({id:r.spuId,chain:r.chain,amount:r.amountCents})),sales:dashboardSalesReviewSnapshot(),life:dashboardLifecycleSnapshot()}))}
export async function productCenter(page){
 // 与人员大盘回归共用样例日期，确保第 42、43 周仍在周报第一页。
 await page.clock.setFixedTime(new Date('2026-12-11T04:00:00Z'));
 verifyInitiationWarningDates();
 const base=page.url(),baseline={},riskBaseline={},rowBaseline={};
 let original,wideRowBaseline;
 for(const width of [1920,1280,390]){
  await page.setViewportSize({width,height:1080});await page.goto(new URL('index.html',base).href);await ready(page);baseline[width]=await styles(page);
  riskBaseline[width]=await riskVisuals(page);
  rowBaseline[width]=await riskRowVisuals(page.locator('#riskrail [data-rp-board="3"]'));
  if(width===1920)wideRowBaseline=await riskRowVisuals(page.locator('#riskrail [data-rp-board="2"]'),true);
  if(width===1920)original=await facts(page);
 }
 for(const width of [1920,1280,390]){
  await page.setViewportSize({width,height:1080});await page.goto(new URL('产品中心.html',base).href);await ready(page);
  assert.deepEqual(await styles(page),baseline[width],width+'宽度下相同模块使用同一样式');
  assert.equal(await page.locator('.head #pc-person, .head .pc-role-control').count(),0,'顶栏不显示人员切换');
  assert.equal(await page.locator('#department-view #dp-role,#department-view #dp-scope-chain').count(),0);
  assert.equal(await page.locator('#department-view>.section').count(),9);
  assert.equal(await page.locator('#department-view #suppliers, .pc-navigation-toolbar a[href="#dp-suppliers"]').count(),0);
  assert.deepEqual(await page.locator('#riskrail>.rp-board-group .rp-group-title-text').allTextContents(),['上品计划预警','立项规划预警','品质风险榜']);
  assert.deepEqual(await page.locator('#rp-group-navigation [data-rp-group-jump]').evaluateAll(nodes=>nodes.map(node=>node.dataset.rpGroupJump)),['pc-launch','pc-initiation','0','6','8','1','2']);
  assert.deepEqual(await riskVisuals(page),riskBaseline[width],'品质榜复用总看板样式');
  const launchGroup=page.locator('.rp-board-group-launch');
  assert(await launchGroup.locator('.rp-group-heading .rp-group-caption').isVisible());
  assert.equal(await launchGroup.locator(':scope > .pc-risk-filters').count(),1);
  assert.equal(await launchGroup.locator('.riskcard .pc-risk-filters').count(),0);
  for(const group of ['launch','initiation']){
   const bar=page.locator(`[data-pc-risk-filter="${group}"]`);
   assert.deepEqual(await bar.locator('[data-pc-risk-scope]').evaluateAll(nodes=>nodes.map(node=>node.dataset.pcRiskScope)),
    group==='initiation'?['projectType','category','brand']:['projectType','category']);
   assert.doesNotMatch(await bar.innerText(),/项目类型|链群/,'标签筛选栏仅显示选项');
  }
  for(const key of ['delayed','unsold','materials']){
   const board=page.locator(`#riskrail [data-rp-board="pc-${key}"]`);
   assert.deepEqual(await riskRowVisuals(board),rowBaseline[width],key+' 使用库存预警榜列表样式');
   const geometry=await board.locator('.rp-entry').first().evaluate(card=>{
    const action=card.querySelector('.rp-detail-link').getBoundingClientRect(),header=card.querySelector('header').getBoundingClientRect();
    const value=card.querySelector('.rp-metric-text').getBoundingClientRect(),label=card.querySelector('.rp-quality-mobile-label').getBoundingClientRect();
    return {actionGap:Math.abs(header.right-action.right),fieldOffset:Math.abs(label.left-value.left),labelAbove:label.bottom<=value.top+1};
   });
   assert(geometry.actionGap<=1&&geometry.fieldOffset<=1&&geometry.labelAbove,key+' 的行内操作靠右，指标标签和数值对齐');
  }
  const launch=await launchGroup.locator('.riskcard').evaluateAll(boards=>boards.map(board=>{
   const {top,x,width}=board.getBoundingClientRect(),preview=board.querySelector('.rp-items');
   const cardTops=[...preview.querySelectorAll('.rp-entry')].map(row=>row.getBoundingClientRect().top);
   const labelTop=preview.querySelector('.rp-quality-mobile-label').getBoundingClientRect().top;
   const overflows=preview.scrollWidth>preview.clientWidth+1||preview.scrollHeight>preview.clientHeight+1;
   return {top,x,width,cardTops,labelTop,overflows};
  }));
  if(width>1100)assert(launch.every((board,index)=>board.top===launch[0].top&&board.labelTop===launch[0].labelTop&&Math.abs(board.width-launch[0].width)<1&&(!index||board.x>launch[index-1].x)),'桌面三个榜等宽同排，首条指标对齐');
  assert(launch.every(board=>!board.overflows&&board.cardTops.every((top,index)=>!index||top>board.cardTops[index-1])),'Top 6 单列展开且无内部滚动');
  if(width===1920){
   const key='initiation';
   const board=page.locator(`#riskrail [data-rp-board="pc-${key}"]`);
   assert.deepEqual(await riskRowVisuals(board,true),wideRowBaseline,key+' 使用亏损榜表格样式');
  }
  const riskFields=page.locator('#riskrail .pc-risk-card .rp-entry .rp-metric-text');
  assert(await riskFields.count()>0);
  const fonts=await riskFields.evaluateAll(nodes=>[...new Set(nodes.map(node=>{
   const {fontSize,fontWeight,fontFamily}=getComputedStyle(node);
   return fontSize+'/'+fontWeight+'/'+(fontFamily===getComputedStyle(document.body).fontFamily);
  }))]);
  assert.deepEqual(fonts,['14px/400/true'],'风险榜普通字段使用表格正文字体');
  assert.deepEqual(await page.locator('#ai [data-gd-department]:visible').evaluateAll(nodes=>nodes.map(n=>[n.dataset.gdDepartment,n.getAttribute('aria-pressed')])),[['产品中心','true']]);
  assert.equal(await page.locator('#projects [data-pp-filter="department"]').count(),1);
  assert.equal(await page.locator('#projects .pp-events .pp-card-head button[data-pp-event-department]').count(),5);
  assert.ok(await page.locator('.pp-blocker-departments .pp-dept-options').isVisible());
  assert.ok(await page.locator('.pp-departments .pp-dept-options').isVisible());
  const analysisTabs=page.locator('#pp-ai').getByRole('tablist',{name:'风险分析部门'});
  assert.deepEqual(await analysisTabs.getByRole('tab').allTextContents(),['产品中心']);
  assert(await analysisTabs.getByRole('tab',{name:'产品中心',selected:true}).isVisible(),'单部门页签也应显示为选中');
  assert.equal(await page.locator('#department-view [id]').evaluateAll(nodes=>{const ids=nodes.map(n=>n.id);return ids.length-new Set(ids).size}),0);
  assert.ok(await page.locator('.pc-navigation-toolbar .brc-entry').isVisible(),'复用配置入口');
  assert.ok(await page.locator('[data-pc-action="dashboard-fullscreen"]').isVisible(),'复用全屏入口');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'页面无横向溢出');
 }
 await page.setViewportSize({width:1920,height:1080});
 assert.deepEqual((await facts(page)).products,original.products);assert.deepEqual((await facts(page)).inventory,[],'产品中心总监未勾选库存管控');
 assert.deepEqual((await facts(page)).projects,original.projects,'总监项目范围与总看板一致');
 const riskNavigation=page.getByRole('navigation',{name:'风险榜快速定位'});
 await riskNavigation.getByRole('button',{name:'立项规划预警',exact:true}).click();
 assert.equal(await riskNavigation.locator('[aria-current="location"]').getAttribute('data-rp-group-jump'),'pc-initiation');
 await riskNavigation.getByRole('button',{name:'上品计划预警',exact:true}).click();
 await page.waitForFunction(()=>{
  const title=document.querySelector('#riskrail>.rp-board-group-launch .rp-group-title');
  const header=document.querySelector('#risk>.sectionhead');
  const gap=title.getBoundingClientRect().top-header.getBoundingClientRect().bottom;
  return gap>=0&&gap<=32;
 });
 assert.equal(await riskNavigation.locator('[aria-current="location"]').getAttribute('data-rp-group-jump'),'pc-launch');
 const business=await page.evaluate(()=>productCenterRiskAudit());
 assert(business.delayed.rows.length>6,'延期榜能演示首页 Top 6 和完整榜单的差异');
 assert.ok(business.delayed.rows.every(row=>row.delay>=90));
 assert.ok(business.delayed.rows.every((row,index,rows)=>!index||row.delay<=rows[index-1].delay));
 assert.ok(business.materials.rows.every(row=>row.daysUntil>=0&&row.daysUntil<=30));
 assert.ok(business.initiation.rows.length>0);
 assert.ok(business.initiation.rows.every(row=>row.targetDate&&row.daysToTarget<=5));
 for(const [key,data] of Object.entries(business))assert.equal(await page.locator(`#riskrail [data-rp-board="pc-${key}"] .rp-entry`).count(),Math.min(6,data.rows.length));
 const delayBoard=page.locator('[data-rp-board="pc-delayed"]');
 const delayedRows=delayBoard.locator('.rp-entry');
 const dateText=date=>date.slice(2).replaceAll('-','/');
 const today=await page.evaluate(()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date()));
 const initiationCutoff=page.locator('#rp-group-initiation .rp-group-caption');
 assert(await initiationCutoff.isVisible());
 assert.equal(await initiationCutoff.innerText(),'截至 '+dateText(business.initiation.asOf));
 const initiationHelp=page.locator('#rp-group-initiation > .card-metric-help');
 assert.equal(await initiationHelp.evaluate(node=>node.previousElementSibling.textContent),'立项规划预警');
 assert.equal(await initiationHelp.evaluate(node=>node.nextElementSibling.classList.contains('rp-group-caption')),true);
 await initiationHelp.hover();
 const initiationTooltip=page.locator('#metric-tooltip.metric-tooltip-card');
 assert.deepEqual(await initiationTooltip.locator('.metric-rule-section h4').allTextContents(),['入榜条件','出榜条件','排序规则']);
 assert.match(await initiationTooltip.innerText(),/目标立项日期前 5 个自然日/);
 assert.match(await initiationTooltip.innerText(),/「立项闭环日期」不为「项目取消」[\s\S]*「立项闭环日期」填入「已结束」或有效日期/);
 assert.doesNotMatch(await initiationTooltip.innerText(),/提需池|OA|审批/);
 await page.keyboard.press('Escape');
 const launchCutoff=page.locator('#rp-group-launch .rp-group-caption');
 assert.equal(await launchCutoff.innerText(),'截至 '+dateText(today));
 for(const key of ['delayed','unsold','materials']){
  assert.equal(business[key].asOf,today);
  assert.equal(await page.locator(`[data-rp-board="pc-${key}"] .rhead .period-range`).count(),0);
 }
 const sample=business.delayed.rows[0];
 assert(sample,'原型提供延期样例');
 const channels=['兴趣电商','天猫','京东','拼多多','TK','亚马逊&其他跨境','线下渠道'];
 assert.deepEqual(sample.prices,[169,199]);
 assert.deepEqual(business.unsold.rows.find(row=>row.projectId==='DEMO-PROJECT-025').prices,[229]);
 const verifyChannelMarks=async(entries,rows,key)=>{
  const snapshots=await entries.evaluateAll(nodes=>nodes.map(node=>{
   const title=node.querySelector('.rp-identity-title');
   const name=title.querySelector('b');
   const marks=Array.from(title.querySelectorAll('.project-channel-logo'));
   let drawerFits=true;
   if(marks.length&&title.closest('.pc-risk-list')){
    const range=document.createRange();
    range.selectNodeContents(name);
    const right=title.getBoundingClientRect().right;
    const logos=marks.map(mark=>mark.getBoundingClientRect());
    drawerFits=logos.every(logo=>logo.right<=right+1)&&Array.from(range.getClientRects()).every(line=>
     line.right<=right+1&&logos.every(logo=>line.right<=logo.left+1||line.left>=logo.right-1||line.bottom<=logo.top+1||line.top>=logo.bottom-1));
   }
   return {names:marks.map(mark=>mark.getAttribute('aria-label')),
    sizes:marks.map(mark=>{
     const {width,height}=mark.getBoundingClientRect();
     const font=mark.matches('.project-channel-wordmark')?getComputedStyle(mark).fontSize:null;
     return [width,height,font];
    }),
    afterName:!marks.length||name.nextElementSibling===marks[0].parentElement,drawerFits};
  }));
  assert.deepEqual(snapshots,rows.map(row=>{
   const names=(row[key]||'').split('、').filter(Boolean);
   const sizes=names.map(name=>name==='TK'?[16,16,'9px']:
    ['兴趣电商','线下渠道'].includes(name)?[28,16,'10px']:[16,16,null]);
   return {names,sizes,afterName:true,drawerFits:true};
  }));
 };
 for(const [key,field] of [['delayed','channel'],['unsold','salesChannel'],['materials','channel']]){
  const rows=business[key].rows;
  const entries=page.locator(`[data-rp-board="pc-${key}"] .rp-entry`);
  assert(rows.every(row=>!row[field]||row[field].split('、').every(channel=>channels.includes(channel))));
  assert.equal(await entries.locator('[aria-label="销售渠道"], [aria-label="当前任务"]').count(),0);
  await verifyChannelMarks(entries,rows.slice(0,6),field);
  assert.deepEqual(await entries.locator('[aria-label="售价"] .rp-metric-text').allTextContents(),rows.slice(0,6).map(row=>row.prices.join('/')||'—'));
 }
 assert.deepEqual(await delayedRows.first().locator('.rp-quality-mobile-label').allTextContents(),['延期天数','延期上线日期','计划上线日期','售价']);
 assert.equal(await delayedRows.first().locator('.rp-identity-title .project-channel-logos + [data-project-type]').textContent(),sample.type);
 assert.equal(await delayedRows.first().locator('.rp-identity-subtitle').textContent(),[sample.category,sample.manager].join(' | '));
 assert.equal(await delayedRows.first().locator('[aria-label="延期上线日期"] .rp-metric-text').textContent(),dateText(sample.revised));
 assert.equal(await delayedRows.first().locator('[aria-label="计划上线日期"] .rp-metric-text').textContent(),dateText(sample.planned));
 const tooltip=page.locator('#metric-tooltip');
 assert.equal(await delayedRows.first().locator('.pp-delay-days').textContent(),sample.delay+'天');
 const filter=(key,value,group='launch')=>page.locator(`[data-pc-risk-filter="${group}"] [data-pc-risk-scope="${key}"] [data-pc-risk-option="${value}"]`);
 const type=filter('projectType',sample.projectType),chain=filter('category',sample.category);
 await type.click();await chain.click();
 assert.equal(await type.getAttribute('aria-pressed'),'true');
 assert.equal(await chain.getAttribute('aria-pressed'),'true');
 const launchRows=['delayed','unsold','materials'].flatMap(key=>business[key].rows);
 assert.equal(Number(await type.locator('.rp-season-count').innerText()),launchRows.filter(row=>row.projectType===sample.projectType&&row.category===sample.category).length);
 const matched=business.delayed.rows.filter(row=>row.projectType===sample.projectType&&row.category===sample.category);
 assert.deepEqual(await delayedRows.locator('.rp-identity b').allTextContents(),matched.slice(0,6).map(row=>row.name));
 const more=delayBoard.locator('[data-pc-risk-all="delayed"]');
 assert.match(await more.innerText(),new RegExp('查看全部 '+matched.length));
 await more.click();
 assert.deepEqual(await page.locator('#dialogbody .rp-list-table tbody .rp-identity b').allTextContents(),matched.slice(0,20).map(row=>row.name));
 const scheduleHeadings=['产品名称','延期上线日期','计划上线日期','延期天数','售价','产品经理','当前任务','操作'];
 assert.deepEqual(await page.locator('#dialogbody .rp-list-table th').allTextContents(),scheduleHeadings);
 assert.deepEqual((await page.locator('#dialogbody .rp-list-table tbody tr').first().locator('td').allTextContents()).slice(1,5),
  [dateText(sample.revised),dateText(sample.planned),sample.delay+'天',sample.prices.join('/')||'—']);
 await verifyChannelMarks(page.locator('#dialogbody .rp-list-table tbody tr'),matched.slice(0,20),'channel');
 assert.equal(await page.locator('#dialogbody .pp-delay-days').first().textContent(),sample.delay+'天');
 const drawerBlocker=page.locator('#dialogbody .pc-risk-blockers').first();
 assert(await drawerBlocker.evaluate(node=>node.scrollWidth<=node.clientWidth),'抽屉内短任务完整显示');
 await drawerBlocker.focus();
 assert(await tooltip.isHidden(),'抽屉内完整显示的任务无悬浮提示');
 const rankingTabs=page.locator('#drawer-tabs [data-drawer-tab]');
 const rankingKeys=['ranking-pc-delayed','ranking-pc-unsold','ranking-pc-materials','ranking-pc-initiation','ranking-0','ranking-6','ranking-8','ranking-1','ranking-2'];
 const activeRanking=page.locator('#drawer-tabs [aria-selected="true"]');
 const rankingTab=key=>rankingTabs.and(page.locator(`[data-drawer-tab="ranking-${key}"]`));
 assert.deepEqual(await rankingTabs.evaluateAll(nodes=>nodes.map(node=>node.dataset.drawerTab)),rankingKeys);
 assert.equal(await activeRanking.getAttribute('data-drawer-tab'),'ranking-pc-delayed');
 assert.equal(await page.locator('#dialogtitle').innerText(),'产品中心风险预警 · 完整榜单');
 assert.equal(await page.locator('#dialogbody > .note').count(),0);
 const search=page.locator('#dialogbody').getByRole('searchbox',{name:'搜索产品'});
 const verifyDrawerFilters=async(key,labels)=>{
  const toolbar=page.locator('#dialogbody .rp-list-tools');
  assert(await search.isVisible());
  assert.match(await search.getAttribute('placeholder'),/产品经理$/);
  assert.deepEqual(await toolbar.locator('summary').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label'))),labels.map(label=>label+'多选'));
  for(const label of labels)assert(await toolbar.locator(`summary[aria-label="${label}多选"]`).isVisible());
  const channel=key==='unsold'?'salesChannel':'channel';
  const options=toolbar.locator(`select[data-rp-filter="${channel}"] option`);
  assert.deepEqual(await options.evaluateAll(nodes=>nodes.map(node=>node.value)),['all',...channels]);
  assert(await toolbar.locator('summary').evaluateAll(nodes=>nodes.every(node=>node.getBoundingClientRect().width>=175)),'桌面筛选框已加宽');
  const group=key==='initiation'?'initiation':'launch';
  for(const field of key==='initiation'?['projectType','category','brand']:['projectType','category']){
   const preview=page.locator(`[data-pc-risk-filter="${group}"] [data-pc-risk-scope="${field}"] [data-pc-risk-option]`);
   const options=toolbar.locator(`select[data-rp-filter="${field}"] option`);
   assert.deepEqual(await options.evaluateAll(nodes=>nodes.map(node=>node.value)),await preview.evaluateAll(nodes=>nodes.map(node=>node.dataset.pcRiskOption)));
  }
 };
 const verifyManagerSearch=async rows=>{
  const manager=rows.find(row=>row.manager&&row.manager!=='—').manager;
  await search.fill(manager);
  const names=await page.locator('#dialogbody .pc-risk-list tbody .rp-identity b').allTextContents();
  assert.deepEqual(names,rows.filter(row=>row.manager?.includes(manager)).slice(0,20).map(row=>row.name));
  await search.fill('');
 };
 await verifyDrawerFilters('delayed',['项目类型','链群','销售渠道']);
 await verifyManagerSearch(matched);
 const firstRankingTab=await rankingTab('pc-delayed').elementHandle();
 await search.fill(sample.name);
 await rankingTab(0).click();
 assert.equal(await activeRanking.getAttribute('data-drawer-tab'),'ranking-0');
 assert(await page.locator('#qr-list-table').isVisible());
 assert(await firstRankingTab.evaluate(node=>node.isConnected),'切换榜单保留标签节点');
 await rankingTab(0).press('ArrowLeft');
 await rankingTab('pc-initiation').press('ArrowLeft');
 assert.equal(await activeRanking.getAttribute('data-drawer-tab'),'ranking-pc-materials');
 assert(await rankingTab('pc-materials').evaluate(node=>node===document.activeElement),'键盘切换后焦点跟随当前标签');
 assert.equal(await search.inputValue(),'');
 assert.deepEqual(await page.locator('#dialogbody .rp-list-table tbody .rp-identity b').allTextContents(),
  business.materials.rows.filter(row=>row.projectType===sample.projectType&&row.category===sample.category).slice(0,20).map(row=>row.name));
 await rankingTab('pc-delayed').click();
 assert.equal(await search.inputValue(),sample.name,'返回榜单保留搜索');
 assert.equal(await page.locator('#dialog').getAttribute('data-drawer-depth'),'0');
 await page.getByRole('button',{name:'重置筛选',exact:true}).click();
 assert.equal(await search.inputValue(),'');
 const longTask=business.delayed.rows.find(row=>row.blockers.includes('2D外观设计'));
 await search.fill(longTask.blockers.split('、').at(-1));
 const taskRow=page.locator('#dialogbody .pc-risk-list tbody tr').filter({hasText:longTask.name});
 assert.equal(await taskRow.getByRole('button',{name:'查看详情',exact:true}).count(),1);
 assert(await taskRow.locator('.pc-risk-blockers').evaluate(node=>node.scrollWidth<=node.clientWidth),'当前任务使用实际列宽');
 await page.locator('#close').click();
 assert.equal(await type.getAttribute('aria-pressed'),'true','抽屉重置不修改首页筛选');
 await filter('category','all').click();await filter('projectType','all').click();
 for(const key of ['unsold','materials']){
  const board=page.locator(`[data-rp-board="pc-${key}"]`),rows=business[key].rows,first=rows[0];
  const cards=board.locator('.rp-entry');
  const groupType=first.type??{'自研开发':'自研','自选开发':'自选','产品迭代':'迭代'}[first.projectType];
  assert.equal(await cards.first().locator('.rp-identity-title .project-channel-logos + [data-project-type]').textContent(),groupType);
  assert.equal(await cards.first().locator('.rp-identity-subtitle').textContent(),[first.category,first.manager].join(' | '));
  assert.equal(await cards.locator('[aria-label="产品经理"]').count(),0);
  assert((await cards.locator(':not([aria-label="项目上线日期"],[aria-label="延期上线日期"],[aria-label="售价"]) > .rp-metric-text').allTextContents()).every(text=>text&&!/^(?:—|-+)$/.test(text)));
  if(key==='unsold'){
   const stockLabels=await cards.first().locator('.rp-quality-mobile-label').allTextContents();
   assert.deepEqual(stockLabels.slice(0,2),['已提货','我司可售库存']);
   assert.equal(first.firstDeliveryDate,'2026-11-02');
   assert.equal(first.pickupDays,(Date.parse(today)-Date.parse('2026-11-02'))/86400000);
   assert.deepEqual(await cards.locator('[aria-label="已提货"] .pc-risk-pickup-days').allTextContents(),rows.slice(0,6).map(row=>row.pickupDays+'天'));
   await board.locator('h3 .card-metric-help').hover();
   assert.match(await page.locator('#metric-tooltip').innerText(),/库存相同时，按项目上线日期从早到晚，未填写日期的排在最后/);
   assert.equal(await cards.locator('.pc-risk-values small').count(),0,'无附注字段没有空白行');
   const dates=cards.locator('[aria-label="项目上线日期"] .rp-metric-text');
   assert.deepEqual(await dates.allTextContents(),rows.slice(0,6).map(row=>row.actualProductionDate?.slice(2).replaceAll('-','/')??'—'));
   const help=cards.first().getByRole('button',{name:'查看项目上线日期指标口径'});
   await help.hover();
   assert.match(await page.locator('#metric-tooltip').innerText(),/取自 SPU 关联项目的实际量产日期/);
   await page.mouse.move(0,0);
  }else{
   assert.equal(await board.locator('h3').innerText(),'上市资料预警');
   await board.locator('h3 .card-metric-help').hover();
   assert.match(await tooltip.innerText(),/距离预计上市还有 0～30 天/);
   await page.keyboard.press('Escape');
   const dates=cards.locator('[aria-label="延期上线日期"] .rp-metric-text');
   assert.deepEqual(await dates.evaluateAll(nodes=>nodes.map(node=>node.firstChild.textContent.trim())),rows.slice(0,6).map(row=>row.revised?dateText(row.revised):'--'));
  }
  await filter('projectType',first.projectType).click();
  await filter('category',first.category).click();
  const matched=rows.filter(row=>row.projectType===first.projectType&&row.category===first.category);
  for(const linked of ['delayed','unsold','materials']){
   const linkedBoard=page.locator(`[data-rp-board="pc-${linked}"]`);
   const expected=business[linked].rows.filter(row=>row.projectType===first.projectType&&row.category===first.category);
   assert.deepEqual(await linkedBoard.locator('.rp-entry .rp-identity b').allTextContents(),expected.slice(0,6).map(row=>row.name));
   assert.equal(await linkedBoard.locator('[data-pc-risk-all]').textContent(),'查看全部 '+expected.length);
  }
  await board.locator('[data-pc-risk-all]').click();
  assert.deepEqual(await page.locator('#dialogbody .rp-list-table tbody .rp-identity b').allTextContents(),matched.slice(0,20).map(row=>row.name));
  await verifyChannelMarks(page.locator('#dialogbody .rp-list-table tbody tr'),matched.slice(0,20),key==='unsold'?'salesChannel':'channel');
  if(key==='materials'){
   await verifyDrawerFilters(key,['项目类型','链群','销售渠道']);
   await verifyManagerSearch(matched);
   assert.deepEqual(await page.locator('#dialogbody .rp-list-table th').allTextContents(),['产品名称','计划上线日期','延期上线日期','延期天数','售价','产品经理','当前任务','操作']);
   assert.equal(await search.getAttribute('placeholder'),'产品名称 / 当前任务 / 产品经理');
   const dates=await page.locator('#dialogbody .rp-list-table tbody tr').evaluateAll(rows=>
    rows.map(row=>Array.from(row.cells).slice(1,4).map(cell=>cell.textContent)));
   assert.deepEqual(dates,matched.slice(0,20).map(row=>[
    dateText(row.planned),row.revised?dateText(row.revised):'—',row.delay>0?row.delay+' 天':'—'
   ]));
   const tasks=page.locator('#dialogbody .rp-list-table tbody td:nth-last-child(2)');
   assert.deepEqual(await tasks.allTextContents(),matched.slice(0,20).map(row=>row.currentTask||'—'));
   const task=matched.find(row=>row.currentTask).currentTask.split('、')[0];
   await search.fill(task);
   assert.deepEqual(await page.locator('#dialogbody .rp-list-table tbody .rp-identity b').allTextContents(),matched.filter(row=>row.currentTask.includes(task)).slice(0,20).map(row=>row.name));
  }
  await page.locator('#close').click();
  await filter('category','all').click();await filter('projectType','all').click();
 }
 await page.locator('[data-pc-risk-all="materials"]').click();
 await verifyChannelMarks(page.locator('#dialogbody .pc-risk-list tbody tr'),business.materials.rows.slice(0,20),'channel');
 await page.locator('#close').click();
 await page.locator('[data-pc-risk-all="unsold"]').click();
 await verifyDrawerFilters('unsold',['项目类型','链群','销售渠道','首批单状态']);
 await verifyManagerSearch(business.unsold.rows);
 const unsoldHeaders=await page.locator('#dialogbody .rp-list-table th').allTextContents();
 assert.deepEqual(unsoldHeaders.slice(1,3),['已提货','我司可售库存']);
 assert.equal(unsoldHeaders[3].trim(),'项目上线日期');
 assert.deepEqual(await page.locator('#dialogbody .pc-risk-pickup-days').allTextContents(),business.unsold.rows.map(row=>row.pickupDays+'天'));
 assert(unsoldHeaders.includes('首批请购单号')&&unsoldHeaders.includes('售价')&&!unsoldHeaders.includes('销售渠道')&&!unsoldHeaders.includes('承接运营'));
 const statusTags=page.locator('#dialogbody .nsp-requisition-status');
 assert.deepEqual(await statusTags.allTextContents(),business.unsold.rows.map(row=>row.firstRequisitionStatus));
 const tagStyle=await statusTags.evaluateAll(nodes=>Object.fromEntries(nodes.map(node=>{
  const {display,borderRadius,backgroundColor}=getComputedStyle(node);
  return [node.dataset.status,[display,borderRadius,backgroundColor]];
 })));
 assert.deepEqual(tagStyle['交付完成'],['inline-flex','999px','rgb(232, 255, 251)']);
 assert.deepEqual(tagStyle['交付中'],['inline-flex','999px','rgb(255, 243, 232)']);
 await page.locator('#dialogbody summary[aria-label="首批单状态多选"]').click();
 await page.locator('#dialogbody .pf-multi[open]').getByRole('checkbox',{name:'交付中',exact:true}).check();
 const partialOrders=business.unsold.rows.filter(row=>row.firstRequisitionStatus==='交付中');
 assert.deepEqual(await page.locator('#dialogbody .rp-list-table tbody .rp-identity b').allTextContents(),partialOrders.map(row=>row.name));
 await search.fill(partialOrders[0].requisitionNo);
 await page.locator('#dialogbody').getByRole('button',{name:'查看请购单',exact:true}).click();
 assert.equal(await page.locator('#toast').textContent(),'跳转请购单详情页');await page.locator('#close').click();
 const initiation=page.locator('[data-rp-board="pc-initiation"]');
 const initiationHeaders=['产品信息','目标立项日期','目标上线日期','运营承接人','产品经理'];
 assert.deepEqual(await initiation.getByRole('columnheader').allTextContents(),initiationHeaders);
 await verifyChannelMarks(initiation.locator('.rp-entry'),business.initiation.rows.slice(0,6),'channel');
 const initiationManagers=business.initiation.rows.map(row=>row.manager);
 assert(new Set(business.initiation.rows.filter(row=>row.category==='厨电').map(row=>row.manager)).size>1);
 assert.deepEqual(await initiation.locator('[aria-label="产品经理"] .rp-metric-text').allTextContents(),initiationManagers.slice(0,6));
 const managerHelp=panel=>panel.getByRole('columnheader',{name:/^产品经理/}).getByRole('button',{name:'产品经理说明'});
 const managerHelpText='产品经理取自立项云文档，如需修改，请在文档中更新。';
 await managerHelp(initiation).hover();
 assert.equal(await page.locator('#metric-tooltip').innerText(),managerHelpText);
 const firstInitiation=initiation.locator('.rp-entry').first();
 assert.equal(await firstInitiation.locator('.pc-risk-initiation-delay').textContent(),`延期 ${-business.initiation.rows[0].daysToTarget}天`);
 assert.equal(await firstInitiation.locator('[aria-label="目标立项日期"] .rp-metric-text').textContent(),'26/11/07');
 assert.equal(await firstInitiation.locator('[aria-label="目标上线日期"] .rp-metric-text').textContent(),'27/02/15');
 assert.equal(await firstInitiation.locator('[aria-label="运营承接人"] .rp-metric-text').textContent(),'周晓');
 assert.equal(await firstInitiation.locator('.rp-identity-title .project-channel-logos + [data-project-type]').textContent(),'自研');
 assert.equal(await firstInitiation.locator('.rp-identity-subtitle').textContent(),'厨电 | 苏泊尔、海尔');
 const verifyCloudLink=async panel=>{
  const link=panel.getByRole('link',{name:'查看立项云文档',exact:true});
  assert.equal(await link.getAttribute('href'),'https://www.kdocs.cn/l/cvEFS5KNGEea');
  assert.equal(await link.getAttribute('target'),'_blank');
  assert.match(await link.getAttribute('rel'),/noopener/);
 };
 await verifyCloudLink(firstInitiation);
 const initiationFilter=(key,value)=>filter(key,value,'initiation');
 const brandFilter=value=>initiationFilter('brand',value);
 const brandOptions=initiation.getByRole('group',{name:'品牌筛选'}).locator('[data-pc-risk-option]');
 const dashboardBrands=await page.evaluate(()=>window.FilterCatalog.dashboardBrands);
 assert.deepEqual(await brandOptions.evaluateAll(nodes=>nodes.map(node=>node.dataset.pcRiskOption)),['all',...dashboardBrands,'其他品牌']);
 await brandFilter('海尔').click();
 assert.deepEqual(await initiation.locator('.rp-entry .rp-identity b').allTextContents(),['双杯破壁机']);
 await brandFilter('苏泊尔').click();
 assert.deepEqual((await initiation.locator('.rp-entry .rp-identity b').allTextContents()).sort(),['双杯破壁机','苏泊尔2.5L玻璃方杯绞肉机','苏泊尔手持吸尘器'].sort());
 await brandFilter('all').click();
 await initiationFilter('projectType','自选开发').click();
 await initiationFilter('category','个护&健康').click();
 assert.equal(await initiation.locator('.rp-entry').count(),0,'立项筛选按两维组合');
 assert.equal(await delayedRows.count(),6,'立项筛选与上品计划筛选独立');
 await initiationFilter('category','厨电').click();
 await initiationFilter('category','个护&健康').click();
 const initiationMatches=['苏泊尔2.5L玻璃方杯绞肉机','美的暖菜板','美的真蒸汽炸烤箱'];
 assert.deepEqual(await initiation.locator('.rp-entry .rp-identity b').allTextContents(),initiationMatches);
 assert.equal(await brandFilter('苏泊尔').locator('.rp-season-count').innerText(),'1');
 await brandFilter('苏泊尔').click();
 const selectedInitiationMatches=[initiationMatches[0]];
 assert.deepEqual(await initiation.locator('.rp-entry .rp-identity b').allTextContents(),selectedInitiationMatches);
 await initiation.locator('[data-pc-risk-all]').click();
 await verifyDrawerFilters('initiation',['项目类型','链群','品牌','销售渠道']);
 assert.equal(await search.getAttribute('placeholder'),'产品名称 / 运营承接人 / 产品经理');
 await search.fill('张妍');
 assert.deepEqual(await page.locator('#dialogbody .pc-risk-list tbody .rp-identity b').allTextContents(),selectedInitiationMatches);
 await search.fill('周晓');
 assert.equal(await page.locator('#dialogbody .pc-risk-list tbody tr').count(),0);
 await search.fill('');
 await verifyManagerSearch(business.initiation.rows.filter(row=>selectedInitiationMatches.includes(row.name)));
 assert.equal(await activeRanking.getAttribute('data-drawer-tab'),'ranking-pc-initiation');
 assert.equal(await page.locator('#dialogbody > .note').count(),0);
 assert.deepEqual(await page.locator('#dialogbody .rp-list-table tbody .rp-identity b').allTextContents(),selectedInitiationMatches);
 assert.deepEqual((await page.locator('#dialogbody .rp-list-table th').allTextContents()).map(label=>label.trim()),[...initiationHeaders,'操作']);
 await verifyChannelMarks(page.locator('#dialogbody .rp-list-table tbody tr'),business.initiation.rows.filter(row=>selectedInitiationMatches.includes(row.name)),'channel');
 await managerHelp(page.locator('#dialogbody .rp-list-table')).hover();
 assert.equal(await page.locator('#metric-tooltip').innerText(),managerHelpText);
 await page.locator('#dialogbody input[type="search"]').hover();
 await page.locator('#metric-tooltip').waitFor({state:'hidden'});
 assert.equal(await page.locator('#dialogbody .pc-risk-initiation-delay').first().textContent(),`延期 ${-business.initiation.rows.find(row=>row.name===initiationMatches[0]).daysToTarget}天`);
 assert.equal(await page.locator('#dialogbody .rp-list-table .rp-identity-subtitle').first().textContent(),'自选 | 厨电 | 苏泊尔');
 await verifyCloudLink(page.locator('#dialogbody .rp-list-table'));
 await page.locator('#close').click();
 await brandFilter('all').click();await initiationFilter('category','all').click();await initiationFilter('projectType','all').click();
 await page.locator('#riskrail [data-risk="0"]').click();
 assert.deepEqual(await rankingTabs.evaluateAll(nodes=>nodes.map(node=>node.dataset.drawerTab)),rankingKeys);
 assert.equal(await activeRanking.getAttribute('data-drawer-tab'),'ranking-0');
 await rankingTab('pc-unsold').click();
 assert.equal(await activeRanking.getAttribute('data-drawer-tab'),'ranking-pc-unsold');
 assert.equal(await page.locator('#dialog').getAttribute('data-drawer-depth'),'0');
 await page.locator('#close').click();
 await page.locator('a[href="#dp-ai"]').click();
 assert.equal(await page.locator('#aigrid [data-gd-part]').count(),4);
 const reports=page.locator('[data-gd-part="execution"]');assert.equal(await reports.locator('h3').textContent(),'部门诊断');
 await reports.click();
 const weeklyTable=page.locator('#ai').getByRole('table',{name:'部门周报下载表'});
 assert.deepEqual(await weeklyTable.getByRole('columnheader').allTextContents(),['统计周','本周结果','最大风险','产品中心']);
 const week43=weeklyTable.locator('tbody tr').filter({hasText:'26年第43周（10/19-10/25）'});
 assert.match(await week43.getByRole('cell').first().textContent(),/完成 12 款立项评审（目标 15 款）/);
 assert.deepEqual(await week43.getByRole('listitem').allTextContents(),[
  '立项评审较周目标少 3 款，可能影响后续项目排期。','A954 有 500 台需返工，首批放行待复验。'
 ]);
 const summaryStyle=await week43.getByRole('cell').first().evaluate(cell=>{
  const style=getComputedStyle(cell);
  return [style.textAlign,style.whiteSpace];
 });
 assert.deepEqual(summaryStyle,['left','normal']);
 const week42=weeklyTable.locator('tbody tr').filter({hasText:'26年第42周（10/12-10/18）'});
 assert.deepEqual(await week42.getByRole('cell').allTextContents().then(cells=>cells.slice(0,2)),['—','—']);
 assert(await week42.getByRole('button',{name:/周报操作/}).isVisible());
 assert.equal(await reports.locator('.gd-card-number').textContent(),'1','未生成的周不计入已生成周报数');
 const weeklyPager=page.locator('#gd-weekly-pager');
 const weeklySize=weeklyPager.getByRole('combobox',{name:'每页条数'});
 assert.equal(await weeklySize.inputValue(),'10');
 assert.deepEqual(await weeklySize.locator('option').allTextContents(),['10条/页','20条/页','50条/页']);
 await weeklyPager.getByRole('button',{name:'下一页'}).click();
 assert.equal(await weeklyTable.getByRole('button',{name:/周报操作/}).count(),await weeklyTable.getByRole('rowheader').count());
 await weeklyPager.getByRole('button',{name:'上一页'}).click();
 const weeklyJump=weeklyPager.getByRole('spinbutton',{name:'跳转页码'});
 await weeklyJump.fill('2');await weeklyJump.press('Enter');
 assert.equal(await weeklyPager.locator('[aria-current="page"]').textContent(),'2');
 await weeklySize.selectOption('20');
 assert.equal(await weeklyPager.locator('[aria-current="page"]').textContent(),'1');
 const weeklyTotal=Number(await weeklyPager.getByRole('navigation').getAttribute('data-list-total'));
 assert.equal(await weeklyTable.getByRole('rowheader').count(),Math.min(20,weeklyTotal));
 await weeklySize.selectOption('10');
 await page.setViewportSize({width:390,height:900});
 assert(await weeklyTable.locator('..').evaluate(scroll=>{
  const bounds=scroll.getBoundingClientRect();
  return scroll.scrollWidth>scroll.clientWidth&&bounds.x>=0&&bounds.right<=window.innerWidth+1;
 }),'窄屏在周报表内横向滚动');
 await week43.getByRole('button',{name:/周报操作/}).click();
 const [download]=await Promise.all([page.waitForEvent('download'),week43.getByRole('menuitem',{name:'下载周报'}).click()]);
 assert.equal(download.suggestedFilename(),'产品中心第43周周报.pdf');
 await page.setViewportSize({width:1920,height:1080});
 await page.locator('a[href="#dp-management"]').click();
 const people=page.locator('#dp-management');
 assert.equal(await people.getByRole('tab',{name:'员工评级'}).count(),1);
 const edit=people.getByRole('button',{name:'配置人员',exact:true});
 assert.equal(await edit.count(),0);
 await verifyPeopleMetricCards(page);
 assert.equal(await page.locator('#pc-brand-plan').count(),0);
 await page.locator('[data-pc-life-brands]').click();
 assert.equal(await page.locator('[data-pc-life-brands]').innerText(),'收起品牌');
 await page.locator('#lt-chain-tabs [data-lt-chain="0"]').click();
 assert.deepEqual(await page.locator('[data-pc-life-brand-row]').evaluateAll(rows=>[...new Set(rows.map(row=>row.dataset.chain))]),['0'],'品牌计划跟随生命周期已选链群');
 await page.locator('#lt-chain-tabs [data-lt-chain="all"]').click();
 assert.equal(await page.locator('#department-view #cost,#department-view a[href="#dp-cost"]').count(),0);
 await setProductCenterRole(page,'owner');await ready(page);
 const scoped=await facts(page),scope=await page.evaluate(()=>departmentSnapshot().scope);
 assert.equal(scope.chain,'2');
 for(const key of ['products','newProducts','projects','inventory'])assert.deepEqual(scoped[key],original[key].filter(row=>row.chain===2),key+'保持原事实且只显示授权的环境链群');
 assert.equal(scoped.sales.company.sale,original.sales.chains[2].sale);
 assert.equal(scoped.life.summary.actual,original.life.chains[2].actual);
 const audit=await page.evaluate(()=>globalDiagnosisAudit());
 for(const key of ['work','mismatch','tasks','focus'])assert.ok(audit[key].every(row=>(row.categories||[]).includes('环境')),'AI范围：'+key);
 assert.ok(audit.reports.every(row=>['产品中心','产品部'].includes(row.department)));
 assert.equal(await page.locator('#ai [data-gd-category],#ai [data-gd-department]').count(),0);
 assert.equal(await page.locator('#nsp-category-tabs:visible,[data-kpm-scope-filter="category"]:visible').count(),0);
 assert.deepEqual(await page.locator('#pp-category-tabs [data-pp-category-tab]').evaluateAll(tabs=>tabs.map(tab=>tab.dataset.ppCategoryTab)),['环境']);
 assert.equal(await page.locator('#pp-ai').innerText(),'','链主仅获项目进度权限时不展示根因分析');
 assert.equal(await page.locator('#riskrail [data-pc-risk-scope="category"]').count(),0,'产品经理固定链群');
 const ownerRisk=await page.evaluate(()=>productCenterRiskAudit());
 for(const key of ['delayed','unsold','materials'])assert.ok(ownerRisk[key].rows.every(row=>row.category==='环境'));
 assert.deepEqual(await page.locator('[data-pc-life-brand-row]').evaluateAll(rows=>[...new Set(rows.map(row=>row.dataset.chain))]),['2'],'产品经理仅能展开固定链群的品牌');
 const scopedMetrics=people.getByRole('tabpanel',{name:'关键指标大盘',exact:true});
 assert.deepEqual(await scopedMetrics.locator('[data-pc-metric-person] h3').allTextContents(),['张晓阳','姚栋','刘萱','豆振宇']);
 assert.equal(await scopedMetrics.locator('.pc-metric-overview').count(),0);
 assert((await scopedMetrics.locator('.pc-metric-chains>span').allTextContents()).every(label=>label==='环境'));
 assert.equal(await edit.count(),0);
 assert.equal(await page.locator('#department-view #cost,#department-view a[href="#dp-cost"]').count(),0);
 await page.locator('a[href="#dp-sales"]').click();
 assert.deepEqual(await page.locator('#sales [data-ms-section]').evaluateAll(nodes=>nodes.map(n=>n.dataset.msSection)),['2']);
 const navigation=await page.evaluate(()=>({section:document.querySelector('#sales').getBoundingClientRect().top,bar:document.querySelector('.pc-navigation-toolbar').getBoundingClientRect().bottom}));
 assert(navigation.section>=navigation.bar,'模块标题不被固定导航遮挡');
 assert.ok(await page.locator('#sales [data-ms-section="2"] [data-ms-breakdown-view="platform"]').isVisible());
 await page.locator('a[href="#dp-ai"]').click();await page.locator('[data-gd-part="tasks"]').click();assert.equal(await page.locator('[data-gd-part="tasks"]').getAttribute('aria-pressed'),'true');
 await setProductCenterRole(page,'manager');assert.equal((await page.evaluate(()=>departmentSnapshot().scope)).chain,'all');
 await page.reload();await ready(page);assert.equal((await page.evaluate(()=>departmentSnapshot().scope)).chain,'all');
 await page.setViewportSize({width:1280,height:768});
 await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 const launchGroup=page.locator('.rp-board-group-launch');
 assert(await launchGroup.evaluate(group=>{
  const previews=[...group.querySelectorAll('.rp-items')];
  return previews.every(preview=>getComputedStyle(preview).overflow==='visible'&&preview.scrollHeight<=preview.clientHeight+1);
 }),'视口高度不限制榜单展开');
 const preview=launchGroup.getByRole('region',{name:'上市资料预警预览'});
 assert.equal(await preview.locator('.rp-entry').count(),6);
 assert((await preview.locator('.rp-entry').last().boundingBox()).y>768,'Top 6 随页面自然展开');
 console.log('产品中心：风险榜定位、Top 6 与全量、周报、人员指标、品牌计划与窄屏通过');
}
