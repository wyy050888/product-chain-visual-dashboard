function nspUnsoldKpi(count){
 return `<div class="newmetric nsp-unsold-kpi">
  <span>已提货未销售</span>
  <strong class="num">${count}<span class="unit">个</span></strong>
  <div class="nsp-kpi-details"><button type="button" class="nsp-kpi-link" data-nsp-unsold aria-haspopup="dialog" aria-label="已提货未销售，查看明细">查看明细</button></div>
 </div>`;
}

const nspUnsoldProductionDateLabel='项目上线日期';

function nspUnsoldProjectHelp(label){
 const sourceField=label===nspUnsoldProductionDateLabel?'实际量产日期':label;
 return `<span class="metric-help nsp-unsold-project-help" role="button" tabindex="0" aria-label="查看${label}指标口径" data-metric-rule="取数口径：取自 SPU 关联项目的${sourceField}。"></span>`;
}

function nspRequisitionStatusTag(status){
 const value=esc(status);
 return `<span class="nsp-requisition-status" data-status="${value}">${value}</span>`;
}

function nspOpenUnsold({asOf,rows}){
 const projectHeaders=[nspUnsoldProductionDateLabel,'承接运营'].map(label=>`${label} ${nspUnsoldProjectHelp(label)}`);
 const headers=['SPU信息','首批请购单号','首批单状态','我司可售库存',...projectHeaders,'产品经理'];
 openModal('已提货未销售',`<article class="nsp-unsold-drawer">
  <p class="nsp-unsold-notice" data-preserve-terms>已下首批请购单，并<strong>已完成部分/全部交付后，未检测到渠道首个订单的产品清单</strong></p>
  <div class="nsp-unsold-toolbar">
   <input type="search" aria-label="搜索产品名称或SPU编码" placeholder="搜索产品名称 / SPU编码">
  </div>
  <div class="tablewrap nsp-unsold-table"></div>
  <div class="nsp-unsold-pagination"></div>
 </article>`,true,`数据截至 ${asOf}`);
 const root=$('#dialogbody .nsp-unsold-drawer');
 const search=root.querySelector('input');
 const tableHost=root.querySelector('.nsp-unsold-table');
 const pager=root.querySelector('.nsp-unsold-pagination');
 let page=1;
 const render=()=>{
  const query=search.value.trim().toLocaleLowerCase();
  const visible=rows.filter(product=>[product.name,product.spuCode].some(value=>value.toLocaleLowerCase().includes(query)));
  const size=listPageSize(pager);
  const start=(page-1)*size;
  tableHost.innerHTML=table(headers,visible.slice(start,start+size).map(product=>[
   `<div class="prodname">${riskThumbnail(product.imageFrom)}<div><strong>${esc(product.name)}</strong><small>SPU码：${esc(product.spuCode)}</small></div></div>`,
   esc(product.requisitionNo),
   nspRequisitionStatusTag(product.firstRequisitionStatus),
   `${product.stock.toLocaleString('zh-CN')} 件`,
   esc(product.actualProductionDate||'—'),
   `<span data-preserve-terms>${esc(product.operationsOwner||'—')}</span>`,
   esc(product.manager||'—')
  ]));
  for(const help of tableHost.querySelectorAll('th > .metric-help')){
   help.parentElement.dataset.metricOriginalRule=help.dataset.metricRule;
  }
  mountListPager(pager,visible.length,page,next=>{page=next;render()});
 };
 search.addEventListener('input',()=>{page=1;render()});
 render();
}

const nspUnsoldPreviousProfile=drawerProfile;
drawerProfile=function(body,title){
 const root=body.querySelector(':scope>.nsp-unsold-drawer');
 if(!root)return nspUnsoldPreviousProfile(body,title);
 return {root,entries:[{node:root,key:'shared'}],tabs:[]};
};
