// 生命周期目标样例；计划、类目沿用目标表，数字为可编辑的演示目标。
const ltCategories=filterCatalog.chains;
const ltQualityStage=5;
const ltInnovationStage=6;
// 目标表、前台卡片和明细共享阶段名。保留原有阶段和计划索引，旧名称仅用于识别导入文件。
const lifeNames=['自研上品','自选上品','自研立项','自选立项','产品迭代立项','品质整改立项','创新研发立项','SKU下市'];
const ltPlans=[
 {id:'self-launch',legacyName:'自研上品计划',stage:0},
 {id:'selected-launch',legacyName:'自选上品计划',stage:1},
 {id:'self-project',legacyName:'自研立项规划',stage:2},
 {id:'selected-project',legacyName:'自选立项规划',stage:3},
 {id:'iteration',legacyName:'产品迭代规划',stage:4},
 {id:'quality-ordinary',legacyName:'品质普通整改目标',stage:ltQualityStage,kind:'普通'},
 {id:'quality-special',legacyName:'品质专项整改目标',stage:ltQualityStage,kind:'专项'},
 {id:'innovation',legacyName:'研发创新规划',stage:ltInnovationStage},
 {id:'delisting',legacyName:'产品下市规划',stage:7}
].map(plan=>({...plan,name:lifeNames[plan.stage]+(plan.kind?'（'+plan.kind+'）':'')}));
const ltCorrectionPlans=ltPlans.filter(plan=>plan.kind);
// 按现有完成台账的量级补充季度目标样例；0为零目标，null为未配置。
const ltSampleMonthly=[
 [6,12,9,14,8,5,3,7,6],
 [10,14,10,16,8,5,4,6,6],
 [2,3,3,4,3,2,1,2,2],
 [1,2,2,3,1,1,1,1,1],
 [9,13,10,14,8,5,3,7,6]
];
const ltLegacy2026=ltSampleMonthly.map(plans=>plans.map(monthly=>[monthly*3-1,monthly*3+1,monthly*3,monthly*3]));
// 公司年度目标。创新按年度和季度分别考核，其他四项均分到季度。
const ltGoals2026={
 'self-project':{annual:24},
 'selected-project':{annual:36},
 iteration:{annual:20},
 innovation:{annual:10,quarter:3},
 delisting:{annual:80}
};
// 沿用原链群占比，余数优先分给累计距离应分份额最大的链群。
function ltSplitGoals(weights,total,periods){
 const sum=weights.reduce((a,b)=>a+b,0),assigned=weights.map(()=>0),rows=weights.map(()=>[]);
 for(let period=1;period<=periods;period++){
  const due=weights.map((weight,i)=>period*total*weight-assigned[i]*sum);
  const counts=weights.map(()=>0);
  for(let n=0;n<total;n++){
   const i=due.indexOf(Math.max(...due));
   counts[i]++;assigned[i]++;due[i]-=sum;
  }
  rows.forEach((row,i)=>row.push(counts[i]));
 }
 return rows;
}
const ltDefaultBrands=filterCatalog.dashboardBrands;
// 保留样例项目与 SPU 使用的品牌，以及原有演示目标的分配顺序。
const ltSampleCategoryBrands=[
 ['创维','美的','苏泊尔','康佳'],
 ['康佳','创维','苏泊尔','MR.EGO'],
 ['苏泊尔','海尔','创维','美的','康豆豆','康佳'],
 ['海尔','康佳','创维','苏泊尔','玖通圣康','金正','爱视健','蕉雅']
];
function ltSampleBrandTargets(category,brand){
 const index=ltSampleCategoryBrands[category].indexOf(brand);
 const values=ltReference2026.values[category];
 // 每个链群提供两组演示目标，其他品牌可按需配置。
 return ltPlans.map((plan,p)=>(values[p]??Array(4).fill(null)).map(value=>
  value===null||plan.stage===ltInnovationStage||index<0||index>1?null:Math.floor(value/(index===0?2:3))));
}
