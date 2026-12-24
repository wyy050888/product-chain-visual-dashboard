import assert from 'node:assert/strict';
const ids=['risk','ai','sales','new','projects','lifecycle','matrix','inventory','suppliers','cost','people-rating'];
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
async function scroll(page,top){await page.evaluate(top=>window.scrollTo({top,behavior:'instant'}),top);await frames(page)}
async function measure(page,id){return page.evaluate(id=>{
 const section=document.getElementById(id),head=section.querySelector(':scope>:is(.sectionhead,.pc-personnel-header)'),rect=node=>node.getBoundingClientRect();
 const filters=section.querySelector(':scope>.nsp-scope-tabs,:scope>.pp-scope-tabs,:scope>.kpm-scope-tabs,:scope>.qc-cost-body>.qc-cost-filters');
 const content=[...section.children].find(node=>node!==head&&node!==filters&&rect(node).height>0),s=rect(section),h=rect(head),nav=rect((section.closest('.qc-workspace')||section.parentElement).querySelector(':scope>.navigation-toolbar'));
 const filter=filters&&{top:rect(filters).top,bottom:rect(filters).bottom,position:getComputedStyle(filters).position};
 return {filter,viewport:innerHeight,top:h.top,bottom:h.bottom,height:h.height,width:h.width,nav:nav.bottom,navTop:nav.top,documentTop:s.top+scrollY,sectionHeight:s.height,contentTop:rect(content).top+scrollY,position:getComputedStyle(head).position,
 controls:[...head.querySelectorAll('button,select,input')].filter(node=>!node.closest('.pf-multi-menu,[popover],[role="dialog"]')&&rect(node).height>0&&getComputedStyle(node).visibility==='visible').every(node=>rect(node).top>=h.top-1&&rect(node).bottom<=h.bottom+1)};
 },id)}
