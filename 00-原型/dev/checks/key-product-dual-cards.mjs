import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {businessRuleContext} from './business-rules-context.mjs';

async function verifyOperatingGuide(page,root,snapshot){
 const open=root.getByRole('button',{name:'查看经营指引'});
 const drawer=page.getByRole('dialog',{name:'经营动作指引'});
 const tabs=drawer.getByRole('tab');
 const cards=root.locator('.kpm-structure-summary');
 const content=drawer.locator('[data-kpm-guide-grade]:visible');
 const selection=async()=>{
  const {change,grade,operating,visible}=await snapshot();
  return {change,grade,operating,products:visible.map(product=>product.spuId)};
 };
 const before=await selection();
 for(const width of [1920,390]){
  await page.setViewportSize({width,height:1080});
  await open.focus();
  assert(await open.evaluate(el=>{
   const title=el.parentElement.querySelector('h3').getBoundingClientRect();
   return Math.abs(el.getBoundingClientRect().left-title.right-12)<1;
  }),'经营指引入口在标题右侧，间隔 12px');
  const cardsBefore=await cards.boundingBox();
  await open.press('Enter');await drawer.waitFor();
  const bounds=await drawer.boundingBox();
  assert(Math.abs(bounds.x+bounds.width-width)<1&&bounds.width<=520,'指引从右侧覆盖展示');
  assert.equal((await cards.boundingBox()).width,cardsBefore.width,'打开指引不重新排布六卡');
  assert.deepEqual(await tabs.allTextContents(),['S级','A级','B级','C级']);
  assert.equal(await tabs.first().getAttribute('aria-selected'),'true');
  assert.match(await content.innerText(),/BOM 成本年度下降 5–8%/);
  await tabs.nth(1).click();assert.match(await content.innerText(),/半年无法升级/);
  await page.keyboard.press('ArrowRight');assert.match(await content.innerText(),/月销突破 300 万元/);
  await page.keyboard.press('End');assert.match(await content.innerText(),/3 个月无改善则下市/);
  if(width===1920)await page.keyboard.press('Escape');
  else await drawer.getByRole('button',{name:'关闭抽屉'}).click();
  await drawer.waitFor({state:'hidden'});
  assert(await open.evaluate(el=>el===document.activeElement));
  assert.deepEqual(await selection(),before,'切换经营指引不影响明细筛选');
 }
 await page.setViewportSize({width:1920,height:1080});
}

async function verifyNewPoolScope(page){
 await page.clock.setFixedTime(new Date('2026-11-12T04:00:00Z'));
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('a[href="#matrix"]').click();
 const root=page.locator('#matrix'),snap=()=>page.evaluate(()=>dashboardKeyProductsSnapshot());
 const {rows:newProducts}=await page.evaluate(()=>dashboardNewProductsSnapshot());
 const exited=newProducts.find(p=>!p.inNewPool);
 assert(exited&&newProducts.some(p=>p.inNewPool),'样例同时有在池和已出池新品');
 if((await snap()).change==='up')await root.locator('[data-kpm-summary-change=up]').click();
 const start=exited.poolExitDate.slice(0,7)+'-01';
 const dayBefore=new Date(Date.parse(exited.poolExitDate)-86400000).toISOString().slice(0,10);
 const verify=async end=>{
  const data=await snap();
  assert.equal(data.range.end,end);
  const newIds=new Set(newProducts.map(p=>p.spuId));
  const eligible=newProducts.filter(p=>p.poolExitDate&&p.poolExitDate<=end).map(p=>p.spuId).sort();
  assert.deepEqual(data.rows.filter(p=>newIds.has(p.spuId)).map(p=>p.spuId).sort(),eligible);
  assert.equal(data.structure.reduce((total,grade)=>total+grade.count,0),data.base.length);
  const bands=await root.locator('[data-kpm-price-band]').evaluateAll(nodes=>nodes.reduce((sum,n)=>sum+Number(n.dataset.priceCount),0));
  assert.equal(bands,data.base.filter(p=>Number.isFinite(p.priceCents)).length);
  const points=await root.locator('#matrixchart [data-kpm-point]').evaluateAll(nodes=>nodes.map(n=>n.dataset.kpmPoint).sort());
  assert.deepEqual(points,data.base.filter(p=>p.assessment.current.sales>0&&Number.isFinite(p.assessment.current.profitRate)).map(p=>p.spuId).sort());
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
  if(end===dayBefore)assert.equal(row,undefined);
  else {assert(row);assert.equal(row.assessment.previous.inNewPool,true);assert.equal(row.assessment.previous.level,null);}
 }
}

