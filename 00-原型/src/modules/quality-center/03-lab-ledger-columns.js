// 表头及顺序对应原工作簿。全部阶段合并展示，选定阶段后使用对应台账的列。
const qcLbSampleIdentity=[['测试编号','id'],['需求完成日期','due'],['预计完成日期','estimate']];
const qcLbSampleProduct=[['产品名称','product'],['产品型号','model']];
const qcLbSampleHandoff=[['送样单位','sendingUnit'],['送样人','sentBy'],['测试人','owner'],['备注','remarks']];
const qcLbSampleRival=[['品牌（竞品）','rivalBrand'],['产品名称（竞品）','rivalProduct'],['产品型号（竞品）','rivalModel']];
const qcLbCompetitorLedgerColumns=[
 ...qcLbSampleIdentity,['品牌','brand'],['产品类目','category'],...qcLbSampleProduct,['竞品是否留样','retained'],
 ['测试日期','tested'],['测试状态','status'],...qcLbSampleHandoff
];
function qcLbSampleLedgerColumns(stage){
 const source=qcLabSampleCategories.find(([name])=>name===stage)?.[1];
 const inhouse=source==='自研';
 return [
  ...qcLbSampleIdentity,['产品类目','category'],['制造商','manufacturer'],['品牌','brand'],...qcLbSampleProduct,
  ['测试日期','tested'],['测试结果','result'],['产品测试状态','status'],[inhouse?'产品阶段':'测试阶段','stage'],
  ...qcLbSampleRival,...(inhouse?[]:[['测试日期（竞品）','rivalTested'],['竞品测试状态','rivalStatus']]),
  ['对比结果','comparison'],...qcLbSampleHandoff,['不合格描述','issue'],['父记录','parent']
 ];
}
const qcLbOrderLedgerColumns=[
 ['序号','id'],['产品类目','category'],['计划拍单月份','month'],['拍单工程师','owner'],['拍单平台','platform'],
 ['拍单测试日期','done'],['拍单测试产品','product'],['测试结论','result'],['主要不良现象','symptom'],
 ['产品测试问题','issue'],['不良照片','photo'],['改善措施','improvement'],['PQM&PQE','partner'],
 ['改善效果确认','confirmation'],['闭环日期','closed'],['备注','remarks']
];
const qcLbFaultLedgerColumns=[
 ['序号','serial'],['分析编号','id'],['不良收集日期','collected'],['不良到样日期','received'],['不良分析日期','done'],
 ['类目','category'],['工厂','factory'],['机型','product'],['收集现象','issue'],['NGOK异常','result'],
 ['寄回日期','sentBack'],['分析人','owner'],['主要不良现象','symptom'],['实验室故障分析','analysis'],['故障照片','photo'],
 ['工厂原因分析','factoryCause'],['改善措施','improvement'],['PQM/PQE','partner'],['改善效果确认','confirmation'],['闭环日期','closed'],['备注','remarks']
];
const qcLbLedgerValues=(columns,record)=>columns.map(([,field])=>record[field]??'');