function verifyFilter(id,stuck,width){
 if(!['new','projects','lifecycle','matrix','inventory','qc-cost-benefit','rd-innovation'].includes(id))return;
 assert.equal(stuck.filter?.position,'sticky',id+'模块筛选吸顶');
 const gap=stuck.filter.top-stuck.bottom;
 assert(gap>=0&&gap<=10,id+'筛选贴合标题下沿 '+width+' '+gap);
 assert(stuck.filter.bottom<stuck.viewport,id+'筛选未占满视口 '+width);
}
async function verifyNavigationScroll(page){
 const bar=page.locator('.navigation-toolbar:visible').first();
 const before=await measure(page,'new');
 await scroll(page,before.documentTop+120);
 await page.mouse.move(4,420);
 const nav=await bar.boundingBox();
 const check=async folded=>{
  await page.waitForFunction(folded=>{
   const bar=[...document.querySelectorAll('.navigation-toolbar')].find(node=>node.offsetHeight);
   return bar.hasAttribute('data-nav-folded')===folded;
  },folded);
  await frames(page);
  const current=await measure(page,'new');
  assert(Math.abs(current.nav-(folded?nav.y:nav.y+nav.height))<1.5,'导航按滚动方向收展');
  assert(Math.abs(current.top-current.nav)<1.5,'标题同步贴合导航');
  assert.equal(current.sectionHeight,before.sectionHeight,'收展不改变模块高度');
  verifyFilter('new',current,page.viewportSize().width);
 };
 await page.mouse.wheel(0,140);await check(true);
 const y=await page.evaluate(()=>scrollY);
 await page.mouse.wheel(0,-3);await page.waitForFunction(y=>scrollY<y,y);
 await check(true);
 await page.mouse.wheel(0,-40);await check(false);
 await scroll(page,0);
}
export async function sectionSticky(page){
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.evaluate(()=>document.documentElement.style.scrollBehavior='auto');
 assert.deepEqual(await page.locator('main.page>[data-module-sticky]').evaluateAll(es=>es.map(e=>e.id)),ids);
 const original=await page.locator('#sales>.sectionhead').elementHandle();
 for(const width of [1920,1280,390]){
  // 600px高度保证最末模块也有足够页面滚动空间，不为吸顶人为增加页面留白。
  await page.setViewportSize({width,height:600});await scroll(page,0);
  for(let i=0;i<ids.length;i++){
   const id=ids[i],before=await measure(page,id),target=before.documentTop-before.nav+80;
   await scroll(page,target);const stuck=await measure(page,id);
   verifyFilter(id,stuck,width);
   assert.equal(stuck.position,'sticky',id+'启用吸顶 '+width);
   assert(Math.abs(stuck.top-stuck.nav)<1.5,id+'标题贴合导航底部 '+width+': '+JSON.stringify(stuck));
   assert(stuck.controls,id+'期间/按钮位于原标题栏内');
   assert.equal(stuck.contentTop,before.contentTop,id+'吸顶不移动内容');
   assert.equal(stuck.sectionHeight,before.sectionHeight,id+'吸顶不增加模块高度');
   const overlap=await page.locator('main.page>[data-module-sticky]:not([hidden])>.sectionhead').evaluateAll(es=>{const bottom=document.querySelector('.navigation-toolbar').getBoundingClientRect().bottom;return es.filter(e=>{const r=e.getBoundingClientRect();return r.top<=bottom+1&&r.bottom>bottom+2}).length});
   assert.equal(overlap,1,id+'同一位置只有一条标题栏');
   if(i>0&&i<ids.length-1){
    const next=await measure(page,ids[i+1]);await scroll(page,next.documentTop-stuck.nav+4);
    const released=await measure(page,id);if(released.filter)assert(released.filter.bottom<=released.nav+1,id+'筛选随模块释放');assert(released.bottom<=released.nav+1,id+'在模块末尾释放');
    await scroll(page,target);assert(Math.abs((await measure(page,id)).top-stuck.nav)<1.5,id+'反向滚动恢复');
   }
  }
  await verifyNavigationScroll(page);
  const detail=page.locator('#people-rating .total-rating-detail-head');
  await detail.evaluate(node=>window.scrollTo({top:scrollY+node.getBoundingClientRect().top-100,behavior:'instant'}));
  await frames(page);
  const rating=await measure(page,'people-rating');
  assert(Math.abs((await detail.boundingBox()).y-rating.bottom-8)<1.5,'评分明细筛选到达标题后吸顶 '+width);
  console.log('通过：总看板各模块吸顶/交接/反向恢复、内容不跳动、控件完整 '+width+'px');
 }
 await page.setViewportSize({width:1920,height:900});await frames(page);
 for(const id of ids){await page.locator('.jumpnav a[href="#'+id+'"]').click();await frames(page);const p=await measure(page,id);assert(p.top>=p.nav-1,id+'锚点不被导航遮住')}
 const sales=await measure(page,'sales');await scroll(page,sales.documentTop-sales.nav+80);
 await page.locator('#sales [data-time-mode="quarter"]').click();await frames(page);
 assert(await original.evaluate(node=>node===document.querySelector('#sales>.sectionhead')),'期间切换仍使用原标题与控件节点');
 assert(Math.abs((await measure(page,'sales')).top-(await measure(page,'sales')).nav)<1.5,'期间重绘保持吸顶');
 await page.evaluate(()=>document.documentElement.classList.add('dashboard-fullscreen'));await frames(page);
 const full=await measure(page,'sales');assert(Math.abs(full.top-full.nav)<1.5);assert(Math.abs(full.nav-52)<2,'全屏样式下贴合实际导航');
 await page.evaluate(()=>document.documentElement.classList.remove('dashboard-fullscreen'));await frames(page);
 await scroll(page,0);await page.setViewportSize({width:1920,height:1080});
 console.log('通过：总看板各模块锚点、原标题保留、期间切换及模拟全屏');
}

