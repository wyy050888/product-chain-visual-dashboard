const nspCostTitle='新品目标成本达标率';
const nspCostRule='达成项目数 ÷ 纳入项目总数 × 100%';

function nspCostKpi({label,annual,rate,passed,total}){
 const mode=annual?'year':'quarter',detail=annual?'查看年度明细':'查看季度明细';
 return `<div class="newmetric nsp-cost-kpi">
  <span>${label}${nspCostTitle}${nspKpiHelp(nspCostTitle,nspCostRule)}</span>
  <strong class="num${brcRateResult('new.costRate',rate)==='below'?' target-missed':''}">${rate===null?'—':fmt(rate,1)+'<span class="unit">%</span>'}</strong>
  <div class="nsp-kpi-details">
   <small>达成 <b>${passed}个</b> / 纳入统计 <b>${total}个</b></small>
   <button type="button" data-nsp-cost-open="${mode}" class="nsp-kpi-link" aria-haspopup="dialog">${detail}</button>
   <span class="nsp-success-target">目标 ${brcRateOperator('new.costRate')}${brcNumber('new.costRate')}%</span>
  </div>
 </div>`;
}

function nspCostProjectRow(p){
 const money=value=>value===null?'<span class="nsp-cost-unset">未维护</span>':fmt(value/100,2);
 const versions=p.versions.length?p.versions:[{version:'—',target:null,final:null,diff:null}];
 const status=p.passed?'已达成':'未达成';
 const product=`<td rowspan="${versions.length}"><div class="pp-product">
   <span class="nsp-assessment-status" data-success="${p.passed}" role="img" aria-label="${status}" title="${status}"></span>
   ${ppProductContent(p)}</div></td>
  <td rowspan="${versions.length}" class="nsp-cost-buyer">${esc(p.buyer||'—')}</td>
  <td rowspan="${versions.length}">${esc(p.quoteDate||'—')}</td>`;
 const state=`data-cost-state="${p.passed?'passed':'failed'}"${p.followUp?' data-cost-follow-up':''}`;
 return versions.map(({version,target,final,diff},index)=>`<tr ${index?'class="nsp-cost-continuation"':state}${diff>0?' data-over':''}>
  ${index?'':product}<td>${esc(version)}</td><td class="nsp-cost-money">${money(target)}</td>
  <td class="nsp-cost-money${diff>0?' target-missed':''}">${money(final)}</td>
  <td class="nsp-cost-money">${diff===null?'—':(diff>0?'+':'')+money(diff)}</td>
  ${index?'':`<td rowspan="${versions.length}" class="nsp-cost-action"><button type="button" class="link" data-cost-project="${esc(p.name)}">查看</button></td>`}
 </tr>`).join('');
}

function nspOpenCost(data){
 const filters=[['all','全部'],['passed','已达成'],['failed','未达成'],['followUp','缺少报价']];
 const help=nspKpiHelp('缺少报价','已完成封样报价，但未在系统维护最终报价数据');
 const tabs=filters.map(([key,label])=>`<span class="nsp-cost-option">
  <button type="button" class="${key==='all'?'active':''}" data-cost-filter="${key}" aria-pressed="${key==='all'}">${label}<span>${key==='all'?data.total:data[key]}</span></button>
  ${key==='followUp'?help:''}</span>`).join('');
 const body=`<div class="nsp-cost-tools"><div class="tabs" role="group" aria-label="达成情况">${tabs}</div>
   <label class="ui-search-field"><input type="search" aria-label="搜索产品名称、采购或产品经理" placeholder="搜索产品名称 / 采购 / 产品经理"></label></div>
  <div class="tablewrap"><table><thead><tr><th>产品名称</th><th>采购</th><th>封样报价时间${nspKpiHelp('封样报价时间','取自研自选项目【封样报价】任务的实际完成日期')}</th><th>产品版本</th>
   <th>目标工厂供价</th><th>最终工厂供价</th><th>差额</th><th class="nsp-cost-action">操作</th></tr></thead><tbody></tbody></table></div>
  <div class="nsp-cost-pages"></div>`;
 openModal(data.label+nspCostTitle+'明细',`<article class="nsp-cost-drawer">${body}</article>`,true);
 const root=$('#dialogbody .nsp-cost-drawer');
 const search=root.querySelector('input[type=search]'),pager=root.querySelector('.nsp-cost-pages'),buttons=root.querySelectorAll('[data-cost-filter]');
 const tbody=root.querySelector('tbody');
 tbody.addEventListener('click',event=>{
  const view=event.target.closest('[data-cost-project]');
  if(view)toast('跳转项目详情：'+view.dataset.costProject);
 });
 let page=1,filter='all';
 const render=()=>{
  const query=search.value.trim().toLowerCase();
  const rows=data.rows.filter(p=>(filter==='all'||(filter==='failed'?!p.passed:p[filter]))&&[p.name,p.buyer,p.owner].some(text=>String(text||'').toLowerCase().includes(query)));
  const size=listPageSize(pager),start=(page-1)*size;
  tbody.innerHTML=rows.slice(start,start+size).map(nspCostProjectRow).join('')||'<tr><td colspan="8" class="nsp-cost-empty">暂无符合条件的项目</td></tr>';
  mountListPager(pager,rows.length,page,next=>{page=next;render()});
 };
 for(const button of buttons)button.onclick=()=>{
  filter=button.dataset.costFilter;
  for(const tab of buttons){
   tab.classList.toggle('active',tab===button);
   tab.setAttribute('aria-pressed',String(tab===button));
  }
  page=1;render();
 };
 const scope=nspDrawerFilters(),period={start:data.start,end:data.cutoff,label:data.label,annual:data.annual};
 nspMountDrawerScope(root,scope,()=>{
  data=nspCostSummary(period,scope);
  for(const tab of buttons){
   const key=tab.dataset.costFilter;
   tab.querySelector('span').textContent=key==='all'?data.total:data[key];
  }
  page=1;render();
 });
 search.addEventListener('input',()=>{page=1;render()});
 render();
}
