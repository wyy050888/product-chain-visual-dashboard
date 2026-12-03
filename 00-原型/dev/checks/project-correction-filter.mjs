import assert from 'node:assert/strict';

export async function verifyProjectCorrectionFilter(base){
 const labels=['新品普通整改','新品专项整改','老品普通整改','老品专项整改'];
 for(const file of ['index.html','产品中心.html','品质中心.html']){
  const page=await base.context().newPage();
  try{
   await page.goto(new URL(file,base.url()).href);
   const type=v=>page.locator('[data-pp-type-tab="'+v+'"]');
   await type('品质整改').waitFor({state:'attached'});
   const group=page.getByRole('group',{name:'整改类型筛选',exact:true});
   assert.equal(await group.count(),0);
   await type('品质整改').click();
   assert.equal(await group.count(),1,file+' 选择品质整改应出现筛选');
   assert.deepEqual(await group.locator('button').evaluateAll(bs=>bs.map(b=>b.dataset.ppCorrectionTab)),['all',...labels]);
   const audit=()=>page.evaluate(()=>projectPanoramaAudit());
   const initial=await audit();
   for(const label of labels){
    await group.locator('[data-pp-correction-tab="'+label+'"]').click();
    const {scope}=await audit();
    assert.deepEqual(scope.map(p=>p.id),initial.scope.filter(p=>p.correctionType===label).map(p=>p.id));
    assert((await page.locator('.pp-product small').allTextContents()).every(text=>text===label));
    await group.locator('[data-pp-correction-tab="all"]').click();
   }
   await group.locator('[data-pp-correction-tab="老品专项整改"]').click();
   await type('all').click();
   assert.equal(await group.count(),0);
   await type('品质整改').click();
   assert.equal(await group.locator('[data-pp-correction-tab="all"]').getAttribute('aria-pressed'),'true');
   assert.deepEqual((await audit()).scope.map(p=>p.id),initial.scope.map(p=>p.id));
  }finally{await page.close()}
 }
}
