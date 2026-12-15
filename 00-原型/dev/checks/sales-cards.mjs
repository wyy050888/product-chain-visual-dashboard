import assert from 'node:assert/strict';
import {setProductCenterRole} from './product-center-role-fixture.mjs';
const fixedBrands=['苏泊尔','美的','创维','海尔','康佳'];
const platforms=['抖音','快手','视频号','天猫','京东','拼多多'];
const scope=(page,index)=>page.locator('[data-ms-section="'+index+'"]');
const money=text=>parseFloat(text.replaceAll(',',''))*(text.includes('w')?1:1/10000);
export async function salesCards(page){
 await page.clock.setFixedTime(new Date('2026-10-10T04:00:00Z'));await page.reload({waitUntil:'domcontentloaded',timeout:30000});
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.locator('a[href="#sales"]').click();
 const snapshot=()=>page.evaluate(()=>dashboardSalesReviewSnapshot());
 const scopes=page.locator('#salescards .ms-scope-section:visible');
 assert.equal(await page.locator('#salescards [role="tab"]').count(),0);
 async function verifySections(){
  const data=await snapshot();
  assert.deepEqual(await scopes.locator('h3').allTextContents(),data.sections.map(({summary})=>summary.name));
  assert.match(await page.locator('#sales .sectionhead .ms-time-progress').innerText(),/^时间进度 /);
  for(const section of data.sections){
   const host=scope(page,section.index),summary=section.summary;
   const art=host.locator('.ms-scope-heading > .ms-scope-art[aria-hidden="true"]');
   assert.equal(await art.locator(section.index<0?'.ms-company-scope-glyph i':'svg[fill="none"]').count(),1);
   assert.deepEqual(await host.locator('[data-ms-group="gsv"] .ms-delta-label').allTextContents(),['差额'],'GSV 只展示差额');
   assert.doesNotMatch(await host.locator('[data-ms-group="scale"]').innerText(),/时间进度/,'卡片内不重复展示时间进度');
   assert.deepEqual(await host.locator('[data-ms-group="scale"] .ms-delta-label').allTextContents(),['偏差']);
   assert.equal(await host.getByText('其他品牌',{exact:true}).count(),0);
   assert.equal(await host.locator('.ms-platform-label>img').count(),6,'六个平台复用现有图标');
   assert.equal(await host.locator('.ms-brand-label>img').count(),5,'五品牌均展示独立Logo');
   await host.locator('.ms-brand-label>img,.ms-platform-label>img').evaluateAll(nodes=>Promise.all(nodes.map(img=>img.decode())));
   assert(await host.locator('.ms-brand-label>img').evaluateAll(nodes=>nodes.length===5&&nodes.every(img=>img.naturalWidth>=128&&img.naturalWidth===img.naturalHeight&&img.getBoundingClientRect().width===28&&getComputedStyle(img).objectFit==='contain')),'五品牌使用原生方形素材并保持原比例');
   assert(await host.locator('.ms-brand-label>img,.ms-platform-label>img').evaluateAll(nodes=>nodes.every(img=>img.naturalWidth>0&&img.getBoundingClientRect().height===28)),'两侧图标加载成功且保持等高');
   assert(await host.locator('.ms-brand-label,.ms-platform-label').evaluateAll(nodes=>nodes.every(node=>{const img=node.querySelector('img').getBoundingClientRect(),text=node.querySelector('span').getBoundingClientRect();return text.left>=img.right+7&&Math.abs(text.top+text.height/2-img.top-img.height/2)<1&&node.scrollWidth<=node.clientWidth+1})),'图标名称垂直居中且不重叠');
   const level=await host.evaluate(node=>{const style=s=>getComputedStyle(node.querySelector(s));const actual=style('.ms-gsv-actual'),target=style('.ms-gsv-target');return {actualWeight:+actual.fontWeight,targetWeight:+target.fontWeight,actualColor:actual.color,targetColor:target.color,targetCard:parseFloat(style('[data-ms-metric="target"]').fontSize),actualCard:parseFloat(style('[data-ms-metric="sale"]').fontSize),scale:parseFloat(style('[data-ms-metric="scaleRate"]').fontSize)}});
   assert(level.actualWeight>level.targetWeight&&level.actualColor!==level.targetColor,'表格实际和目标层级区分');assert(level.actualCard>level.targetCard&&level.scale>=level.actualCard,'卡片实际值与规模达成率层级');
   assert.deepEqual([...new Set(await host.locator('.ms-gsv-cell .ms-delta-label').allTextContents())],['差额'],'保留差额表达');
   assert.deepEqual(await host.locator('.ms-scope-label').allTextContents(),['实际 / 目标 GSV','实际 / 目标利润率','规模达成率','SKU 总数']);
   assert.deepEqual(await host.locator('.ms-summary-group').evaluateAll(nodes=>nodes.map(node=>[...node.querySelectorAll('[data-ms-metric]')].map(metric=>metric.dataset.msMetric))),[['sale','target'],['actualMargin','targetMargin'],['scaleRate'],['sku']],'指标按业务分组');
   for(const key of ['sale','target','actualMargin','targetMargin','scaleRate','sku'])assert.equal(Number(await host.locator('[data-ms-metric="'+key+'"]').getAttribute('data-value')),summary[key],'指标卡与原汇总同源 '+summary.name+'/'+key);
   const progress=host.locator('[data-ms-group="scale"] [role="progressbar"]');
   assert.equal(Number(await progress.getAttribute('aria-valuenow')),summary.scaleRate,'卡片保留规模达成进度');
   assert.match(await progress.getAttribute('aria-valuetext'),/时间进度.*规模达成.*偏差/);
   assert(Math.abs(await progress.locator('.ms-time-marker').evaluate(node=>parseFloat(node.style.left))-summary.progress)<.0001,'时间进度标记与当前期间一致');
   assert(await progress.evaluate(node=>node.getBoundingClientRect().width>0&&node.getBoundingClientRect().height>=5),'规模进度条实际可见');
   for(const view of ['brand','platform']){
    const table=host.locator('[data-ms-breakdown-view="'+view+'"]'),names=view==='brand'?fixedBrands:platforms;
    for(const key of ['sale','target','gross','targetGross','sku'])assert(Math.abs(section[view].reduce((sum,row)=>sum+row[key],0)-summary[key])<.001,'分组汇总守恒 '+summary.name+'/'+view+'/'+key);
    if(view==='brand'&&section.index>=0){
     const expected=fixedBrands.map(name=>section.brand.find(row=>row.name===name));
     assert.deepEqual(await table.locator('thead th').allTextContents(),['分品牌','实际 / 目标GSV','GSV占比','实际 / 目标利润率','规模达成']);
     assert.deepEqual(await table.locator('tbody th').allTextContents(),expected.map(row=>row.name));
     for(const [index,row] of expected.entries()){
      const item=table.locator('tbody tr').nth(index);
      for(const key of ['sale','target'])assert(Math.abs(money(await item.locator('.ms-gsv-'+(key==='sale'?'actual':'target')).innerText())-row[key])<.051);
      const share=row.sale/summary.sale*100;
      assert.equal(await item.locator('.ms-brand-share-value').innerText(),share.toFixed(1)+'%');
      assert.equal(await item.locator('.ms-brand-share-bar').count(),0,'品牌 GSV 占比只展示百分比');
      assert.equal(await item.locator('.ms-margin-actual').innerText(),(row.gross/row.sale*100).toFixed(1)+'%');
      assert.equal(await item.locator('.ms-margin-target').innerText(),row.targetMargin.toFixed(1)+'%');
      assert.equal(parseFloat(await item.locator('.ms-margin-cell small span:last-child').innerText()),Number(row.marginGap.toFixed(1)));
      assert.equal(await item.locator('.ms-scale-main strong').innerText(),row.scaleRate.toFixed(1)+'%');
      assert.equal(Number(await item.locator('[role="progressbar"]').getAttribute('aria-valuenow')),row.scaleRate);
      assert.equal(parseFloat(await item.locator('.ms-scale-cell small span:last-child').innerText()),Number(row.scaleDeviation.toFixed(1)));
     }
     continue;
    }
    assert.deepEqual(await table.locator('thead th').allTextContents(),[view==='brand'?'分品牌':'分平台','实际 / 目标GSV','实际 / 目标利润率','规模达成'],'维度标题并入表头，字段使用固定名称');
    assert.deepEqual(await table.locator('tbody th').allTextContents(),names,'固定品牌及六平台同时展示');
    const shown=await table.locator('tbody tr').evaluateAll(nodes=>nodes.map(node=>({name:node.querySelector('th').textContent,sale:node.querySelector('.ms-gsv-actual').textContent,target:node.querySelector('.ms-gsv-target').textContent,gap:node.querySelector('.ms-gsv-cell>small span:last-child').textContent,margin:node.querySelector('.ms-margin-actual').textContent,targetMargin:node.querySelector('.ms-margin-target').textContent,marginGap:node.querySelector('td:nth-child(3)>small span:last-child').textContent,scale:node.querySelector('.ms-scale-main>strong').textContent,deviation:node.querySelector('.ms-scale-cell>small span:last-child').textContent,progress:Number(node.querySelector('.ms-scale-main [role="progressbar"]').getAttribute('aria-valuenow')),marker:parseFloat(node.querySelector('.ms-scale-main .ms-time-marker').style.left)})));
    for(const item of shown){
     const row=section[view].find(row=>row.name===item.name);
     for(const key of ['sale','target','gap'])assert(Math.abs(money(item[key])-row[key])<.051,'实际/目标及差额沿用对应链群 '+key);
     assert.equal(item.margin,row.actualMargin.toFixed(1)+'%');assert.equal(item.targetMargin,row.targetMargin.toFixed(1)+'%','目标利润率读取同范围目标');assert.equal(item.scale,row.scaleRate.toFixed(1)+'%');
     assert.equal(parseFloat(item.marginGap),Number(row.marginGap.toFixed(1)));assert.equal(parseFloat(item.deviation),Number(row.scaleDeviation.toFixed(1)));
     assert.equal(item.progress,row.scaleRate);assert(Math.abs(item.marker-row.progress)<.0001,'同行进度条保留时间进度');
    }
   }
  }
 }
 for(const [mode,value] of [['month','10'],['month','9'],['quarter','3'],['year',null]]){
  await page.locator('#time-sales [data-time-mode="'+mode+'"]').click();if(value)await page.locator('#time-sales [data-time-value]').selectOption(value);
  const facts=await page.evaluate(()=>({snapshot:dashboardSalesReviewSnapshot(),series:dashboardSalesTrendSnapshot(-1)}));
  const days=await page.evaluate(()=>window.dashboardSalesTrendSnapshot(-1,true));
  const firstMonth=mode==='year'?1:mode==='quarter'?(Number(value)-1)*3+1:Number(value);
  const start=facts.snapshot.period.year+'-'+String(firstMonth).padStart(2,'0')+'-01';
  assert(Math.abs(days.filter(r=>r.date>=start).reduce((n,r)=>n+r.value,0)-facts.snapshot.company.sale)<.001);
  assert(facts.series.every(r=>r.date<='2026-10-10'));
  if(mode==='quarter'){assert.equal(facts.series.length,24);assert.equal(facts.series[0].date,'2026-04-20')}
  if(mode==='year'){assert.equal(facts.series.length,24);assert.equal(facts.series[0].date,'2024-11-01')}
  for(const index of [-1,0,1,2,3]){
   const data=await page.evaluate(i=>({buckets:window.dashboardSalesTrendSnapshot(i),days:window.dashboardSalesTrendSnapshot(i,true)}),index);
   assert.equal(data.buckets.reduce((n,b)=>n+(Date.parse(b.end)-Date.parse(b.date))/86400000+1,0),data.days.length);
   for(const bucket of data.buckets){
    const days=data.days.filter(r=>r.date>=bucket.date&&r.date<=bucket.end),sale=days.reduce((n,r)=>n+r.value,0),gross=days.reduce((n,r)=>n+r.gross,0);
    assert(Math.abs(bucket.value-sale)<1e-8);assert(Math.abs(bucket.gross-gross)<1e-8);assert(Math.abs(bucket.margin-gross/sale*100)<1e-8);
   }
  }
  const {company:total,chains,brands,channels}=facts.snapshot;
  assert.deepEqual(channels.map(r=>r.name),platforms);
  for(const group of [chains,brands,channels])for(const key of ['sale','target','gross','targetGross','expense','netSales','salesUnits','sku'])assert(Math.abs(group.reduce((n,r)=>n+r[key],0)-total[key])<.001,'同范围合计守恒 '+key);
  for(const row of [total,...chains,...brands,...channels]){
   for(const key of ['sale','target','actualMargin','targetMargin','gap','marginGap','scaleRate','scaleDeviation','feeRate','expense','netSales','salesUnits','sku'])assert(Number.isFinite(row[key]),row.name+' '+key);
   assert(Number.isInteger(row.salesUnits)&&row.salesUnits>=row.netSales);
   assert(row.gsvRate<=100&&row.scaleRate<=100);
   assert(Math.abs(row.gsvDeviation-(row.gsvRate-facts.snapshot.progress))<1e-9);
   assert(Math.abs(row.scaleDeviation-(row.scaleRate-facts.snapshot.progress))<1e-9);
  }

  await verifySections();
 }
 const scroll=page.locator('.ms-sections-host');
 await page.locator('#time-sales [data-time-mode="quarter"]').click();
 assert.equal(await scroll.evaluate(node=>node.scrollTop),0,'不生成区域纵向滚动');
 await page.locator('#time-sales [data-time-value]').selectOption('3');
 assert.equal((await snapshot()).company.gap,1346);
 assert.match(await scope(page,-1).locator('[data-ms-group="gsv"] small').innerText(),/1346/);
 for(const width of [1920,1440,1280,1101,1024,800,600,390,320]){
  await page.setViewportSize({width,height:1080});
  assert(await scopes.evaluateAll(nodes=>nodes.length===5&&nodes.every((node,index)=>!index||node.getBoundingClientRect().top>nodes[index-1].getBoundingClientRect().bottom)),'五个范围上下平铺 '+width);
  for(const index of [-1,3]){
   const section=scope(page,index);
   assert(await scroll.evaluate(node=>node.scrollWidth<=node.clientWidth+2&&node.scrollHeight<=node.clientHeight+1),'销售区域不产生溢出 '+width);
   assert(await section.evaluate(node=>{
    const band=node.querySelector('.ms-scope-overview'),tables=node.querySelector('.ms-scope-tables');
    const bounds=node.getBoundingClientRect(),metrics=band.getBoundingClientRect(),details=tables.getBoundingClientRect();
    const flush=Math.abs(metrics.bottom-details.top)<1&&Math.abs(metrics.width-details.width)<1&&Math.abs(details.width-node.clientWidth)<1&&Math.abs(details.bottom-bounds.bottom+1)<1;
    const connected=[...node.querySelectorAll('.ms-summary-group,.ms-table-scroll')].every(part=>getComputedStyle(part).borderRadius==='0px');
    return flush&&connected&&getComputedStyle(node).borderTopWidth==='1px';
   }),'指标带和明细共用一张卡片 '+width);
   if(width>=1440){
    const positions=await section.evaluate(node=>{
     const group=name=>node.querySelector('[data-ms-group="'+name+'"]');
     const aligned=['gsv','margin','scale'].every(name=>{
      const metric=group(name),value=metric.querySelector('.ms-scope-number').getBoundingClientRect();
      const delta=metric.querySelector('.ms-scope-delta').getBoundingClientRect();
      return delta.left>value.right&&delta.top>=value.top&&delta.bottom<=value.bottom;
     });
     return {aligned,barWidth:group('scale').querySelector('.ms-progress').getBoundingClientRect().width};
    });
    assert(positions.aligned,'差额和规模偏差与对应数值同行 '+width);
    if(width===1920)assert(positions.barWidth>=190,'宽屏规模达成进度条留足空间');
   }
   const brand=section.locator('[data-ms-breakdown-view="brand"] .ms-table-scroll');
   const platform=section.locator('[data-ms-breakdown-view="platform"] .ms-table-scroll');
   const [left,right]=await Promise.all([brand.boundingBox(),platform.boundingBox()]);
   for(const table of [brand,platform]){
    assert(await table.locator('tbody tr').evaluateAll(rows=>rows.every(row=>row.getBoundingClientRect().height>=72)),'两张明细表的行高至少为 72px');
   }
   if(width>1100){
    assert(Math.abs(left.y-right.y)<1&&Math.abs(left.x+left.width-right.x)<=1.1,'桌面双表以一条分隔线衔接');
    const [title,metrics]=await Promise.all([section.locator('.ms-scope-heading').boundingBox(),section.locator('.ms-scope-metrics').boundingBox()]);
    assert(Math.abs(title.y-metrics.y)<1&&title.x+title.width<=metrics.x+1,'标题栏在指标左侧');
    const initial=await platform.evaluate(node=>{
     node.scrollTop=0;
     const bottom=node.getBoundingClientRect().top+node.clientHeight;
     const rows=[...node.querySelectorAll('tbody tr')].map(row=>row.getBoundingClientRect());
     return {visible:rows.filter(row=>row.bottom<=bottom+1).length,sixthHidden:rows[5].top>=bottom-1};
    });
    assert.deepEqual(initial,{visible:5,sixthHidden:true},'右侧初始完整展示五个平台 '+width);
    const end=await platform.evaluate(node=>{
     node.scrollTop=node.scrollHeight;
     const top=node.getBoundingClientRect().top,bottom=top+node.clientHeight;
     const header=node.querySelector('thead th').getBoundingClientRect();
     const last=node.querySelector('tbody tr:last-child').getBoundingClientRect();
     return node.scrollTop>0&&Math.abs(header.top-top)<1&&last.bottom<=bottom+1&&last.top>=header.bottom;
    });
    assert(end,'平台表滚动后可完整查看第六个平台，表头保持可见');
    await platform.evaluate(node=>node.scrollTop=0);
   }else{
    assert(right.y>=left.y+left.height,'窄屏双表上下排列');
    assert(await platform.evaluate(node=>node.scrollHeight<=node.clientHeight+1),'窄屏平台表自然展开');
   }
   const clipped=await section.locator('.ms-summary-group,.ms-scope-number,.ms-scope-delta,.ms-gsv-pair,.ms-margin-pair,.ms-scale-main,.ms-brand-share-value').evaluateAll(nodes=>nodes.filter(node=>node.scrollWidth>node.clientWidth+2).map(node=>({class:node.className,text:node.textContent,width:node.clientWidth,content:node.scrollWidth})));
   assert.deepEqual(clipped,[],'数值、指标卡与进度条不挤压 '+width+'px / '+index);
  }
 }
 await page.setViewportSize({width:1920,height:1080});assert(await page.locator('#overlay').isHidden());
 await page.goto(new URL('产品中心.html',page.url()).href);
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.locator('a[href="#dp-sales"]').click();
 assert.equal(await scopes.count(),5,'产品中心复用五张销售卡片');
 await setProductCenterRole(page,'owner');
 await page.locator('a[href="#dp-sales"]').click();
 assert.equal(await scopes.count(),1,'单链群角色直接展示授权范围');
 assert.deepEqual(await page.locator('#sales [data-ms-section]').evaluateAll(nodes=>nodes.map(node=>node.dataset.msSection)),['2']);
 assert.equal(await scope(page,2).locator('[data-ms-breakdown-view="platform"]').isVisible(),true);
 assert.equal((await snapshot()).breakdown.index,2);
 console.log('通过：五个范围上下平铺、单卡指标和双表、固定表头、品牌占比及宽窄屏');
}
