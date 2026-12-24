import assert from 'node:assert/strict';

export async function qualityPermissions(page){
 await page.clock.setFixedTime(new Date('2026-11-26T04:00:00Z'));
 const entry=new URL('品质中心.html',page.url());
 const account=new URL(entry);account.searchParams.set('qc-account','quality-center:魏涛');
 await page.goto(account.href);
 await page.getByText('暂无品质中心看板权限',{exact:true}).waitFor();

 const roles=new URL(entry);roles.hash='system-roles';
 await page.goto(roles.href);
 const list=page.locator('#system-role-page');
 await list.getByRole('button',{name:'新增',exact:true}).click();
 const create=page.getByRole('dialog',{name:'新增角色',exact:true});
 await create.getByRole('tab',{name:'产品链看板',exact:true}).click();
 async function scopeLayout(department){
  await create.getByRole('tab',{name:department,exact:true}).click();
  return create.getByRole('tabpanel',{name:department,exact:true}).evaluate(pane=>{
   const ids=['key-work','deviation','weekly-report','tasks','project-risk'];
   if(pane.dataset.rmBoard!=='product')ids.push('cost');
   return ids.map(id=>{
    const cell=pane.querySelector(`[data-rm-module="${id}"] td`),left=cell.getBoundingClientRect().left;
    const top=cell.querySelector('.rm-department-trigger').getBoundingClientRect().top;
    return [...cell.querySelectorAll('.rm-department-trigger,.rm-scope-select')].map(node=>{
     const {x,y,width,height}=node.getBoundingClientRect();
     const css=getComputedStyle(node);
     return [x-left,y-top,width,height,css.borderColor,css.borderRadius,css.backgroundColor];
    });
   });
  });
 }
 for(const width of [1920,760]){
  await page.setViewportSize({width,height:1080});
  const productLayout=await scopeLayout('产品中心');
  const researchLayout=await scopeLayout('研发中心');
  const qualityLayout=await scopeLayout('品质中心');
  assert.deepEqual(qualityLayout.slice(0,5),productLayout,'品质中心与产品中心共用数据范围控件逐行对齐');
  assert.deepEqual(qualityLayout,researchLayout,'研发中心与品质中心含降本的部门授权逐行对齐');
 }
 const newQuality=create.getByRole('tabpanel',{name:'品质中心',exact:true});
 assert.deepEqual(await newQuality.getByRole('tablist',{name:'品质中心看板权限'}).getByRole('tab').allTextContents(),['总看板','岗位看板']);
 const departmentFields=newQuality.locator('[data-rm-board-slice]:visible [data-rm-picker-trigger]');
 assert.deepEqual(await departmentFields.locator('.pf-multi-value').allTextContents(),Array(6).fill('品质中心'));
 assert.equal(await departmentFields.count(),6);
 for(const field of await departmentFields.all())assert(await field.isDisabled());
 await create.getByRole('checkbox',{name:'全选/清除全选',exact:true}).check();
 for(const field of await departmentFields.all()){
  assert(await field.isEnabled());
  await field.click();
  const options=newQuality.locator('.rm-department-options:popover-open');
  assert(await options.getByRole('checkbox',{name:'品质中心',exact:true}).isChecked());
  assert(await options.getByRole('checkbox',{name:'产品中心',exact:true}).isVisible());
  await field.press('Escape');
 }
 for(const name of ['人员评分','关键指标大盘']){
  const position=newQuality.getByRole('combobox',{name:`品质中心 · ${name}岗位`,exact:true});
  assert.equal(await position.inputValue(),'all');
  assert.deepEqual(await position.locator('option').allTextContents(),
   ['全部','PQM 品质链主','PQE 质改工程师','实验室工程师','SQE 供应商质量工程师','体系工程师']);
 }
 assert.equal(await newQuality.getByRole('checkbox',{name:/上传周报/}).count(),0);
 const rankings=['violation','returns-worse','returns-gap','store-risk'];
 const rankingControls=prefix=>Promise.all(rankings.map(id=>newQuality.locator(`[data-rm-module="${prefix}${id}"] td select`).count()));
 const overviewControls=await rankingControls('');
 assert.deepEqual(overviewControls,[1,1,1,0]);
 const sharedModules=[...rankings,'key-work','deviation','weekly-report','tasks','rating','people-metrics','people-weekly','projects','cost-benefit','lifecycle','brand','key-products','cost'];
 const scopeFields=prefix=>Promise.all(sharedModules.map(id=>newQuality.locator(`[data-rm-module="${prefix}${id}"] td`).evaluate(cell=>
  [...cell.querySelectorAll('.rm-scope-label')].map(label=>label.textContent))));
 const overviewFields=await scopeFields('');
 await newQuality.getByRole('tab',{name:'岗位看板',exact:true}).click();
 for(const prefix of ['board-pqm-','board-pqe-'])assert.deepEqual(await rankingControls(prefix),overviewControls);
 for(const [role,label] of [['pqm','PQM 品质链主'],['pqe','PQE 质改工程师']]){
  assert.deepEqual(await scopeFields('board-'+role+'-'),overviewFields);
  assert.equal(await newQuality.locator('[data-rm-module="board-'+role+'-personnel"] .rm-permission-name label span').textContent(),'部门管理');
  for(const name of ['人员评分','关键指标大盘','人员周报']){
   const position=newQuality.getByRole('combobox',{name:`品质中心 · ${label} · ${name}岗位`,exact:true});
   assert.equal(await position.inputValue(),role);
   const chain=newQuality.getByRole('combobox',{name:`品质中心 · ${label} · ${name}链群`,exact:true});
   assert.equal(await chain.inputValue(),'full');
  }
 }
 assert.equal(await newQuality.getByRole('checkbox',{name:'PQM 品质链主可见',exact:true}).isChecked(),false,'总看板全选不授予岗位看板');
 assert.equal(await newQuality.locator('[data-rm-module="board-pqm-projects"] input').isDisabled(),true);
 for(const role of ['pqm','pqe']){
  const toggle=newQuality.locator(`[data-rm-module-toggle="board-${role}"]`);
  const children=newQuality.locator(`[data-rm-ancestors~="board-${role}"] [data-rm-module-toggle]`);
  const projectScope=newQuality.locator(`[data-rm-scope="board-${role}-projects"]`);
  const sibling=role==='pqm'?'pqe':'pqm';
  await toggle.check();
  assert((await children.count())>1);
  assert.equal(await children.and(newQuality.locator(':checked')).count(),await children.count());
  assert.equal(await newQuality.locator(`[data-rm-module-toggle="board-${sibling}"]`).isChecked(),false);
  await projectScope.selectOption('full');
  await toggle.uncheck();
  assert.equal(await children.and(newQuality.locator(':checked')).count(),0);
  await toggle.check();
  assert.equal(await projectScope.inputValue(),'full');
  await toggle.uncheck();
 }
 await create.getByRole('button',{name:'取消',exact:true}).click();
 await create.waitFor({state:'hidden'});
 await page.setViewportSize({width:1920,height:1080});
 const owner=list.getByRole('row').filter({has:page.getByRole('cell',{name:'链主',exact:true})});
 async function edit(){
  await owner.getByRole('button',{name:'修改',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'修改角色'});
  await dialog.getByRole('tab',{name:'产品链看板',exact:true}).click();
  await dialog.getByRole('tab',{name:'品质中心',exact:true}).click();
  return {dialog,quality:dialog.getByRole('tabpanel',{name:'品质中心',exact:true})};
 }
 async function save(dialog){
  await dialog.getByRole('button',{name:'保存',exact:true}).click();
  await dialog.waitFor({state:'hidden'});
 }
 const first=await edit();
 assert.equal(await first.quality.locator('[data-rm-module="risk"] input[data-rm-group-toggle]').count(),1);
 await first.quality.getByRole('tab',{name:'岗位看板',exact:true}).click();
 await first.quality.getByRole('checkbox',{name:'PQM 品质链主可见',exact:true}).check();
 await save(first.dialog);
 await owner.getByRole('button',{name:'更多',exact:true}).click();
 await owner.getByRole('button',{name:'分配用户',exact:true}).click();
 const users=page.getByRole('dialog',{name:'分配用户',exact:true});
 await users.getByRole('group',{name:'品质中心人员',exact:true}).getByRole('checkbox',{name:'魏涛',exact:true}).check();
 await users.getByRole('button',{name:'提交',exact:true}).click();
 await users.waitFor({state:'hidden'});

 await page.goto(account.href);
 const chooser=page.locator('[data-qc-board-switch]');
 await chooser.click();
 const boards=page.getByRole('tablist',{name:'品质中心看板',exact:true}).getByRole('tab');
 assert.deepEqual(await boards.allTextContents(),['PQM 品质链主']);
 assert(await page.locator('#qc-board-pqm').isVisible());
 assert(await page.locator('#qc-board-pqm #projects').isVisible());
 assert(await page.locator('#qc-board-director').isHidden());

 await page.goto(roles.href);
 const second=await edit();
 for(const name of ['重点工作清单','关键指标大盘','人员周报','部门诊断','品质整改项目成本收益台账','产品违规榜','项目进度','部门风险根因分析','产品全生命周期','新品专项','产品管理','降本增效'])
  await second.quality.getByRole('checkbox',{name:name+'可见',exact:true}).check();
 const workDepartment=second.quality.getByRole('button',{name:'品质中心 · 重点工作清单部门',exact:true});
 assert.equal(await workDepartment.locator('.pf-multi-value').innerText(),'品质中心');
 await workDepartment.click();
 const workOptions=second.quality.getByRole('group',{name:'品质中心 · 重点工作清单部门选项',exact:true});
 await workOptions.getByRole('checkbox',{name:'产品中心',exact:true}).check();
 await workOptions.getByRole('checkbox',{name:'品质中心',exact:true}).uncheck();
 await workDepartment.press('Escape');
 await second.quality.getByRole('combobox',{name:'品质中心 · 重点工作清单链群',exact:true}).selectOption('full');
 const reportDepartment=second.quality.getByRole('button',{name:'品质中心 · 部门诊断部门',exact:true});
 assert.equal(await reportDepartment.locator('.pf-multi-value').innerText(),'品质中心');
 await reportDepartment.click();
 await second.quality.getByRole('group',{name:'品质中心 · 部门诊断部门选项',exact:true}).getByRole('checkbox',{name:'产品中心',exact:true}).check();
 await reportDepartment.press('Escape');
 for(const name of ['部门风险根因分析','降本增效']){
  const label='品质中心 · '+name+'部门',field=second.quality.getByRole('button',{name:label,exact:true});
  assert.equal(await field.locator('.pf-multi-value').innerText(),'品质中心');
  await field.click();
  const options=second.quality.getByRole('group',{name:label+'选项',exact:true});
  await options.getByRole('checkbox',{name:'产品中心',exact:true}).check();
  await options.getByRole('checkbox',{name:'品质中心',exact:true}).uncheck();
  await field.press('Escape');
 }
 assert.equal(await second.quality.getByRole('combobox',{name:'品质中心 · 关键指标大盘链群',exact:true}).inputValue(),'chain');
 await save(second.dialog);

 await page.goto(account.href);
 const home=page.locator('#quality-department');
 await home.getByRole('tab',{name:'关键指标大盘',selected:true}).waitFor();
 assert.equal(await home.getByRole('tab',{name:'员工评级',exact:true}).count(),0);
 assert.deepEqual([...new Set(await home.locator('#qc-metric-pqm tbody:not(.pc-data-total) .qc-fixed-person').allTextContents())],['魏涛','窦辉身']);
 const metrics=home.getByRole('tabpanel',{name:'关键指标大盘'});
 const roleTabs=home.locator('#qc-management').getByRole('tablist',{name:'岗位',exact:true});
 await roleTabs.getByRole('tab',{name:'全部',exact:true}).click();
 const allMetrics=metrics.getByRole('tabpanel',{name:'全部',exact:true});
 assert.equal(await allMetrics.locator('[data-qc-metric-panel]:visible').count(),5);
 assert.deepEqual([...new Set(await allMetrics.locator('#qc-metric-pqm tbody:not(.pc-data-total) .qc-fixed-person').allTextContents())],['魏涛','窦辉身']);
 await home.locator('[data-qc-metric="sqe"]').click();
 const sqe=home.locator('#qc-metric-sqe');
 assert.deepEqual(await sqe.locator('tbody[data-qc-metric-chain]').evaluateAll(rows=>rows.map(row=>row.dataset.qcMetricChain)),['清洁','清洁']);
 assert.deepEqual(await sqe.locator('.qc-sqe-grades tbody th').allTextContents(),['净界','川洋']);
 await home.locator('[data-qc-metric="pqm"]').click();
 await home.getByRole('tab',{name:'人员周报',exact:true}).click();
 assert.deepEqual(await home.locator('[data-qc-weekly-person]').allTextContents(),['魏涛','窦辉身']);
 await home.locator('[data-qc-weekly-role="system"]').click();
 assert.equal(await home.locator('[data-qc-weekly-upload]').count(),0);
 await home.getByRole('tab',{name:'关键指标大盘',exact:true}).click();
 assert.deepEqual(await home.locator('#riskrail [data-rp-board]').evaluateAll(nodes=>nodes.map(node=>node.dataset.rpBoard)),['0']);
 assert.deepEqual(await home.locator('#aigrid [data-gd-part] h3').allTextContents(),['重点工作清单','部门诊断']);
 const work=await page.evaluate(()=>globalDiagnosisAudit().work.map(row=>row.departments));
 assert(work.length&&work.every(names=>names.length===1&&names[0]==='产品中心'));
 assert.deepEqual(await home.locator('#pp-ai [role="tab"]').allTextContents(),['产品中心']);
 const risks=await page.evaluate(()=>projectAnalysisAudit().records.map(({risk})=>risk.department));
 assert(risks.length&&risks.every(names=>names.length===1&&names[0]==='产品中心'));
 assert.deepEqual(await home.locator('[data-qc-cost-category]').evaluateAll(nodes=>nodes.map(node=>node.dataset.qcCostCategory)),['清洁']);
 assert.equal(await home.locator('[data-pc-life-brands]').count(),0);
 const chainData=await page.evaluate(()=>{
  const chainBySpu=new Map(referenceSampleAudit().spus.map(spu=>[spu.spuId,spu.chain]));
  return {
   risk:riskBoardPeriodAudit().find(board=>board.kind===0).records.map(row=>chainBySpu.get(row.spuId)),
   projects:projectPanoramaAudit().scope.map(row=>row.category),lifecycle:dashboardLifecycleSnapshot().filteredChains.map(row=>row.name),
   newProducts:dashboardNewProductsSnapshot().rows.map(row=>row.category),keyProducts:dashboardKeyProductsSnapshot().rows.map(row=>row.category)
  };
 });
 for(const [key,values] of Object.entries(chainData)){
  assert(values.length,key+' 应有样例数据');assert(values.every(value=>value===(key==='risk'?0:'清洁')),key+' 应按授权取数');
 }
 await home.locator('#cost [data-cc-view="department"]').click();
 assert.deepEqual(await home.locator('#costtable [data-cc-row]').evaluateAll(nodes=>nodes.map(node=>node.dataset.ccRow)),['product']);
 await home.locator('#costtable [data-cc-department="product"]').click();
 assert.deepEqual(await page.locator('#drawer-tabs [role="tab"]').allTextContents(),['产品中心']);
 await page.locator('#close').click();
 await home.locator('[data-gd-part="execution"]').click();
 const report=home.getByRole('table',{name:'部门周报下载表'});
 assert.deepEqual(await report.getByRole('columnheader').allTextContents(),['统计周','产品中心','品质中心']);
 const week43=report.getByRole('row').filter({has:page.getByRole('rowheader',{name:/第43周/})});
 await week43.getByRole('button',{name:/周报操作.*产品中心/}).click();
 assert(await report.getByRole('menuitem',{name:'变更记录',exact:true}).isVisible());
 await report.getByRole('menuitem',{name:'上传周报',exact:true}).click();
 const upload=page.getByRole('dialog',{name:'上传周报',exact:true});
 await upload.waitFor();
 assert.match(await upload.locator('.pc-weekly-dialog-period').innerText(),/产品中心/);
 await upload.getByRole('button',{name:'取消',exact:true}).click();

 await page.goto(roles.href);
 const scoped=await edit();
 await scoped.quality.getByRole('tab',{name:'岗位看板',exact:true}).click();
 const roleNames=['PQM 品质链主','PQE 质改工程师','实验室工程师','体系工程师'];
 for(const name of roleNames)await scoped.quality.getByRole('checkbox',{name:name+'可见',exact:true}).check();
 const roleModule=id=>scoped.quality.locator(`[data-rm-module="board-${id}"]`);
 await roleModule('pqm-people-metrics').locator('[data-rm-module-toggle]').uncheck();
 await roleModule('pqe-risk').locator('[data-rm-group-toggle]').uncheck();
 for(const id of ['pqm-projects','pqm-lifecycle','pqm-rating','pqm-people-weekly','pqe-projects','pqe-cost'])await roleModule(id).locator('input[type="checkbox"]').first().check();
 for(const id of ['pqm-projects','pqe-projects'])assert.deepEqual(await roleModule(id).locator('option').allTextContents(),['全部','按用户关联链群']);
 await roleModule('pqm-projects').locator('select').selectOption('chain');
 await roleModule('pqm-lifecycle').locator('select').selectOption('full');
 await roleModule('pqm-rating').locator('[data-rm-position]').selectOption('lab');
 await roleModule('pqm-rating').locator('[data-rm-scope]').selectOption('chain');
 await roleModule('pqm-people-weekly').locator('[data-rm-scope]').selectOption('chain');
 await roleModule('pqe-projects').locator('select').selectOption('full');
 for(const role of ['lab','system']){
  assert.equal(await roleModule(role).locator('select,[data-rm-board-fold]').count(),0);
  assert.equal(await scoped.quality.locator(`[data-rm-parent="board-${role}"]`).count(),0);
 }
 await save(scoped.dialog);
 await page.goto(account.href);
 const openBoard=async key=>{
  await page.locator('[data-qc-board-switch]').click();
  await page.locator(`[data-qc-board="${key}"]`).click();
  await page.locator(`#qc-board-${key}`).waitFor();
 };
 const projectChains=()=>page.evaluate(()=>projectPanoramaAudit().scope.map(row=>row.category));
 await openBoard('pqm');
 const relatedProjects=await projectChains();
 assert(relatedProjects.length&&relatedProjects.every(chain=>chain==='清洁'));
 assert(new Set(await page.evaluate(()=>dashboardLifecycleSnapshot().filteredChains.map(row=>row.name))).size>1,'同岗位的生命周期模块可配置全链');
 assert.equal(await home.getByRole('tab',{name:'关键指标大盘',exact:true}).count(),0);
 await home.getByRole('tab',{name:'员工评级',exact:true}).click();
 assert.deepEqual(await home.getByRole('combobox',{name:'岗位',exact:true}).locator('option').allTextContents(),['全部','实验室工程师']);
 assert.deepEqual(await home.locator('[data-pc-rating-person]').evaluateAll(rows=>rows.map(row=>row.dataset.pcRatingPerson)),['韩强强']);
 await home.getByRole('tab',{name:'人员周报',exact:true}).click();
 assert.deepEqual(await home.locator('[data-qc-weekly-person]').allTextContents(),['魏涛','窦辉身']);
 assert.equal(await home.locator('[data-qc-weekly-person][aria-selected="true"]').innerText(),'魏涛');
 await openBoard('pqe');
 assert(new Set(await projectChains()).size>1);
 assert.equal(await home.locator('#qc-board-pqe #risk').isVisible(),false,'总看板风险权限不能授予 PQE 岗位模块');
 const savings=home.locator('#qc-board-pqe #cost');
 await savings.locator('[data-cc-view="department"]').click();
 assert.deepEqual(await savings.locator('[data-cc-row]').evaluateAll(rows=>rows.map(row=>row.dataset.ccRow)),['quality']);
 await savings.locator('[data-cc-department="quality"]').click();
 assert.deepEqual(await page.locator('#drawer-tabs [role="tab"]').allTextContents(),['品质中心']);
 await page.locator('#close').click();
 await openBoard('lab');
 assert.deepEqual(await home.getByRole('combobox',{name:'岗位',exact:true}).locator('option').allTextContents(),['全部','实验室工程师']);
 await home.getByRole('tab',{name:'人员周报',exact:true}).click();
 assert.equal(await home.locator('[data-qc-weekly-person]').count(),4);
 await openBoard('system');
 assert.equal(await home.locator('[data-system-section]').count(),4);
 assert((await home.locator('[data-rp-chain-menu="0"] [data-rp-chain-option]').count())>1);

 const setChains=async chains=>{
  await page.evaluate(chains=>localStorage.setItem('pc-system-chain-memberships-v1',JSON.stringify({
   品质中心:Object.fromEntries(chains.map(chain=>[chain,['quality-center:魏涛']]))
  })),chains);
  await page.goto(account.href);
  await openBoard('pqm');
 };
 await setChains(['清洁','环境']);
 assert.deepEqual([...new Set(await projectChains())].sort(),['清洁','环境']);
 await setChains([]);
 assert.deepEqual(await projectChains(),[]);
 await openBoard('pqe');
 assert(new Set(await projectChains()).size>1);

 await page.evaluate(()=>{
  const key='pc-system-roles-v1',roles=JSON.parse(localStorage.getItem(key));
  const access=roles.find(role=>role.code==='chain-owner').dashboards.quality;
  delete access.roleModulePermissions;
  delete access.qualitySharedModules;
  for(const settings of [access.positions,access.departments]){
   for(const id of Object.keys(settings||{}))if(id.startsWith('board-pqm-')||id.startsWith('board-pqe-'))delete settings[id];
  }
  access.roleBoardScopes=true;
  access.modules=access.modules.filter(id=>!id.startsWith('board-pqm-')&&!id.startsWith('board-pqe-'));
  access.scopes['board-pqm']='chain';
  access.scopes['board-pqe']='full';
  localStorage.setItem(key,JSON.stringify(roles));
  localStorage.setItem('pc-system-chain-memberships-v1',JSON.stringify({品质中心:{清洁:['quality-center:魏涛']}}));
 });
 await page.goto(account.href);
 await openBoard('pqm');
 const migratedPqm=await projectChains();
 assert(migratedPqm.length&&migratedPqm.every(chain=>chain==='清洁'),'迁移后保留原关联链群');
 assert(await home.getByRole('tab',{name:'关键指标大盘',exact:true}).isVisible(),'迁移后保留原岗位模块');
 await openBoard('pqe');
 assert(new Set(await projectChains()).size>1,'迁移后保留原全链权限');

 await page.goto(roles.href);
 const personnel=await edit();
 const ratingPosition='品质中心 · 人员评分岗位',metricPosition='品质中心 · 关键指标大盘岗位';
 await personnel.quality.getByRole('checkbox',{name:'人员评分可见',exact:true}).check();
 await personnel.quality.getByRole('combobox',{name:ratingPosition,exact:true}).selectOption('lab');
 await personnel.quality.getByRole('combobox',{name:metricPosition,exact:true}).selectOption('pqm');
 await save(personnel.dialog);
 const savedPersonnel=await edit();
 assert.equal(await savedPersonnel.quality.getByRole('combobox',{name:ratingPosition,exact:true}).inputValue(),'lab');
 assert.equal(await savedPersonnel.quality.getByRole('combobox',{name:metricPosition,exact:true}).inputValue(),'pqm');
 await savedPersonnel.dialog.getByRole('button',{name:'取消',exact:true}).click();

 await page.goto(account.href);
 const ratingTab=home.getByRole('tab',{name:'员工评级',exact:true});
 await ratingTab.click();
 assert.deepEqual(await home.getByRole('combobox',{name:'岗位',exact:true}).locator('option').allTextContents(),['全部','实验室工程师']);
 const names=await home.locator('[data-pc-rating-person]').evaluateAll(rows=>rows.map(row=>row.dataset.pcRatingPerson).sort());
 assert.deepEqual(names,['屈晨晨','宋文毫','韩强强','刘炜'].sort());
 const metricTab=home.getByRole('tab',{name:'关键指标大盘',exact:true});
 await metricTab.click();
 assert.deepEqual(await roleTabs.getByRole('tab').allTextContents(),['PQM']);
 const pqmPeople=()=>home.locator('#qc-metric-pqm tbody:not(.pc-data-total) .qc-fixed-person').allTextContents().then(names=>[...new Set(names)]);
 assert.deepEqual(await pqmPeople(),['魏涛','窦辉身']);

 await page.evaluate(()=>{
  const key='pc-system-roles-v1',roles=JSON.parse(localStorage.getItem(key));
  const owner=roles.find(role=>role.code==='chain-owner');
  roles.push({...owner,id:Math.max(...roles.map(role=>role.id))+1,code:'lab-metrics-test',dashboards:{...owner.dashboards,quality:{
   modules:['people-metrics'],scopes:{'people-metrics':'full'},positions:{'people-metrics':'lab'},departments:{},reportScope:[],roleModulePermissions:true
  }}});
  localStorage.setItem(key,JSON.stringify(roles));
 });
 await page.goto(account.href);
 await metricTab.click();
 assert.deepEqual(await roleTabs.getByRole('tab').allTextContents(),['全部','PQM','实验室工程师']);
 assert.deepEqual(await pqmPeople(),['魏涛','窦辉身'],'实验室全链授权不扩大 PQM 数据范围');

 await page.evaluate(()=>{
  const key='pc-system-roles-v1',roles=JSON.parse(localStorage.getItem(key));
  roles.find(role=>role.code==='chain-owner').dashboards.quality.positions.rating='总监';
  localStorage.setItem(key,JSON.stringify(roles));
 });
 await page.goto(account.href);
 await metricTab.waitFor();
 assert.equal(await ratingTab.count(),0,'已移除的岗位授权需要重新选择');
}