export async function productSectionSticky(page){
 const productIds=['risk','ai','dp-management','sales','new','projects','lifecycle','matrix','inventory'];
 await page.goto(new URL('产品中心.html',page.url()).href);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 const heads=page.locator('.product-center-view>[data-module-sticky]>:is(.sectionhead,.pc-personnel-header)');
 assert.deepEqual(await heads.evaluateAll(nodes=>nodes.map(node=>node.parentElement.id)),productIds);
 for(const width of [1920,390]){
  await page.setViewportSize({width,height:560});await scroll(page,0);
  for(const [i,id] of productIds.entries()){
   const before=await measure(page,id);
   await scroll(page,before.documentTop-before.nav+44);
   const stuck=await measure(page,id);
   verifyFilter(id,stuck,width);
   assert.equal(stuck.position,'sticky',id+'开启吸顶');
   assert(Math.abs(stuck.top-stuck.nav)<1.5,id+'贴合产品中心导航 '+width+': '+JSON.stringify(stuck));
   assert(stuck.controls,id+'原控件随标题栏吸顶');
   assert.equal(stuck.contentTop,before.contentTop,id+'吸顶不改变内容位置');
   if(i===productIds.length-1)continue;
   const next=await measure(page,productIds[i+1]);
   await scroll(page,next.documentTop-stuck.nav+8);
   const released=await measure(page,id);
   if(released.filter)assert(released.filter.bottom<=released.nav+1,id+'筛选随模块释放');
   assert(released.bottom<=released.nav+1,id+'离开模块后释放标题栏');
  }
  await verifyNavigationScroll(page);
 }
 await page.setViewportSize({width:1920,height:800});await scroll(page,0);
 await page.locator('.pc-navigation-toolbar a[href="#dp-management"]').click();await frames(page);
 const personnel=await measure(page,'dp-management');
 assert(personnel.top>=personnel.nav-1&&personnel.top<personnel.nav+50,'人员管理锚点不被导航遮挡');
 await scroll(page,personnel.documentTop-personnel.nav+60);
 await page.locator('#dp-management [data-pc-people-mode="month"]').click();await frames(page);
 const filtered=await measure(page,'dp-management');
 assert(Math.abs(filtered.top-filtered.nav)<1.5,'人员日期切换后保持吸顶');
 await page.evaluate(()=>document.documentElement.classList.add('dashboard-fullscreen'));await frames(page);
 const fullLayout=await measure(page,'dp-management');
 await scroll(page,fullLayout.documentTop-fullLayout.nav+60);
 const full=await measure(page,'dp-management');
 assert(Math.abs(full.top-full.nav)<1.5&&Math.abs(full.navTop)<2,'全屏时按实际导航位置吸顶 '+JSON.stringify(full));
 console.log('通过：产品中心九模块吸顶与交接（桌面/手机）、人员日期切换、锚点及全屏');
}

export async function researchSectionSticky(page){
 await page.goto(new URL('研发中心.html',page.url()).href);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 const modules=['risk','ai','qc-management','projects','new','lifecycle','matrix','rd-innovation','cost'];
 for(const width of [1920,1280,390]){
  await page.setViewportSize({width,height:600});await scroll(page,0);
  for(const id of modules){
   const before=await measure(page,id);
   assert.equal(before.position,'sticky',id+' 标题启用吸顶 '+width);
   await scroll(page,before.documentTop-before.nav+80);
   const stuck=await measure(page,id);
   if(stuck.documentTop-(await page.evaluate(()=>scrollY))<stuck.nav){
    assert(Math.abs(stuck.top-stuck.nav)<1.5,id+' 标题贴合研发导航 '+width+' '+JSON.stringify(stuck));
   }
   verifyFilter(id,stuck,width);
   assert.equal(stuck.contentTop,before.contentTop,id+' 吸顶不移动内容');
   if(id==='cost')continue;
   await scroll(page,before.documentTop+before.sectionHeight-before.nav+4);
   const after=await measure(page,id);
   assert(after.bottom<=after.nav+1,id+' 离开模块释放标题 '+width);
   if(after.filter)assert(after.filter.bottom<=after.nav+1,id+' 离开模块释放筛选');
  }
  await verifyNavigationScroll(page);
 }
}

export async function qualitySectionSticky(page){
 await page.goto(new URL('品质中心.html',page.url()).href);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 for(const width of [1920,1280,390]){
  await page.setViewportSize({width,height:720});await scroll(page,0);
  for(const id of ['new','projects','qc-cost-benefit','lifecycle','matrix']){
   const before=await measure(page,id);
   await scroll(page,before.documentTop-before.nav+90);
   const stuck=await measure(page,id);
   verifyFilter(id,stuck,width);
   assert.equal(stuck.contentTop,before.contentTop,id+'正文不跳动');
   await scroll(page,before.documentTop+before.sectionHeight-before.nav);
   const released=await measure(page,id);
   assert(released.filter.bottom<=released.nav+1,id+'筛选随模块释放');
  }
  await verifyNavigationScroll(page);
 }
}
