// 独立的原型情景，不写回 Excel，不改动历史样品的现象或结论。
const qcLbExamples=[
 ...[['25','25','抖音','环境','宋文毫','循环扇 S2','外观问题'],['25','12-01','京东','厨电','刘炜','电饭煲 R3','破损问题'],['26','','京东','清洁','韩强强','手持吸尘器 V6',''],['27','','抖音','个护','屈晨晨','热敷仪 P5',''],['24','26','抖音','环境','宋文毫','加湿器 H3','外观问题'],['23','23','天猫','环境','宋文毫','电暖器 E2','外观问题']].map(([p,d,platform,category,owner,product,symptom],i)=>({kind:3,id:'DEMO-PO-'+(i+1),month:'11月',planDay:'2026-11-'+p,done:d?(d.includes('-')?'2026-'+d:'2026-11-'+d):'',platform,category,owner,product,symptom,result:d?'不合格':'',closed:[0,4,5].includes(i)?'2026-11-30':'',confirmation:[0,4,5].includes(i)?'OK':''})),
 ...[['23','24','宋文毫','加湿器 H3','不出雾'],['24','26','韩强强','洗地机 F2','不出水'],['24','25','刘炜','电热水壶 K1','无法加热'],['25','27','宋文毫','香薰机 H4','不出雾'],['26','27','韩强强','洗地机 F3','不出水'],['26','','屈晨晨','按摩仪 P5','']].map(([a,d,owner,product,symptom],i)=>({kind:4,id:'DEMO-FA-'+(i+1),received:'2026-11-'+a,done:d?'2026-11-'+d:'',owner,product,symptom,result:d?'NG':'',factory:'示例工厂'})),
 ...[['自研','T0样机','韩强强','洗地机 F2'],['自选','手板样机','屈晨晨','按摩仪 P5']].map(([source,stage,owner,product],i)=>({kind:1,id:'DEMO-SP-'+(i+1),source,stage,owner,product,model:'验证样机',due:'2026-11-26',estimate:'2026-11-28',done:'',status:'未完成'}))
].map(r=>({...r,demo:true}));
let qcLbRealCache;
function qcLbSource(range){
 if(!qcLbRealCache){let order=0,fault=0;qcLbRealCache=qcLabLedger.map(r=>r.kind===3?{...r,symptom:qcLabPhenomena.orders[order++]||''}:r.kind===4?{...r,symptom:qcLabPhenomena.returns[fault++]||''}:r)}
 const rows=[...qcLbRealCache,...qcLbExamples];
 if(!qcUsesDecember(range))return rows;
 return rows.map(row=>{
  const current=qcDecemberRecord(row,['due','estimate','tested','planDay','collected','received','done','closed']);
  if(row.kind===3&&row.month)current.month='12月';
  if(row.detail)current.detail=qcDecemberRecord(row.detail,['rivalTested','sentBack']);
  return current;
 });
}
