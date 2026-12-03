import assert from 'node:assert/strict';

const entries=[
 ['index.html','director',0],['产品中心.html','product',1],['项目部.html','project',2],
 ['品质中心.html','quality',3],['研发中心.html','research',4]
];
async function ready(page){
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
}
async function verify(page,view,menu){
 assert.equal(await page.locator('html').getAttribute('data-dashboard-view'),view);
 assert.equal(await page.locator('#chain-menu button[aria-current="page"]').innerText(),['总看板','产品中心','项目部','品质中心','研发中心','采购部'][menu]);
 const selector=view==='director'?'#risk':view==='quality'?'#quality-department':'#department-view';
 assert.ok(await page.locator(selector).isVisible(),view+'应直接显示对应工作区');
 if(['product','project','research'].includes(view))assert.equal(await page.locator('#department-view').getAttribute('data-department'),view);
 if(view==='quality')assert.equal(await page.locator(selector+' [data-qc-board-switch]').textContent(),'部门');
}
export async function pageEntries(page){
 const base=page.url();
 for(const [file,view,menu] of entries){
  await page.goto(new URL(file,base).href);await ready(page);await verify(page,view,menu);
  assert.equal(new URL(page.url()).hash,'','独立入口无需总看板锚点');
  await page.reload();await ready(page);await verify(page,view,menu);
 }
 // 菜单实际切换HTML文件，浏览器返回仍恢复原部门。
 await page.goto(new URL('产品中心.html#dp-inventory',base).href);await ready(page);await verify(page,'product',1);
 const trigger=page.locator('#chain-menu-trigger'),chainMenu=page.locator('#chain-menu');
 await trigger.press('ArrowDown');
 assert.deepEqual(await chainMenu.getByRole('menuitem').allTextContents(),['总看板','产品中心','品质中心','研发中心','采购部']);
 await page.keyboard.press('ArrowDown');
 assert.equal(await page.evaluate(()=>document.activeElement.textContent),'品质中心','方向键跳过隐藏的项目部入口');
 assert(await chainMenu.getByRole('menuitem',{name:'采购部',exact:true}).isDisabled());
 await page.keyboard.press('End');
 assert.equal(await page.evaluate(()=>document.activeElement.textContent),'研发中心','方向键跳过已禁用的采购部入口');
 await chainMenu.getByRole('menuitem',{name:'品质中心',exact:true}).click();await ready(page);
 await verify(page,'quality',3);
 assert.equal(decodeURIComponent(new URL(page.url()).pathname).split('/').at(-1),'品质中心.html');
 await page.goBack();await ready(page);await verify(page,'product',1);
 // 后台配置退出后回到当前入口；窄屏保留独立页面和菜单。
 await page.goto(new URL('品质中心.html#system-business-rules',base).href);await ready(page);
 assert.ok(await page.locator('#lt-system').isVisible());
 await page.evaluate(()=>{location.hash=''});await page.locator('#quality-department').waitFor({state:'visible'});
 await verify(page,'quality',3);
 await page.setViewportSize({width:390,height:844});
 await page.goto(new URL('产品中心.html',base).href);await ready(page);await verify(page,'product',1);
 await page.locator('#chain-menu-trigger').click();assert.ok(await page.locator('#chain-menu').isVisible());
 await page.setViewportSize({width:1920,height:1080});
 await page.goto(new URL('采购部.html',base).href);
 assert.equal(await page.locator('script,body > *').count(),0,'旧采购部地址只保留空白页');
 await page.goto(new URL('index.html#procurement',base).href);await ready(page);
 assert.equal(await page.locator('#purchasing-view,.pb-nav').count(),0,'旧锚点不挂载采购部看板');
 await verify(page,'director',0);
}
