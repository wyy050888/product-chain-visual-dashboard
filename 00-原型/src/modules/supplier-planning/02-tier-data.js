const primaryPartnerMonthlyGoals = {
  2025: {
    ecosystem: [1,1,0, 1,1,1, 1,0,1, 1,1,1],
    strategic: [1,0,1, 0,1,1, 1,1,0, 1,0,1]
  },
  2026: {
    ecosystem: [1,1,1, 1,1,1, 1,1,1, 0,1,2],
    strategic: [1,0,1, 1,1,1, 1,1,1, 1,0,1]
  }
};
// 原型按供应商编号关联现有产品档案的 sourceRow。正式导入以同类型、同合作年度覆盖。
const supplierProductGroups = [
  { key:"ecosystem", tier:"ecosystem", name:"生态链供应商", sampleLinks:{
    SUP0001:[49], SUP0002:[40], SUP0003:[44], SUP0004:[37], SUP0005:[49], SUP0006:[40],
    SUP0007:[44], SUP0008:[30], SUP0009:[26], SUP0013:[22,24], SUP0014:[13], SUP0015:[10],
    SUP0016:[5], SUP0017:[1,47], SUP0018:[21,34], SUP0019:[19,31], SUP0020:[7,17],
    SUP0021:[3,6], SUP0022:[11]
  }},
  { key:"strategic", tier:"primary", name:"战略供应商", sampleLinks:{
    SUP0001:[50], SUP0002:[46], SUP0003:[35], SUP0004:[33], SUP0005:[50], SUP0006:[46],
    SUP0007:[35], SUP0008:[33], SUP0009:[35], SUP0013:[15,16], SUP0014:[18], SUP0015:[5],
    SUP0016:[4], SUP0017:[2,38], SUP0018:[41], SUP0019:[43,45], SUP0020:[23],
    SUP0021:[29], SUP0022:[12]
  }},
  {key:"core",tier:"core",name:"核心供应商"}
];
const supplierProductGrades = ["S","A","B","C"];
// 二级供应商只导入汇总实际值，独立于供应商名单、类目覆盖和目标配置。
const materialSummaryKey = "scp-secondary-supplier-monthly-v1";
const materialSummaryFields = {
  admitted:"总准入", cooperated:"总合作", newAdmitted:"新准入", newCooperation:"新合作", disabled:"已淘汰"
};
const materialSummaryHeaders = ["月份", ...Object.values(materialSummaryFields)];
// 无导入记录时才使用内置月报。只供看板读取，不写入导入记录或浏览器存储。
function materialSummaryDefaults() {
  const firstYear = [
    [1,0,0], [1,1,0], [1,1,0], [1,0,0], [1,1,0], [1,1,0],
    [1,0,0], [1,1,0], [0,1,0], [2,1,1], [1,0,0], [1,1,0]
  ];
  const followingYear = [
    [1,1,0], [1,0,0], [2,1,0], [1,1,0], [2,1,1], [1,0,0],
    [1,1,0], [2,1,0], [1,1,0], [1,1,0], [1,1,0], [3,2,1]
  ];
  const rows = {};
  let admitted = 0, cooperated = 0;
  for (const year of stYears.filter(year=>year<=+DATA_CUTOFF.slice(0,4)).sort()) {
    const months = year === 2025 ? firstYear : followingYear;
    months.forEach(([newAdmitted,newCooperation,disabled], index) => {
      admitted += newAdmitted;
      cooperated += newCooperation;
      rows[year+"-"+String(index+1).padStart(2,"0")] = {admitted,cooperated,newAdmitted,newCooperation,disabled};
    });
  }
  return rows;
}
