import assert from 'node:assert/strict';
export async function verifyProjectChartHeaders(page){
 await verifyProjectDepartmentControls(page);
 const charts=page.locator('#pp-overview');
 assert.equal(await charts.locator('.pp-card-head .pp-chart-legend').count(),0);
 assert.deepEqual(await charts.locator('.pp-distribution .pp-chart-count-head b').allTextContents(),['红灯','黄灯','绿灯']);
 assert.deepEqual(await charts.locator('.pp-departments .pp-chart-count-head b').allTextContents(),['红灯','黄灯']);
 assert.equal(await charts.locator('.pp-departments .pp-chart-count-head').textContent(),'红灯 / 黄灯');
 const initial=await page.evaluate(()=>projectPanoramaAudit().state.distribution);
 for(const dimension of ['category','type']){
  await page.locator('[data-pp-distribution="'+dimension+'"]').click();
  assert.deepEqual(await charts.locator('.pp-chart-columns>span:first-child').allTextContents(),Array(2).fill(dimension==='type'?'项目类型':'链群'));
 }
 for(const width of [1920,1440,1024,390,320]){
  await page.setViewportSize({width,height:1080});
  const layout=await charts.evaluate(root=>[...root.querySelectorAll(':scope>.pp-distribution,:scope>.pp-departments')].map(card=>{
   const box=card.getBoundingClientRect(),head=card.querySelector('.pp-chart-columns').getBoundingClientRect();
   const headers=[...card.querySelectorAll('.pp-chart-count-head b')].map(n=>n.getBoundingClientRect());
   const headerSeparator=card.querySelector('.pp-chart-count-head .pp-risk-count-separator');
   const rows=[...card.querySelectorAll('.pp-bars>.pp-link')];
   const titlebar=card.querySelector('.pp-card-head').getBoundingClientRect(),tools=card.querySelector('.pp-card-tools').getBoundingClientRect(),body=card.querySelector('.pp-chart-body').getBoundingClientRect();
   return {titleHeight:titlebar.height,toolsTop:tools.top,bodyTop:body.top,top:box.top,bottom:box.bottom,width:box.width,overflow:card.scrollWidth-card.clientWidth,head:head.height,aligned:rows.every(row=>{
    const counts=[...row.querySelectorAll('.pp-distribution-counts>b,.pp-risk-counts>button')];
    const separator=row.querySelector('.pp-risk-count-separator');
    return counts.every((n,i)=>{
     const edge=headerSeparator&&i===1?'left':'right';
     return Math.abs(n.getBoundingClientRect()[edge]-headers[i][edge])<2;
    })&&(!headerSeparator||(separator.textContent===' / '&&Math.abs(separator.getBoundingClientRect().left-headerSeparator.getBoundingClientRect().left)<2));
   }),rowHeights:rows.map(n=>n.getBoundingClientRect().height),body:card.querySelector('.pp-chart-body').getBoundingClientRect().height};
  }));
  assert(layout.every(card=>Math.abs(card.titleHeight-44)<1),'两张图的标题栏44px '+width);
  assert(layout.every(card=>Math.abs((layout[0].toolsTop-layout[0].top)-(card.toolsTop-card.top))<2&&Math.abs((layout[0].bodyTop-layout[0].top)-(card.bodyTop-card.top))<2),'两图内部切换栏和柱图起点一致 '+width);
  assert(layout.every(card=>card.overflow<=1&&card.aligned),'列头与数字对齐、无溢出 '+width);
  assert(layout.every(card=>Math.abs(card.head-32)<1&&Math.abs(card.body-32-card.rowHeights.length*40)<1&&card.rowHeights.every(h=>Math.abs(h-40)<1)),'列头32px、数据行各40px，随分组收口 '+width);
  assert(layout[1].top>=layout[0].bottom&&Math.abs(layout[0].width-layout[1].width)<1,'两张条形图在同一列');
 }
 await page.setViewportSize({width:1920,height:1080});
 if(initial!=='type')await page.locator('[data-pp-distribution="'+initial+'"]').click();
}

