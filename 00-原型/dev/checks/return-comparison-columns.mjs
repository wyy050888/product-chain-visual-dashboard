import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {businessRuleContext} from './business-rules-context.mjs';

const rateGrowth=(current,previous)=>Number.isFinite(current)&&Number.isFinite(previous)&&previous>0?(current-previous)/previous*100:null;

function verifyRankingRules(){
 const calls=[];
 const context={upIdentity:row=>({spuId:row.spuId}),
  upSummary:(identity,start,end,platform)=>{calls.push({id:identity.spuId,start,end,platform});return {gsvCents:(start==='2026-10-01'?{a:900,b:200,c:300,d:100,e:500}:{a:100,b:200,c:300,d:400,e:500})[identity.spuId]}}};
 vm.createContext(context);vm.runInContext(fs.readFileSync(new URL('../../src/modules/period/00-rate-growth.js',import.meta.url),'utf8'),context);
 vm.runInContext(fs.readFileSync(new URL('../../src/modules/risk-presentation/01-return.js',import.meta.url),'utf8'),context);
 const row=(spuId,total,received,extra={})=>({spuId,returnRate:total===null?null:10+total,previousRate:10,receivedRate:received===null?null:10+received,previousReceivedRate:10,...extra});
 const period={comparisonMode:'week',start:'2026-10-06',end:'2026-10-12',reference:'2026-10-28'};
 const rows=[row('a',4,1,{returnRate:55,previousRate:50,qualityViolation:true,qualityFine:999999,gsvCents:999999}),row('b',1,5),row('c',3,4),row('d',null,4),row('e',null,null)];
 assert.deepEqual(Array.from(context.rpRankReturnRows(rows,period),r=>r.spuId),['b','d','c','a','e'],'最大已收退涨幅优先；同涨幅按所选期间全平台GSV，不按处罚或销量');
 assert(calls.every(call=>call.start===period.start&&call.end===period.end&&call.platform==='all'),'按周取退货统计区间全平台GSV');
 calls.length=0;
 const same=[row('a',4,1,{id:1}),row('a',2,4,{id:2})];
 assert.deepEqual(Array.from(context.rpRankReturnRows(same,period),r=>r.id),[1,2],'同SPU同涨幅保留稳定顺序');assert.equal(calls.length,1,'每SPU所选期间GSV只汇总一次');
 calls.length=0;
 const monthPeriod={comparisonMode:'month',start:'2026-10-01',end:'2026-10-12',reference:'2026-10-28'};
 assert.deepEqual(Array.from(context.rpRankReturnRows(rows,monthPeriod),r=>r.spuId),['b','c','d','a','e'],'切换周/月后同涨幅产品按各自区间内的GSV排序');
 assert(calls.every(call=>call.start===monthPeriod.start&&call.end===monthPeriod.end&&call.platform==='all'),'当月取月初至基准日前第16天');
 for(const [period,expected] of [
  [{comparisonMode:'month',start:'2026-09-01',end:'2026-09-30',reference:'2026-10-28'},['2026-09-01','2026-09-30']],
  [{comparisonMode:'month',start:'2028-02-01',end:'2028-02-29',reference:'2028-03-21'},['2028-02-01','2028-02-29']],
  [{comparisonMode:'week',start:'2026-12-11',end:'2026-12-17',reference:'2027-01-02'},['2026-12-11','2026-12-17']],
  [{comparisonMode:'week',start:'2026-12-29',end:'2027-01-04',reference:'2027-01-20'},['2026-12-29','2027-01-04']]
 ]){
  calls.length=0;context.rpRankReturnRows(rows,period);
  assert(calls.length&&calls.every(({start,end,platform})=>start===expected[0]&&end===expected[1]&&platform==='all'),'历史月、闰月及跨年周使用榜单区间');
 }
}

