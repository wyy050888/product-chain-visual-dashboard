import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function verifyCostModel(){
 const ctx=vm.createContext({ppProductContent:p=>p.name,ppNormalizeProductGrade:grade=>grade,projectSalesChannelValue:p=>p.salesChannel,fmt:(value,d)=>value.toFixed(d),esc:String,ppDate:v=>/^\d{4}-\d\d-\d\d$/.test(v)?v:null,ppProjectType:t=>({自研:'自研开发',自选:'自选开发'})[t]||t});
 vm.runInContext(readFileSync(new URL('../../src/modules/core/01.js',import.meta.url),'utf8').split('function formatSalesQuantity')[0],ctx);
 for(const file of ['01-target-cost','02-target-cost']){
  vm.runInContext(readFileSync(new URL('../../src/modules/new-products/'+file+'.js',import.meta.url),'utf8'),ctx);
 }
 const line=(version,factory)=>({version,factory,channel:999,company:200});
 const range={start:'2026-11-16',cutoff:'2026-12-15'};
 const base={actual:range.start,id:1,type:'自研',name:'样例',projectState:'进行中',
  targetCosts:[line('基础款',513),line('中配款',610)],finalQuotes:[line('中配款',610),line('基础款',512)]};
 const rows=[base,base,
  {...base,id:2,type:'自选开发',finalQuotes:[line('基础款',513.01),line('中配款',630)]},
  {...base,id:3,productOwner:'经理',stageData:[{tasks:[{name:'封样报价',owner:'采购甲',done:true},{name:'核价',owner:'其他'}]}],finalQuotes:[line('基础款',510)]},
  {...base,id:4,projectState:'已完成',finalQuotes:[line('中配款',611)]},
  {...base,id:5,projectState:'已暂停'},{...base,id:6,projectState:'已取消'},
  {...base,id:7,type:'产品迭代',finalQuotes:[{version:'基础款',before:600,after:513},{version:'中配款',after:609}]},{...base,id:8,type:'品质整改'},{...base,id:9,type:'创新研发'},
  {...base,id:10,actual:'—',plan:range.start},{...base,id:11,actual:'2026-12-16'},{...base,id:12,actual:'2026-11-15'}];
 const result=ctx.nspCostAssessment(rows,range);
 assert.deepEqual([result.total,result.failed,result.passed,result.followUp,result.rate],[5,3,2,1,40]);
 assert.equal(result.rows.find(p=>p.id===7).passed,true);
 assert.equal(ctx.nspCostAssessment([{...base,type:'产品迭代',finalQuotes:[{version:'基础款',before:400}]}],range).failed,1);
 assert.equal(result.rows.find(p=>p.id===1).passed,true,'按版本对应，不按数组位置，等于目标算达成');
 const failed=result.rows.find(p=>p.id===2),markup=ctx.nspCostProjectRow(failed);
 assert.equal(failed.versions[0].diff,1);
 assert.match(markup,/\+0\.01/);
 assert.equal((markup.match(/data-over/g)||[]).length,2);
 assert.equal(result.rows.find(p=>p.id===4).passed,false,'有超标且缺版本时仍判未达成');
 assert.equal(ctx.nspCostAssessment([],range).rate,null);
 const missing=ctx.nspCostAssessment([{...base,sampleFields:['finalQuotes']},{...base,id:2,finalQuotes:[{version:'基础款',channel:50}]}],range);
 assert.equal(missing.failed,2);
 assert.equal(missing.rate,0,'缺价记为未达成');
 assert.equal(result.rows[0].id,3);
 assert.equal(result.rows[0].buyer,'采购甲');
 assert.equal(failed.buyer,'');
 assert.equal(result.rows[0].quoteDate,null,'任务已完成但缺少实际日期时不使用上市日期');
 const task={name:'封样报价',done:true};
 const priced={...base,tasks:[{...task,actual:'2026-11-01'},{...task,completedAt:'2026-11-08T09:00:00'},
  {...task,actual:'2026-12-16'},{...task,done:false,actual:'2026-11-10'}]};
 assert.equal(ctx.nspCostAssessment([priced],range).rows[0].quoteDate,'2026-11-08');
 assert.equal(ctx.nspCostAssessment([{...priced,actual:'2026-11-01'}],range).total,0);

 assert.equal(ctx.nspCostAssessment([{...base,actual:range.cutoff,finalQuotes:[],tasks:[{name:'封样报价',status:'已完成',actual:'2026-12-17'}]}],range).followUp,0);
}

