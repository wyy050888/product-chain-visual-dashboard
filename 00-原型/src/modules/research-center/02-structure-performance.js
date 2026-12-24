// 岗位和个人沿用同一组季度目标。年度逐季求和，转化销售另有发明下限。
const rdStructureGoals=Array.from({length:4},()=>({
 starts:3,sales:1,plans:3,utility:4,invention:1,reports:3
}));
const rdStructureRules={
 研发创新:{summary:'按所选周期统计立项和首次有效销售。',items:[
  ['新品立项数','统计本期立项且应用了创新研发的自研项目数。同一自研项目只计一次。'],
  ['转化销售专利数','按关联产品首次有效销售日期统计，同一专利只计一次。'],
  ['季度目标','实用新型至少 1 项，发明单列展示。'],
  ['年度目标','发明与实用新型合计至少 4 项，其中发明至少 1 项。']
 ]},
 研发人效:{summary:'按所选周期统计审核、受理和交付成果。',items:[
  ['迭代升级方案','按方案台账的审核通过日期统计。'],
  ['实用新型专利、发明专利','按专利受理日期分别统计。'],
  ['竞品拆机报告','只计自研项目「产品立项评审」下的「竞品分析报告-研发部」。复用创新研发文件时不重复计数。']
 ]}
};

// 补充原型中尚未接入的勾选项及结构负责人，仅记录已勾选的自研项目。
const rdInnovationOwners=new Map([
 [19,'王友青'],[20,'唐小飞'],[67,'何志雄'],[69,'熊亚军'],[75,'郭林洋'],[96,'许教聪'],
 [68,'曹智惟'],[119,'孙瑞'],[122,'王辉杰'],[124,'朱万宸']
]);
// 结构岗位台账样本，每件专利一行。受理与首次有效销售分别归期。
const rdStructurePatents=[
 ['王友青','清洁','invention','2025-08-15','2026-05-14'],
 ['何志雄','厨电','invention','2025-10-09','2026-09-12'],
 ['唐小飞','清洁','utility','2026-03-12','2026-10-22'],
 ['郭林洋','环境','utility','2026-01-23'],
 ['朱万宸','厨电','utility','2026-02-18'],
 ['许教聪','清洁','invention','2026-03-13'],
 ['熊亚军','清洁','utility','2026-04-17'],
 ['孙瑞','环境','utility','2026-05-08'],
 ['曹智惟','个护&健康','invention','2026-06-09'],
 ['王辉杰','清洁','utility','2026-06-17'],
 ['王友青','环境','invention','2026-07-28'],
 ['郭林洋','厨电','utility','2026-08-11'],
 ['朱万宸','清洁','utility','2026-09-21'],
 ['唐小飞','清洁','utility','2026-10-21'],
 ['许教聪','厨电','utility','2026-11-05'],
 ['孙瑞','环境','utility','2026-11-18'],
 ['王友青','清洁','utility','2026-12-08']
];
const rdStructurePlans=[
 ['王友青','清洁','2026-01-19'],['郭林洋','环境','2026-02-16'],['唐小飞','清洁','2026-03-10'],
 ['熊亚军','厨电','2026-04-20'],['王辉杰','清洁','2026-05-15'],['何志雄','厨电','2026-06-12'],
 ['朱万宸','清洁','2026-07-09'],['孙瑞','环境','2026-09-18'],['曹智惟','清洁','2026-10-16'],
 ['王友青','清洁','2026-11-06'],['许教聪','厨电','2026-12-09']
];
function rdStructurePerformance(rows,range,chain,mode){
 const empty=()=>({starts:0,plans:0,utility:0,invention:0,utilitySales:0,inventionSales:0,reports:0});
 const people=new Map(rows.map(({person,files})=>[person.name,{...empty(),reports:rdCount(files.filter(f=>
  f.type==='自研'&&f.stage==='产品立项评审'&&f.file==='竞品分析报告-研发部'))}]));
 const visible=(name,category)=>people.has(name)&&qcPqmVisibleChain({group:'structure',chain},category);
 const projects=qcBaseLifeProjects(rdInitiations[0].stage,'period',pcPeoplePeriod(mode,range[0]));
 const counted=new Set();
 for(const {id,category} of projects){
  const owner=rdInnovationOwners.get(Number(id));
  if(!visible(owner,category)||counted.has(id))continue;
  counted.add(id);
  people.get(owner).starts++;
 }
 for(const [name,category,kind,accepted,firstSale] of rdStructurePatents){
  if(!visible(name,category))continue;
  if(qcPqmWithin(accepted,range))people.get(name)[kind]++;
  if(qcPqmWithin(firstSale,range))people.get(name)[kind+'Sales']++;
 }
 for(const [name,category,approved] of rdStructurePlans){
  if(visible(name,category)&&qcPqmWithin(approved,range))people.get(name).plans++;
 }
 const total=empty();
 for(const person of people.values())for(const key of Object.keys(total))total[key]+=person[key];
 return {people,total,quarter:pcPeoplePeriod('quarter',range[0]).value};
}

function rdStructureStrip(values,mode,quarter){
 const annual=mode==='year',monthly=mode==='month';
 const goals=annual?rdStructureGoals:rdStructureGoals.slice(quarter-1,quarter);
 const metric=(key,label,unit)=>{
  const sales=key==='sales',missingInvention=sales&&annual&&values.inventionSales<1;
  const target=monthly?null:goals.reduce((sum,q)=>sum+q[key],0);
  const actual=sales?values.utilitySales+(mode==='quarter'?0:values.inventionSales):values[key];
  const missed=missingInvention||(!monthly&&actual<target);
  const badge=rdGapBadge(actual,target);
  const detail=sales?`<span class="rd-achievement"><span>发明 <b class="${missingInvention?'target-missed':''}">${values.inventionSales}</b>${annual?'/1':''}</span><span>实用新型 <b>${values.utilitySales}</b></span></span>`:'';
  return `<div data-rd-performance="${key}"><dt>${label}${key==='reports'?rdProjectTag('自研'):''}${detail}</dt>
   <dd><strong class="${missed?'target-missed':''}">${actual}</strong>${monthly?'':`<span>/ ${target}</span>`} ${unit}${badge}</dd></div>`;
 };
 const group=(title,items)=>`<section class="qc-card-section">
  <header><h4>${qcSectionIcon(title)}${title}${qcRuleHelpButton('查看'+title+'指标口径',rdStructureRules[title],title)}</h4>
  <small>${monthly?'实际':'实际 / 目标'}</small></header><dl data-metric-help-disabled>${items}</dl></section>`;
 return `<div class="rd-structure-performance">
  ${group('研发创新',metric('starts','新品立项数','个')+metric('sales','转化销售专利数','项'))}
  ${group('研发人效',metric('plans','迭代升级方案','个')+metric('utility','实用新型专利','项')+
   metric('invention','发明专利','项')+metric('reports','竞品拆机报告','份'))}</div>`;
}
