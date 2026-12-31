import assert from 'node:assert/strict';

export async function newGsvShare(page){
 await page.clock.setFixedTime(new Date('2026-12-11T04:00:00Z'));
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready',null,{timeout:60000});
 let sample;
 async function read(module){
  const isNew=module==='new',root=page.locator('#'+module),time=page.locator('#time-'+module);
  await page.locator('a[href="#'+module+'"]').click();
  if(!isNew)await root.locator('[data-kpm-scope="all"]').click();
  await time.locator('[data-time-mode="month"]').click();
  await time.locator('[data-time-value]').selectOption('9',{force:true});
  // 仅用快照选取有业绩的筛选组合，占比分别读取新品卡片和产品管理当月趋势值。
  if(isNew)sample=await page.evaluate(()=>{
   const {brand,season,category}=window.dashboardNewProductsSnapshot().filtered.find(p=>p.inNewPool&&p.developmentType==='自研'&&p.current.gsvCents>0);
   return {brand,season,category};
  });
  const share=isNew?root.locator('#newtop [data-nsp-operating="share"] strong'):
   root.locator('#kpt-extra .kpt-row').filter({hasText:'新品 GSV 占比'}).locator('[data-latest]');
  const choose=(key,value)=>root.locator(isNew?'[data-nsp-'+key+'="'+value+'"]':
   '[data-kpm-scope-filter="'+(key==='project'?'projectType':key)+'"][data-kpm-scope-value="'+value+'"]').click();
  const values={全部:await share.textContent()};
  for(const type of ['自研','自选','产品迭代']){
   await choose('project',type);
   values[type]=await share.textContent();
  }
  await choose('project','all');
  await root.locator(isNew?'[data-nsp-filter="brand"]':'[data-kpm-filter="brand"]').selectOption(sample.brand,{force:true});
  values.品牌=await share.textContent();
  await choose('season',sample.season);
  values.品牌及季品=await share.textContent();
  await choose('category',sample.category);
  values.品牌季品及链群=await share.textContent();
  await choose('season','all');
  await choose('project','自研');
  values.品牌链群及自研=await share.textContent();
  if(isNew){
   const {filtered,shareFacts}=await page.evaluate(()=>window.dashboardNewProductsSnapshot());
   const self=filtered.filter(p=>p.inNewPool&&p.brand===sample.brand&&p.category===sample.category&&p.developmentType==='自研');
   assert(shareFacts.newGsv>0&&shareFacts.totalGsv>=shareFacts.newGsv);
   assert.equal(shareFacts.newGsv,self.reduce((sum,p)=>sum+p.current.gsvCents,0));
  }else{
   await choose('category','all');
   await root.locator('[data-kpm-filter="brand"]').selectOption('all',{force:true});
   await time.locator('[data-time-value]').selectOption('10',{force:true});
   for(const type of ['产品迭代']){
    await choose('project',type);
    const {base}=await page.evaluate(()=>window.dashboardKeyProductsSnapshot());
    assert(base.length>0&&base.every(p=>p.projectType===type));
    const sum=rows=>rows.reduce((total,p)=>total+p.facts.gsvCents,0);
    const percent=sum(base.filter(p=>p.productType==='新品'))/sum(base)*100;
    assert.equal(await share.textContent(),percent.toFixed(1)+'%',type+'仅计对应项目产出的 SPU');
   }
  }
  return values;
 }
 const expected=await read('new');
 assert(parseFloat(expected.全部)>0,'当月有新品 GSV');
 assert.deepEqual(await read('matrix'),expected,'同月同筛选，产品管理（公司整体）与新品专项的新品 GSV 占比一致');
}
