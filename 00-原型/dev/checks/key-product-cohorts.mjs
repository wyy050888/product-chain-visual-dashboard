import assert from 'node:assert/strict';
import {businessRuleContext} from './business-rules-context.mjs';

async function verifyProjectTypes(page,root,initial,snap){
 const tab=value=>root.locator('[data-kpm-scope-filter="projectType"][data-kpm-scope-value="'+value+'"]');
 const total=()=>root.locator('[data-kpm-stat-brand] [data-kpm-stat-count=spu]').evaluateAll(nodes=>nodes.reduce((n,cell)=>n+Number(cell.textContent),0));
 const tip=page.locator('#metric-tooltip'),links=root.locator('.kpm-spu-link');
 assert.equal(await links.count(),12);
 assert.equal(await root.locator('.kpt-row>span .kpm-spu-link').count(),0);
 await root.locator('.kpt-row [data-kpt-point="0"]').first().click();
 assert(await page.locator('#toast').isHidden(),'点击月份不触发跳转');
 assert.equal(await root.locator('[data-kpt-distribution]').getAttribute('data-start'),initial.range.start);
 for(const [link,range] of [[links.first(),'25/12/01 至 25/12/31'],[links.last(),'26/11/01 至 26/11/12']]){
  const normal=await link.evaluate(button=>getComputedStyle(button).color);
  await link.hover();
  assert(await link.evaluate((button,normal)=>{
   const color=getComputedStyle(button).color,arrow=getComputedStyle(button,'::after');
   return color!==normal&&arrow.color===color&&arrow.content==='">"';
  },normal),'悬浮时数值和箭头同步变色');
  await link.click();
  assert((await page.locator('#toast').innerText()).includes('时间筛选：'+range),'采用所点列的实际起止日期');
 }
 assert.match(await page.locator('#toast').innerText(),/数智罗盘.*首页.*产品结构[\s\S]*商品明细[\s\S]*自研、自选、产品迭代[\s\S]*产品迭代和品质整改只计各自产出的 SPU/);
 for(const help of ['查看产品筛选数量统计口径','查看项目类型说明']){
  await root.getByRole('button',{name:help,exact:true}).hover();
  await tip.waitFor({state:'visible'});
  if(help==='查看产品筛选数量统计口径'){
   assert.match(await tip.innerText(),/选项旁的数字.*筛选日期内的动销 SPU 数.*同一 SPU 只计一次/);
   assert.doesNotMatch(await tip.innerText(),/统计范围|筛选规则|忽略本组/);
  }else assert.match(await tip.textContent(),/当前 SPU.*产品迭代和品质整改.*原 SPU 的项目类型不变.*品质整改不计入新品/);
  await page.mouse.move(0,0);await tip.waitFor({state:'hidden'});
 }
 const outputs=['SPU-SOURCE-019','SPU-SOURCE-027','SPU-SOURCE-041'];
 const types=['自研','自选','产品迭代','品质整改','-'];
 assert.deepEqual(await root.locator('[data-kpm-scope-filter="projectType"]').evaluateAll(nodes=>nodes.map(n=>n.dataset.kpmScopeValue)),['all',...types]);
 for(const type of types){
  const expected=initial.visible.filter(p=>{
   if(p.spuId==='SPU-SOURCE-003')return type==='品质整改';
   if(outputs.includes(p.spuId))return type==='产品迭代';
   if(['SPU-SOURCE-012','SPU-SOURCE-017','SPU-SOURCE-025'].includes(p.spuId))return type==='自选';
   if(p.spuId==='SPU-SOURCE-048')return type==='-';
   return type===(types.includes(p.developmentType)?p.developmentType:'-');
  });
  assert.equal(Number(await tab(type).locator('span').innerText()),expected.length);
  await tab(type).click();
  assert.equal(await tab(type).getAttribute('aria-pressed'),'true');
  const {visible,size}=await snap();
  assert.deepEqual(visible.map(p=>p.spuId),expected.map(p=>p.spuId));
  assert.equal(await total(),expected.length);
  if(type==='品质整改'){
   assert.deepEqual(visible.map(p=>p.spuId),['SPU-SOURCE-003']);
   assert.equal(visible[0].productType,'老品');
  }
  assert.deepEqual(await root.locator('#matrixtable .kpm-grade + [data-project-type]').allTextContents(),expected.slice(0,size).map(()=>type));
 }
 await tab('all').click();
 assert.equal(await total(),initial.rows.length);
}