function verifyDeviationRanking(){
 const facts={
  a:{returnRate:11,receivedRate:1,gsvCents:400},
  b:{returnRate:6,receivedRate:10,gsvCents:300},
  c:{returnRate:6.9,receivedRate:5.7,gsvCents:200},
  d:{returnRate:null,receivedRate:6.8,gsvCents:150},
  e:{returnRate:10,receivedRate:null,gsvCents:100},
  f:{returnRate:20,receivedRate:20,sales:100},
  g:{returnRate:7,receivedRate:5.5}
 };
 const products=new Map(Object.keys(facts).map(spuId=>[spuId,{spuId}])),queries=[];
 const period={comparisonMode:'week',start:'2026-10-06',end:'2026-10-12',reference:'2026-10-28'};
 const context=businessRuleContext({upSpus:products,upProduct:product=>product,upIdentity:row=>products.get(row.spuId),
  upWindow:()=>period,periodFor:()=>period,upChannels:platform=>platform==='all'?['抖音','天猫']:[platform],
  shiftDate:(date,days)=>new Date(Date.parse(date+'T00:00:00Z')+days*86400000).toISOString().slice(0,10),
  upUnreceivedRate:summary=>summary.returnRate-summary.receivedRate,
  qrbReturnTargets:()=>({returnTarget:5,receivedTarget:5}),
  upSummary:({spuId},start,end,platform)=>{
   if(platform==='all'){queries.push({spuId,start,end});return {gsvCents:spuId==='e'?900:100}}
   return {platform,...(platform==='抖音'||spuId==='e'?{sales:101,gsvCents:10,...facts[spuId]}:{sales:0,gsvCents:0})};
  }});
 for(const file of ['01-return.js','01-return-deviation.js'])vm.runInContext(fs.readFileSync(new URL('../../src/modules/risk-presentation/'+file,import.meta.url),'utf8'),context);
 const aggregates=fs.readFileSync(new URL('../../src/modules/unified-product/01-aggregates.js',import.meta.url),'utf8');
 vm.runInContext(aggregates.slice(aggregates.indexOf('function upMainSalesChannel('),aggregates.indexOf('function upMonthFacts(')),context);
 assert.equal(context.rpDeviationRows('天猫').length,0,'同额按渠道顺序决定，选择次渠道不能重新判定');
 const ranked=Array.from(context.rpDeviationRows('all'),row=>row.spuId);
 assert.deepEqual(ranked,['a','e','b','c','d'],'按两项偏差原值最大值，同分按全平台所选期间GSV');
 assert.deepEqual(queries.map(query=>query.spuId).sort(),['b','e'],'只在同分时查询所选期间GSV，同SPU只查一次');
 assert(queries.every(query=>query.start===period.start&&query.end===period.end),'同偏差使用统计区间内的全平台GSV');
}

async function verifyDefaultRanking(page,board){
 const audit=await page.evaluate(()=>riskBoardPeriodAudit().find(board=>board.kind===6));
 const facts=audit.ranking.map(row=>({...row,growth:Math.max(...[[row.returnRate,row.previousRate],[row.receivedRate,row.previousReceivedRate]].map(([now,before])=>rateGrowth(now,before)).filter(Number.isFinite))}));
 const expected=[...facts].sort((a,b)=>Math.abs(b.growth-a.growth)>1e-9?b.growth-a.growth:b.currentGsvCents-a.currentGsvCents);
 const ranking={actual:facts.map(row=>row.id),expected:expected.map(row=>row.id),spus:[...new Set(expected.map(row=>row.spuId))].slice(0,6)};
 assert.deepEqual(ranking.actual,ranking.expected,'周/月默认记录按环比最大值与所选期间全平台GSV排序');
 assert.deepEqual(await board.locator('[data-rp-spu]').evaluateAll(nodes=>nodes.map(node=>node.dataset.rpSpu)),ranking.spus,'首页TOP6按所选平台的最大涨幅去重SPU');
 return ranking.expected;
}

