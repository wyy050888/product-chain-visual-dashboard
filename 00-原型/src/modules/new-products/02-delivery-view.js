function nspDeliveryKpi({annual,rate,ontime,planned},periodTag){
 const missed=brcRateResult('new.deliveryRate',rate)==='below';
 return `<div class="newmetric nsp-delivery-kpi" data-nsp-delivery-mode="${annual?'year':'quarter'}">
  <span>新品上线及时率${nspKpiHelp('新品上线及时率')}${periodTag}</span>
  <strong class="num${missed?' target-missed':''}">${upPercent(rate)}</strong>
  <div class="nsp-kpi-details">
   <small>按期完成 <b>${ontime}个</b> / 应上线 <b>${planned}个</b></small>
   <span class="nsp-success-target">目标 ${brcNumber('new.deliveryRate')}%</span>
  </div>
 </div>`;
}
