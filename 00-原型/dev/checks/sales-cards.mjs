import assert from 'node:assert/strict';
import {setProductCenterRole} from './product-center-role-fixture.mjs';
const fixedBrands=['苏泊尔','美的','创维','海尔','康佳'];
const platforms=['抖音','快手','视频号','天猫','京东','拼多多'];
const scope=(page,index)=>page.locator('[data-ms-section="'+index+'"]');
const closeTo=(text,value)=>assert(Math.abs(parseFloat(text.replaceAll(',',''))-value)<.0051,text+' ≠ '+value);
const tone=n=>n< -10?'red':n<0?'orange':'green';
function expectedBrands({brand,summary}){
 const main=fixedBrands.map(name=>brand.find(row=>row.name===name));
 const remainder=key=>summary[key]-main.reduce((sum,row)=>sum+row[key],0);
 const sale=remainder('sale'),target=remainder('target'),gross=remainder('gross');
 const targetGross=brand.filter(row=>!fixedBrands.includes(row.name)).reduce((sum,row)=>sum+row.target*row.targetMargin/100,0);
 const actualMargin=gross/sale*100,targetMargin=targetGross/target*100,scaleRate=Math.min(100,gross/targetGross*100);
 return [...main,{name:'其他',sale,target,gap:target-sale,actualMargin,targetMargin,gross,marginGap:actualMargin-targetMargin,scaleRate,scaleDeviation:scaleRate-summary.progress}];
}
export async function salesCards(page){
 await page.clock.setFixedTime(new Date('2026-10-10T04:00:00Z'));await page.reload({waitUntil:'domcontentloaded',timeout:30000});
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.locator('a[href="#sales"]').click();
 const snapshot=()=>page.evaluate(()=>dashboardSalesReviewSnapshot());
 const scopes=page.locator('#salescards .ms-scope-section:visible');
 const toggle=page.locator('#sales .sectionhead .ms-breakdown-toggle');
 const tables=scopes.locator('.ms-scope-breakdown:visible');
 assert.equal(await toggle.innerText(),'收起品牌与平台');
 assert.equal(await tables.count(),10);
 await toggle.click();
 assert.equal(await toggle.innerText(),'展开品牌与平台');
 assert.equal(await tables.count(),0);
 assert.equal(await scopes.locator('.ms-scope-overview:visible').count(),5);
 await page.locator('#time-sales [data-time-mode="quarter"]').click();
 assert.equal(await toggle.getAttribute('aria-expanded'),'false');
 assert.equal(await tables.count(),0);
 await toggle.press('Enter');
 assert.equal(await toggle.getAttribute('aria-expanded'),'true');
 assert.equal(await tables.count(),10);
 await page.locator('#time-sales [data-time-mode="month"]').click();
 assert.equal(await page.locator('#salescards [role="tab"]').count(),0);
 async function verifySections(){
  const data=await snapshot();
  assert.deepEqual(await scopes.locator('h3').allTextContents(),data.sections.map(({summary})=>summary.name));
  assert.match(await page.locator('#sales .sectionhead .ms-time-progress').innerText(),/^时间进度 /);
  for(const section of data.sections){
   const host=scope(page,section.index),summary=section.summary;
   const art=host.locator('.ms-scope-heading > .ms-scope-art[aria-hidden="true"]');
   assert.equal(await art.locator('svg[fill="none"]').count(),1);
   assert.deepEqual(await host.locator('[data-ms-group="gsv"] .ms-delta-label').allTextContents(),['差额'],'GSV 只展示差额');
   assert.equal((await host.locator('[data-ms-group="scaleRate"]').innerText()).includes('时间进度'),section.index<0);
   assert.deepEqual(await host.locator('[data-ms-group="scaleRate"] .ms-delta-label').allTextContents(),['偏差']);
   assert.equal(await host.getByText('其他品牌',{exact:true}).count(),1);
   assert.equal(await host.locator('.ms-platform-label>img').count(),6,'六个平台复用现有图标');
   assert.equal(await host.locator('.ms-brand-label>img').count(),5,'五品牌均展示独立Logo');
   await host.locator('.ms-brand-label>img,.ms-platform-label>img').evaluateAll(nodes=>Promise.all(nodes.map(img=>img.decode())));
   assert(await host.locator('.ms-brand-label>img').evaluateAll(nodes=>nodes.length===5&&nodes.every(img=>img.naturalWidth>=128&&img.naturalWidth===img.naturalHeight&&img.getBoundingClientRect().width===24&&getComputedStyle(img).objectFit==='contain')),'五品牌使用原生方形素材并保持原比例');
   assert(await host.locator('.ms-brand-label>img,.ms-platform-label>img').evaluateAll(nodes=>nodes.every(img=>img.naturalWidth>0&&img.getBoundingClientRect().height===24)),'两侧图标加载成功且保持等高');
   assert(await host.locator('.ms-brand-label,.ms-platform-label').evaluateAll(nodes=>nodes.every(node=>{const img=node.querySelector('img').getBoundingClientRect(),text=node.querySelector('span').getBoundingClientRect();return text.left>=img.right+7&&Math.abs(text.top+text.height/2-img.top-img.height/2)<1&&node.scrollWidth<=node.clientWidth+1})),'图标名称垂直居中且不重叠');
   const values=await host.locator('[data-ms-metric]').evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>[n.dataset.msMetric,Number(n.dataset.value)])));
   for(const key of ['sale','target','actualMargin','targetMargin','scaleRate','gsvRate','sku'])assert.equal(values[key],summary[key],'汇总同源 '+key);
   for(const key of ['gsv','scale']){
    const progress=host.locator('[data-ms-group="'+key+'Rate"] [role="progressbar"]');
    assert.equal(Number(await progress.getAttribute('aria-valuenow')),summary[key+'Rate']);
    assert.match(await progress.getAttribute('aria-valuetext'),/时间进度.*达成率.*偏差/);
    assert(Math.abs(await progress.locator('.ms-time-marker').evaluate(node=>parseFloat(node.style.left))-summary.progress)<.0001);
    assert(await progress.evaluate(node=>node.getBoundingClientRect().width>0&&node.getBoundingClientRect().height>=5),'汇总进度条实际可见');
    assert(await progress.evaluate((node,signal)=>{
     const fill=getComputedStyle(node.querySelector('i'));
     const reference=document.createElement('span');
     reference.style.backgroundColor='var(--'+signal+')';
     document.body.append(reference);
     const expected=getComputedStyle(reference).backgroundColor;
     reference.remove();
     return fill.backgroundImage==='none'&&fill.backgroundColor===expected;
    },tone(summary[key+'Deviation'])),summary.name+' '+key+' 达成率进度条按偏差判色');
   }
   const deltas=await host.locator('.ms-scope-delta>span:last-child').evaluateAll(nodes=>nodes.map(n=>[n.innerText,n.className]));
   const signals=[summary.gsvDeviation,summary.gsvDeviation,summary.marginGap,summary.scaleDeviation];
   assert.deepEqual(deltas.map(d=>d[1]),signals.map(tone));
   deltas.forEach(([text],i)=>closeTo(text,i?signals[i]:summary.sale-summary.target));
   for(const view of ['brand','platform']){
    const table=host.locator('[data-ms-breakdown-view="'+view+'"]'),brand=view==='brand',share=brand&&section.index>=0;
    const expected=brand?expectedBrands(section):section.platform;
    for(const key of ['sale','target','gross','targetGross','sku'])assert(Math.abs(section[view].reduce((sum,row)=>sum+row[key],0)-summary[key])<.001,'分组汇总守恒 '+summary.name+'/'+view+'/'+key);
    assert.deepEqual(await table.locator('thead th').allTextContents(),[brand?'分品牌':'分平台','实际 / 目标 GSV（万）',...(share?['GSV 占比']:[]),'GSV 达成率','实际 / 目标利润率','规模达成率']);
    assert.deepEqual(await table.locator('tbody th').allTextContents(),brand?[...fixedBrands,'其他品牌']:platforms);
    const shown=await table.locator('tbody tr').evaluateAll(nodes=>nodes.map(tr=>{
     const bar=tr.querySelector('[role="progressbar"]');
     return {values:[...tr.querySelectorAll('.ms-row-value strong')].map(n=>n.innerText),
      targets:[...tr.querySelectorAll('.ms-target')].map(n=>n.innerText.replace('/','').trim()),
      share:tr.querySelector('.ms-brand-share-value')?.innerText,
      diff:[...tr.querySelectorAll('small span:last-child')].map(n=>[n.innerText,n.className]),
      colors:[...tr.querySelectorAll('.ms-rate')].map(n=>getComputedStyle(n).color),
      progress:Number(bar.getAttribute('aria-valuenow')),marker:parseFloat(bar.querySelector('b').style.left)};
    }));
    for(const [i,row] of expected.entries()){
     const item=shown[i],gsvRate=Math.min(100,row.sale/row.target*100);
     assert.deepEqual(item.colors,['rgb(0, 0, 0)','rgb(0, 0, 0)']);
     [row.sale,gsvRate,row.actualMargin,row.scaleRate].forEach((n,k)=>closeTo(item.values[k],n));
     closeTo(item.targets[0],row.target);closeTo(item.targets[1],row.targetMargin);
     if(share)assert.equal(item.share,(row.sale/summary.sale*100).toFixed(1)+'%');
     const deviation=gsvRate-summary.progress;
     assert.deepEqual(item.diff.map(d=>d[1]),[deviation,deviation,row.marginGap,row.scaleDeviation].map(tone));
     [row.sale-row.target,deviation,row.marginGap,row.scaleDeviation].forEach((n,k)=>closeTo(item.diff[k][0],n));
     assert(Math.abs(item.progress-row.scaleRate)<1e-8&&Math.abs(item.marker-summary.progress)<.0001);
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
 assert.match(await scope(page,-1).locator('[data-ms-group="gsv"] .ms-scope-delta').innerText(),/-1,346.00万/);
 for(const width of [1920,1440,1280,1101,1024,800,600,390,320]){
  await page.setViewportSize({width,height:1080});
  assert(await scopes.evaluateAll(nodes=>nodes.length===5&&nodes.every((node,index)=>!index||node.getBoundingClientRect().top>nodes[index-1].getBoundingClientRect().bottom)),'五个范围上下平铺 '+width);
  for(const index of [-1,3]){
   const section=scope(page,index);
   assert(await scroll.evaluate(node=>node.scrollWidth<=node.clientWidth+2&&node.scrollHeight<=node.clientHeight+1),'销售区域不产生溢出 '+width);
   const size=await section.evaluate(node=>node.clientWidth);
   if(index<0&&size>1100)assert.equal(await section.locator('.ms-scope-metrics>*').evaluateAll(nodes=>nodes.filter(n=>getComputedStyle(n).backgroundImage.includes('.svg')).length),3);
   for(const group of ['scaleRate','gsvRate']){
    const bar=section.locator('[data-ms-group="'+group+'"] .ms-progress');
    assert(await bar.evaluate(n=>n.getBoundingClientRect().width>=25&&n.getBoundingClientRect().height>=5),'必须显示进度条 '+group+' '+width);
   }
   const brand=section.locator('[data-ms-breakdown-view="brand"] .ms-table-scroll');
   const platform=section.locator('[data-ms-breakdown-view="platform"] .ms-table-scroll');
   const [left,right]=await Promise.all([brand.boundingBox(),platform.boundingBox()]);
   for(const table of [brand,platform]){
    assert.equal(await table.locator('tbody tr').count(),6);
    assert(await table.evaluate(node=>node.scrollHeight<=node.clientHeight+1),'六行全部展开，无内部纵向滚动 '+width);
    assert(await table.locator('tbody tr').evaluateAll(rows=>rows.every(row=>row.getBoundingClientRect().height>=52)),'两张明细表的行高至少为 52px');
    assert(await table.locator('.ms-scale-cell .ms-row-value').evaluateAll(rows=>{
     const trackWidth=rows[0].querySelector('.ms-progress').getBoundingClientRect().width;
     return rows.every(row=>{
      const cell=row.getBoundingClientRect(),bar=row.querySelector('.ms-progress').getBoundingClientRect(),rate=row.querySelector('.ms-rate').getBoundingClientRect();
      return Math.abs(bar.left-cell.left)<1&&Math.abs(rate.right-cell.right)<1&&bar.width===trackWidth&&bar.width>0&&bar.right<rate.left;
     });
    }),'规模达成率进度条等宽靠左，数值靠右 '+width);
   }
   if(size>1130){
    assert(Math.abs(left.y-right.y)<1&&right.x>=left.x+left.width,'桌面双表左右排列');
    assert(Math.abs(left.height-right.height)<1,'桌面双表六行等高对齐 '+width);
   }else{
    assert(right.y>=left.y+left.height,'窄屏双表上下排列');
   }
   const clipped=await section.locator('.ms-summary-group,.ms-scope-number,.ms-scope-delta,.ms-row-value,.ms-scope-table th,.ms-scope-table td,.ms-scope-heading').evaluateAll(nodes=>nodes.filter(node=>node.scrollWidth>node.clientWidth+2).map(node=>({class:node.className,text:node.textContent,width:node.clientWidth,content:node.scrollWidth})));
   assert.deepEqual(clipped,[],'数值、指标卡与进度条不挤压 '+width+'px / '+index);
  }
 }
 await page.setViewportSize({width:1920,height:1080});assert(await page.locator('#overlay').isHidden());
 const storageKey='product-chain-sales-targets-v1';
 const oldSales=await page.evaluate(k=>localStorage.getItem(k),storageKey);
 try{
  // 目标管理不再提供销售编辑页，销售卡片仍读取已保存的目标。
  await page.evaluate(key=>{
   const months=Array.from({length:4},()=>Array(12).fill(300000));
   const record={months,profitRates:{公司整体:25},operators:{公司整体:{margin:'lte'}}};
   localStorage.setItem(key,JSON.stringify({version:1,years:{2026:record}}));
  },storageKey);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
  const {company}=await snapshot();
  assert.equal(company.targetMargin,25);
  assert(Number.isFinite(company.actualMargin));
  assert.equal(company.marginMissed,company.actualMargin<25,'旧的上限配置不能反转利润率目标方向');
 }finally{
  await page.evaluate(([k,v])=>v===null?localStorage.removeItem(k):localStorage.setItem(k,v),[storageKey,oldSales]);
 }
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
 console.log('通过：五个范围上下平铺、公司三卡、品牌平台双表、进度条、差额偏差及判灯及宽窄屏');
}