function verifyHighlightBoundaries(){
 const context=businessRuleContext();
 vm.runInContext(fs.readFileSync(new URL('../../src/modules/risk-presentation/01-return.js',import.meta.url),'utf8'),context);
 for(const [key,threshold] of [['return',10],['received',10]]){
  for(const value of [null,NaN,-1,0,threshold-0.1,threshold,threshold+1e-12])assert.equal(context.rpReturnGrowthHighlighted(key,value),false,key+'未严格超过阈值');
  assert.equal(context.rpReturnGrowthHighlighted(key,threshold+0.01),true,'按原值判断，显示值即使取整为阈值也命中');
 }
 const confirmed=fs.readFileSync(new URL('../../src/modules/product-filters/03-confirmed-risk.js',import.meta.url),'utf8');
 vm.runInContext(confirmed.slice(confirmed.indexOf('function pfReturnCauses(')),context);
 const causes=(sales,returnRate,previousRate,receivedRate,previousReceivedRate)=>Array.from(context.pfReturnCauses({sales,returnRate,previousRate,receivedRate,previousReceivedRate}));
 const crossing={returnRate:11.01,previousRate:10,receivedRate:5.5,previousReceivedRate:5,returned:2,netSales:99};
 assert.deepEqual(Array.from(context.pfReturnCauses({...crossing,sales:101})),['总退环比恶化'],'原始销量101件，退回2件后仍符合门槛');
 assert.deepEqual(Array.from(context.pfReturnCauses({...crossing,shipped:101})),['总退环比恶化'],'无 sales 时沿用原始销量 shipped');
 assert.deepEqual(Array.from(context.pfReturnCauses({...crossing,netSales:101})),[],'只有去退后销量时不得代替原始销量');
 assert.deepEqual(causes(101,11,10,5.5,5),[],'恰好10%不入榜');
 assert.deepEqual(causes(100,11.01,10,5.51,5),[],'销量恰好100件不入榜');
 assert.deepEqual(causes(101,11.01,10,5.5,5),['总退环比恶化']);
 assert.deepEqual(causes(101,11.01,0,5.51,5),['已收退环比恶化'],'总退无可比基数时，仍可由已收退条件入榜');
 assert.deepEqual(causes(101,11.01,0,5.51,null),[],'零基期或缺失不参与判定');
 context.brcSaved={conditions:context.brcConditions()};context.brcSaved.conditions['quality.worsenReturn']={op:'gt',a:5};
 assert.equal(context.rpReturnGrowthHighlighted('return',4),false,'不硬编码旧阈值');assert.equal(context.rpReturnGrowthHighlighted('return',5.1),true);
}

async function verifyReturnRows(board,table){
 const productStyle=identity=>identity.first().evaluate(el=>{
  const name=el.querySelector('.rp-identity-title>b,.rp-return-name>b');
  const style=getComputedStyle(name),image=el.querySelector('.risk-thumb').getBoundingClientRect();
  return {font:style.fontFamily,size:style.fontSize,weight:style.fontWeight,color:style.color,
   gap:name.getBoundingClientRect().left-image.right,image:image.width};
 });
 const reference=await productStyle(board.page().locator('#riskrail .rp-loss-entry .rp-identity'));
 assert.deepEqual(await productStyle(board.locator('.rp-return-product')),reference,'退货榜产品名与亏损榜共用排版');
 const drawer=await productStyle(table.locator('.rp-return-product'));
 assert.deepEqual(drawer,reference,'完整榜单产品名与首页一致');
 const layout=await board.evaluate(root=>{
  const loss=document.querySelector('#riskrail .rp-loss-wide');
  const font=el=>{
   const {fontSize,fontWeight,fontStyle,lineHeight,color}=getComputedStyle(el);
   return [fontSize,fontWeight,fontStyle,lineHeight,color];
  };
  const styles=(host,header)=>[header,'.rank','.rp-identity b','.rp-detail-link'].map(selector=>font(host.querySelector(selector)));
  return {actual:styles(root,'thead th'),reference:styles(loss,'.rp-loss-product-label'),
   left:[...root.querySelectorAll('th,td')].every(cell=>getComputedStyle(cell).textAlign==='left')};
 });
 assert.deepEqual(layout.actual,layout.reference,'表头、排名、产品名称、详情入口对齐亏损产品榜');
 assert(layout.left,'表头与指标均左对齐');
 const read=rows=>rows.evaluateAll(items=>items.map(item=>({
  channel:item.querySelector('.rp-platform-mark').alt,
  values:[...item.querySelectorAll('.rp-return-value')].map(el=>[el.dataset.rpField,el.textContent,getComputedStyle(el.querySelector('strong')).color])
 })));
 const summary=await read(board.locator('.rp-return-row')),detail=await read(table.locator('tbody tr'));
 assert(summary.length>0);
 assert.deepEqual(summary,detail.slice(0,summary.length),'首页和完整榜单主销渠道、数据与颜色一致');
}
async function verifySalesColumn(table){
 const header=table.locator('th:has([data-rp-sort="soldUnits"])'),sort=header.locator('button[data-rp-sort]');
 assert.equal(await header.locator('.metric-help').getAttribute('data-metric-rule'),'此处为去退前销量');
 assert.equal(await table.locator('th').filter({hasText:'利润率'}).count(),0);
 const index=await header.evaluate(th=>th.cellIndex);
 const values=async()=>table.locator('tbody tr').evaluateAll((rows,i)=>rows.map(row=>{
  const cell=row.cells[i],text=cell.querySelector('strong')?.textContent.trim();
  if(!text||cell.textContent.trim()!==text||cell.querySelector('em'))return NaN;
  return parseFloat(text.replaceAll(',',''))*(text.endsWith('w')?10000:1);
 }),index);
 const original=await values();
 assert(original.length>0&&original.every(n=>n>100),'两榜仅展示主销渠道本期原始销量，不附带环比');
 const host=table.page().locator('#rf-list-table');
 const scroll=await host.evaluate(el=>{const left=el.scrollLeft;el.scrollLeft=el.scrollWidth;return left});
 await header.locator('.metric-help').hover();
 const tooltip=table.page().locator('#metric-tooltip');
 await tooltip.waitFor({state:'visible',timeout:3000});
 assert.equal((await tooltip.innerText()).trim(),'此处为去退前销量');
 for(const direction of ['desc','asc']){
  await sort.click();
  assert.equal(await sort.getAttribute('data-direction'),direction);
  const actual=await values();
  assert.deepEqual(actual,[...actual].sort((a,b)=>direction==='desc'?b-a:a-b),'按原始销量排序');
 }
 await sort.click();
 assert.deepEqual(await values(),original,'取消销量排序后恢复榜单顺序');
 await host.evaluate((el,left)=>el.scrollLeft=left,scroll);
}

