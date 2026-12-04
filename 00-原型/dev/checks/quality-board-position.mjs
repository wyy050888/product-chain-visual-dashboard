import assert from 'node:assert/strict';

export async function qualityBoardPosition(page){
 const url=new URL('品质中心.html',page.url()).href;
 const firstByRole={director:'risk',pqm:'risk',pqe:'risk',lab:'qc-management',system:'risk'};
 const root=page.locator('#quality-department'),nav=root.locator('.jumpnav');
 const checkFirst=async role=>{
  const panel=root.locator('#qc-board-'+role);
  await panel.waitFor({state:'visible'});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await nav.locator('[aria-current="location"]').innerText(),await nav.locator('a').first().innerText());
  const first=panel.locator('#'+firstByRole[role]);
  const [section,bar]=await Promise.all([first.boundingBox(),nav.boundingBox()]);
  assert(section.y>=bar.y+bar.height-2&&section.y<bar.y+bar.height+50,role+' 首个模块必须位于导航条下方');
 };
 for(const role of Object.keys(firstByRole)){
  await page.goto('about:blank');
  await page.goto(url+(role==='director'?'':'#qc-board-'+role));
  await checkFirst(role);
 }
 for(const role of ['director','pqm','lab','pqe','system','director']){
  await nav.locator('a').last().click();
  assert(await page.evaluate(()=>window.scrollY>200));
  await root.locator('[data-qc-board-switch]').click();
  await root.locator('[data-qc-board="'+role+'"]').click();
  await checkFirst(role);
 }
 // 连续切换时，上一岗位未完成的渲染不能写入当前岗位的共享模块。
 const switched=await page.evaluate(()=>{
  const select=role=>document.querySelector('[data-qc-board="'+role+'"]').click();
  select('pqm');
  const pending=document.querySelector('#qc-board-pqm [data-qc-pending]')!==null;
  select('pqe');
  document.querySelector('#quality-department .jumpnav a[href="#qc-projects"]').click();
  return {pending,role:document.querySelector('#quality-department').dataset.board};
 });
 assert.deepEqual(switched,{pending:true,role:'pqe'});
 await root.locator('[data-qc-pending]').first().waitFor({state:'detached'});
 assert(await root.locator('#qc-board-pqe #projects').isVisible());
 assert.equal(await nav.locator('[aria-current="location"]').getAttribute('href'),'#qc-projects');
}
