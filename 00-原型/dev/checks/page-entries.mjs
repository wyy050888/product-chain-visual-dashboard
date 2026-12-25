import assert from 'node:assert/strict';

const entries=[
 ['index.html','director',0],['产品中心.html','product',1],['项目部.html','project',2],
 ['品质中心.html','quality',3],['研发中心.html','research',4]
];
const productManagementLinks={director:'#matrix',product:'#dp-matrix',quality:'#qc-matrix'};
const departmentManagement={product:'#dp-management',project:'#project-department-management',quality:'#qc-management',research:'#rd-department-management'};
async function ready(page){
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
}
async function verify(page,view,menu){
 assert.equal(await page.locator('html').getAttribute('data-dashboard-view'),view);
 assert.equal(await page.locator('#chain-menu button[aria-current="page"]').innerText(),['总看板','产品中心','项目部','品质中心','研发中心','采购部','供应链中心'][menu]);
 const selector=view==='director'?'#risk':view==='quality'?'#quality-department':'#department-view';
 assert.ok(await page.locator(selector).isVisible(),view+'应直接显示对应工作区');
 if(['product','project','research'].includes(view))assert.equal(await page.locator('#department-view').getAttribute('data-department'),view);
 if(view==='quality')assert.equal(await page.locator(selector+' [data-qc-board-switch]').textContent(),'部门');
 assert.equal(await page.locator('#people-rating').isVisible(),view==='director',view+' 只在总看板展示跨部门月评分');
 if(view!=='director')assert.equal(await page.locator('#people-rating [data-total-rating-rank],#people-rating tbody tr').count(),0);
 const managementLink=departmentManagement[view];
 if(managementLink){
  assert.equal(await page.locator('a[href="'+managementLink+'"]:visible').innerText(),'部门管理',view+'导航使用统一名称');
  const management=page.locator(['quality','research'].includes(view)?'#qc-management':'#dp-management');
  assert.equal(await management.locator('.sectionhead h2').textContent(),'部门管理',view+'区块标题使用统一名称');
 }
 const productManagement=productManagementLinks[view];
 if(productManagement){
  const planning=productManagement.replace('matrix','lifecycle');
  assert.equal(await page.locator('a[href="'+planning+'"]:visible').innerText(),'产品规划');
  assert.equal(await page.locator('#lifecycle .sectionhead h2').evaluate(title=>title.firstChild.textContent.trim()),'产品规划');
  assert.equal(await page.locator('a[href="'+productManagement+'"]:visible').innerText(),'产品管理');
  assert.equal(await page.locator('#matrix .sectionhead h2').evaluate(title=>title.firstChild.textContent.trim()),'产品管理');
 }
}
export async function pageEntries(page){
 const base=page.url();
 for(const [file,view,menu] of entries){
  await page.goto(new URL(file,base).href);await ready(page);await verify(page,view,menu);
  assert.equal(await page.locator('link[rel="stylesheet"]').count(),1,'所有看板复用一份启动样式');
  if(view==='research'){
   assert.equal(await page.locator('#salescards > *').count(),0);
   assert.equal(await page.locator('.rd-workspace #riskrail [data-rp-board]').count(),3);
   assert.ok(await page.locator('.rd-workspace #costcards > *').count());
  }
  if(view==='project'){
   assert.equal(await page.locator('#riskrail .riskcard, #salescards > *, #costcards > *').count(),0,'直接打开部门看板时只渲染该工作区');
  }
  assert.equal(new URL(page.url()).hash,'','独立入口无需总看板锚点');
  await page.reload();await ready(page);await verify(page,view,menu);
 }
 // 菜单实际切换HTML文件，浏览器返回仍恢复原部门。
 await page.goto(new URL('产品中心.html#dp-inventory',base).href);await ready(page);await verify(page,'product',1);
 await page.evaluate(()=>window.dispatchEvent(new Event('dashboard-role-change')));
 assert.ok(await page.locator('#people-rating').isHidden(),'产品中心刷新角色权限后不显示总看板评分');
 const trigger=page.locator('#chain-menu-trigger'),chainMenu=page.locator('#chain-menu');
 await trigger.hover();
 assert.equal(await trigger.getAttribute('aria-expanded'),'true');
 await trigger.click();
 await chainMenu.getByRole('menuitem',{name:'品质中心',exact:true}).hover();
 assert(await chainMenu.isVisible());
 const flyout=page.locator('#chain-sections');
 await flyout.getByRole('menuitem',{name:'品质经营'}).hover();
 assert.equal(await flyout.getAttribute('aria-label'),'品质中心模块');
 const qualityTabs=await flyout.locator('button').allTextContents();
 await chainMenu.getByRole('menuitem',{name:'研发中心',exact:true}).hover();
 await flyout.getByRole('menuitem',{name:'创新研发',exact:true}).waitFor();
 assert.deepEqual(await flyout.locator('button').allTextContents(),['风险预警','AI 总诊断','部门管理','项目进度','新品专项','产品规划','产品管理','创新研发','降本增效']);
 await page.locator('.head .brand').hover();
 await chainMenu.waitFor({state:'hidden'});
 assert(await flyout.isHidden());
 assert.equal(await trigger.getAttribute('aria-expanded'),'false');
 await trigger.press('ArrowDown');
 assert.deepEqual(await chainMenu.getByRole('menuitem').allTextContents(),['总看板','产品中心','品质中心','研发中心','采购部','供应链中心']);
 await page.keyboard.press('ArrowDown');
 assert.equal(await page.evaluate(()=>document.activeElement.textContent),'品质中心','方向键跳过隐藏的项目部入口');
 await page.keyboard.press('ArrowRight');
 assert.equal(await page.evaluate(()=>document.activeElement.textContent),'风险预警');
 await page.keyboard.press('ArrowLeft');
 assert.equal(await page.evaluate(()=>document.activeElement.textContent),'品质中心');
 assert(await chainMenu.getByRole('menuitem',{name:'采购部',exact:true}).isEnabled());
 await page.keyboard.press('End');
 assert.equal(await page.evaluate(()=>document.activeElement.textContent),'供应链中心','End 定位到最后一个看板入口');
 await chainMenu.getByRole('menuitem',{name:'品质中心',exact:true}).click();await ready(page);
 await verify(page,'quality',3);
 assert.deepEqual(qualityTabs,await page.locator('#quality-department .jumpnav a:visible').allTextContents());
 assert.equal(decodeURIComponent(new URL(page.url()).pathname).split('/').at(-1),'品质中心.html');
 await page.goBack();await ready(page);await verify(page,'product',1);
 // 后台配置退出后回到当前入口；窄屏保留独立页面和菜单。
 await page.goto(new URL('品质中心.html#system-business-rules',base).href);await ready(page);
 assert.ok(await page.locator('#lt-system').isVisible());
 assert.equal(await page.locator('#riskrail .riskcard, #salescards > *, #costcards > *').count(),0,'直达系统管理时无需先初始化总看板');
 await page.evaluate(()=>{location.hash=''});await page.locator('#quality-department').waitFor({state:'visible'});
 await verify(page,'quality',3);
 await page.setViewportSize({width:390,height:844});
 await page.goto(new URL('产品中心.html',base).href);await ready(page);await verify(page,'product',1);
 await page.locator('#chain-menu-trigger').click();assert.ok(await page.locator('#chain-menu').isVisible());
 await chainMenu.getByRole('menuitem',{name:'产品中心',exact:true}).hover();
 await flyout.waitFor({state:'visible'});
 const bounds=await flyout.boundingBox();
 assert(bounds.x>=0&&bounds.x+bounds.width<=390,'窄屏菜单应完整可见');
 await page.setViewportSize({width:1920,height:1080});
 await trigger.press('ArrowDown');
 await chainMenu.getByRole('menuitem',{name:'采购部',exact:true}).press('Enter');
 await page.locator('#purchasing-view #pb-risk').waitFor({state:'visible',timeout:60000});await ready(page);
 assert.equal(await chainMenu.locator('[aria-current="page"]').innerText(),'采购部');
 const planningLink=page.locator('#purchasing-view a[href="#pb-lifecycle"]:visible');
 assert.equal(await planningLink.innerText(),'产品规划');
 await planningLink.click();
 assert.equal(await page.locator('#pb-lifecycle .sectionhead h2:visible').innerText(),'产品规划');
 await trigger.press('ArrowDown');
 await chainMenu.getByRole('menuitem',{name:'供应链中心',exact:true}).click();
 await page.locator('#plan-shipping').waitFor({state:'visible'});
 assert.equal(new URL(page.url()).hash,'#plan-shipping');
 for(const key of ['fulfillment','shipping','management']){
  const tab=page.locator('#ps-tab-'+key);await tab.click();
  assert.equal(await tab.getAttribute('aria-selected'),'true');
 }
 await page.locator('#lt-system-nav').click();
 await page.locator('#business-rule-page').waitFor({state:'visible'});
 await page.goto(new URL('index.html',base).href);await ready(page);
 await verify(page,'director',0);
 await page.evaluate(()=>{
  const attach=Element.prototype.attachShadow;
  Element.prototype.attachShadow=function(options){
   const root=attach.call(this,options);
   if(this.classList.contains('drawer-parent-layer'))window.__drawerPreview=root;
   return root;
  };
 });
 await page.locator('#riskrail [data-risk="0"]').click();
 await page.locator('#qr-list-table tbody [data-qr-detail]').first().click();
 await page.waitForFunction(()=>{
  const root=window.__drawerPreview,preview=root?.querySelector('.drawer-parent-preview');
  return preview&&root.querySelector('link').href===document.querySelector('#dashboard-styles').href
   &&getComputedStyle(preview).visibility==='visible'&&getComputedStyle(preview).position==='fixed';
 });
 await page.locator('.drawer-back').click();
 assert.ok(await page.locator('#qr-list-table').isVisible(),'抽屉返回后保留原榜单');
}
