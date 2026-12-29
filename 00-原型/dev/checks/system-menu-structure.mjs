import assert from 'node:assert/strict';

// 覆盖用户确认的菜单结构、现有页面导航和无本地页面的置灰边界。
export async function systemMenuStructure(page){
 const expected=[
  ['业务配置',['工作日历维护','供应商导入','核心链接导入','产品分类']],
  ['目标管理',['产品链目标','产品中心目标','品质中心目标','研发中心目标','采购部目标']],
  ['权限管理',['用户管理','角色管理','人员配置','白名单']],
  ['系统配置',['菜单管理','字典管理']],
  ['系统运维',['用户操作日志','登录日志','定时任务']]
 ];
 await page.locator('#lt-system-nav').click();
 assert.equal(new URL(page.url()).hash,'#system-business-rules','从前台点击系统管理默认进入规则配置');
 await page.locator('#business-rule-page').waitFor({state:'visible'});
 const menu=page.locator('#lt-system .lt-sidebar');
 const readGroups=()=>menu.locator(':scope > .lt-menu-group').evaluateAll(groups=>groups.map(group=>[
  group.querySelector('summary').firstChild.textContent,
  [...group.querySelectorAll(':scope > a,:scope > .lt-menu-disabled')].map(node=>node.textContent)
 ]));
 assert.deepEqual(await readGroups(),expected);
 assert.equal(await menu.locator('a[data-system-route]').count(),10);
 assert.equal(await menu.locator('[aria-disabled="true"]').count(),8);
 const disabled=menu.locator('.lt-menu-disabled');
 assert((await disabled.evaluateAll(nodes=>nodes.every(node=>!node.hasAttribute('href')&&!node.hasAttribute('data-system-route')))),'置灰项不登记假路由');
 const first=disabled.first();await first.scrollIntoViewIfNeeded();const box=await first.boundingBox(),before=page.url();
 await page.mouse.click(box.x+box.width/2,box.y+box.height/2);assert.equal(page.url(),before);assert(await page.locator('#business-rule-page').isVisible());
 assert.equal(await first.evaluate(node=>getComputedStyle(node).cursor),'not-allowed');
 const destinations=[['工作日历维护','#work-calendar-page'],['供应商导入','#ssi-page'],['核心链接导入','#klc-page'],['产品链目标','#lt-target-page'],['产品中心目标','#pt-business-page'],['采购部目标','#st-target-page'],['研发中心目标','#rd-target-page'],['品质中心目标','#qc-target-page']];
 for(const [label,pane] of destinations){
  await menu.getByRole('link',{name:label,exact:true}).click();await page.locator(pane).waitFor({state:'visible'});
  assert.equal(await menu.locator('[aria-current="page"]').innerText(),label);
 }
 await menu.getByRole('link',{name:'产品中心目标',exact:true}).click();
 const productTabs=page.getByRole('tablist',{name:'产品中心目标',exact:true});
 assert.deepEqual(await productTabs.getByRole('tab').allTextContents(),['经营指标','企划任务','市占率排名']);
 await productTabs.getByRole('tab',{name:'企划任务',exact:true}).click();
 assert.equal(await productTabs.getByRole('tab',{selected:true}).innerText(),'企划任务');
 assert.equal(await page.locator('#pt-chains,.pt-allocation-table').count(),0);
 assert(await page.locator('#pt-people-table .pt-task-table').isVisible());
 assert.equal(await menu.locator('[aria-current="page"]').innerText(),'产品中心目标');
 assert.equal(await page.locator('#pt-people-page .sm-page-title').innerText(),'产品中心目标');
 await menu.getByRole('link',{name:'产品链目标',exact:true}).click();
 const chainTabs=page.getByRole('tablist',{name:'产品链目标'});
 assert.deepEqual(await chainTabs.getByRole('tab').allTextContents(),['产品规划目标','降本增效','新品','产品','店铺','库存']);
 assert.equal(await page.locator('#sales-plan-page').count(),0);
 assert.equal(await chainTabs.getByRole('tab',{selected:true}).innerText(),'产品规划目标');
 await page.locator('#lt-year').selectOption('2025');
 await page.locator('#lt-categories').getByRole('tab',{name:'清洁'}).click();
 await chainTabs.getByRole('tab',{name:'降本增效'}).click();
 assert.equal(new URL(page.url()).hash,'#system-cost-efficiency');
 assert.equal(await menu.locator('[aria-current="page"]').innerText(),'产品链目标');
 await page.locator('#cec-tab-target').click();
 await chainTabs.getByRole('tab',{name:'新品',exact:true}).click();
 assert.equal(new URL(page.url()).hash,'#system-business-rules');
 assert.equal(await menu.locator('[aria-current="page"]').innerText(),'产品链目标');
 assert.equal(await chainTabs.getByRole('tab',{selected:true}).innerText(),'新品');
 assert.deepEqual(await page.locator('.brc-panel .brc-new-tabs [role=tab]').allTextContents(),['新品判定','上新产品结构目标','新品销售目标','新品销售成功率','新品上线及时率','新品成本达成率','新品退货目标达成率']);
 await chainTabs.getByRole('tab',{name:'库存',exact:true}).click();
 assert.equal(new URL(page.url()).hash,'#system-business-rules-stock');
 assert.equal(await chainTabs.getByRole('tab',{selected:true}).innerText(),'库存');
 assert.equal(await page.locator('.brc-new-tabs [aria-selected=true]').innerText(),'库存周转率目标');
 assert(await page.locator('#turnover-target-page').isVisible());
 assert(await page.locator('#turnover-target-year').isVisible());
 assert(await page.locator('#brc-panel').isHidden());
 await page.getByRole('tab',{name:'库存周转率判灯',exact:true}).click();
 assert(await page.locator('#turnover-target-year').isHidden());
 assert(await page.locator('#turnover-target-page').isHidden());
 assert(await page.locator('#brc-panel').isVisible());
 await page.goBack();
 await page.locator('#brc-tab-new[aria-selected=true]').waitFor();
 await page.goBack();
 await page.locator('#cec-page').waitFor({state:'visible'});
 await chainTabs.getByRole('tab',{name:'产品规划目标'}).click();
 assert.equal(await page.locator('#lt-year').inputValue(),'2025');
 assert.equal(await page.locator('#lt-categories [aria-selected=true]').innerText(),'清洁');
 await page.goBack();
 await page.locator('#cec-page').waitFor({state:'visible'});
 assert.equal(await page.locator('#cec-tab-target').getAttribute('aria-selected'),'true');
 await menu.getByRole('link',{name:'采购部目标',exact:true}).click();
 const tabs=page.getByRole('tablist',{name:'采购部目标'});
 assert.deepEqual(await tabs.getByRole('tab').allTextContents(),['供应商目标','自选品目标','费率目标']);
 const verifyTab=async(name,route,selector)=>{
  await page.locator(selector).first().waitFor({state:'visible'});
  assert.equal(new URL(page.url()).hash,'#system-'+route+'-targets');
  assert.equal(await menu.locator('[aria-current="page"]').innerText(),'采购部目标');
  assert.equal(await page.locator('#sm-content .sm-page-title:visible').innerText(),'采购部目标');
  assert.equal(await tabs.getByRole('tab',{selected:true}).innerText(),name);
  assert(await tabs.getByRole('tab',{selected:true}).evaluate(tab=>!!document.getElementById(tab.getAttribute('aria-controls'))?.getClientRects().length));
 };
 await verifyTab('供应商目标','supplier','#st-year');
 await page.locator('#st-year').selectOption('2025');
 await tabs.getByRole('tab',{name:'自选品目标'}).click();
 await verifyTab('自选品目标','selection','#selection-target-form input');
 await page.locator('#selection-target-month').selectOption('7');
 await tabs.getByRole('tab',{selected:true}).press('ArrowRight');
 await verifyTab('费率目标','fee','#fee-target-page input');
 await page.goBack();
 await verifyTab('自选品目标','selection','#selection-target-import');
 assert.equal(await page.locator('#selection-target-month').inputValue(),'7');
 await tabs.getByRole('tab',{name:'供应商目标'}).click();
 assert.equal(await page.locator('#st-year').inputValue(),'2025');
 await menu.getByText('权限管理',{exact:true}).click();
 await menu.getByRole('link',{name:'用户管理',exact:true}).click();
 await page.locator('#system-user-page').waitFor({state:'visible'});
 assert.equal(await menu.locator('[aria-current="page"]').innerText(),'用户管理');
 await menu.getByRole('link',{name:'角色管理',exact:true}).click();
 await page.locator('#system-role-page').waitFor({state:'visible'});
 assert.equal(await menu.locator('[aria-current="page"]').innerText(),'角色管理');
 assert.deepEqual(await readGroups(),expected,'角色管理复用系统管理原有分组和菜单顺序');
 assert.equal(await menu.locator(':scope > a,:scope > .lt-menu-disabled').count(),0);
 assert.equal(await page.locator('#sample-timeliness-import-page').count(),0,'移除样机提供及时率导入页面');
 await page.locator('#lt-system-nav').click();
 await page.locator('#business-rule-page').waitFor({state:'visible'});
 assert.equal(new URL(page.url()).hash,'#system-business-rules','在后台其他页面点击系统管理也进入规则配置');
 assert.equal(await menu.locator('[aria-current="page"]').innerText(),'产品链目标');
 assert.equal(await page.locator('#business-rule-page .sm-page-title').innerText(),'产品链目标');
 assert.equal(await chainTabs.getByRole('tab',{selected:true}).innerText(),'新品');
 for(const width of [1920,390]){
  await page.setViewportSize({width,height:1080});
  assert(await page.locator('#business-rule-page').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'规则导航不能撑宽内容区');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'菜单不能撑宽页面');
  assert.equal(await menu.locator('.lt-menu-disabled').count(),8);
 }
 await page.setViewportSize({width:1920,height:1080});
 console.log('通过：五组18项菜单、10个入口、产品链、产品中心与采购部目标页签及历史导航、8个置灰项及宽窄屏。');
}
// 实际滚轮只移动右侧；切页恢复顶部，退出后台恢复文档滚动。
export async function systemContentScroll(page){
 for(const width of [1920,1024]){
  await page.setViewportSize({width,height:600});await page.evaluate(()=>location.hash='#system-supplier-targets');await page.locator('#st-target-page').waitFor({state:'visible'});
  const content=page.locator('#sm-content'),sidebar=page.locator('#lt-system .lt-sidebar'),header=page.locator('.head.portal-header');
  assert(await content.evaluate(host=>[...host.children].every(pane=>{
   const bar=pane.querySelector(':scope > .lt-page-head');
   return bar&&getComputedStyle(bar).position==='sticky';
  })),'后台配置页使用统一吸顶栏');
  await content.evaluate(e=>e.scrollTop=0);const before={menu:await sidebar.boundingBox(),head:await header.boundingBox(),menuScroll:await sidebar.evaluate(e=>e.scrollTop)};
  assert(await content.evaluate(e=>e.scrollHeight>e.clientHeight),'工作区具备滚动空间');const box=await content.boundingBox();await page.mouse.move(box.x+box.width-30,box.y+box.height/2);await page.mouse.wheel(0,500);await page.waitForFunction(()=>document.querySelector('#sm-content').scrollTop>0);
  assert.deepEqual(await sidebar.boundingBox(),before.menu);assert.deepEqual(await header.boundingBox(),before.head);assert.equal(await sidebar.evaluate(e=>e.scrollTop),before.menuScroll);assert.equal(await page.evaluate(()=>scrollY),0,'文档不随工作区滚动');
  const bar=await content.locator('#st-target-page>.lt-page-head').boundingBox();
  assert(bar.y>=box.y&&bar.y<=box.y+11,'采购部目标滚动后页头保留在主导航下方');
  await page.evaluate(()=>location.hash='#system-lifecycle-targets');await page.locator('#lt-target-page').waitFor({state:'visible'});assert.equal(await content.evaluate(e=>e.scrollTop),0,'切换菜单回右侧顶部');
 }
 await page.evaluate(()=>location.hash='#suppliers');await page.locator('#suppliers').waitFor({state:'visible'});assert.notEqual(await page.evaluate(()=>getComputedStyle(document.body).overflow),'hidden','前台恢复正常滚动');
 await page.setViewportSize({width:390,height:800});await page.evaluate(()=>location.hash='#system-supplier-targets');await page.locator('#st-target-page').waitFor({state:'visible'});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'手机不撑宽页面');
 console.log('通过：右侧滚轮独立、菜单及顶部固定、切页回顶、退出后台与窄屏滚动。');
}