export async function keyProductCohorts(page){
 const ctx=businessRuleContext({window:{}});
 await page.clock.setFixedTime(new Date('2026-11-12T04:00:00Z'));
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('a[href="#matrix"]').click();
 const root=page.locator('#matrix'),snap=()=>page.evaluate(()=>dashboardKeyProductsSnapshot());
 const {rows:newProducts}=await page.evaluate(()=>dashboardNewProductsSnapshot());
 const exited=newProducts.find(p=>!p.inNewPool);
 assert(exited&&newProducts.some(p=>p.inNewPool),'样例同时有在池和已出池新品');
 const rising=root.locator('[data-kpm-summary-change="up"]');
 assert.equal(await rising.getAttribute('aria-pressed'),'true','首次进入默认选中等级上升');
 const defaults=await snap();
 assert.equal(defaults.change,'up');
 assert.deepEqual(defaults.visible.map(p=>p.spuId).sort(),defaults.base.filter(p=>p.assessment.change==='up').map(p=>p.spuId).sort());
 await rising.click();
 const initial=await snap();
 assert.equal(initial.change,'all');
 assert.equal(initial.visible.length,initial.rows.length);
 await verifyProjectTypes(page,root,initial,snap);
 for(const type of ['新品','老品','all']){
  await root.locator('[data-kpm-scope-filter="productType"][data-kpm-scope-value="'+type+'"]').click();
  const {base,visible,size,structure}=await snap();
  const expected=initial.visible.filter(p=>type==='all'||p.productType===type);
  assert.deepEqual(visible.map(p=>p.spuId),expected.map(p=>p.spuId));
  assert.equal(base.length,structure.reduce((sum,row)=>sum+row.count,0));
  assert.equal(await root.locator('[data-kpm-stat-brand] [data-kpm-stat-count=spu]').evaluateAll(nodes=>nodes.reduce((n,cell)=>n+Number(cell.textContent),0)),base.length);
  assert.equal(await root.locator('#matrixtable .new-product-badge').count(),expected.slice(0,size).filter(p=>p.productType==='新品').length);
 }
 await root.locator('[data-kpm-expand]').click();
 const zoom=()=>page.evaluate(()=>dashboardKeyProductZoomSnapshot());
 for(const type of ['新品','老品']){
  await root.locator('[data-kpm-zoom-scope-filter="productType"][data-kpm-scope-value="'+type+'"]').click();
  assert.deepEqual((await zoom()).rows.map(p=>p.spuId),initial.base.filter(p=>p.productType===type).map(p=>p.spuId));
  assert.equal((await snap()).filters.productType,'all');
 }
 await root.locator('[data-kpm-zoom-scope-filter="productType"][data-kpm-scope-value="all"]').click();
 await root.locator('[data-kpm-zoom-scope-filter="projectType"][data-kpm-scope-value="产品迭代"]').click();
 assert.deepEqual((await zoom()).rows.map(p=>p.spuId).sort(),['SPU-SOURCE-019','SPU-SOURCE-027','SPU-SOURCE-041']);
 assert.equal((await snap()).filters.projectType,'all');
 await root.locator('[data-kpm-zoom-scope-filter="projectType"][data-kpm-scope-value="品质整改"]').click();
 assert.deepEqual((await zoom()).rows.map(p=>p.spuId),['SPU-SOURCE-003']);
 await root.locator('[data-kpm-zoom-reset]').click();
 assert.equal((await zoom()).rows.length,initial.rows.length);
 await page.keyboard.press('Escape');
 // 缩短经营区间，保持截止日不变。对照默认近30天，验证等级和升降不受影响。
 await root.locator('[data-product-date=matrix]').click();
 for(const date of ['2026-11-11','2026-11-12'])await page.locator('[data-range-date="'+date+'"]:not(:disabled)').click();
 const short=await snap();
 assert.deepEqual(short.range,{start:'2026-11-11',end:'2026-11-12'});
 assert(short.rows.some(row=>row.facts.gsvCents!==row.assessment.current.gsvCents),'两天经营数据独立于近30天判级数据');
 for(const row of short.rows){
  const baseline=initial.rows.find(p=>p.spuId===row.spuId);
  assert.deepEqual(row.assessment,baseline.assessment);
  assert.equal(row.assessment.current.start,'2026-10-14');
  assert.equal(row.assessment.previous.end,'2026-10-13');
 }
 for(const group of short.structure.filter(s=>s.level!=='unrated')){
  const items=short.base.filter(p=>p.level===group.level);
  assert.equal(group.gsv,items.reduce((total,p)=>total+p.facts.gsvCents,0));
  assert.deepEqual(group.operating.ids,items.filter(p=>ctx.brcProductOperatingMatch(p.level,p.facts.profitRate)).map(p=>p.spuId));
 }
 assert.match(await root.locator('#matrixchart .kpm-axis-gsv').textContent(),/近30天/);
 await root.locator('#matrixtable [data-kpm-detail]').first().click();
 assert.equal(await page.locator('.up-detail').getAttribute('data-up-start'),short.range.start);
 assert.equal(await page.locator('.up-product-heading [data-up-product-grade]').innerText(),short.visible[0].level||'—');
 await page.locator('#close').click();
 const start=exited.poolExitDate.slice(0,7)+'-01';
 const dayBefore=new Date(Date.parse(exited.poolExitDate)-86400000).toISOString().slice(0,10);
 const verify=async end=>{
  const data=await snap();
  assert.equal(data.range.end,end);
  const newIds=new Set(newProducts.flatMap(p=>p.members.map(m=>m.spuId)));
  for(const row of data.rows){
   assert(row.actualLaunch<=end);
   if(row.productType==='新品')assert(newIds.has(row.spuId));
   assert.equal(row.level, row.assessment.current.sales>0?ctx.brcProductGrade(row.assessment.current.gsvCents/1000000,row.facts.profitRate,data.period.mode):null);
  }
  assert.equal(data.structure.reduce((total,grade)=>total+grade.count,0),data.base.length);
  const bands=await root.locator('[data-kpm-price-band]').evaluateAll(nodes=>nodes.reduce((sum,n)=>sum+Number(n.dataset.priceCount),0));
  assert.equal(bands,data.base.filter(p=>Number.isFinite(p.priceCents)).length);
  const points=await root.locator('#matrixchart [data-kpm-point]').evaluateAll(nodes=>nodes.map(n=>n.dataset.kpmPoint).sort());
  assert.deepEqual(points,data.base.filter(p=>p.assessment.current.sales>0&&Number.isFinite(p.facts.profitRate)).map(p=>p.spuId).sort());
  const detailIds=await root.locator('#matrixtable [data-kpm-detail]').evaluateAll(nodes=>nodes.map(n=>n.dataset.kpmDetail));
  assert.deepEqual(detailIds,data.visible.slice(0,data.size).map(p=>p.spuId));
  return data.rows.find(p=>p.spuId===exited.spuId);
 };
 await verify('2026-11-12');
 for(const end of [dayBefore,exited.poolExitDate]){
  await root.locator('[data-product-date=matrix]').click();
  await page.locator('[data-range-date="'+start+'"]:not(:disabled)').click();
  await page.locator('[data-range-date="'+end+'"]:not(:disabled)').click();
  const row=await verify(end);
  assert.equal(row.productType,end===dayBefore?'新品':'老品');
  const previous=row.assessment.previous;
  assert.equal(previous.level,previous.sales>0?ctx.brcProductGrade(previous.gsvCents/1000000,previous.profitRate,previous.mode):null);
 }
 await root.locator('[data-kpm-scope-filter="productType"][data-kpm-scope-value="新品"]').click();
 const first=(await snap()).visible[0];
 await root.locator('#matrixtable [data-kpm-detail]').first().click();
 const hero=page.locator('.up-detail .up-hero');
 assert.equal(await hero.locator('.new-product-badge').count(),1);
 assert.equal(await hero.locator('[data-up-product-grade]').innerText(),first.level||'—');
}
