function qcPqeHeader(label,summaryTone,help){
 return {label,columns:[label],section:'老品品质',summaryTone,help};
}
const qcPqeGroups=[
 qcPqeHeader('销售量Top30 老品退货率达标率','blue',{
  summary:'老品 TOP30 退货率达标率 = 达标老品数 ÷ 入选老品数 × 100%',
  items:[
   ['入选老品','上市超过 90 天，按产品简称汇总筛选日期内销量，取前 30 款'],
   ['达标老品','每款取筛选日期内销量最高的 SPU\n该 SPU 的全公司总退货率 ≤ 产品目标退货率']
  ]
 }),
 qcPqeHeader('整改立项数','green',qcCorrectionInitiationHelp('老品')),
 ...['普通整改','专项整改'].map(kind=>qcPqeHeader(kind+'闭环率','green',qcCorrectionClosureHelp('老品',kind))),
 ...qcAccountMetrics.map(([label,formula])=>qcPqeHeader(label,'purple',qcAccountHelp('老品',label,formula)))
];
const qcPqeMeetingHelp={
  summary:'复盘次数 = 按上传人统计有效纪要份数\n数据源：《供应商复盘会议纪要》',
  emphasis:'《供应商复盘会议纪要》',href:'https://alidocs.dingtalk.com/i/nodes/pGBa2Lm8aGe4PMzNCz4Ll46zVgN7R35y',
  items:[
   ['有效纪要','会议日期 ∈ 筛选日期\n按「工厂名称 + 会议日期 + 周复盘会议纪要」识别核心整机工厂\n每份有效纪要计 1 次'],
   ['会议待办','每家供应商取本期最新一份有效纪要的待办']
  ]
};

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
 const {products,projects,accounts}=qcPqeSources(range);
 const selected=qcPqmVisible(person,'owner',qcPqeTopProducts(products,range));
 const corrections=qcPqmVisible(person,'manager',projects).filter(p=>p.type==='品质整改'&&p.lifecycle==='大于90天老品'&&qcPqmWithin(p.started,range));
 const kinds=['普通整改','专项整改'];
 const count=corrections.filter(p=>kinds.includes(p.kind)).length;
 const closures=kinds.map(kind=>{
  const rows=corrections.filter(p=>p.kind===kind);
  return qcMetricRatio(rows.filter(p=>p.status==='已完成'&&p.success===true).length,rows.length);
 });
 return [qcMetricRatio(selected.filter(p=>p.attained).length,selected.length),{action:'ledger',cycle:'老品',count},...closures,
  ...qcAccountValues(person,accounts,range,'老品')];
}
const qcPqeMetrics={groups:qcPqeGroups,values:qcPqeValues};
