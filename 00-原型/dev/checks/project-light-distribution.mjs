import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
export async function verifyProjectLightDistribution(page){
 const ctx=vm.createContext({esc:String});vm.runInContext(fs.readFileSync(new URL('../../src/modules/project-panorama/03-scope-tabs.js',import.meta.url),'utf8'),ctx);
 const model=(total,green,yellow,red)=>({total,green,yellow,red,rate:n=>total?(n/total*100).toFixed(1)+'%':'—'});
 for(const counts of [model(0,0,0,0),model(1,0,0,1),model(4,1,1,1)]){
  const html=ctx.ppLightDistribution(counts);assert(!/NaN|Infinity/.test(html));
  assert(html.includes('data-pp-light-share="red" data-count="'+counts.red+'"'),'红灯使用全部红灯项目数');
  assert.equal(html.includes('data-pp-light-share="unknown"'),counts.total>counts.green+counts.yellow+counts.red);
 }
 const bar=page.locator('#pp-light-distribution .pp-light-distribution');
 const read=()=>bar.evaluate(n=>({total:Number(n.dataset.total),parts:[...n.children].map(x=>({tone:x.dataset.ppLightShare,count:Number(x.dataset.count),share:Number(x.dataset.share)}))}));
 const assertCards=async()=>{
  const state=await read(),count=async key=>Number(await page.locator('[data-pp-light-tab="'+key+'"] [data-pp-card-count]').innerText());
  assert.equal(state.total,await count('all'));
  const {scope}=await page.evaluate(()=>window.projectPanoramaAudit());
  for(const [tone,label] of [['red','红灯'],['yellow','黄灯']]){
   assert.equal(state.parts.find(n=>n.tone===tone).count,await count(label));
   const card=page.locator('[data-pp-light-tab="'+label+'"]');
   for(const grade of ['S','A']){
    const total=scope.filter(p=>p.status===label&&p.productGrade===grade).length;
    assert.equal(await card.locator('[data-pp-grade-label="'+grade+'"]').innerText(),grade+'级'+label);
    assert.equal(Number(await card.locator('[data-pp-card-grade="'+grade+'"]').innerText()),total);
   }
  }
  assert.equal(await page.locator('[data-pp-light-tab="绿灯"]').count(),0);
  assert.equal(state.parts.find(n=>n.tone==='green').count,state.total-state.parts.filter(n=>n.tone!=='green').reduce((n,p)=>n+p.count,0),'总体占比保留绿灯数据');
  assert.equal(state.parts.reduce((n,p)=>n+p.count,0),state.total);assert(Math.abs(state.parts.reduce((n,p)=>n+p.share,0)-(state.total?100:0))<1e-8);
  assert.deepEqual(state.parts.slice(0,3).map(p=>p.tone),['red','yellow','green']);return state;
 };
 const initial=await assertCards();
 await page.locator('[data-pp-light-tab="红灯"]').click();assert.deepEqual(await assertCards(),initial,'灯色筛选不缩小整体分母');
 await page.locator('[data-pp-light-tab="all"]').click();
 await page.locator('[data-pp-type-tab="自研开发"]').click();await assertCards();assert((await read()).total<initial.total,'类型筛选同步');
 await page.locator('[data-pp-type-tab="all"]').click();assert.deepEqual(await read(),initial);
 const grades=page.getByRole('group',{name:'产品等级筛选',exact:true});
 const gradeTab=grade=>grades.locator('[data-pp-grade-tab="'+grade+'"]');
 assert.deepEqual(await grades.locator('button').evaluateAll(buttons=>buttons.map(b=>b.dataset.ppGradeTab)),['all','S','A','B','C']);
 for(const grade of ['S','A','B','C']){
  await gradeTab(grade).click();
  assert.equal(await grades.locator('button[aria-pressed="true"]').count(),1);
  const {scope,filtered}=await page.evaluate(()=>window.projectPanoramaAudit());
  assert(scope.length&&scope.every(p=>p.productGrade===grade),grade+'级样例和单选范围');
  assert(filtered.every(p=>p.productGrade===grade));
  assert.deepEqual(await page.evaluate(()=>Array.from(new Set(projectRiskEventsAudit().rows.map(p=>p.productGrade)))),[grade]);
  await assertCards();
 }
 await page.locator('[data-pp-reset]').click();
 assert.equal(await gradeTab('all').getAttribute('aria-pressed'),'true');
 assert.deepEqual(await read(),initial);
 await page.locator('[data-pp-search]').fill('没有匹配的项目-整体分布测试');assert.equal((await read()).total,0);
 assert.equal(await bar.getAttribute('aria-label'),'暂无进行中项目');
 await page.locator('[data-pp-search]').fill('');assert.deepEqual(await read(),initial);
 for(const width of [1920,1440,1024,721,390,320]){
  await page.setViewportSize({width,height:1080});
  const geometry=await bar.evaluate(n=>{const r=n.getBoundingClientRect(),cards=document.querySelector('#pp-light-tabs').getBoundingClientRect(),filters=document.querySelector('#pp-filters').getBoundingClientRect();return {height:r.height,ordered:cards.bottom<=r.top&&r.bottom<=filters.top,aligned:Math.abs(cards.width-r.width)<1,overflow:n.scrollWidth-n.clientWidth}});
  assert(geometry.ordered&&geometry.aligned&&geometry.overflow<=1&&geometry.height===6,'横条位于卡片下方、筛选上方且无溢出 '+width);
  const metricsFit=await page.locator('.pp-summary-red,.pp-summary-yellow').evaluateAll((cards,stacked)=>cards.every(card=>{
   const bounds=card.getBoundingClientRect();
   const rect=selector=>{
    const range=document.createRange();range.selectNodeContents(card.querySelector(selector));return range.getBoundingClientRect();
   };
   const primary=['.pp-summary-count','.pp-summary-rate'].map(rect);
   const grades=['[data-pp-card-grade="S"]','[data-pp-card-grade="A"]'].map(rect);
   const visible=[...primary,...grades,...['S','A'].map(grade=>rect('[data-pp-grade-label="'+grade+'"]'))].every(field=>
    field.left>=bounds.left&&field.right<=bounds.right&&field.top>=bounds.top&&field.bottom<=bounds.bottom);
   return visible&&primary[1].left>=primary[0].right&&grades[1].left>=grades[0].right&&
    (stacked?grades.every(grade=>grade.top>=Math.max(...primary.map(field=>field.bottom))):grades[0].left>=primary[1].right);
  }),width<=380);
  assert(metricsFit,'灯色数量、占比和两个等级计数排开且在卡片内 '+width);
 }
 await page.setViewportSize({width:1920,height:1080});
}