export async function keyProductDualCards(page){
 const ctx=businessRuleContext({window:{}});
 for(const [mode,factor] of [['recent30',1],['month',1],['quarter',3],['year',12]]){
  for(const [sales,grade] of [[601,'S'],[600,'A'],[301,'A'],[300,'B'],[60,'B'],[59,'C']]){
   for(const profit of [-20,0,12,16,null])assert.equal(ctx.brcProductGrade(sales*factor,profit,mode),grade,'规模等级不受利润率影响');
   const zones=ctx.brcGradeSalesRanges(grade,null,mode);assert(zones.some(r=>ctx.brcRangeHas(r,sales*factor)));
  }
 }
 assert.equal(ctx.brcProductOperatingMatch('S',12),false);assert.equal(ctx.brcProductOperatingMatch('S',12.1),true);assert.equal(ctx.brcProductOperatingMatch('S',null),false);
 assert.equal(ctx.brcProductGrade(null,20,'month'),null);
 // 旧条件轴归一保留合法阈值，不覆盖其他业务配置。
 const defaults=ctx.brcDefaultConditions(vm.runInContext('brcDefaults',ctx)),old=ctx.brcCopyConditions(defaults);
 old['grades.S.salesAbove']={op:'all',conditions:[{op:'gt',a:650,metric:'gsv'},{op:'gt',a:20,metric:'profitRate'}]};
 ctx.brcNormalizeGradeAxes(old,defaults);assert.equal(ctx.brcPredicateTest(old['grades.S.salesAbove'],'gsv',{gsv:651}),true);

 await page.setViewportSize({width:1920,height:1080});
 await page.locator('a[href="#matrix"]').click();await page.locator('#matrix .kpm-dual-card').first().waitFor();
 const root=page.locator('#matrix'),snap=()=>page.evaluate(()=>dashboardKeyProductsSnapshot());
 await root.locator('.kpm-dual-card').first().waitFor();
 const badges=root.locator('.kpm-dual-card .kpm-structure-level');
 assert.deepEqual(await badges.allTextContents(),['S级','A级','B级','C级']);
 assert(await badges.evaluateAll(nodes=>nodes.every(node=>{
  const range=document.createRange();range.selectNodeContents(node);
  const text=range.getBoundingClientRect(),badge=node.getBoundingClientRect();
  return text.left>badge.left&&text.right<badge.right;
 })),'等级文字完整显示在色标内');
 await verifyOperatingGuide(page,root,snap);
 const verify=async()=>{
  const data=await snap();assert.equal(await root.locator('.kpm-structure-item').count(),6);
  assert.equal(await root.locator('[data-kpm-summary-change]').count(),2);
  for(const grade of ['S','A','B','C']){
   const card=root.locator('[data-kpm-card-grade='+grade+']');
   const facts=data.structure.find(row=>row.level===grade);
   const items=data.base.filter(p=>p.level===grade),previous=data.base.filter(p=>p.assessment.previous.level===grade);
   assert.equal(facts.count,items.length);assert.equal(facts.before,previous.length);
   const operating=items.filter(p=>ctx.brcProductOperatingMatch(grade,p.assessment.current.profitRate)).map(p=>p.spuId);
   assert.deepEqual(facts.operating.ids.sort(),operating.sort());
   assert.equal(await card.locator('.kpm-structure-count').innerText(),String(facts.count));
   assert.equal(await card.locator('.kpm-operating-count').innerText(),String(operating.length));
   assert.equal(await card.locator('.kpm-metric-comparison').count(),2);
   for(const [selector,now,before] of [['.kpm-scale-metric',facts.count,facts.before],['.kpm-operating-metric',facts.operating.count,facts.operating.before]]){
    assert.equal(await card.locator(selector+' .kpm-structure-delta').innerText(),now===before?'持平':(now>before?'↑':'↓')+Math.abs(now-before));
   }
  }
  assert(await root.locator('.kpm-structure-metric').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1)),'两组指标完整显示');
  assert(await root.locator('.kpm-structure-metric').evaluateAll(nodes=>nodes.every(n=>{
   const [title,quantity,comparison]=[...n.children].map(child=>child.getBoundingClientRect());
   return title.right<=quantity.left+1&&quantity.right<=comparison.left+1;
  })),'名称、数量、较上期三列不重叠');
  assert(await root.locator('.kpm-dual-card').evaluateAll(nodes=>nodes.every(n=>{
   const [scale,operating]=[...n.children].map(child=>child.getBoundingClientRect());
   return scale.bottom<=operating.top+1&&Math.abs(scale.left-operating.left)<1;
  })),'每张卡上下展示两组指标');
 };
 await verify();
 const summary=root.locator('.kpm-grade-summary');
 assert(await summary.isVisible());assert(await root.locator('#matrixchart').isHidden());
 assert.equal(await summary.getByRole('table').count(),2);
 const [gradeFields,operatingFields]=await summary.locator('table').evaluateAll(tables=>tables.map(table=>
  Array.from(table.tBodies[0].rows[0].cells).slice(1).map(cell=>{
   const style=getComputedStyle(cell);
   return [style.textAlign,style.fontSize,style.fontWeight,style.color];
  })
 ));
 assert.deepEqual(operatingFields,gradeFields,'经营标签与等级表数值格式一致');
 const units=await root.locator('.kpm-product-count-unit').evaluateAll(nodes=>nodes.map(unit=>{
  const style=getComputedStyle(unit);
  return [unit.textContent,style.fontSize,style.fontWeight,style.color,style.marginInlineStart];
 }));
 assert(units.length>8&&units.every(unit=>unit.join('|')===units[0].join('|')),'两张表和价格带的产品数单位样式一致');
 assert(await root.locator('.kpm-product-count-unit').evaluateAll(units=>units.every(unit=>{
  const digits=document.createRange();
  digits.selectNode(unit.previousSibling);
  const number=digits.getBoundingClientRect(),suffix=unit.getBoundingClientRect();
  return number.right<=suffix.left+1&&number.top<suffix.bottom&&suffix.top<number.bottom;
 })),'产品数和单位「个」应始终横向排列');
 for(const [name,labels] of [['等级',['S级','A级','B级','C级']],['经营标签',['头部利润支柱','高销低利','潜力利润品','尾部无竞争力']]]){
  const table=summary.getByRole('table',{name,exact:true});
  assert.deepEqual(await table.locator('thead th').allTextContents(),[name,'产品数','GSV','GSV占比','销量','利润率']);
  assert.deepEqual(await table.locator('tbody th').allTextContents(),labels);
  assert.equal(await table.getByRole('row').count(),5);
  assert.equal(await table.locator('.net-sales-help').getAttribute('data-metric-rule'),'此处为去退后销量');
 }
 const initial=await snap(),totalGsv=initial.base.reduce((sum,p)=>sum+p.facts.gsvCents,0);
 const percent=value=>value===null?'—':value.toLocaleString('zh-CN',{minimumFractionDigits:1,maximumFractionDigits:1})+'%';
 const number=(value,digits)=>value.toLocaleString('zh-CN',{minimumFractionDigits:digits,maximumFractionDigits:digits});
 for(const level of ['S','A','B','C']){
  const items=initial.base.filter(p=>p.level===level);
  for(const [kind,products] of [['grade',items],['operating',items.filter(p=>ctx.brcProductOperatingMatch(level,p.facts.profitRate))]]){
   const button=summary.locator(`[data-kpm-summary-select="${kind}"][value="${level}"]`);
   const gsv=products.reduce((sum,p)=>sum+p.facts.gsvCents,0),profit=products.reduce((sum,p)=>sum+p.facts.profitCents,0);
   const sales=products.reduce((sum,p)=>sum+p.facts.netSales,0);
   const row=button.locator('xpath=ancestor::tr');
   const cells=await row.locator('td').allTextContents();
   const share=gsv/totalGsv*100;
   const gsvLabel=Math.abs(gsv)>1000000?number(gsv/1000000,1)+'w':number(gsv/100,1)+'元';
   const salesLabel=sales>10000?number(sales/10000,1).replaceAll(',','')+'w':number(sales,0);
   assert.deepEqual(cells,[number(products.length,0)+'个',gsvLabel.replaceAll(',',''),percent(share),salesLabel,percent(gsv?profit/gsv*100:null)]);
   assert(await row.locator('td').nth(2).evaluate(cell=>cell.childElementCount===0&&getComputedStyle(cell,'::before').content==='none'&&getComputedStyle(cell,'::after').content==='none'),'GSV占比单元格只显示百分比');
   await button.click();
   assert.deepEqual((await snap()).visible.map(p=>p.spuId).sort(),products.map(p=>p.spuId).sort());
   assert.equal(await button.getAttribute('aria-pressed'),'true');
   await button.click();
  }
 }
 const metric=root.locator('[data-kpm-grade=S]');
 const appearance=()=>metric.evaluate(n=>{
  const style=getComputedStyle(n),rail=getComputedStyle(n,'::before');
  return {background:style.backgroundColor,shadow:style.boxShadow,rail:rail.content==='none'?null:[rail.width,rail.height,rail.insetInlineStart]};
 });
 const parent=root.locator('[data-kpm-card-grade=S]');
 const parentBackground=await parent.evaluate(n=>getComputedStyle(n).backgroundColor);
 const overview=await root.evaluateHandle(section=>['#matrixchart svg','.kpm-statistics .kpm-stat-chart','.kpm-price-bands','.kpm-grade-summary table','.kpm-structure-summary']
  .map(selector=>section.querySelector(selector)));
 await metric.hover();await page.waitForTimeout(180);const hovering=await appearance();
 assert.equal(hovering.rail,null,'悬浮不显示选中侧线');
 assert.equal(await parent.evaluate(n=>getComputedStyle(n).backgroundColor),parentBackground,'悬浮仅作用于当前指标，不染色整张卡');
 await metric.click();await root.locator('.kpm-structure-heading').hover();await page.waitForTimeout(180);
 assert(await overview.evaluate(nodes=>nodes.every(node=>node?.isConnected)),'切换等级不重建经营概览');
 await overview.dispose();
 const selected=await appearance();assert.notEqual(selected.background,hovering.background,'悬浮与选中背景不同');assert.equal(selected.shadow,'none','选中不加边框阴影');
 assert.deepEqual(selected.rail,['3px','22px','7px'],'选中侧线缩进卡片内');
 assert.equal(await parent.locator('.kpm-operating-metric').evaluate(n=>getComputedStyle(n,'::before').content),'none','侧线只标识选中的一行');
 await metric.hover();await page.waitForTimeout(180);assert.deepEqual(await appearance(),selected,'选中后的悬浮保留选中样式');
 await metric.click();
 // 利润关注区域与当前规则一致，参考线有独立、清晰的描边。
 ctx.kpmGradeOrder=['S','A','B','C'];vm.runInContext(fs.readFileSync(new URL('../../src/modules/key-products/02-chart.js',import.meta.url),'utf8'),ctx);
 for(const mode of ['month','quarter','year']){
  const areas=ctx.kpmChartOperatingRegions(mode);
  for(const grade of ['S','A','B','C'])for(const profit of [-20,10,13,16,20]){
   assert.equal(areas.some(a=>a.grade===grade&&ctx.brcRangeHas(a.profit,profit)),ctx.brcProductOperatingMatch(grade,profit));
  }
 }
 for(const value of [12,15]){
  const line=root.locator('#matrixchart [data-kpm-profit-reference="'+value+'"]');
  assert.equal(await line.count(),1);assert.equal(await line.getAttribute('stroke-width'),'1.5');
 }
 const areas=await root.locator('#matrixchart [data-kpm-operating-area]').evaluateAll(nodes=>nodes.map(n=>({grade:n.dataset.kpmOperatingArea,x:+n.getAttribute('x'),y:+n.getAttribute('y'),w:+n.getAttribute('width'),h:+n.getAttribute('height'),fill:n.getAttribute('fill')})));
 for(const area of areas){
  const zone=await root.locator('#matrixchart [data-quadrant="'+area.grade+'"]').evaluate(n=>({x:+n.getAttribute('x'),y:+n.getAttribute('y'),w:+n.getAttribute('width'),h:+n.getAttribute('height'),fill:n.getAttribute('fill')}));
  assert.notEqual(area.fill,zone.fill);assert.equal(area.x,zone.x);assert.equal(area.w,zone.w);
  assert(area.y>=zone.y&&area.y+area.h<=zone.y+zone.h+.01);
 }
 const verifyLabels=async()=>{
  for(const grade of ['S','A','B','C']){
   const label=root.locator('#matrixchart [data-kpm-zone-label="'+grade+'"]');
   assert.equal(await label.textContent(),grade+'级');assert(await label.isVisible());
  }
  assert(await root.locator('#matrixchart [data-kpm-zone-label=C]').evaluate(n=>{
   const label=n.getBBox(),zone=n.ownerSVGElement.querySelector('[data-quadrant=C]');
   return label.x>=+zone.getAttribute('x')-1&&label.x+label.width<=+zone.getAttribute('x')+ +zone.getAttribute('width')+1;
  }),'C级窄区域标签完整且不跨入B区');
 };
 const verifyPointTones=async()=>{
  const current=await snap(),nodes=await root.locator('#matrixchart [data-kpm-point]').evaluateAll(items=>items.map(n=>({id:n.dataset.kpmPoint,tone:n.dataset.kpmPointTone,opacity:n.getAttribute('fill-opacity')})));
  for(const node of nodes){
   const row=current.base.find(p=>p.spuId===node.id),matched=!!row.level&&ctx.brcProductOperatingMatch(row.level,row.assessment.current.profitRate);
   assert.equal(node.tone,!row.level?'unrated':matched?'matched':'unmatched');
   assert.equal(node.opacity,row.level&&!matched?'.28':'.95');
  }
  assert(!(await root.locator('.kpm-chart-legend').innerText()).includes('深色：'),'图例不显示深浅颜色说明文字');
 };
 await root.locator('[data-kpm-expand]').click();assert(await summary.isHidden());await verifyLabels();await verifyPointTones();
 await root.locator('.kpm-chart-zoom').screenshot({path:fileURLToPath(new URL('../../outputs/关键产品矩阵完整等级-检查.png',import.meta.url))});
 await root.locator('[data-kpm-expand]').click();
 for(const grade of ['S','A','B','C']){
  await root.locator('[data-kpm-grade='+grade+']').click();assert((await snap()).visible.every(p=>p.level===grade));
  await root.locator('[data-kpm-operating='+grade+']').click();
  const actual=await snap(),expected=actual.base.filter(p=>p.level===grade&&ctx.brcProductOperatingMatch(grade,p.assessment.current.profitRate)).map(p=>p.spuId).sort();
  assert.deepEqual(actual.visible.map(p=>p.spuId).sort(),expected);
  await verify();await root.locator('[data-kpm-operating='+grade+']').click();assert.equal((await snap()).grade,'all');
 }
 await root.locator('[data-kpm-summary-change=up]').click();assert.equal((await snap()).operating,null);assert((await snap()).visible.every(p=>p.assessment.change==='up'));
 await root.locator('[data-kpm-summary-change=up]').click();
 ctx.kpmGradeOrder=['S','A','B','C'];vm.runInContext(fs.readFileSync(new URL('../../src/modules/key-products/14-management-model.js',import.meta.url),'utf8'),ctx);
 const sample=(level,profit)=>({level,profitRate:profit,gsvCents:700000000,sales:1});
 const rows=[{spuId:'sample',level:'S',facts:{gsvCents:700000000,profitCents:100},assessment:{current:sample('S',16),previous:sample('S',10)}}];
 const independent=ctx.kpmManagementStructure(rows).find(row=>row.level==='S');assert.equal(independent.count,independent.before);assert.equal(independent.operating.count,1);assert.equal(independent.operating.before,0);
 for(const width of [1920,1440,1100,700,390]){
  await page.setViewportSize({width,height:1080});await verify();
  const [grade,operating]=await summary.getByRole('table').evaluateAll(tables=>tables.map(table=>table.getBoundingClientRect().toJSON()));
  if(width>=1100)assert(Math.abs(grade.top-operating.top)<1&&grade.right<=operating.left,'宽屏两张矩阵表左右对齐');
  else assert(grade.bottom<=operating.top,'窄屏两张矩阵表上下排列');
  assert(await root.locator('.kpm-sidebar').evaluate(node=>node.scrollWidth<=node.clientWidth+1),'横向滚动限制在表格区域');
 }
 await page.setViewportSize({width:1920,height:1080});
 fs.mkdirSync(new URL('../../outputs/',import.meta.url),{recursive:true});
 assert(await summary.isVisible());
 await root.locator('.kpm-structure-summary').screenshot({path:fileURLToPath(new URL('../../outputs/关键产品双指标卡片-检查.png',import.meta.url))});
 // SABC等级与经营标签使用统一来源，后台不再提供本地编辑入口。
 await page.evaluate(()=>{location.hash='#system-business-rules'});
 await page.locator('#business-rule-page').waitFor({state:'visible'});
 await page.locator('[data-brc-tab=new]').click();
 assert.equal(await page.locator('[data-brc-section-tab=grade]').count(),0);
 assert.equal(await page.locator('[data-brc-metric^="grades."]').count(),0);
 await page.evaluate(()=>location.hash='#matrix');
 await verifyNewPoolScope(page);
 console.log('通过：仅GSV评级、经营标签独立统计及环比、六卡筛选、五档宽度、无本地SABC编辑入口、出池边界与关键产品口径。');
}
