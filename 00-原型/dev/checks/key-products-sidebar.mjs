import {clearKeyProductFilters} from './key-products-default-filters.mjs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
export async function keyProductSidebar(page){
 await page.locator('a[href="#matrix"]').click();const root=page.locator('#matrix'),snapshot=()=>page.evaluate(()=>window.dashboardKeyProductsSnapshot());await clearKeyProductFilters(page);
 const original=await snapshot(),bands=[['under100',0,10000],['100-200',10000,20000],['200-300',20000,30000],['300-500',30000,50000],['500-1000',50000,100000],['over1000',100000,Infinity]];
 assert.equal(await root.locator('.matrixlayout>.kpm-sidebar>.kpm-management').count(),1);
 assert.equal(await root.locator('.kpm-statistics-layout>.kpm-price-distribution').count(),1);
 const assertOrder=async()=>assert.deepEqual(await root.locator('.matrixlayout').evaluate(e=>[...e.children].map(n=>n.classList.contains('kpm-statistics')?'statistics':n.classList.contains('kpm-sidebar')?'matrix':n.classList.contains('kpm-grade-overview')?'grades':'details')),['statistics','matrix','grades','details'],'产品统计在矩阵和明细之前');
 await assertOrder();
 assert.equal(await root.locator('.matrixlist [data-kpm-grade],.matrixlist #matrixtabs').count(),0,'删除下方重复等级筛选');
 const top=await root.locator('.matrixlayout').evaluate(el=>{const row=el.querySelector('.kpm-grade-overview').getBoundingClientRect(),cards=[...el.querySelectorAll('.kpm-structure-item')].map(n=>n.getBoundingClientRect()),body=el.querySelector('.kpm-sidebar').getBoundingClientRect();return {full:Math.abs(row.width-body.width)<1,sameRow:cards.every(r=>Math.abs(r.top-cards[0].top)<1),below:row.top>=body.bottom}});assert(top.full&&top.sameRow&&top.below,'六张卡在图表下方一行铺满宽度');
 assert.equal(await root.locator('[data-kpm-management-section=structure] .matrixplot').count(),1,'数量与矩阵位于同一结构分区');
 const parts=await root.locator('.kpm-management-section').evaluateAll(ns=>ns.map(n=>({key:n.dataset.kpmManagementSection,rect:n.getBoundingClientRect().toJSON()})));assert.deepEqual(parts.map(p=>p.key),['structure']);
 const desktopLayout=await root.evaluate(el=>{
  const blocks=['.kpm-statistics','.kpm-management','.matrixlist'].map(selector=>el.querySelector(selector).getBoundingClientRect());
  const charts=[...el.querySelectorAll('.kpm-statistics-layout>section')].map(chart=>chart.getBoundingClientRect());
  const center=node=>{const rect=node.getBoundingClientRect();return (rect.top+rect.bottom)/2};
  const [title,expand]=['.kpm-distribution h3','[data-kpm-expand]'].map(selector=>el.querySelector(selector));
  return {
   full:blocks.every(rect=>Math.abs(rect.width-blocks[0].width)<1),
   aligned:charts.length===2&&Math.abs(charts[0].top-charts[1].top)<1&&Math.abs(charts[0].bottom-charts[1].bottom)<1,
   expand:Math.abs(center(title)-center(expand))<1
  };
 });
 assert.deepEqual(desktopLayout,{full:true,aligned:true,expand:true});
 assert.equal(await root.locator('.kpm-management .kpm-grade-summary table').count(),2);
 assert.equal(await root.locator('.kpm-management .kpm-price-distribution').count(),0);

 const priceChart=root.locator('.kpm-price-distribution'),average=root.locator('.kpm-statistics-totals .kpm-price-average');
 assert.deepEqual(await priceChart.locator('.kpm-price-heading span').allTextContents(),['价格带','GSV','GSV占比','SPU 数','利润率']);
 assert.equal(await priceChart.locator('.kpm-price-average,.metric-help').count(),0);
 // 清空异动筛选后视口停在明细，先回到顶部指标并等待滚动事件完成。
 await average.evaluate(card=>card.scrollIntoView({block:'center',behavior:'instant'}));
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 assert(await average.isVisible());
 await average.locator('.metric-help').hover();
 const tooltip=page.locator('#metric-tooltip');
 await tooltip.waitFor({state:'visible'});
 assert.match(await tooltip.innerText(),/^计算规则\s+平均单价 = GSV ÷ 去退后销量$/);
 const counts=async rows=>{
  const total=rows.reduce((sum,p)=>sum+p.facts.gsvCents,0);
  const sales=rows.reduce((sum,p)=>sum+p.facts.netSales,0);
  const format=(value,digits)=>value.toLocaleString('zh-CN',{minimumFractionDigits:digits,maximumFractionDigits:digits});
  assert.equal(await average.locator('[data-kpm-price-actual]').textContent(),sales>0?format(Math.round(total/sales)/100,2)+'元':'—');
  const gap=sales>0?Math.round(total/sales)-18500:null;
  assert.equal(await average.locator('[data-kpm-price-target]').textContent(),'185元');
  assert.equal(await average.locator('[data-kpm-price-gap]').textContent(),gap===null?'—':(gap>0?'+':'')+format(gap/100,2)+'元');
  assert.equal(await average.locator('[data-kpm-price-gap]').getAttribute('class'),gap>0?'green':gap<0?'red':'');
  const bars=[];
  for(const [key,min,max] of bands){
   const items=rows.filter(p=>Number.isFinite(p.priceCents)&&p.priceCents>=min&&p.priceCents<max);
   const band=priceChart.locator('[data-kpm-price-band="'+key+'"]');
   assert.equal(Number(await band.getAttribute('data-price-count')),items.length);
   assert.equal(await band.locator('strong').textContent(),items.length?items.length+'个':'—');
   if(!items.length){
    assert.equal(await band.locator('.kpm-price-empty').innerText(),'暂无产品');
    assert.match(await band.locator('[data-kpm-price-margin].missing').innerText(),/^(—|--)$/);
    continue;
   }
   const gsv=items.reduce((n,p)=>n+p.facts.gsvCents,0),profit=items.reduce((n,p)=>n+p.facts.profitCents,0);
   assert.equal(await band.locator('[data-kpm-price-gsv]').innerText(),format(gsv/1000000,1)+'万');
   assert.equal(await band.locator('.kpm-gsv-track + [data-kpm-price-share]').innerText(),total>0?format(gsv/total*100,1)+'%':'—');
   assert.equal(await band.locator('[data-kpm-price-margin]').innerText(),gsv?format(profit/gsv*100,1)+'%':'—');
   bars.push([gsv,await band.locator('.kpm-gsv-track i').evaluate(el=>el.getBoundingClientRect().width)]);
  }
  const max=Math.max(0,...bars.map(([amount])=>amount)),longest=Math.max(0,...bars.map(([,width])=>width));
  if(max>0)assert(longest>0&&bars.every(([amount,width])=>Math.abs(width-Math.max(0,amount)/max*longest)<1),'价格带横条按 GSV 比例绘制');
 };
 // 趋势只作展示，价格带直接对照顶部完整日期范围。
 await counts(original.rows);
 for(const label of ['GSV','GSV占比','利润率']){await root.locator('.kpm-price-heading').getByText(label,{exact:true}).hover();await tooltip.waitFor({state:'hidden'});assert(await page.locator('#metric-tooltip').isHidden(),'悬浮价格带指标不显示提示：'+label)}
 for(const [key] of bands){const before=await snapshot();await root.locator('[data-kpm-price-band="'+key+'"]').click();assert.deepEqual(await snapshot(),before,'价格带条形只展示，不筛选明细');await counts(original.rows)}
 await root.locator('[data-kpm-grade=S]').click();await counts(original.rows);await clearKeyProductFilters(page);
 await root.locator('[data-kpm-filter=brand]').selectOption([original.rows[0].brand],{force:true});await counts(original.rows.filter(p=>p.brand===original.rows[0].brand));await clearKeyProductFilters(page);
 await root.locator('[data-time-mode=quarter]').click();await counts((await snapshot()).rows);await root.locator('[data-time-mode=day]').click();
 const initialHeight=await root.evaluate(e=>e.offsetHeight),cardHeight=await root.locator('.kpm-management').evaluate(e=>e.offsetHeight);
 assert.equal(await root.locator('[data-kpm-management-tab]').count(),0);assert.equal(await root.locator('.kpm-management-section:visible').count(),1,'只保留产品经营矩阵');
 const structureRows=await root.locator('.kpm-scale-metric[data-kpm-grade]').all();assert.deepEqual(await root.locator('.kpm-structure-level').allTextContents(),['S级','A级','B级','C级']);
 const facts=(await page.evaluate(()=>window.dashboardKeyProductManagementSnapshot())).structure;
 for(let i=0;i<structureRows.length;i++){
  const level=['S','A','B','C'][i],fact=facts.find(row=>row.level===level),row=structureRows[i];
  assert.equal(await row.locator('.kpm-structure-level').innerText(),level+'级');assert.equal(+(await row.locator('.kpm-structure-count').innerText()),fact.count);
  assert.equal(await row.locator('.kpm-structure-delta').innerText(),fact.count===fact.before?'持平':(fact.count>fact.before?'↑':'↓')+Math.abs(fact.count-fact.before));
 }
 assert.equal(await root.locator('.kpm-structure-item').count(),6);assert.equal(await root.locator('[data-kpm-grade=all]').count(),0);
 const content=root.locator('.kpm-management-body');
 const checkStructureFits=async()=>{assert(await content.evaluate(e=>e.scrollHeight<=e.clientHeight+1),'两区内容不需要内部滚动');assert.equal(await root.locator('.kpm-structure-item').count(),6);assert.equal(await root.locator('[data-kpm-management-section=structure] .kpm-management-rows').count(),0);assert(await root.locator('.kpm-structure-item').evaluateAll(ns=>ns.every(n=>n.scrollWidth<=n.clientWidth+1)),'等级数量及变化完整显示')};await checkStructureFits();
 const matrixBeforeGrade=await root.locator('#matrixchart svg').evaluate(svg=>svg.outerHTML);
 for(const grade of ['S','A','B','C']){const card=root.locator('.kpm-scale-metric[data-kpm-grade='+grade+']');await card.click();assert.equal((await snapshot()).grade,grade);assert((await snapshot()).visible.every(p=>p.level===grade));assert.equal(await root.locator('#matrixchart svg').evaluate(svg=>svg.outerHTML),matrixBeforeGrade,'切换等级不改变矩阵圆点、坐标及轴域');assert.equal(await card.getAttribute('aria-pressed'),'true');assert.equal(await root.locator('.kpm-scale-metric[data-kpm-grade] .kpm-structure-count').allTextContents().then(v=>v.map(Number).join(',')),facts.filter(f=>f.level!=='unrated').map(f=>f.count).join(','),'切换等级不改变其他卡片计数');await card.click();assert.equal((await snapshot()).grade,'all')}
 assert.equal(await root.locator('[data-kpm-grade=unrated]').count(),0,'移除右上角未分级入口');await root.locator('[data-kpm-grade=S]').click();await clearKeyProductFilters(page);assert.equal((await snapshot()).visible.length,original.visible.length);assert.equal(await root.locator('.kpm-management').evaluate(e=>e.offsetHeight),cardHeight);
 await root.locator('[data-kpm-grade=S]').click();const chartIds=await root.locator('#matrixchart circle').evaluateAll(ns=>ns.map(n=>n.dataset.kpmPoint).sort());
 await root.locator('[data-kpm-expand]').click();assert.deepEqual((await page.evaluate(()=>dashboardKeyProductZoomSnapshot())).points.sort(),chartIds,'放大图不继承等级卡');assert.equal(await root.locator('.kpm-chart-zoom .kpm-price-distribution,.kpm-chart-zoom .kpm-management').count(),0);assert.equal(await root.locator('.kpm-statistics-layout>.kpm-price-distribution').count(),1);await page.keyboard.press('Escape');assert.equal(await root.locator('.kpm-sidebar [data-kpm-management-section=structure]>.matrixplot').count(),1);await assertOrder();assert.equal(await root.locator('#matrixchart svg').evaluate(svg=>svg.outerHTML),matrixBeforeGrade,'关闭放大后恢复完整矩阵');await clearKeyProductFilters(page);
 for(const width of [1920,1100,390]){await page.setViewportSize({width,height:1080});assert(await root.locator('.kpm-sidebar').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'左侧卡片不溢出 '+width);assert(await root.locator('.kpm-price-distribution').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'价格带指标不溢出 '+width);assert(await root.locator('[data-kpm-price-band]').evaluateAll(ns=>ns.every(e=>e.scrollWidth<=e.clientWidth+1)),'价格带各行完整显示 '+width);await root.locator('.kpm-price-distribution').screenshot({path:fileURLToPath(new URL('../../outputs/key-product-price-metrics-'+width+'.png',import.meta.url))});await checkStructureFits();await root.locator('.kpm-management').screenshot({path:fileURLToPath(new URL('../../outputs/key-product-structure-'+width+'.png',import.meta.url))});}await page.setViewportSize({width:1920,height:1080});
 await root.locator('.kpm-sidebar').screenshot({path:fileURLToPath(new URL('../../outputs/key-products-sidebar.png',import.meta.url))});
 const target=(await snapshot()).visible[0];await root.locator('#matrixtable [data-kpm-detail="'+target.spuId+'"]').click();const detail=page.locator('.up-detail'),price=detail.locator('[data-up-guide-price]');await detail.waitFor();
 const guide=target.guidePriceCents;
 assert.equal(await price.innerText(),(guide/100).toFixed(2));assert.match(await detail.locator('.up-guide-price').innerText(),/指导价：[\s\S]*元/);
 const projectBox=await detail.locator('[data-up-project]').boundingBox(),priceBox=await price.boundingBox();assert(priceBox.y>projectBox.y,'指导价位于项目链接下方');
 const catalog=vm.runInNewContext(readFileSync(new URL('../../src/data/product-channel-prices.js',import.meta.url),'utf8')+'\nproductChannelPriceSamples');
 const checkDetailPrice=async platform=>{
  const end=await detail.getAttribute('data-up-end');
  const record=catalog[target.spuId]?.[platform]?.find(r=>r.from<=end);
  const base=JSON.parse(readFileSync(new URL('../../src/data/product-guide-prices.js',import.meta.url),'utf8').split('=')[1].split(';')[0])[target.spuId];
  const cents=record?Math.max(...record.skus.map(([v])=>v)):base;
  const actual=await price.innerText();
  if(actual!=='—')assert.equal(actual,(cents/100).toFixed(2));
 };
 for(const platform of ['抖音','天猫']){await detail.locator('#up-platform').selectOption(platform,{force:true});await checkDetailPrice(platform)}
 await page.locator('.up-detail-period [data-drawer-time-mode=month]').click();await checkDetailPrice('天猫');
 await detail.locator('.up-hero').screenshot({path:fileURLToPath(new URL('../../outputs/product-guide-price.png',import.meta.url))});
 await page.setViewportSize({width:390,height:844});assert(await detail.locator('.up-identity-row').evaluate(e=>e.scrollWidth<=e.clientWidth+1));assert(await price.isVisible());await page.locator('#close').click();await page.setViewportSize({width:1920,height:1080});
}
