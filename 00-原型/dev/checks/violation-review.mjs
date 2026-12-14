import assert from 'node:assert/strict';

async function verifyViolationObjectLayout(page,object,isProduct){
 const viewport=page.viewportSize();
 try{
  for(const width of isProduct?[viewport.width,780]:[viewport.width]){
   if(width!==viewport.width)await page.setViewportSize({...viewport,width});
   const layout=await object.evaluate(cell=>{
    const [title,id]=cell.children;
    const lines=node=>Math.round(node.getBoundingClientRect().height/parseFloat(getComputedStyle(node).lineHeight));
    const grid=cell.closest('.up-table');
    const header=grid.querySelector('thead th:last-child');
    const action=cell.closest('tr').lastElementChild;
    const max=grid.scrollWidth-grid.clientWidth;
    const edge=grid.getBoundingClientRect().left+grid.clientWidth;
    const positions=[0,max/2,max].map(left=>{
     grid.scrollLeft=left;
     return {scroll:grid.scrollLeft,offsets:[header,action].map(node=>Math.round(node.getBoundingClientRect().right-edge))};
    });
    return {titleLines:lines(title),idLines:lines(id),id:id.textContent,color:getComputedStyle(id).color,
     titleFits:title.scrollWidth<=title.clientWidth,scrolls:max>0,positions};
   });
   assert.equal(layout.titleLines,1);
   assert.equal(layout.idLines,1);
   assert.match(layout.id,isProduct?/^链接ID：\s*\d+$/:/^(店铺|链接)ID：\s*\S+$/i);
   assert.equal(layout.color,'rgb(131, 144, 165)');
   assert(layout.positions.every(({offsets})=>offsets.every(offset=>Math.abs(offset)<=2)),
    '横向滚动时，操作列表头和复核勾选项固定在右侧 '+JSON.stringify({width,isProduct,positions:layout.positions}));
   if(isProduct&&width===viewport.width)assert(layout.titleFits,'示例商品名称默认完整显示');
   if(width!==viewport.width)assert(layout.scrolls,'窄窗口可横滚查看表格');
  }
 }finally{
  if(page.viewportSize().width!==viewport.width)await page.setViewportSize(viewport);
 }
}

