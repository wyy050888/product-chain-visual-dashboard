import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

export async function totalPeopleRatings(page){
 const source=readFileSync(new URL('../../src/modules/people-rating/01-model.js',import.meta.url),'utf8');
 const rank=runInNewContext(source+'\n;totalPeopleRatingRanks');
 const averagesFor=runInNewContext(source+'\n;totalPeopleRatingDepartmentAverages');
 const fixture=[{department:'甲',chains:['厨电'],score:0},{department:'甲',chains:[],score:85},{department:'甲',chains:['厨电'],score:null},{department:'乙',chains:[],score:null}];
 assert.equal(averagesFor(fixture).get('甲'),42.5);
 assert.equal(averagesFor([fixture[0]]).get('甲'),0);
 assert(!averagesFor(fixture).has('乙'));
 const people=Array.from({length:22},(_,score)=>({name:'测试人员 '+score,department:'测试部门',score}));
 people.push({name:'未评分',department:'测试部门',score:null});
 const ranks=rank(people);
 assert.deepEqual(Array.from(ranks.high,p=>p.score),[21,20,19,18,17,16,15,14,13,12]);
 assert.deepEqual(Array.from(ranks.low,p=>p.score),[0,1,2,3,4,5,6,7,8,9]);
 await page.clock.setFixedTime(new Date('2026-11-11T04:00:00Z'));
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready');
 await page.locator('.jumpnav a[href="#people-rating"]').click();
 const section=page.locator('#people-rating');
 await section.getByRole('heading',{name:'人员月评分'}).waitFor();
 assert.equal(await page.locator('.jumpnav a[href="#people-rating"]').getAttribute('aria-current'),'location');
 assert.equal(await section.evaluate(node=>node.parentElement.querySelector(':scope > section:last-of-type')===node),true);
 assert.deepEqual(await section.locator('.total-rating-bands h3').allTextContents(),['高分 Top 10','低分 Top 10']);
 const grades=section.locator('[data-total-rating-grades]>button');
 const averages=section.locator('[data-total-rating-averages]');
 assert.equal(await section.locator('.total-rating-caption > :not(.metric-help)').count(),0);
 assert.equal(await averages.evaluate(el=>getComputedStyle(el.firstElementChild,'::after').content),'none');
 assert.deepEqual(await grades.locator('span:first-child').allTextContents(),['优秀','良好','待提升','较差']);
 assert.deepEqual(await grades.evaluateAll(nodes=>nodes.map(node=>node.dataset.tone)),['green','blue','orange','red']);
 const year=section.locator('[data-period-month-year]'),month=section.locator('[data-period-month-value]');
 const range=section.locator('[data-total-rating-range]');
 assert.equal(await section.locator('.period-mode-current').textContent(),'月');
 assert.equal(await year.inputValue(),'2026');
 assert.equal(await month.inputValue(),'11');
 assert.equal(await month.locator('option').count(),11);
 assert.equal(await range.textContent(),'26/11/01 — 26/11/11');
 const high=section.locator('[data-total-rating-rank="high"]'),low=section.locator('[data-total-rating-rank="low"]');
 const podium=high.locator('.total-rating-podium');
 assert.equal(await podium.locator('.total-rating-podium-place').count(),3);
 const lowPodium=low.getByRole('list',{name:'低分榜前三名'});
 assert.equal(await lowPodium.locator('.total-rating-stage-laurel,[data-medal]').count(),0);
 assert.deepEqual(await lowPodium.locator('.total-rating-rank').allTextContents(),['1','2','3']);
 const lowScores=await low.locator('.total-rating-rank-score b').evaluateAll(nodes=>nodes.map(node=>Number(node.textContent)));
 assert.deepEqual(lowScores,[...lowScores].sort((a,b)=>a-b));
 for(const width of [1920,1024,390]){
  await page.setViewportSize({width,height:1080});
  assert(await averages.evaluate(el=>[el,...el.children].every(node=>node.scrollWidth<=node.clientWidth+1)),'部门平均分不溢出 '+width);
  const summary=section.locator('.total-rating-summary');
  const summaryWidth=await section.locator('.total-rating-detail-head').evaluate(el=>el.clientWidth);
  const cardRows=await grades.evaluateAll(nodes=>new Set(nodes.map(node=>node.offsetTop)).size);
  assert.equal(cardRows,summaryWidth>335?1:2);
  assert(await grades.evaluateAll(nodes=>nodes.every(node=>node.scrollWidth<=node.clientWidth+1)));
  assert(await summary.evaluate(el=>
   el.previousElementSibling.getBoundingClientRect().bottom<el.getBoundingClientRect().top&&
   el.getBoundingClientRect().bottom<el.nextElementSibling.getBoundingClientRect().top));
  const [left,right]=await summary.locator('.total-rating-metrics').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
  assert(summaryWidth>880?left.right<right.left&&left.top===right.top:left.bottom<right.top,'均分和评级宽屏并排对齐，窄屏上下排列');
  const boxes=await section.locator('.total-rating-band').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()));
  assert(width>760?boxes[0].top===boxes[1].top:boxes[1].top>=boxes[0].bottom);
  assert(await section.locator('.sectionhead').evaluate(node=>node.scrollWidth<=node.clientWidth+1));
  assert(await section.locator('.total-rating-band .tablewrap,.total-rating-rank-entry').evaluateAll(
   nodes=>nodes.every(node=>node.scrollWidth<=node.clientWidth+1)));
  const headingSizes=await section.locator('.total-rating-band-head h3').evaluateAll(headings=>headings.map(heading=>parseFloat(getComputedStyle(heading).fontSize)));
  const moduleTitleSize=await section.locator('.sectionhead h2').evaluate(heading=>parseFloat(getComputedStyle(heading).fontSize));
  assert(headingSizes.every(size=>size<moduleTitleSize&&size>=15));
  assert(await section.locator('.total-rating-avatar').evaluateAll(avatars=>avatars.length>0&&avatars.every(avatar=>{
   const circle=avatar.getBoundingClientRect(),range=document.createRange();
   range.selectNodeContents(avatar);
   const label=range.getBoundingClientRect();
   const style=getComputedStyle(avatar);
   return style.backgroundImage.startsWith('linear-gradient(145deg')&&style.color==='rgb(255, 255, 255)'
    &&Math.abs(circle.width-circle.height)<1&&label.left>=circle.left+3&&label.right<=circle.right-3
    &&label.top>=circle.top+3&&label.bottom<=circle.bottom-3;
  })),`头像应采用斜向蓝色渐变和白字，字和边缘留有间距（${width}px）`);
  assert(await section.locator('.total-rating-stage').evaluateAll(stages=>stages.every(stage=>{
   const rect=element=>element.getBoundingClientRect();
   const heading=document.createRange();
   heading.selectNodeContents(stage.querySelector('h3'));
   const title=rect(heading);
   const bounds=rect(stage);
   const compact=bounds.width<=640||bounds.height<=245;
   return compact&&title.left>=bounds.left&&title.right<=bounds.right&&[...stage.querySelectorAll('.total-rating-podium-place')].every(entry=>{
    const portrait=rect(entry.querySelector('.total-rating-avatar'));
    const badge=rect(entry.querySelector('.total-rating-rank'));
    const ring=getComputedStyle(entry.querySelector('.total-rating-podium-portrait'),'::before');
    const clearance=entry.querySelector('[data-medal="gold"]')?20:0;
    return badge.top-bounds.top>=clearance&&badge.bottom<portrait.top&&Math.abs(badge.left+badge.width/2-portrait.left-portrait.width/2)<1
     &&(badge.top>=title.bottom||badge.left>title.right)&&parseFloat(ring.width)>portrait.width&&ring.borderTopStyle==='solid';
   });
  })),`两榜名次应居中置于头像正上方，光轨应宽于头像，标题和名次不能重叠（${width}px）`);
  assert(await podium.evaluate(node=>{
   const [gold,silver,bronze]=[...node.querySelectorAll('.total-rating-podium-face')].map(face=>face.getBoundingClientRect());
   return silver.top-gold.top>=18&&bronze.top-silver.top>=18&&Math.abs(silver.right-gold.left)<1&&Math.abs(gold.right-bronze.left)<1;
  }),`高分榜中间最高、左侧次高、右侧最低（${width}px）`);
  assert(await lowPodium.evaluate(node=>{
   const [first,second,third]=[...node.querySelectorAll('.total-rating-podium-face')].map(face=>face.getBoundingClientRect());
   return first.top-second.top>=18&&second.top-third.top>=18&&Math.abs(second.right-first.left)<1&&Math.abs(first.right-third.left)<1;
  }),'低分台座中间最低，左侧次低，右侧最高 '+width);
  if(width>760)await page.waitForFunction(()=>{
   const [high,low]=document.querySelectorAll('#people-rating .total-rating-band');
   const rows=[...low.querySelectorAll('tbody tr')],stage=high.querySelector('.total-rating-podium');
   const lowStage=low.querySelector('.total-rating-podium');
   return Math.abs(stage.getBoundingClientRect().height-lowStage.getBoundingClientRect().height)<=1&&[...high.querySelectorAll('tbody tr')].every((row,index)=>
    Math.abs(row.getBoundingClientRect().top-rows[index].getBoundingClientRect().top)<=1);
  },null,{timeout:3500});
 }
 await page.setViewportSize({width:1920,height:1080});
 const table=section.locator('[data-total-rating-table]');
 const peopleRows=table.locator('tbody tr');
 assert(await peopleRows.first().evaluate(row=>{
  const person=getComputedStyle(row.querySelector('th[scope="row"]'));
  const adjacent=getComputedStyle(row.querySelector('th[scope="row"] + td'));
  return person.borderBottomWidth==='1px'&&person.borderBottomStyle===adjacent.borderBottomStyle
   &&person.borderBottomColor===adjacent.borderBottomColor;
 }),'人员列下边框应与同一行的其他列一致');
 assert.deepEqual(await table.locator('thead th').allTextContents(),['序号','人员','所属部门','月评分','日报提交合规（20分）','风险事项主动披露（30分）','事项跟进过程透明（25分）','任务按期闭环（25分）']);
 const identityLayout=entry=>entry.evaluateAll(nodes=>nodes.length>0&&nodes.every(node=>{
  const heading=node.querySelector('.total-rating-name-line');
  const title=node.querySelector('.total-rating-person-name');
  const role=node.querySelector('.total-rating-person-role');
  const identity=node.querySelector('.total-rating-identity');
  const arrow=node.querySelector('.total-rating-rank-arrow');
  const nameBox=title.getBoundingClientRect(),roleBox=role.getBoundingClientRect();
  const nameStyle=getComputedStyle(title),roleStyle=getComputedStyle(role);
  return identity.nextElementSibling===arrow
   &&roleBox.top>=heading.getBoundingClientRect().bottom&&Math.abs(roleBox.left-nameBox.left)<1
   &&parseFloat(nameStyle.fontSize)>parseFloat(roleStyle.fontSize)
   &&Number(nameStyle.fontWeight)>Number(roleStyle.fontWeight)&&nameStyle.color!==roleStyle.color;
 }));
 assert(await identityLayout(table.locator('tbody th button:has(.total-rating-person-role)')),'明细岗位在姓名下方，字色更浅');
 const detailNumbers=table.locator('.total-rating-detail-index');
 const sortHeaders=table.locator('thead button[data-total-rating-sort]');
 const sortButton=key=>table.locator(`[data-total-rating-sort="${key}"]`);
 const checkScoreOrder=async(key,direction)=>{
  const button=sortButton(key),header=button.locator('..');
  assert.equal(await header.getAttribute('aria-sort'),direction==='desc'?'descending':'ascending');
  const column=await header.evaluate(cell=>cell.cellIndex+1);
  const values=(await peopleRows.locator(`td:nth-child(${column})`).evaluateAll(cells=>cells.map(cell=>(cell.querySelector('[data-pc-score-value]')||cell).textContent)))
   .map(text=>/^\d+(?:\.\d+)?$/.test(text.trim())?Number(text):null);
  const sorted=values.filter(Number.isFinite).sort((a,b)=>direction==='desc'?b-a:a-b);
  assert.deepEqual(values,[...sorted,...Array(values.length-sorted.length).fill(null)]);
 };
 assert.deepEqual(await sortHeaders.evaluateAll(buttons=>buttons.map(button=>button.dataset.totalRatingSort)),
  ['score','submission','disclosure','tracking','closure']);
 await checkScoreOrder('score','desc');
 assert.deepEqual(await table.locator('[data-medal]').evaluateAll(medals=>medals.map(medal=>medal.dataset.medal)),['gold','silver','bronze']);
 const lights=await table.locator('.total-rating-detail-score b').evaluateAll(scores=>scores.map(score=>({
  value:Number(score.textContent),label:score.getAttribute('aria-label'),
  lamp:getComputedStyle(score,'::before').backgroundColor
 })));
 assert(lights.every(({value,label,lamp})=>label.endsWith(value>=90?'优秀':value>=80?'良好':value>=70?'待提升':'较差')
  &&lamp!=='rgba(0, 0, 0, 0)'),'月评分按阈值显示对应灯色和可访问文本');
 assert(new Set(lights.map(score=>score.lamp)).size>=2,'不同分档应显示不同灯色');
 const detailNames=await table.locator('.total-rating-person-name').allTextContents();
 assert.deepEqual(await detailNumbers.allTextContents(),detailNames.map((_,index)=>String(index+1)));
 assert.deepEqual(await table.locator('.total-rating-avatar[aria-hidden="true"]').allTextContents(),
  detailNames.map(name=>Array.from(name).slice(-2).join('')));
 assert.equal(await section.getByText('演示评分',{exact:true}).count(),0);
 assert(await high.locator('.total-rating-honor').evaluate(honor=>{
  const heading=getComputedStyle(honor.querySelector('.total-rating-band-head'));
  return getComputedStyle(honor).backgroundImage.includes('gradient')&&heading.backgroundImage==='none'&&heading.borderBottomColor==='rgba(0, 0, 0, 0)';
 }),'高分榜标题和领奖台共用渐变底色');
 assert.deepEqual(await high.locator('[data-medal]').evaluateAll(medals=>medals.map(medal=>medal.dataset.medal)),['gold','silver','bronze']);
 assert.deepEqual(await high.locator('[data-medal]').evaluateAll(medals=>medals.map(medal=>medal.getAttribute('aria-label'))),
  ['第 1 名，金牌','第 2 名，银牌','第 3 名，铜牌']);
 assert.equal(await low.locator('[data-medal]').count(),0);
 for(const band of [high,low]){
  const offset=3;
  const ranking=band.locator('table.total-rating-rank-table');
  assert.deepEqual(await ranking.locator('thead th').allTextContents(),['名次','人员','部门','月评分']);
  assert.equal(await ranking.locator('tbody tr:visible').count(),10-offset);
  assert.deepEqual(await ranking.locator('tbody .total-rating-rank').allTextContents(),Array.from({length:10-offset},(_,i)=>String(i+offset+1)));
  assert.equal(await band.locator('.total-rating-rank-entry:visible').count(),10);
  assert.equal(await band.locator('svg.total-rating-sky[aria-hidden="true"]').count(),1);
  assert.equal(await ranking.locator('.total-rating-sky').count(),0);
  assert.equal(await band.locator('details,progress,meter').count(),0);
  assert(new Set(await band.locator('.total-rating-rank-department').allTextContents()).size>1);
  const avatars=band.locator('.total-rating-avatar[aria-hidden="true"]');
  assert.equal(await avatars.count(),10);
  assert.deepEqual(await avatars.allTextContents(),(await band.locator('.total-rating-person-name').allTextContents())
   .map(name=>Array.from(name).slice(-2).join('')));
  assert(await identityLayout(ranking.locator('button:has(.total-rating-person-role)')),'榜单岗位在姓名下方，字色更浅');
 }
 const rankedNames=band=>band.locator('.total-rating-person-name').allTextContents();
 assert.equal(new Set([...(await rankedNames(high)),...(await rankedNames(low))]).size,20);
 const lead=high.locator('.total-rating-rank-entry').first();
 const leadName=await lead.locator('strong').textContent();
 const tableEntry=table.getByRole('button',{name:'查看'+leadName+'的人员评分'});
 const first=peopleRows.filter({has:page.getByRole('button',{name:'查看'+leadName+'的人员评分'})});
 assert.deepEqual((await first.locator('td').allTextContents()).slice(-5),['100.0优秀','20','30','25','25']);
 const scoreParts=['20 / 20 分','30 / 30 分','25 / 25 分','25 / 25 分'];
 const detail=page.getByRole('dialog',{name:'人员评分',exact:true});
 const lowest=lowPodium.locator('button').first();
 await lowest.click();
 await detail.waitFor();
 assert.equal(Number(await detail.locator('.pc-score-ring strong').textContent()),lowScores[0]);
 await detail.locator('#close').click();
 assert(await lowest.evaluate(button=>button===document.activeElement));
 await lead.click();
 await detail.waitFor();
 assert.equal(await detail.locator('.pc-score-ring strong').textContent(),'100.0');
 assert.deepEqual(await detail.locator('.pc-score-rubric .pc-score-monthly-points').allTextContents(),scoreParts);
 assert.doesNotMatch(await detail.locator('.pc-score-status').innerText(),/试算数据/);
 await detail.locator('#close').click();
 assert(await lead.evaluate(button=>button===document.activeElement));
 await tableEntry.click();
 await detail.waitFor();
 assert.deepEqual(await detail.locator('.pc-score-rubric .pc-score-monthly-points').allTextContents(),scoreParts);
 await detail.locator('#close').click();
 assert(await tableEntry.evaluate(button=>button===document.activeElement));
 const filters=section.locator('.total-rating-filters');
 const department=filters.getByRole('group',{name:'部门筛选'}),chain=filters.getByRole('group',{name:'链群筛选'});
 const choice=(group,value)=>group.locator(`[data-total-rating-value="${value}"]`);
 const filteredChains=()=>peopleRows.evaluateAll(rows=>rows.map(row=>[...row.querySelectorAll('.total-rating-chain-tag')].map(tag=>tag.textContent)));
 const total=()=>section.locator('[data-list-total]').getAttribute('data-list-total');
 const everyone=await total();
 const pageSize=await detailNumbers.count();
 await section.getByRole('button',{name:'下一页',exact:true}).click();
 assert.equal(await detailNumbers.first().textContent(),String(pageSize+1));
 assert.equal(await table.locator('[data-medal]').count(),0);
 assert.equal(await first.count(),0);
 assert(await peopleRows.getByText('待评分',{exact:true}).count()>0);
 const counts=await grades.locator('strong').allTextContents(),meanValues=await averages.innerText();
 for(const [index,label] of ['优秀','良好','待提升','较差'].entries()){
  const grade=grades.nth(index);
  await grade.locator('strong').click();
  assert.equal(await grade.getAttribute('aria-pressed'),'true');
  assert.equal(await section.locator('[data-grade][aria-pressed=true]').count(),1);
  assert.equal(await total(),counts[index]);
  assert.deepEqual(await grades.locator('strong').allTextContents(),counts);
  assert.equal(await averages.innerText(),meanValues);
  assert.deepEqual(await peopleRows.locator('.pc-rating-grade').allTextContents(),Array(Number(counts[index])).fill(label));
 }
 await grades.last().press('Enter');
 assert.equal(await total(),everyone);
 assert.equal(await detailNumbers.first().textContent(),'1');
 await sortButton('score').click();
 await checkScoreOrder('score','asc');
 assert.equal(await detailNumbers.first().textContent(),'1');
 assert(await sortButton('score').evaluate(button=>button===document.activeElement));
 for(const key of ['submission','disclosure','tracking','closure']){
  await sortButton(key).click();
  await checkScoreOrder(key,'desc');
  await sortButton(key).click();
  await checkScoreOrder(key,'asc');
 }
 await sortButton('score').click();
 await checkScoreOrder('score','desc');
 assert.equal(await first.count(),1);
 for(const group of [department,chain]){
  assert.equal(await choice(group,'').getAttribute('aria-pressed'),'true');
  assert.equal(await choice(group,'').locator('span').textContent(),everyone);
 }
 const appearance=button=>button.evaluate(node=>{
  const buttonStyle=getComputedStyle(node),countStyle=getComputedStyle(node.querySelector('span'));
  return [buttonStyle.backgroundColor,buttonStyle.borderRadius,countStyle.backgroundColor,countStyle.borderRadius];
 });
 assert.deepEqual(await appearance(choice(department,'')),await appearance(page.locator('#matrix .kpm-scope-tabs button.active').first()));
 await choice(chain,'厨电').click();
 assert.equal(await averages.innerText(),meanValues);
 assert((await filteredChains()).some(chains=>chains.includes('厨电')&&chains.includes('个护&健康')),
  '同一人员的多条链群以独立标签展示');
 await choice(chain,'').click();
 const productAverage=averages.locator('[data-department="产品中心"]');
 assert.equal(await averages.locator('button,[aria-pressed]').count(),0);
 await productAverage.click();
 assert.equal(await choice(department,'').getAttribute('aria-pressed'),'true');
 assert.equal(await total(),everyone);
 await choice(department,'产品中心').click();
 assert.equal(await averages.innerText(),meanValues);
 assert.equal(await choice(department,'产品中心').getAttribute('aria-pressed'),'true');
 assert(await peopleRows.count()>0);
 const scores=(await peopleRows.locator('[data-pc-score-value]').allTextContents()).map(Number);
 assert.equal(await productAverage.locator('strong').textContent(),(scores.reduce((sum,n)=>sum+n,0)/scores.length).toFixed(1));
 const visibleGrades=await peopleRows.locator('.pc-rating-grade').allTextContents();
 assert.deepEqual((await grades.locator('strong').allTextContents()).map(Number),
  ['优秀','良好','待提升','较差'].map(label=>visibleGrades.filter(value=>value===label).length));
 assert((await peopleRows.locator('td:nth-child(3)').allTextContents()).every(text=>text==='产品中心'));
 assert.equal(await choice(chain,'').locator('span').textContent(),await total());
 await choice(chain,'清洁').click();
 assert.equal(await detailNumbers.first().textContent(),'1');
 assert.equal(await choice(chain,'清洁').getAttribute('aria-pressed'),'true');
 assert.equal(await choice(department,'产品中心').locator('span').textContent(),await total());
 const filtered=await filteredChains();
 assert(filtered.length>0&&filtered.every(chains=>chains.includes('清洁')));
 const selected=grades.first();
 await selected.click();
 assert.equal(await total(),await selected.locator('strong').textContent());
 assert.equal(await choice(chain,'清洁').getAttribute('aria-pressed'),'true');
 assert.equal(await choice(department,'产品中心').getAttribute('aria-pressed'),'true');
 assert.equal(await averages.innerText(),meanValues);
 await selected.click();
 for(const band of [low,table]){
  const tags=band.locator('.total-rating-name-line .total-rating-chain-tag');
  assert(await tags.count()>0);
  assert(await tags.evaluateAll(nodes=>nodes.every(tag=>{
   const style=getComputedStyle(tag);
   const box=tag.getBoundingClientRect(),line=tag.parentElement.getBoundingClientRect();
   return style.backgroundColor!=='rgba(0, 0, 0, 0)'&&style.borderStyle==='solid'&&style.borderWidth==='1px'
    &&style.borderColor!==style.backgroundColor&&parseFloat(style.borderRadius)>=box.height/2
    &&Math.abs(box.height-18)<=1&&parseFloat(style.paddingInlineStart)>=7
    &&box.left>=line.left-1&&box.right<=line.right+1;
  })));
 }
 await month.selectOption('10');
 assert.equal(await range.textContent(),'26/10/01 — 26/10/31');
 assert.equal(await high.locator('.total-rating-rank-entry').count(),10);
 assert.deepEqual(await filteredChains(),filtered);
 await section.getByRole('combobox',{name:'人员评分年份'}).click();
 await section.getByRole('dialog',{name:'人员评分年份'}).getByRole('button',{name:'2025年'}).click();
 assert.equal(await year.inputValue(),'2025');
 assert.equal(await month.locator('option').count(),12);
 assert.equal(await range.textContent(),'25/10/01 — 25/10/31');
 assert.equal(await averages.locator('strong').count(),0);
 assert.equal(await high.locator('.total-rating-rank-entry').count(),0);
 assert.equal(await low.locator('.total-rating-podium,.total-rating-rank-entry').count(),0);
 await page.setViewportSize({width:390,height:1080});
 assert(await filters.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
 await choice(department,'').click();await choice(chain,'').click();
 assert.equal(await total(),everyone);
 assert.equal(await table.locator('[data-medal]').count(),0);
 await tableEntry.click();
 await detail.waitFor();
 assert.equal(await detail.locator('.pc-score-ring').getAttribute('aria-label'),'待评分');
 assert.equal(await detail.locator('.pc-score-rubric tbody tr').count(),4);
 await detail.locator('#close').click();
}