async function verifyDeviationBoard(page){
 const board=page.locator('#riskrail [data-rp-board="8"]');
 assert.equal(await board.evaluate(node=>node.previousElementSibling.dataset.rpBoard),'6');
 const help=await board.locator('.rhead .card-metric-help').getAttribute('data-metric-rule');
 assert.match(help,/1\. 按总退、已收退偏差的最大值从高到低排序\n2\. 偏差相同，按该SPU本期全平台GSV从高到低排序/);
 assert.match(help,/① 按周：以基准日为T，本期为T−22～T−16。\n② 按月：当月21日起，本期为1日至T−16；历史月份取完整自然月。/);
 assert.match(help,/原始销量＞100件，且满足以下任一条件\n  • 总退偏差＞2个百分点\n  • 已收退偏差＞0\.5个百分点/);
 const maxDeviation=values=>Math.max(...values.map(value=>parseFloat(value.replaceAll(',','').replace('−','-'))).filter(Number.isFinite));
 const products=await board.locator('[data-rp-spu]').evaluateAll(nodes=>nodes.map(node=>({
  spuId:node.dataset.rpSpu,values:[...node.querySelectorAll('.rp-return-value em')].map(metric=>metric.textContent.replace('偏差 ',''))
 })));
 assert.equal(new Set(products.map(row=>row.spuId)).size,products.length,'首页每个SPU仅展示一次');
 const cardOrder=products.map(row=>maxDeviation(row.values));
 assert.deepEqual(cardOrder,[...cardOrder].sort((a,b)=>b-a),'首页按SPU最大偏差降序');
 const row=board.locator('.rp-return-row').first();
 assert.deepEqual((await board.locator('thead th').allTextContents()).slice(0,-1),['产品信息','目标总退','总退','目标已收退','已收退','未收退']);
 assert(await row.locator('em.rp-quality-red').count()>0);
 assert.equal(await board.locator('.number-signal--red').count(),0);
 assert.equal(await row.locator('[data-rp-field="unreceived"] em').count(),0);
 for(const key of ['return','received']){
  const values=await board.locator('.rp-return-row').evaluateAll((rows,key)=>rows.map(tr=>{
   const fields=Object.fromEntries([...tr.querySelectorAll('[data-rp-field]')].map(f=>[f.dataset.rpField,f]));
   return [fields[key].dataset.value,fields[key+'Target'].dataset.value,fields[key].querySelector('em')?.textContent];
  }),key);
  for(const [actual,target,gap] of values){
   if(!target){assert(!gap);continue}
   assert(Math.abs(parseFloat(gap.replace('偏差 ','').replace('−','-'))-(actual-target))<=0.05001);
  }
 }
 await board.screenshot({path:'outputs/return-deviation-table.png'});
 await board.locator('[data-rp-return-mode="month"]').click();
 await board.locator('[data-rp-return-month]').selectOption('9');
 assert.equal(await board.locator('th').last().innerText(),'9/1–9/30 GSV');
 await board.locator('[data-risk="8"]').click();
 const table=page.locator('#rf-list-table table');
 const headers=(await table.locator('thead th').allTextContents()).map(value=>value.trim());
 assert.deepEqual(headers,['序号','产品信息','目标总退','总退','目标已收退','已收退','未收退','9/1–9/30 GSV','销量','操作']);
 await verifyReturnRows(board,table);
 await verifySalesColumn(table);
 const listOrder=await table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[...row.querySelectorAll('.rp-return-value em')].map(em=>em.textContent.replace('偏差 ',''))));
 const maxima=listOrder.map(maxDeviation);
 assert.deepEqual(maxima,[...maxima].sort((a,b)=>b-a));
 assert.equal(await table.locator('tbody .number-signal--red').count(),0);
 const selectedChannel=await table.locator('tbody .rp-platform-mark').first().getAttribute('alt');
 await page.locator('#rf-return-platform').selectOption(selectedChannel,{force:true});
 assert((await table.locator('tbody .rp-platform-mark').all()).length>0);
 assert((await table.locator('tbody .rp-platform-mark').evaluateAll(nodes=>nodes.map(node=>node.alt))).every(name=>name===selectedChannel));
 await table.locator('[data-rp-platform-detail]').first().click({timeout:30000});
 assert.equal(await page.locator('.up-detail').getAttribute('data-up-start'),'2026-09-01');
 assert.equal(await page.locator('.up-detail').getAttribute('data-up-end'),'2026-09-30');
 assert.equal(await page.locator('#up-platform').inputValue(),selectedChannel);
 const detailRates=page.locator('.up-detail .up-return-metrics');
 assert(await detailRates.locator('.up-quality-comparison.rp-quality-red').count()>0,'产品详情的偏差显示红色数字');
 assert.equal(await detailRates.locator('.number-signal--red').count(),0,'产品详情的偏差没有红底');
 await page.locator('#close').click();
 if(await page.locator('#overlay').isVisible())await page.locator('#close').click();
}