export async function verifyProjectBlockerDepartment(page,ctx){
 const red='红灯',yellow='黄灯',type='自研开发';
 const task=(light,dept,properties={})=>({light,dept,owner:'负责人',...properties});
 const stage=(light,...tasks)=>({light,tasks});
 const project=(status,...stageData)=>({status,type,projectState:'进行中',stageData});
 const fixtures=[
  {...project(red,stage(red,task(red,'产品部'),task(red,'产品中心'),task(yellow,'项目部'))),category:'清洁'},
  {...project(yellow,stage(yellow,task(yellow,'品质部'),task(yellow,'产品部'),task(yellow,'项目部',{done:true}),task(yellow,'研发部',{owner:''})),stage(red,task(yellow,'采购部'))),category:'环境'},
  {...project(yellow,stage(yellow,task(yellow,'采购部'))),projectState:'已完成'}
 ];
 const facts=ctx.ppBlockerDepartmentCounts(fixtures);
 const pair=dept=>[facts.get(dept).groups.get(type)[red],facts.get(dept).groups.get(type)[yellow]];
 assert.deepEqual(Array.from(facts.keys()),['产品中心','品质中心'],'只计同色未完成任务，负责人和部门必须明确');
 assert.deepEqual(pair('产品中心'),[1,1],'同一项目同一部门按项目去重');
 assert.deepEqual(pair('品质中心'),[0,1],'多部门卡点项目分别计入');
 ctx.pfCategories=['清洁','环境'];
 const chain=ctx.ppBlockerDepartmentCounts(fixtures,'category').get('产品中心').groups;
 assert.deepEqual([chain.get('清洁')[red],chain.get('清洁')[yellow],chain.get('环境')[red],chain.get('环境')[yellow]],[1,0,0,1]);
 const chart=page.locator('.pp-blocker-departments'),buttons=chart.locator('[data-pp-blocker-department]');
 assert.equal(await chart.locator('h3').innerText(),'红黄灯项目数（按卡点部门）');
 const help=chart.locator('.pp-card-head .metric-help'),tip=page.locator('#metric-tooltip');
 await help.hover();
 await tip.waitFor({state:'visible'});
 assert.equal(await tip.innerText(),'按卡点任务的负责部门统计红灯、黄灯项目数。切换「项目类型」或「链群」，可查看所选部门的卡点分布。');
 await page.keyboard.press('Escape');
 assert.equal(await chart.locator('.pp-card-head [data-pp-blocker-department]').count(),await buttons.count());
 assert.deepEqual(await chart.locator('thead th').allTextContents(),['项目类型','红灯','黄灯']);
 assert.equal(await page.locator('.pp-distribution [data-pp-blocker-department]').count(),0);
 const audit=await page.evaluate(()=>projectPanoramaAudit());
 const original=audit.filtered.map(project=>project.id);
 const others=page.locator('.pp-distribution,.pp-departments,.pp-events,#pp-table-scroll');
 await others.evaluateAll(nodes=>nodes.forEach(node=>node.blockerProbe=true));
 const departments=await buttons.evaluateAll(nodes=>nodes.map(node=>node.dataset.ppBlockerDepartment));
 const shared=await page.locator('.pp-departments [data-pp-risk-department]:not([data-pp-risk-department="全部"])')
  .evaluateAll(nodes=>nodes.map(node=>node.dataset.ppRiskDepartment));
 assert.deepEqual(departments.slice(0,shared.length),shared,'任务负责部门沿用未关闭风险数的部门顺序');
 assert.deepEqual(departments.slice(shared.length).sort(),audit.blockers.map(entry=>entry.department).filter(name=>!shared.includes(name)).sort(),'其他有卡点的部门排在后面');
 for(const [index,department] of departments.entries()){
  const button=buttons.nth(index);
  await button.click();
  assert.equal(await button.getAttribute('aria-pressed'),'true');
  const totals=audit.blockers.find(entry=>entry.department===department)?.types??{};
  const types=['自研开发','自选开发','品质整改','产品迭代','创新研发'];
  assert.deepEqual(await chart.locator('tbody th').allTextContents(),['自研','自选','品质整改','产品迭代','创新研发']);
  const counts=types.map(type=>[totals[type]?.[red]??0,totals[type]?.[yellow]??0]);
  assert.equal(await button.locator('.pp-dept-count').textContent(),String(counts.flat().reduce((sum,value)=>sum+value,0)));
  assert.deepEqual(await chart.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[Number(row.cells[1].textContent),Number(row.cells[2].textContent)])),counts);
  assert(await others.evaluateAll(nodes=>nodes.every(node=>node.blockerProbe)),'部门切换仅更新卡点表');
  assert.deepEqual(await page.evaluate(()=>projectPanoramaAudit().filtered.map(project=>project.id)),original);
 }
 const totals=()=>chart.locator('tbody').evaluate(body=>[...body.rows].reduce(([red,yellow],row)=>[
  red+Number(row.cells[1].textContent),yellow+Number(row.cells[2].textContent)
 ],[0,0]));
 const selectedButton=chart.locator('[data-pp-blocker-department][aria-pressed="true"]');
 const before=await totals(),selected=await selectedButton.innerText();
 await chart.locator('[data-pp-blocker-dimension="category"]').click();
 assert.equal(await chart.locator('thead th').first().innerText(),'链群');
 assert.deepEqual(await chart.locator('tbody th').allTextContents(),await page.locator('.pp-distribution .pp-bar-label').allTextContents());
 assert.equal(await selectedButton.innerText(),selected);
 assert.deepEqual(await totals(),before);
 assert.deepEqual(await buttons.evaluateAll(nodes=>nodes.map(node=>node.dataset.ppBlockerDepartment)),departments,'切换分组维度后顺序一致');
 for(const attribute of ['data-pp-blocker-dimension','data-pp-distribution','data-pp-dept-dimension','data-pp-event-dimension']){
  assert.equal(await page.locator('['+attribute+'="category"]').getAttribute('aria-pressed'),'true');
 }
 await page.locator('[data-pp-reset]').click();
 await page.locator('[data-pp-distribution="type"]').click();
}

