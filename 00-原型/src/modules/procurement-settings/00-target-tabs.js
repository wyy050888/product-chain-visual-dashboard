// 共享采购部目标导航，保留各配置页的地址、周期和保存逻辑。
const procurementTargetPages=[
 {id:'st-target-page',route:'#system-supplier-targets',label:'供应商目标'},
 {id:'selection-target-page',route:'#system-selection-targets',label:'自选品目标'},
 {id:'fee-target-page',route:'#system-fee-targets',label:'费率目标'}
];
const registerProcurementTarget=smCreateTargetGroup('采购部目标',procurementTargetPages);
