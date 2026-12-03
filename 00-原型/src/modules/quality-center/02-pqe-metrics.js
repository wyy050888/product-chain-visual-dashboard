function qcPqeHeader(label,help,standalone=false){
 return {label,columns:[label],section:'老品整改',standalone,help};
}
const qcPqeGroups=[
 qcPqeHeader('销售量Top30 老品退货率达标率',[
  '数智罗盘 · 产品业绩：截至期末上市超过 90 天的老品，按所选期间全公司销量取前 30 款，再按人员和链群归属。',
  '按产品简称计数。多个 SPU 取同期销量最高的 SPU，其全公司退货件数 ÷ 销量不高于目标退货率，即为达标。',
  '达标率＝达标老品数 ÷ 入选老品数。'
 ],true),
 qcPqeHeader('立项数',['来源为运营罗盘项目管理。按项目经理统计生命周期为大于 90 天老品的品质整改项目。',
  '按立项日期筛选，只统计所选时段结束日期所在月。']),
 ...['普通','专项'].map(kind=>qcPqeHeader(kind+'立项闭环率',[
  '按项目经理统计所选时段内立项的老品'+kind+'整改项目。',
  '闭环率＝当前状态为已完成且「是否整改成功」为是的项目数 ÷ 同期立项的该类项目数。'
 ])),
 ...qcAccountMetrics.map(([label,field])=>qcPqeHeader(label,[
  '来源为整改核算收益清单。仅纳入周期为老品、验证完成日期在所选时段内的项目。',
  '按 PQM/PQE 和链群归属，汇总「'+field+'」字段，单位为元。'
 ])),
 qcPqeHeader('核心整机供应商质量复盘会议记录',[
  '来源为品质中心共享盘的供应商复盘会议纪要。按上传人归属，以文件名中的工厂和会议日期统计。',
  '同日同厂多份文件分别计数，工厂或日期无法识别的文件不计入。',
  '表格下方展示各供应商本期最新纪要的待办。点击个人记录数可筛选该人员，点击汇总记录数可查看全部。'
 ],true)
];

function qcPqeTopProducts(products,range){
 const oldestEligible=shiftDate(range[1],-90);
 const ranked=[];
 for(const product of products){
  if(!product.launch||product.launch>=oldestEligible)continue;
  const spus=product.spus.map(spu=>({...qcPqmSalesTotals(spu.sales,range),id:spu.id}))
   .sort((a,b)=>b.sold-a.sold||a.id.localeCompare(b.id));
  const sold=spus.reduce((sum,spu)=>sum+spu.sold,0);
  if(sold>0)ranked.push({...product,sold,attained:qcPqmAttained(spus[0],product.target)});
 }
 return ranked.sort((a,b)=>b.sold-a.sold||a.name.localeCompare(b.name)).slice(0,30);
}

function qcPqeMinutes(files,range){
 const records=[];
 for(const file of files){
  const match=file.filename.match(/^(.+?)[\s_+-]+(\d{4}-\d{2}-\d{2})[\s_+-]+周复盘会议纪要(?:[（(]\d+[）)])?(?:\.[^.]+)?$/);
  if(!match||!qcCoreSupplierNames.includes(match[1])||!qcPqmWithin(match[2],range))continue;
  const parsed=new Date(match[2]+'T00:00:00Z');
  if(Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==match[2])continue;
  records.push({...file,factory:match[1],date:match[2]});
 }
 return records.sort((a,b)=>b.date.localeCompare(a.date)||b.uploadedAt.localeCompare(a.uploadedAt)||b.id.localeCompare(a.id));
}
function qcPqeValues(person,range){
 const {products,projects,accounts,files}=qcPqeSources();
 const selected=qcPqmVisible(person,'owner',qcPqeTopProducts(products,range));
 const corrections=qcPqmVisible(person,'manager',projects).filter(p=>p.type==='品质整改'&&p.lifecycle==='大于90天老品'&&qcPqmWithin(p.started,range));
 const count=corrections.filter(p=>p.started.slice(0,7)===range[1].slice(0,7)).length;
 const closures=['普通整改','专项整改'].map(kind=>{
  const rows=corrections.filter(p=>p.kind===kind);
  return qcMetricRatio(rows.filter(p=>p.status==='已完成'&&p.success===true).length,rows.length);
 });
 return [qcMetricRatio(selected.filter(p=>p.attained).length,selected.length),count,...closures,
  ...qcAccountValues(person,accounts,range,'老品'),{minutes:qcPqeMinutes(qcPqmVisible(person,'owner',files),range)}];
}
const qcPqeMetrics={groups:qcPqeGroups,values:qcPqeValues};
