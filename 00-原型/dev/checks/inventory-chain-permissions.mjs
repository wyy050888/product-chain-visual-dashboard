import assert from 'node:assert/strict';
import {setProductCenterRole} from './product-center-role-fixture.mjs';

export async function inventoryChainPermissions(page){
 const account='product-center:张晓阳',base=page.url();
 const entries=[
  ['total','index.html','#inventory','环境'],
  ['product','产品中心.html','#inventory','清洁'],
  ['project','项目部.html','section#dp-inventory','厨电'],
  ['research','研发中心.html','section#dp-inventory','环境']
 ];
 async function open(file,preview=false){
  const url=new URL(file,base);
  if(preview)url.searchParams.set('dashboard-account',account);
  await page.goto(url.href);
  await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 }
 await open('产品中心.html');
 const inventory=page.locator('#inventory'),link=page.locator('.pc-navigation-toolbar a[href="#dp-inventory"]');
 assert(await inventory.isHidden()&&await link.isHidden(),'产品中心总监不展示库存管控及导航');
 await setProductCenterRole(page,'owner');
 assert(await inventory.isVisible()&&await link.isVisible(),'产品中心链主展示库存管控及导航');
 const available=selector=>page.locator(`${selector} [data-ip-chain]`).evaluateAll(nodes=>nodes.map(node=>node.dataset.ipChain));
 assert.deepEqual(await available('#inventory'),['环境']);
 // 模拟库存管控原先只授权给产品中心总监的旧配置。
 await page.evaluate(()=>{
  const product=modules=>({modules,scopes:{inventory:'full'},departments:{},reportScope:[]});
  localStorage.setItem('pc-system-roles-v1',JSON.stringify([
   {id:1,code:'director',status:'enabled',dashboards:{product:product(['inventory'])}},
   {id:2,code:'chain-owner',status:'enabled',dashboards:{product:product([])}}
  ]));
 });
 await open('产品中心.html');
 assert(await inventory.isHidden()&&await link.isHidden());
 await setProductCenterRole(page,'owner');
 assert(await inventory.isVisible()&&await link.isVisible());
 assert.deepEqual(await available('#inventory'),['环境']);
 await page.evaluate(({user,boards})=>{
  const dashboards=Object.fromEntries(boards.map(id=>[id,{modules:['inventory'],scopes:{inventory:'chain'},departments:{},reportScope:[]}]));
  localStorage.setItem('pc-system-roles-v1',JSON.stringify([{code:'chain-owner',status:'enabled',users:[user],dashboards}]));
  localStorage.setItem('pc-system-chain-memberships-v1',JSON.stringify({产品中心:{清洁:[user]},项目部:{厨电:[user]},研发中心:{环境:[user]}}));
 },{user:account,boards:entries.map(([board])=>board)});
 for(const [board,file,selector,chain] of entries){
  await open(file,true);
  if(board==='research'){
   assert.equal(await page.locator('section#dp-inventory,[data-rd-nav="inventory"]').count(),0,'旧库存授权不能恢复研发库存入口');
   continue;
  }
  assert.deepEqual(await available(selector),board==='total'?['all','环境','清洁','厨电']:[chain]);
  const result=selector==='#inventory'
   ? await page.evaluate(()=>[...new Set(inventoryControlAudit().records.map(row=>window.FilterCatalog.chainByIndex[row.chain]))].sort())
   : await page.locator(`${selector} tbody td:first-child`).allTextContents();
  assert.deepEqual(result,board==='total'?['环境','清洁','厨电'].sort():[chain]);
  if(board==='project'){
   await page.locator(`${selector} [data-dp-stock]`).first().click();
   assert.deepEqual(await page.locator('#dp-stock-results tbody td:nth-child(2)').evaluateAll(cells=>[...new Set(cells.map(cell=>cell.textContent))]),[chain]);
   await page.locator('#close').click();
  }
 }
 await page.locator('#chain-menu-trigger').click();
 await page.getByRole('menuitem',{name:'总看板',exact:true}).click();
 await page.waitForURL(url=>url.pathname.endsWith('/index.html')&&url.searchParams.get('dashboard-account')===account);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.evaluate(()=>{
  const roles=JSON.parse(localStorage.getItem('pc-system-roles-v1')),access=roles.find(role=>role.code==='chain-owner').dashboards.research;
  access.modules=access.modules.filter(id=>id!=='inventory');
  localStorage.setItem('pc-system-roles-v1',JSON.stringify(roles));
 });
 await open('研发中心.html',true);
 assert.equal(await page.locator('section#dp-inventory').count(),0);
}
