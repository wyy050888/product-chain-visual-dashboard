// 两级标题为页内定位，滚动时同步当前层级。
function scpMountTierLinks(){
 const section=$('#suppliergrid').closest('#pb-suppliers,#suppliers'),head=section?.querySelector('.sectionhead');
 if(!head)return;
 if(head.querySelector('.scp-tier-links'))return;
 const nav=document.createElement('nav');
 nav.className='scp-tier-links';nav.setAttribute('aria-label','供应商层级快速定位');
 nav.innerHTML=Object.entries(scpTierLabels).map(([key,name])=>`<button type="button" data-tier-link="${key}" aria-controls="scp-heading-${key}">${name}</button>`).join('');
 head.querySelector('.titlegroup').after(nav);
 nav.firstElementChild.setAttribute('aria-current','location');
 const offset=()=>Math.max(0,parseFloat(getComputedStyle(head).top)||0)+head.offsetHeight+12;
 function sync(){
  const second=$('#scp-heading-material');if(!second||!section.offsetHeight)return;
  const key=second.getBoundingClientRect().top<=offset()+6?'material':'machine';
  if(nav.querySelector('[aria-current]')?.dataset.tierLink===key)return;
  for(const button of nav.children)if(button.dataset.tierLink===key)button.setAttribute('aria-current','location');else button.removeAttribute('aria-current');
 }
 nav.onclick=e=>{
  const key=e.target.closest('[data-tier-link]')?.dataset.tierLink;if(!key)return;
  const target=$('#scp-heading-'+key);
  window.scrollBy({top:target.getBoundingClientRect().top-offset(),behavior:'instant'});sync();
 };
 nav.onkeydown=event=>{
  const index={ArrowRight:1,ArrowLeft:-1,Home:0,End:1}[event.key];if(index===undefined)return;
  event.preventDefault();
  const button=nav.children[event.key.startsWith('Arrow')?([...nav.children].indexOf(event.target)+index+2)%2:index];
  button.focus({preventScroll:true});button.click();
 };
 window.addEventListener('scroll',sync,{passive:true});
 window.addEventListener('resize',sync);
 requestAnimationFrame(sync);
}
function scpUpdateTierPeriod(p,field,value){
 if(field==='mode'){
  if(p.mode===value)return;
  p.mode=value;p.value=dashboardPeriodLimit(p,DATA_CUTOFF);
 }else p[field]=Number(value);
 p.value=p.mode==='year'?1:Math.min(p.value,dashboardPeriodLimit(p,DATA_CUTOFF));
}
function scpSetTierPeriod(kind,field,value){
 scpUpdateTierPeriod(scpTierPeriods[kind],field,value);
 $('#suppliergrid [data-tier-summary="'+kind+'"]').remove();
 $('#scp-heading-'+kind).outerHTML=scpTierHeading(kind);
 if(kind==='machine')$('#suppliergrid .scp-partner-products').outerHTML=supplierPartnerProducts();
 const selector=field==='mode'?`[data-supplier-total-mode="${value}"]`:`[data-supplier-total-${field}]`;
 $('#scp-heading-'+kind+' '+selector)?.focus({preventScroll:true});
}
function scpPickCategories(){
 const chain=scpState.categoryChain;
 const available=scpScopedCategories().filter(c=>chain==='all'||filterCatalog.normalizeChain(c.category)===chain);
 const items=available.map(c=>`<label><input type="checkbox" value="${esc(c.id)}" ${scpState.categoryIds.has(c.id)?'checked':''}>${esc(c.path)}</label>`).join('');
 openModal('选择类目',`<div class="scp-dialog-form"><input type="search" placeholder="搜索类目" aria-label="搜索类目"><div class="scp-options">${items}</div>
 <footer><button class="btn" type="button" data-clear>清空</button><button class="btn primary" type="button" data-confirm>确定</button></footer></div>`);
 const root=$('#dialogbody .scp-dialog-form'),inputs=[...root.querySelectorAll('[type=checkbox]')];
 root.querySelector('[type=search]').oninput=e=>inputs.forEach(input=>input.parentElement.hidden=!input.parentElement.textContent.includes(e.target.value.trim()));
 root.querySelector('[data-clear]').onclick=()=>inputs.forEach(input=>input.checked=false);
 root.querySelector('[data-confirm]').onclick=()=>{
  scpState.categoryIds=new Set(inputs.filter(el=>el.checked).map(el=>el.value));
  closeModal();scpRepaint('categories');
 };
}
function scpOpenPartners(button){
 const group=supplierProductGroups.find(g=>g.key===button.closest('[data-partner-group]').dataset.partnerGroup);
 const period={...scpTierPeriods.machine},scope=button.dataset.partnerScope;
 const stats=supplierPartnerStats(group,period);
 if(!scope)return scpOpenPartnerProducts(group,button.dataset.partnerGrade,period,stats.products);
 const title=scope==='total'?'总合作':'新增供应商';
 openModal(group.name+' · '+title,`<div class="scp-dialog-form" data-drawer-no-tabs>
  <div class="scp-partner-filters"><input type="search" data-partner-query placeholder="搜索供应商 / 产品名称 / SPU 编码" aria-label="搜索供应商或产品"></div>
  <div class="scp-partner-results"></div></div>`,false,scpTierPrefix(period));
 const root=$('#dialogbody .scp-dialog-form'),search=root.querySelector('input');
 const rows=stats[scope].map(s=>[s.name,s.first,s.links.size,[...s.links].map(([code,name])=>name+'（'+code+'）').join('、')]);
 function render(){
  const q=search.value.trim().toLowerCase();
  const body=rows.filter(row=>row.join(' ').toLowerCase().includes(q)).map(row=>`<tr>${row.map(value=>`<td>${esc(String(value))}</td>`).join('')}</tr>`).join('');
  root.querySelector('.scp-partner-results').innerHTML=scpTable('<tr><th>供应商名称</th><th>合作日期</th><th>合作产品数</th><th>合作产品</th></tr>',body,'scp-partner-suppliers');
 }
 search.oninput=render;render();
}

