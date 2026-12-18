// 源表的 SPU 码精确匹配产品主数据，项目编号仅用于定位整改记录。
function qcCorrectionSpu(code){
 const key=String(code??'').trim();
 return key?sampleSpus.find(product=>product.spuCode===key):null;
}
function qcOpenCorrectionProduct(row,period){
 const product=row.product||qcCorrectionSpu(row.spuCode);
 if(!product){toast('未找到该 SPU 码对应的产品');return}
 upOpenDetail({spuId:product.spuId,tab:'quality',module:'cost-benefit',...upWindow(period),period});
}
