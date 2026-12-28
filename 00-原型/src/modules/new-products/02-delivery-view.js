function nspDeliveryKpi({annual,rate,ontime,planned},periodTag){
 const missed=brcRateResult('new.deliveryRate',rate)==='below';
 return `<div class="newmetric nsp-delivery-kpi" data-nsp-delivery-mode="${annual?'year':'quarter'}">
  <span>新品上线及时率${nspKpiHelp('新品上线及时率')}${periodTag}</span>
  <strong class="num${missed?' target-missed':''}">${upPercent(rate)}</strong>
  <div class="nsp-kpi-details">
   <small>按期完成 <b>${ontime}个</b> / 应上市 <b>${planned}个</b></small>
   <button type="button" data-nsp-delivery-open class="nsp-kpi-link" aria-haspopup="dialog">查看明细</button>
   <span class="nsp-success-target">目标 ${brcNumber('new.deliveryRate')}%</span>
  </div>
 </div>`;
}
function nspOpenDeliveryProjects(summary=nspDeliverySummary()){
 let page=1;
 openModal('新品上线及时率 · 项目明细','<div id="nsp-delivery-table"></div><div id="nsp-delivery-pager"></div>',false);
 const render=()=>{
  const rows=summary.rows.slice((page-1)*listPageSize('nsp-delivery',10),page*listPageSize('nsp-delivery',10));
  $('#nsp-delivery-table').innerHTML=rows.length?table(['项目名称','品牌','大货交付计划日期','实际完成日期','判定'],rows.map(row=>[
   esc(row.name),esc(row.brand),row.tasks.map(task=>esc(task.planned)).join('<br>'),
   row.tasks.map(task=>esc(task.actual||'—')).join('<br>'),row.onTime?'按期完成':row.tasks.some(task=>!task.actual)?'未完成':'超期完成'
  ])):'<div class="empty">暂无应上线项目</div>';
  $('#nsp-delivery-pager').innerHTML=listPager(summary.planned,page,listPageSize('nsp-delivery',10),{sizeKey:'nsp-delivery',attr:'data-nsp-delivery-page'});
 };
 $('#nsp-delivery-pager').onclick=e=>{const button=e.target.closest('[data-nsp-delivery-page]');if(button&&!button.disabled){page=Number(button.dataset.nspDeliveryPage);render()}};
 render();
}