// 抽屉独立切换周期，沿用看板的分级与销售台账。
function scpOpenPartnerProducts(group,grade,period,products){
 const columns=[['gsvCents','GSV'],['sales','销量'],['netSales','去退后销量'],['profitRate','利润率'],['profitCents','利润']];
 const defaults={key:'gsvCents',direction:'desc'},sort={...defaults};
 const normalize=text=>String(text??'').normalize('NFKC').toLowerCase().replace(/[\s-]+/g,'');
 const title=key=>group.name+' · '+(key==='all'?'全部产品':key+'级产品');
 const options=supplierProductGrades.map(key=>`<option value="${key}" ${grade===key?'selected':''}>${key}级</option>`).join('');
 openModal(title(grade),`<div class="scp-partner-detail" data-drawer-no-tabs>
  <div class="ui-business-filters scp-partner-filters">
   <label class="ui-search-field unified-input-group ui-business-search"><input type="search" class="ui-search-input" data-partner-query placeholder="搜索 SPU 名称或编码" aria-label="搜索 SPU 名称或编码"></label>
   <label class="unified-input-group scp-partner-grade"><span class="unified-field-name">等级</span><select data-partner-level aria-label="产品等级"><option value="all">全部</option>${options}</select></label>
   <div class="scp-partner-period period-picker" role="group" aria-label="合作产品统计周期"></div>
  </div><div class="scp-partner-results"></div></div>`,false,scpTierPrefix(period));
 const root=$('#dialogbody .scp-partner-detail'),query=root.querySelector('[data-partner-query]'),level=root.querySelector('[data-partner-level]');
 const controls=root.querySelector('.scp-partner-period'),results=root.querySelector('.scp-partner-results');
 let rows=[];
 function refresh(items){
  controls.innerHTML=scpTierPeriodFields(period,'合作产品');
  const {start,cutoff}=scpRange(period);
  rows=items.map(({product,level,suppliers})=>{
   const {gsvCents,sales,returned,profitCents,profitRate}=upSummary(product,start,cutoff,'all');
   return {product,level,gsvCents,sales,netSales:sales-returned,profitRate,profitCents,partners:suppliers.map(s=>s.name).join('、')};
  });
  render();
 }
 function render(){
  const q=normalize(query.value);
  const matches=rows.filter(r=>(level.value==='all'||r.level===level.value)&&(!q||[r.product.name,r.product.spuCode].some(v=>normalize(v).includes(q))));
  const ordered=scpSort(matches,sort,(r,key)=>r[key]);
  $('#dialogtitle').textContent=title(level.value);
  $('#dialogsub').textContent=scpTierPrefix(period)+' · 共 '+ordered.length+' 个';
  const head='<tr><th>SPU名称</th>'+columns.map(([key,label])=>scpSortHead(key,label,sort,defaults)).join('')+'<th>等级</th></tr>';
  const body=ordered.map(r=>`<tr data-partner-spu="${esc(r.product.spuId)}"><td title="合作供应商：${esc(r.partners)}">${titleProduct(r.product,{showBrand:false})}</td>
   <td>${upMoney(r.gsvCents)}</td><td>${fmt(r.sales)}</td><td>${fmt(r.netSales)}</td><td>${Number.isFinite(r.profitRate)?fmt(r.profitRate,2)+'%':'—'}</td>
   <td>${upMoney(r.profitCents)}</td><td>${kpmGradeBadge(r)}</td></tr>`).join('');
  results.innerHTML=scpTable(head,body,'scp-partner-list');
 }
 function change(field,value){
  scpUpdateTierPeriod(period,field,value);
  refresh(supplierPartnerStats(group,period).products);
 }
 controls.onclick=e=>{const mode=e.target.closest('[data-supplier-total-mode]')?.dataset.supplierTotalMode;if(mode)change('mode',mode)};
 controls.onchange=e=>change(e.target.hasAttribute('data-supplier-total-year')?'year':'value',e.target.value);
 results.onclick=e=>{const key=e.target.closest('[data-rp-sort]')?.dataset.rpSort;if(key){rpSortCycle(sort,key,defaults);render()}};
 query.oninput=render;level.onchange=render;refresh(products);
}