export async function verifyProjectDepartmentControls(page){
 const root=page.locator('#pp-overview'),snapshot=()=>page.evaluate(()=>projectPanoramaAudit()),original=await snapshot(),names=['全部','产品中心','品质中心','研发中心','采购部'];
 const counts=Object.fromEntries(names.map(name=>[name,original.scope.reduce((sum,p)=>sum+p.ledger.filter(r=>r.status!=='已闭环'&&['红灯','黄灯'].includes(r.light)&&(Array.isArray(r.department)?r.department:[r.department]).some(dept=>names.slice(1).includes(dept)&&(name==='全部'||dept===name))).length,0)]));
 assert.deepEqual(await root.locator('[data-pp-risk-department]').evaluateAll(nodes=>nodes.map(n=>n.dataset.ppRiskDepartment)),names);
 await page.locator('.pp-distribution,#pp-filters,#pp-table-scroll').evaluateAll(nodes=>nodes.forEach(node=>node.departmentControlProbe=true));
 for(const name of names){
  await root.locator('[data-pp-risk-department="'+name+'"]').click();
  assert.equal(await root.locator('[data-pp-department-title]').innerText(),'未关闭风险数');
  assert.equal(await root.locator('[data-pp-risk-department="'+name+'"]').getAttribute('aria-pressed'),'true');
  const shown=await root.locator('[data-pp-dept-count]').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.ppDeptCount)));
  assert.deepEqual(shown,names.map(n=>counts[n]),'切换部门不改写其他按钮计数');
  assert.deepEqual(await root.locator('[data-pp-dept-count]').allTextContents(),shown.map(String));
  const bars=await root.locator('.pp-departments .pp-risk-counts button').allTextContents();assert.equal(bars.reduce((n,value)=>n+Number(value),0),counts[name],'按钮风险条数等于右图红黄灯合计');
  assert(await page.locator('.pp-distribution,#pp-filters,#pp-table-scroll').evaluateAll(nodes=>nodes.every(node=>node.departmentControlProbe)),'只重绘右图');
  const current=await snapshot();assert.equal(current.state.page,original.state.page);assert.deepEqual(current.filtered.map(p=>p.id),original.filtered.map(p=>p.id));
  await page.mouse.move(0,0);await page.waitForTimeout(180);
  const appearance=await root.locator('[data-pp-risk-department="'+name+'"]').evaluate(node=>{const s=getComputedStyle(node);return{height:node.getBoundingClientRect().height,color:s.color,background:s.backgroundColor,padding:parseFloat(s.paddingLeft),badge:getComputedStyle(node.querySelector('.pp-dept-count')).backgroundColor,gap:parseFloat(getComputedStyle(node.parentElement).gap)}});
  assert(appearance.height>=36);assert.equal(appearance.color,'rgb(23, 101, 209)');assert.equal(appearance.background,'rgb(237, 244, 255)');assert(appearance.padding>=5&&appearance.gap>=5);assert.equal(appearance.badge,'rgba(0, 0, 0, 0)');
 }
 if(original.state.riskDepartment!=='全部')await root.locator('[data-pp-risk-department="'+original.state.riskDepartment+'"]').click();
 console.log('通过：部门计数与柱图同源、固定标题、纯数字计数、选中态及图表独立更新');
}
