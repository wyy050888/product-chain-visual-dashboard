// 区间取自各岗位原表。只有填写区的合并首格能成为业务数据。
const qcWeeklyFields={
 sqe:[[6,7,'BCEFH','DGI'],[8,8,'','I'],[9,9,'','A'],[14,23,'','BCDEFIJ'],[27,27,'','A'],
  [29,33,'DEFG','BCHJ'],[38,43,'','BDFIJ'],[47,51,'','BCFIK'],[55,59,'','BCFIJ'],[60,60,'','A']],
 pqm:[[4,17,'FGHI','J'],[18,18,'','J'],[22,25,'DEFGHI','JK'],[31,34,'','DEIKL'],[39,43,'','DFIKL'],[48,50,'','DFKNP']],
 pqe:[[8,10,'DEFGHJ','K'],[13,24,'','CEFGHI'],[27,31,'EGI','CJ'],[36,36,'BCDEGHI',''],[39,43,'','CEIJK'],[46,49,'','CEGIK'],[52,56,'','CEGIK']],
 lab:[[5,7,'BCDE','AF'],[12,15,'BCE',''],[20,22,'BCD','AF'],[27,29,'CDEF','AB'],[34,38,'','BCDEFG'],[42,44,'','BCDEFG'],[48,52,'','BCDFG']],
 system:[[7,12,'FGHIJKL','M'],[17,20,'EGIKMNO',''],[26,30,'EGIKM',''],[36,39,'EGIK','O'],[40,40,'','O'],[45,49,'','CEILN'],[54,58,'','CEILN'],[63,65,'','CEILO']]
};
const qcWeeklyCellOptions={
 sqe:[[/^B(?:1[4-9]|2[0-3])$/,['整机','零部件']],[/^I(?:1[4-9]|2[0-3])$/,['通过','不通过','待审']]],
 pqm:[[/^J2[2-5]$/,['是','否']],[/^K3[1-4]$/,['已完成','进行中','未启动','受阻']]],
 pqe:[[/^G(?:1[3-9]|2[0-4])$/,['达标','超标']]],
 system:[[/^L4[5-9]$/,['已完成','进行中','未启动','受阻']]]
};
function qcWeeklyColumn(letters){return [...letters].reduce((column,char)=>column*26+char.charCodeAt(0)-64,0)}
function qcWeeklyFingerprint(raw){
 let hash=2166136261;const text=String(raw).trim();
 for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619)>>>0;
 return hash;
}
function qcWeeklyOriginalValue(value){return typeof value==='object'?'='+value.formula:String(value??'')}
async function qcWeeklyWorkbook(file){
 const buffer=await file.arrayBuffer(),sheets=await cwReadXlsx(buffer,{allSheets:true,formulaValues:true});
 const archive=cwWorkbookArchive(buffer),xml=archive.xml;
 const book=await xml('xl/workbook.xml'),relations=await xml('xl/_rels/workbook.xml.rels');
 const paths=new Map([...relations.getElementsByTagNameNS('*','Relationship')].map(node=>[node.getAttribute('Id'),node.getAttribute('Target')]));
 const infos=[...book.getElementsByTagNameNS('*','sheet')];
 for(const [index,sheet] of sheets.entries()){
  const path=paths.get(infos[index].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'));
  const doc=await xml(path.startsWith('/')?path.slice(1):'xl/'+path.replace(/^\.\//,''));
  sheet.merges=new Set([...doc.getElementsByTagNameNS('*','mergeCell')].map(node=>node.getAttribute('ref')));
  sheet.raw={};sheet.errorCells=new Set();
  sheet.date1904=['1','true'].includes(book.getElementsByTagNameNS('*','workbookPr')[0]?.getAttribute('date1904'));
  for(const cell of doc.getElementsByTagNameNS('*','c')){
   const address=cell.getAttribute('r'),type=cell.getAttribute('t');
   if(type==='e')sheet.errorCells.add(address);
   if(!type||type==='n'){
    const raw=cell.getElementsByTagNameNS('*','v')[0]?.textContent;
    if(raw!==undefined&&raw!==''&&Number.isFinite(Number(raw)))sheet.raw[address]=String(Number(raw));
   }
  }
 }
 return {sheets,sheetName:sheets[0]?.name};
}
function qcWeeklySource(sheet,minColumns){
 // 已导出的失败工作簿可能再次上传；仅识别成套出现的四个辅助表头，保留后方任何未知原始值。
 const first=sheet.rows[0]||[],aux=first.findIndex((_,i)=>uiFailureColumns.every((name,j)=>String(first[i+j]??'').split('\n')[0]===name));
 const rows=sheet.rows.map(row=>{
  const values=row.map(qcWeeklyOriginalValue);
  if(aux>=0)values.fill('',aux,Math.min(aux+uiFailureColumns.length,values.length));
  while(values.length&&!values.at(-1).trim())values.pop();
  return {row:row.sourceRow,values};
 });
 const width=rows.reduce((max,row)=>Math.max(max,row.values.length),minColumns);
 return {name:sheet.name,headerRow:first.sourceRow||1,headers:Array.from({length:width},(_,i)=>uiTemplateColumn(i)),rows,aux};
}
function qcWeeklyDate(value,week,serial,date1904){
 if(serial!==undefined){
  const days=Math.floor(Number(serial));
  if(days<0||!date1904&&days===60||days>2958465)return null;
  const epoch=date1904?Date.UTC(1904,0,1):Date.UTC(1899,11,days<60?31:30);
  const date=new Date(epoch+days*86400000);
  return date.getUTCFullYear()<=9999?date.toISOString().slice(0,10):null;
 }
 value=value.replace(/T00:00:00(?:\.0+)?Z?$/,'');
 const canonical=value.match(/^(?:(\d{4})[-/.年])?(\d{1,2})[-/.月](\d{1,2})日?$/);
 if(!canonical)return /^(?:本|下|上)?(?:周|星期)[一二三四五六日天]$/.test(value)?value:null;
 const year=canonical[1]||week.slice(0,4),month=canonical[2].padStart(2,'0'),day=canonical[3].padStart(2,'0');
 const date=year+'-'+month+'-'+day,parsed=new Date(date+'T00:00:00Z');
 return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===date?(canonical[1]?date:value):null;
}
function qcWeeklyInputValue(raw,kind,format,week,serial,date1904){
 const value=String(raw).trim();
 if(format==='date'){
  const date=qcWeeklyDate(value,week,serial,date1904);return date?{value:date}:{error:'请填写有效日期，例如 2026-12-01 或下周五'};
 }
 if(format==='percent'){
  const matched=value.match(/^(\d+(?:\.\d+)?|\.\d+)(%)?$/);
  if(!matched)return {error:'请填写 0% 至 100% 的百分比'};
  const rate=Number(matched[1])*(matched[2]?1:100);
  return rate<=100?{value:Number(rate.toFixed(8))+'%'}:{error:'百分比须在 0% 至 100% 之间'};
 }
 if(kind==='count'){
  const count=Number(value);
  if(!/^\d+(?:\.0+)?$/.test(value)||!Number.isSafeInteger(count))return {error:'请填写非负整数'};
  return {value:String(count)};
 }
 return {value};
}
function qcWeeklyCovered(layout){
 const covered=new Set();
 for(const range of layout.merges){
  const match=range.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);if(!match)continue;
  const first=qcWeeklyColumn(match[1]),last=qcWeeklyColumn(match[3]);
  for(let row=+match[2];row<=+match[4];row++)for(let column=first;column<=last;column++)if(row!==+match[2]||column!==first)covered.add(uiTemplateColumn(column-1)+row);
 }
 return covered;
}
function qcParseWeeklyReport(book,context){
 const {role,week}=context,layout=qcWeeklyLayouts[role],errors=[],inputs={};
 const failureSheets=book.sheets.map(sheet=>qcWeeklySource(sheet,layout.endCol));
 const batch={errors,failureSheets,values:{},count:0};
 const fileError=message=>errors.push({row:'—',field:'工作簿',message});
 if(book.sheets.length!==1||book.sheetName!==layout.sheet){fileError('请选择当前岗位模板，保留一张名为“'+layout.sheet+'”的工作表');return batch}
 const sheet=book.sheets[0],source=failureSheets[0],actual=new Map(),covered=qcWeeklyCovered(layout);
 for(const row of sheet.rows)row.forEach((value,index)=>{
  if(source.aux>=0&&index>=source.aux&&index<source.aux+uiFailureColumns.length)return;
  if(qcWeeklyOriginalValue(value).trim())actual.set(uiTemplateColumn(index)+row.sourceRow,value);
 });
 const issue=(address,message)=>{
  const [,col,row]=address.match(/^([A-Z]+)(\d+)$/);
  errors.push({row:sheet.name+'!'+row,field:col,message:address+' · '+message});
 };
 const aliases=layout.aliases||{};
 const legacy=Object.entries(aliases).some(([key,labels])=>labels.includes(actual.get(key)))||
  role==='system'&&layout.legacyRows[2]?.B2===qcWeeklyFingerprint(actual.get('B2')??'')||
  role==='lab'&&actual.has('D107')&&typeof actual.get('D107')!=='object'||role==='pqm'&&actual.has('O48');
 if(layout.merges.some(range=>!sheet.merges.has(range))||[...sheet.merges].some(range=>!layout.merges.includes(range)&&Number(range.match(/\d+/)?.[0])<=layout.endRow))fileError('合并区域与岗位模板不一致，请恢复模板的行列结构');
 for(const [address,expected] of Object.entries(layout.cells)){
  const value=actual.get(address);
  // 仅兼容改名前下载的 PQM 模板说明，其他固定单元格仍须完全匹配。
  if(role==='pqm'&&address==='B2'&&value===expected.replace('总退','总退率'))continue;
  if(String(value??'').trim()!==String(expected).trim()&&!aliases[address]?.includes(value))issue(address,'模板固定内容应为“'+expected+'”');
 }
 const candidates=new Map();
 for(const [address,raw] of actual){
  const [,col,num]=address.match(/^([A-Z]+)(\d+)$/),row=Number(num);
  if(row<layout.sections[0])continue; // 旧模板的封面信息不属于本周填报数据。
  if(Object.hasOwn(layout.cells,address))continue;
  if(layout.prompts?.[address]?.trim()===String(raw).trim())continue;
  if(role==='lab'&&row>layout.endRow&&/^(?:[CD]9[3-8]|[C-F]10[3-8])$/.test(address))continue;
  if(covered.has(address)&&legacy&&role==='pqm'&&['O47','O48'].includes(address))continue;
  if(Object.hasOwn(layout.formulas,address)){
   // 新版依字段计算。历史工作簿中这两个实验室汇总格曾直接填写样例数字。
   if(legacy&&role==='lab'&&['F8','B30'].includes(address)&&typeof raw!=='object')continue;
   const normalize=value=>String(value).replace(/^=/,'').replace(/\s+/g,'').replaceAll('$','').toUpperCase();
   const oldPqe={I5:'E5/B5',F36:'IF(OR(C36="",D36=""),"",C36/(C36+D36))',J36:'IF(OR(G36="",H36=""),"",G36/(G36+H36))'};
   if(typeof raw!=='object'||normalize(raw.formula)!==normalize(layout.formulas[address])&&!(legacy&&role==='pqe'&&oldPqe[address]&&normalize(raw.formula)===normalize(oldPqe[address])))issue(address,'汇总公式已更改，请从模板恢复');
   continue;
  }
  const area=qcWeeklyFields[role].find(([start,end])=>row>=start&&row<=end);
  if(covered.has(address)||!area||col.length!==1||!(area[2]+area[3]).includes(col)){issue(address,'此处不属于模板填写区');continue}
  if(!candidates.has(row))candidates.set(row,[]);
  candidates.get(row).push({address,raw,kind:area[2].includes(col)?'count':'text'});
 }
 for(const [row,fields] of candidates){
  const original=layout.legacyRows?.[row],unchanged=original&&fields.every(({address,raw})=>original[address]===qcWeeklyFingerprint(sheet.raw[address]??qcWeeklyOriginalValue(raw)));
  if(unchanged&&(legacy||fields.some(({raw})=>/示例/.test(qcWeeklyOriginalValue(raw)))))continue;
  for(const {address,kind,raw} of fields){
   if(typeof raw==='object'||sheet.errorCells.has(address)){issue(address,'填写区请粘贴有效值');continue}
   if(/^[（(]示例[）)]/.test(raw)){issue(address,'请将示例替换为本周实际内容');continue}
   const options=qcWeeklyCellOptions[role]?.find(([pattern])=>pattern.test(address))?.[1];
   if(role==='sqe'&&layout.formats[address]==='percent'&&raw==='—')continue;
   if(options&&!options.includes(String(raw).trim())){issue(address,'请填写'+options.join('、'));continue}
   const parsed=qcWeeklyInputValue(raw,kind,layout.formats[address],week,sheet.raw[address],sheet.date1904);
   if(parsed.error)issue(address,parsed.error);
   else inputs[address]=parsed.value;
  }
  batch.count++;
 }
 if(!Object.keys(inputs).length&&!errors.length)fileError('模板没有本周填报数据，请填写实际内容后导入');
 if(!errors.length)batch.values=qcWeeklyCalculated(layout,inputs);
 return batch;
}