export async function newProductCost(page){
 verifyCostModel();
 await page.clock.setFixedTime(new Date('2026-12-15T04:00:00Z'));
 await page.reload({waitUntil:'domcontentloaded'});
 await page.setViewportSize({width:1920,height:1080});
 await page.locator('a[href="#new"]').click();
 const cards=page.locator('#newtop .nsp-kpis .newmetric'),card=page.locator('#newtop .nsp-cost-kpi');
 await card.waitFor();
 assert.equal(await cards.count(),15);
 const groups=page.locator('#newtop .nsp-group');
 assert.deepEqual(await groups.evaluateAll(nodes=>nodes.map(g=>g.querySelectorAll('.newmetric').length)),[5,5,5]);
 assert(await cards.evaluateAll(els=>els.every(el=>el.matches(':first-child')
  ?getComputedStyle(el).backgroundImage.includes('linear-gradient')&&getComputedStyle(el,'::after').width==='4px'
  :getComputedStyle(el).backgroundImage==='none')),'仅首列使用渐变背景和侧边色条');
 assert.equal(await groups.locator('.nsp-rate-track').count(),0);
 assert.equal(await cards.locator('.nsp-period:visible').count(),0,'季度视图不重复展示季度标签');
 await card.locator('.metric-help').hover();
 const tip=page.locator('#metric-tooltip');
 await tip.waitFor({state:'visible'});
 assert.match(await tip.innerText(),/工厂供价/);
 assert.deepEqual(await tip.locator('dt').allTextContents(),['项目范围','达成条件']);
 assert.match(await tip.locator('.nsp-tip-formula').innerText(),/达成项目数 ÷ 纳入项目总数/);
 assert.equal(await tip.locator('.nsp-tip-note').count(),0);
 assert.match(await card.innerText(),/^新品成本达成率/);
 assert.equal(await card.locator('.nsp-success-target').innerText(),'目标 95%');
 assert.equal(await card.locator('.num').textContent(),'75.0%');
 const link=card.locator('[data-nsp-cost-open]');
 assert.equal(await link.innerText(),'查看季度明细');
 assert.doesNotMatch(await card.innerText(),/81\.3%/);
 await page.mouse.move(0,0);
 await tip.waitFor({state:'hidden'});
 await card.hover();
 assert.equal(await card.evaluate(el=>getComputedStyle(el).outlineStyle),'none');
 assert.equal(await link.evaluate(el=>getComputedStyle(el).textDecorationLine),'none');
 for(const area of [card,card.locator('small')]){
  await area.click();
  assert.equal(await page.locator('#overlay').isVisible(),false,'点击卡片空白、进度条或统计数不应展开抽屉');
 }
 const drawer=page.locator('#dialog.drawer .nsp-cost-drawer');
 await card.locator('.nsp-detail-number').click();
 await drawer.waitFor();
 const fromNumber=await drawer.innerText();
 await page.locator('#close').click();
 await link.click();
 await drawer.waitFor();
 assert.equal(await drawer.innerText(),fromNumber,'数字与文字入口打开相同成本明细');
 assert.equal(await page.locator('#drawer-tabs').isVisible(),false);
 assert.equal(await drawer.locator('.nsp-cost-note').count(),0);
 assert.match(await page.locator('#dialogtitle').innerText(),/Q4新品成本达成率明细/);
 assert.doesNotMatch(await page.locator('#dialog').innerText(),/示例|样例|模拟数据/);
 assert.deepEqual(await drawer.locator('th').allTextContents(),['产品名称','采购','封样报价时间','产品版本','目标工厂供价','最终工厂供价','差额','操作']);
 const views=drawer.getByRole('button',{name:'查看',exact:true});
 assert.equal(await views.count(),8,'每个项目仅一个查看入口');
 assert.equal(await drawer.locator('td.nsp-cost-action').first().getAttribute('rowspan'),'2');
 await views.first().click();
 assert.match(await page.locator('#toast:visible').innerText(),/跳转项目详情.*Q75/);
 assert(await drawer.isVisible());
 assert.deepEqual(await drawer.locator('[data-cost-filter]').evaluateAll(nodes=>nodes.map(n=>n.firstChild.textContent.trim())),['全部','已达成','未达成','缺少报价']);
 const centers=await drawer.locator('.nsp-cost-tools').evaluate(el=>[...el.children].map(node=>{
  const r=node.getBoundingClientRect();return r.top+r.height/2;
 }));
 assert(Math.abs(centers[0]-centers[1])<1,'筛选和搜索框垂直居中');
 const status=drawer.locator('.pp-product > .nsp-assessment-status:first-child');
 assert.equal(await status.count(),8);
 assert.equal(await drawer.locator('[data-cost-state=passed] .nsp-assessment-status[data-success=true]').count(),6);
 assert.equal(await drawer.locator('[data-cost-state=failed] .nsp-assessment-status[data-success=false]').count(),2);
 assert.match(await drawer.locator('[data-cost-follow-up] td:nth-child(3)').innerText(),/26.09.18/);
 await drawer.locator('th .metric-help').hover();
 await tip.waitFor({state:'visible'});
 assert.equal(await tip.innerText(),'取项目「封样报价」任务的实际完成日期');
 await page.mouse.move(0,0);
 await tip.waitFor({state:'hidden'});
 const help=drawer.locator('.nsp-cost-tools .metric-help');
 await help.hover();
 await tip.waitFor({state:'visible'});
 assert.equal(await tip.innerText(),'已完成封样报价，但未在系统维护最终报价数据');
 assert.equal(await drawer.locator('[data-cost-filter=all]').getAttribute('aria-pressed'),'true');
 assert.equal(await drawer.locator('.pp-product-title .project-channel-logos').count(),8);
 assert.equal(await drawer.locator('.pp-product-grade').count(),8);
 await drawer.locator('.pp-product>img').first().evaluate(img=>img.decode());
 assert.equal(await drawer.locator('.nsp-cost-unset').innerText(),'未维护');
 const over=drawer.locator('tr[data-over] td:nth-last-child(-n+2)');
 assert.deepEqual(await over.allTextContents(),['135.00','+9.00']);
 const colorsOver=await over.evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).color));
 assert.equal(colorsOver[0],colorsOver[1]);
 assert.notEqual(colorsOver[0],await drawer.locator('.nsp-cost-unset').evaluate(n=>getComputedStyle(n).color));
 assert.equal(await drawer.locator('[data-cost-follow-up] .nsp-cost-buyer').innerText(),'袁野');
 assert.deepEqual(await drawer.locator('[data-cost-filter] > span').allTextContents(),['8','6','2','1']);
 assert(await drawer.locator('[data-cost-filter="followUp"] > span').evaluate(count=>{
  const help=count.closest('.nsp-cost-option').querySelector('.metric-help');
  return count.getBoundingClientRect().right<help.getBoundingClientRect().left;
 }),'缺少报价的数量与问号应分开显示');
 assert.equal(await drawer.locator('[data-over]').count(),1);
 assert.match(await drawer.locator('[data-cost-follow-up]').innerText(),/Q75/);
 const counts=await drawer.locator('[data-cost-filter] > span').allTextContents();
 const [total,passed,failed,followUp]=counts.map(Number);
 assert(total>0&&total===failed+passed&&followUp<=failed);
 for(const [i,key] of ['passed','failed','followUp'].entries()){
  await drawer.locator('[data-cost-filter="'+key+'"]').click();
  const states=await drawer.locator('[data-cost-state]').evaluateAll(rows=>rows.map(r=>r.dataset.costState));
  assert.equal(Boolean(states.length),Number(counts[i+1])>0);
  if(key==='followUp')assert.equal(await drawer.locator('[data-cost-follow-up]').count(),states.length);
  else assert(states.every(state=>state===key));
 }
 await drawer.locator('[data-cost-filter="all"]').click();
 const search=drawer.locator('input[type=search]');
 await search.fill('袁野');
 assert.deepEqual(await drawer.locator('.nsp-cost-buyer').allTextContents(),['袁野','袁野']);
 assert.equal(await views.count(),2);
 await views.last().press('Enter');
 assert.match(await page.locator('#toast:visible').innerText(),/跳转项目详情.*M9/);
 await search.fill('不存在的项目编号');
 assert(await drawer.locator('.nsp-cost-empty').isVisible());
 await search.fill('');
 assert(await drawer.locator('[data-cost-state]').first().isVisible());
 await page.locator('#close').click();
 await drawer.waitFor({state:'hidden'});
 await page.locator('#time-new [data-time-mode="year"]').click();
 const year=card.locator('[data-nsp-cost-open="year"]');
 await year.waitFor();
 assert.equal(await year.innerText(),'查看年度明细');
 assert.match(await card.innerText(),/^新品成本达成率/);
 assert.equal(await card.locator('.nsp-success-target').innerText(),'目标 95%');
 assert.equal(await card.locator('.num').textContent(),'81.3%');
 await year.press('Enter');
 await drawer.waitFor();
 assert.match(await page.locator('#dialogtitle').innerText(),/26年新品成本达成率明细/);
 assert.equal(await page.locator('#drawer-tabs').isVisible(),false);
 assert.equal(await status.count(),16);
 assert.equal(await views.count(),16);
 assert.deepEqual(await drawer.locator('[data-cost-filter] > span').allTextContents(),['16','13','3','1']);
 await page.keyboard.press('Escape');
 await drawer.waitFor({state:'hidden'});
 for(const mode of ['quarter','month']){
  await page.locator('#time-new [data-time-mode="'+mode+'"]').click();
  await card.locator('[data-nsp-cost-open=quarter]').waitFor();
  assert.equal(await link.innerText(),'查看季度明细');
  assert.equal(await card.locator('.num').textContent(),'75.0%');
 }
 await page.locator('[data-nsp-project="自选"]').click();
 await page.locator('[data-nsp-origin="A类"]').click();
 await page.locator('[data-nsp-season="冬季品"]').click();
 await link.click();
 const field=key=>drawer.locator('[data-nsp-scope="'+key+'"]');
 const choice=(key,value)=>field(key).locator('[data-nsp-choice="'+value+'"]');
 assert.equal(await drawer.locator('.nsp-drawer-scope select').count(),0);
 for(const [key,value] of [['season','冬季品'],['developmentType','自选'],['origin','A类']]){
  assert.equal(await choice(key,value).getAttribute('aria-pressed'),'true');
 }
 assert(await drawer.locator('.nsp-cost-empty').isVisible(),'空范围仍可调整筛选');
 await choice('season','all').click();
 assert.deepEqual(await drawer.locator('[data-cost-filter] > span').allTextContents(),['1','1','0','0']);
 assert.match(await drawer.locator('[data-cost-state]').innerText(),/M9/);
 await choice('developmentType','自研').click();
 assert(await field('origin').isHidden());
 assert.equal(await choice('origin','all').getAttribute('aria-pressed'),'true');
 await choice('category','清洁').click();
 await choice('category','环境').click();
 assert.deepEqual(await drawer.locator('[data-cost-filter] > span').allTextContents(),['3','2','1','1']);
 assert.equal(await views.count(),3);
 await page.locator('#close').click();
 assert.equal(await page.locator('[data-nsp-origin="A类"]').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('[data-nsp-season="冬季品"]').getAttribute('aria-pressed'),'true');
 assert.equal(await card.locator('.num').textContent(),'—');
}
