function qcPqeHeader(label,help,standalone=false){
 return {label,columns:[label],section:'老品整改',standalone,help};
}
const qcPqeGroups=[
 qcPqeHeader('销售量Top30 老品退货率达标率',{
  summary:'老品 TOP30 退货目标达成率 = 达标老品 SPU 数 ÷ 入选老品 SPU 数 × 100%',
  items:[
   ['入选老品 SPU','按所选期间销量从高到低排列老品 SPU，取前 30 款。'],
   ['达标老品 SPU','入选 SPU 的同期全公司总退货率 ≤ 该 SPU 的目标退货率，即为达标。']
  ]
 },true),
 qcPqeHeader('立项数','按项目经理统计本期立项的老品普通整改和老品专项整改项目数。'),
 ...['普通','专项'].map(kind=>qcPqeHeader(kind+'立项闭环率',qcCorrectionClosureHelp('老品',kind+'整改'))),
 ...qcAccountMetrics.map(([label,field])=>qcPqeHeader(label,qcAccountHelp('老品',field))),
 qcPqeHeader('核心整机供应商质量复盘会议记录',{
 summary:'按上传人统计《供应商复盘会议纪要》中本期有效的纪要份数。',
  emphasis:'《供应商复盘会议纪要》',href:'https://alidocs.dingtalk.com/i/nodes/pGBa2Lm8aGe4PMzNCz4Ll46zVgN7R35y',
  items:[
   ['纪要计数','按文件名「工厂名称 + 会议日期 + 周复盘会议纪要」识别核心整机工厂，以会议日期归期。同一工厂同月多份分别计数，无文件或无法识别工厂、日期时计 0。'],
   ['会议待办','取每家供应商本期最新一份纪要中的待办事项，逐条展示，由人工勾选关闭。']
  ]
 },true)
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
 const kinds=['普通整改','专项整改'];
 const count=corrections.filter(p=>kinds.includes(p.kind)).length;
 const closures=kinds.map(kind=>{
  const rows=corrections.filter(p=>p.kind===kind);
  return qcMetricRatio(rows.filter(p=>p.status==='已完成'&&p.success===true).length,rows.length);
 });
 return [qcMetricRatio(selected.filter(p=>p.attained).length,selected.length),count,...closures,
  ...qcAccountValues(person,accounts,range,'老品'),{minutes:qcPqeMinutes(qcPqmVisible(person,'owner',files),range)}];
}
const qcPqeMetrics={groups:qcPqeGroups,values:qcPqeValues};
