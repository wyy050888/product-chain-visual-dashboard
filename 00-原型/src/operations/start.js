const openProcurementFromMenu = installPlanShippingDashboard();
// 直接进入供应链时，采购部的数据和四个共享模块留到首次进入采购部再初始化。
const openPurchasing = kp;
let purchasingReady = false;
kp = function (...args) {
  if (!purchasingReady) {
    mh(() => D("risk", sq));
    $l();
    Ai(pbSharedModules);
    purchasingReady = true;
  }
  return openPurchasing(...args);
};
$ie();
La[5].onclick = openProcurementFromMenu;
// 后续脚本会替换旧筛选栏和四列预警，等它们执行完再显示首屏。
document.addEventListener("DOMContentLoaded", () => {
  window.dispatchEvent(new Event("dashboard:ready"));
}, { once: true });
})();
