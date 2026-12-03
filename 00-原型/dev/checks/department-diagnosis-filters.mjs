import assert from 'node:assert/strict';

export async function departmentDiagnosisFilters(page){
 for(const department of ['产品中心','品质中心']){
  await page.goto(new URL(department+'.html',page.url()).href);
  const ai=page.locator('#ai:visible');
  for(const part of ['coordination','resource','tasks']){
   await ai.locator('[data-gd-part="'+part+'"]').click();
   const group=ai.getByRole('group',{name:part==='tasks'?'所属部门':'责任部门',exact:true});
   await group.waitFor();
   const buttons=group.getByRole('button');
   assert.equal(await buttons.count(),1);
   assert.equal(await buttons.first().getAttribute('data-gd-department'),department);
   assert.equal(await buttons.first().getAttribute('aria-pressed'),'true');
   assert.match(await buttons.locator('.gd-filter-count').innerText(),/^\d+$/);
   assert.equal(await ai.locator('[data-gd-other-departments]:visible').count(),0);
  }
 }
}