export async function returnComparisonColumns(page){
 verifyRankingRules();
 verifyDeviationRanking();
 verifyHighlightBoundaries();
 await page.clock.setFixedTime(new Date('2026-10-28T04:00:00Z'));await page.reload();
 await page.waitForFunction(()=>document.documentElement.dataset.dashboardBoot==='ready',null,{timeout:60000});
 await verifyDeviationBoard(page);
 const board=page.locator('#riskrail [data-rp-board="6"]'),table=page.locator('#dialogbody .rp-return-table');
 const help=await board.locator('.rhead .card-metric-help').getAttribute('data-metric-rule');
 assert.match(help,/总退环比增长率＞10%.*已收退环比增长率＞10%/);
 assert.match(help,/① 周对比：以基准日为T，本期为T−22～T−16，上期为T−29～T−23。\n② 月对比：当月21日起，本期为1日至T−16，上期为上月完整自然月；历史月份按完整自然月对比。/);
 assert.match(help,/涨幅相同，按该SPU本期全平台GSV从高到低排序/);
 const codes=await page.evaluate(()=>Object.fromEntries(referenceSampleAudit().spus.map(row=>[row.spuId,row.spuCode])));
 const rates=[['return','总退环比'],['received','已收退环比'],['unreceived','未收退环比']];
 const growthKeys=rates.map(([key])=>key+'Growth');
 for(const mode of ['week','month']){
  await board.locator('[data-rp-return-mode="'+mode+'"]').click();
  const defaultIds=await verifyDefaultRanking(page,board);
  const facts=await page.evaluate(()=>riskPlatformCardsSnapshot().boards.find(row=>row.kind===6));
  assert.deepEqual((await board.locator('thead th').allTextContents()).slice(0,-1),['产品信息','总退','总退环比','已收退','已收退环比','未收退','未收退环比']);
  for(const record of facts.records){
   const main=[...record.platforms].sort((a,b)=>b.gsvCents-a.gsvCents)[0];
   assert.deepEqual(record.violatedPlatforms,[main.platform]);
   const home=board.locator('[data-rp-spu="'+record.spuId+'"]');
   for(const [key,actual,previous] of [['return',main.returnRate,main.previousReturnRate],['received',main.receivedRate,main.previousReceivedRate]]){
    const field=home.locator('[data-rp-field="'+key+'Growth"]');
    assert.equal(await field.getAttribute('data-value'),String(rateGrowth(actual,previous)??''));
    if(rateGrowth(actual,previous)>10)assert.equal(await field.locator('strong.rp-quality-red').count(),1);
   }
  }
  await board.locator('[data-risk="6"]').click();
  assert.deepEqual(await table.locator('tbody [data-riskitem]').evaluateAll(nodes=>nodes.map(node=>Number(node.dataset.riskitem.split(',')[1]))),defaultIds.slice(0,20),'完整榜单默认顺序与首页共用新规则');
  const keys=await table.locator('thead [data-rp-sort]').evaluateAll(nodes=>nodes.map(node=>node.dataset.rpSort));
  assert.deepEqual(keys,[...rates.flatMap(([key])=>[key,key+'Growth']),'gsv','soldUnits']);
  await verifyReturnRows(board,table);
  await verifySalesColumn(table);
  const headers=(await table.locator('thead th').allTextContents()).map(text=>text.trim());
  assert.deepEqual(headers.slice(-3),['销量','属性','操作']);
  const columns=rates.map(([,name])=>headers.indexOf(name));
  assert(columns.every(index=>index>=0),'完整榜单显示三项退货环比列头');
  let checked=0;
  for(const record of facts.records)for(const fact of record.platforms.filter(row=>facts.displayPlatforms.includes(row.platform))){
   const row=table.locator('tbody tr').filter({hasText:codes[record.spuId]}).filter({has:page.locator('img.rp-platform-mark[alt="'+fact.platform+'"]')});
   if(!await row.count())continue;
   const listValues=await row.evaluate((element,indexes)=>indexes.map(index=>({display:[element.cells[index].querySelector('strong').textContent]})),columns);
   for(const [index,current,previous] of [[0,fact.returnRate,fact.previousReturnRate],[1,fact.receivedRate,fact.previousReceivedRate]]){
    const growth=rateGrowth(current,previous),delta=growth===null?null:Math.sign(growth)*Math.round(Math.abs(growth)*10)/10;
    const expected=delta===null?'—':delta===0?'持平':(delta>0?'↑ ':'↓ ')+Math.abs(delta).toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1})+'%';
    assert.equal(listValues[index].display[0],expected,mode+' '+record.spuId+' '+fact.platform+' '+rates[index][1]);checked++;
   }
  }
  assert(checked>=2,'核对多个SPU与平台的实际两期环比增长率');
  for(const key of growthKeys)for(const direction of ['desc','asc']){
   await table.locator('[data-rp-sort="'+key+'"]').click();
   const heading=table.locator('th:has([data-rp-sort="'+key+'"])');assert.equal(await heading.getAttribute('aria-sort'),direction==='desc'?'descending':'ascending');
   const position=await heading.evaluate(element=>element.cellIndex);
   const values=await table.locator('tbody tr').evaluateAll((rows,index)=>rows.map(row=>{
    const text=row.cells[index].querySelector('strong').innerText;
    return text==='持平'?0:parseFloat(text.replace(/^↑ /,'').replace(/^↓ /,'-').replaceAll(',',''));
   }),position);
   const valid=values.filter(Number.isFinite);assert.deepEqual(valid,[...valid].sort((a,b)=>direction==='desc'?b-a:a-b),'按有符号数值排序');
   const missing=values.findIndex(value=>!Number.isFinite(value));if(missing>=0)assert(values.slice(missing).every(value=>!Number.isFinite(value)),'缺失置后');
  }
  await table.evaluate(element=>element.scrollLeft=element.scrollWidth);
  assert(await table.locator('th').filter({hasText:/^属性$/}).evaluate(element=>element.getBoundingClientRect().right<=element.parentElement.querySelector('th:last-child').getBoundingClientRect().left+1),'滚动后属性列不被固定操作列遮住');
  if(mode==='month')await page.locator('#dialog').screenshot({path:'outputs/return-comparison-columns-1920.png'});
  await page.locator('#close').click();
 }
 console.log('通过：两榜原始销量、提示及排序、无利润率列，周/月默认排名及三项退货环比。');
}