export async function violationReview(page){
 const detail=page.locator('#dialogbody');
 const close=()=>page.locator('#close').click();
 const openList=kind=>page.locator('#riskrail [data-risk="'+kind+'"]').click();
 const listFilter=()=>detail.locator('[data-rp-filter="excludeReviewed"]');
 const stat=async()=>Number((await detail.locator('[data-up-quality-metric="violations"] strong').innerText()).replace(/[,次]/g,''));
 const homeCount=async()=>Number((await page.locator('[data-rp-summary="violations"] .rp-quality-summary-value').textContent()).replace(/[,\s次]/g,''));
 const outside=kind=>page.locator('#riskrail [data-rp-board="'+kind+'"]').locator('.rp-quality-summary-value,.rp-platform-count,.rp-platform-metric strong,.rp-shop-metric strong,[data-risk]').allTextContents();
 const shopCount=id=>page.evaluate(id=>shopRiskAudit().find(shop=>shop.id===id).qualityPenaltyCount,id);
 for(const [kind,prefix,openRow,tab] of [
  [0,'up','#qr-list-table tbody [data-qr-detail]','quality'],
  [1,'sd','#rf-list-table tbody [data-riskitem]','violations']
 ]){
  const homeBefore=kind===0?await homeCount():null;
  await openList(kind);
  assert(await listFilter().isChecked(),'榜单默认过滤复核记录');
  assert(await detail.getByLabel('展示品质违规统计',{exact:true}).isChecked());
  const detailKey=kind===0?'data-qr-detail':'data-riskitem';
  const rowKey=await detail.locator(openRow).first().getAttribute(detailKey);
  const shopId=kind===1?Number(rowKey.split(',')[1]):null;
  const shopBefore=kind===1?await shopCount(shopId):null;
  const entry=detail.locator(openRow+'['+detailKey+'="'+rowKey+'"]').first();
  const entryCount=async()=>{
   if(!await entry.count())return 0;
   const column=await entry.locator('xpath=ancestor::table').locator('[data-rp-sort="violations"]').evaluate(button=>button.closest('th').cellIndex);
   return Number((await entry.locator('xpath=ancestor::tr').locator('td').nth(column).locator('strong').innerText()).replace(/[,次]/g,''));
  };
  const listCount=await entryCount();
  await entry.click();
  await page.locator('[data-drawer-tab="'+tab+'"]').click();
  await verifyViolationObjectLayout(page,detail.locator('.up-violation-object').first(),kind===0);
  const filter=detail.locator('[data-'+prefix+'-violation-exclude-reviewed]');
  assert(await filter.isChecked());
  const count=await stat();
  const note=detail.locator('[data-violation-note]').first();
  const grid=note.locator('xpath=ancestor::div[contains(@class,"up-table")]');
  await grid.evaluate(node=>{node.scrollLeft=node.scrollWidth});
  const key=await note.getAttribute('data-violation-note');
  assert.equal(await note.getAttribute('placeholder'),'请填写');
  const headers=await note.locator('xpath=ancestor::table').locator('th').allTextContents();
  assert.deepEqual(headers.slice(-2),['排查说明','操作']);
  assert.equal(await note.evaluate(el=>getComputedStyle(el).borderTopColor),'rgba(0, 0, 0, 0)');
  await note.hover();
  assert.notEqual(await note.evaluate(el=>getComputedStyle(el).borderTopColor),'rgba(0, 0, 0, 0)');
  await note.fill('核对平台处罚单，原因为履约问题');
  await note.press('Tab');
  assert.equal(await note.inputValue(),'核对平台处罚单，原因为履约问题');
  assert.equal(await stat(),count,'仅保存说明不改变统计');
  const flag=detail.locator('[data-violation-reviewed]').first();
  await grid.evaluate(node=>{node.scrollLeft=0});
  await flag.click();
  assert.equal(await stat(),count-1);
  if(kind===0)assert.equal(await homeCount(),homeBefore-1,'首页汇总随复核扣减');
  else assert.equal(await shopCount(shopId),shopBefore-1,'店铺风险取数随复核扣减');
  assert.equal(await detail.locator('[data-violation-note]').evaluateAll((nodes,value)=>nodes.some(node=>node.dataset.violationNote===value),key),false);
  const outsideReviewed=await outside(kind);
  await filter.uncheck();
  assert.equal(await stat(),count);
  assert.equal(await note.inputValue(),'核对平台处罚单，原因为履约问题');
  assert(await flag.isChecked());
  const quality=detail.getByLabel('展示品质违规统计',{exact:true});
  await quality.uncheck();
  assert.deepEqual(await outside(kind),outsideReviewed,'详情取消两项筛选后外侧仍使用固定口径');
  await quality.check();
  await close();
  const afterReview=await entryCount();
  if(kind===1&&!afterReview){
   assert.equal(await page.evaluate(id=>shopRiskAudit().find(shop=>shop.id===id).color,shopId),'green','扣减后未命中风险的店铺退出榜单');
  }else assert.equal(afterReview,listCount-1,'返回榜单后默认扣减已复核违规');
  await listFilter().uncheck();
  assert.equal(await entryCount(),listCount,'关闭过滤后榜单恢复原统计');
  const listQuality=detail.getByLabel('展示品质违规统计',{exact:true});
  await listQuality.uncheck();
  assert.deepEqual(await outside(kind),outsideReviewed,'查看全部的筛选也不改变外侧口径');
  await listQuality.check();
  await entry.click();
  await page.locator('[data-drawer-tab="'+tab+'"]').click();
  await filter.uncheck();
  assert.equal(await note.inputValue(),'核对平台处罚单，原因为履约问题','重开详情后复核说明保留');
  await flag.uncheck();
  await filter.check();
  assert.equal(await stat(),count,'撤销后回到默认口径');
  if(kind===0)assert.equal(await homeCount(),homeBefore,'首页汇总随撤销恢复');
  else assert.equal(await shopCount(shopId),shopBefore,'店铺风险取数随撤销恢复');
  await note.fill('');
  await note.press('Tab');
  await close();
  await close();
 }
}
