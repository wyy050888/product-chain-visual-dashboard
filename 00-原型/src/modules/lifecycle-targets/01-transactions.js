// 目标和操作记录一次写入，保存失败不改变内存中的已生效数据。
function ltPersist(next){
 try{
  if(localStorage.getItem(ltStorageKey)!==ltStorageSnapshot)throw Error('目标已在其他页面更新，请刷新后重试');
  const serialized=JSON.stringify(next);localStorage.setItem(ltStorageKey,serialized);ltStorageSnapshot=serialized;ltStore=next;
 }catch(error){throw Error(error.message.includes('其他页面')?error.message:'自动保存失败，请检查浏览器存储后重试')}
}
function ltCommitTargetChanges(year,changes,metadata){
 const next=ltClone(ltStore),at=new Date().toISOString();
 if(changes.length){
  const yearData=next.years[year]??={values:ltEmptyGrid()};
  for(const change of changes){
   const {category,plan,quarter,before,after,brand=''}=change;
   const whole=ltPlans[plan]?.stage===ltQualityStage;
   const validScope=whole?category===-1&&!brand:Number.isInteger(category)&&ltCategories[category];
   if(!validScope||!ltPlanConfig(plan)||change.type||
      !(quarter===null||Number.isInteger(quarter)&&quarter>=0&&quarter<4)||
      brand&&!ltSupportsBrand(category,brand,plan)||after!==null&&!ltValidCell(after,category,brand,plan))throw Error('目标字段无效，请重新校验');
   // 只填年度的新品牌也要登记，否则展开链群时找不到该品牌。
   let rows=yearData.values[category];
   if(brand){
    const categoryTargets=((yearData.brandValues??={})[category]??={});
    if(!Object.hasOwn(categoryTargets,brand)){
     Object.defineProperty(categoryTargets,brand,{value:ltClone(ltTargetRows(year,category,brand)),enumerable:true});
    }
    rows=categoryTargets[brand];
   }
   if(quarter===null||whole||plan===ltIterationLaunch.id){
    if(ltPlanValue(year,category,plan,quarter,brand,yearData)!==before)throw Error('目标已更新，请重新选择文件校验');
    const key=ltScopeKey(category,plan,brand);
    ((yearData.periodGoals??={})[key]??={})[quarter??'annual']=after;
    continue;
   }
   if(rows[plan][quarter]!==before)throw Error('目标已更新，请重新选择文件校验');
   rows[plan][quarter]=after;
   if(!brand&&category===3&&yearData.mergedParts)yearData.mergedParts[plan][quarter]=null;
  }
  yearData.revision=(yearData.revision||0)+1;yearData.updatedAt=at;
 }
 const entry={id:crypto.randomUUID(),at,actor:'管理员账户',year,...metadata,changes:ltClone(changes),errors:metadata.errors||[]};
 next.history.unshift(entry);ltPersist(next);
 if(changes.length)window.dispatchEvent(new Event('lifecycle-targets-updated'));
 return entry;
}
const ltImportHeaders=['年度','链群','计划','Q1','Q2','Q3','Q4'];
const ltOldCenterLabels=new Map([['迭代立项','产品迭代立项'],['创新立项','创新研发立项'],['下市 SKU 数','SKU下市']]);
function ltDownloadTargets(year=ltEditor.year){
 const headers=['年度','链群','计划','品牌',...ltImportHeaders.slice(3),'年度目标'];
 const rows=ltCategories.flatMap(name=>ltEditorPlans.flatMap(plan=>{
  const brands=plan===ltIterationLaunch.id?['']:['',...ltDefaultBrands];
  return brands.map(brand=>[year,name,ltPlanConfig(plan).name,brand,'','','','','']);
 }));
 downloadImportTemplate(headers,rows,'产品规划目标导入模板',{
  required:['年度','链群','计划'],
  guide:['1. Q1 至 Q4 和年度分别填写，留空保留原值，填 0 表示零目标。',
   '2. 品牌留空填写链群目标。迭代上品仅按链群设置，其他计划可新增品牌行。'],
  example:[year,ltCategories[0],ltPlans[0].name,ltDefaultBrands[0],10,12,13,15,50],
  layout:{widths:[12,16,25,16,12,12,12,12,15],rowStyles:rows.map(row=>row[3]?0:1),groupedDetailRows:rows.map(row=>Boolean(row[3]))}
 });
}
// 导入空白保留原值，填写0保存零目标；禁止公式和重复身份。
function ltParseTargetImport(table,year){
 const errors=[],entries=[],changes=[],activeRows=[],seen=new Set(),headers=(table[0]||[]).map(value=>String(value??'').replace(/^\uFEFF/,'').trim());
 const add=(row,field,message)=>errors.push({row,field,message});
 for(const name of ltImportHeaders)if(!headers.includes(name))add(1,name,'缺少必填列，请下载最新模板');
 headers.forEach((name,i)=>{if(![...ltImportHeaders,'年度目标','品牌','类型'].includes(name)||headers.indexOf(name)!==i)add(1,name,'表头不匹配或重复')});
 const chainRows=ltCategories.length*ltPlans.length;
 if(!headers.includes('品牌')&&table.length>chainRows+1)add(1,'数据','同一年度最多'+chainRows+'行链群目标');
 if(!errors.length)table.slice(1).forEach((cells,index)=>{
  const row=cells.sourceRow||index+2,text=name=>String(cells[headers.indexOf(name)]??'').trim();
  if(cells.every(value=>!String(value??'').trim()))return;
  const planName=ltOldCenterLabels.get(text('计划'))??text('计划');
  const plan=planName===ltIterationLaunch.name?ltIterationLaunch.id:
   ltPlans.findIndex(p=>p.name===planName||p.legacyName===planName);
  const start=errors.length,category=ltCategories.indexOf(text('链群')),brand=text('品牌');
  const values=['Q1','Q2','Q3','Q4','年度目标'].map(text);
  // 旧模板预填的类型行可留空，已填分项目标不能直接覆盖汇总。
  if(text('类型')){
   if(values.some(Boolean))add(row,'类型','该计划不再按类型拆分，请使用新版模板填写汇总目标');
   return;
  }
  if(text('年度')!==String(year))add(row,'年度','仅允许导入当前所选年度 '+year+'，请先切换年度');
  // 新模板移除整改行，旧文件仍可导入已填的整体目标。
  if(ltPlans[plan]?.stage===ltQualityStage){
   if(text('链群')!=='公司整体'||brand)add(row,'链群','整改立项仅支持公司整体，品牌须留空');
  }else if(category<0)add(row,'链群','请使用模板中的四个固定链群');
  if(!ltPlanConfig(plan))add(row,'计划','计划名称不匹配，请使用模板中的名称');
  if(plan===ltIterationLaunch.id&&brand)add(row,'品牌','迭代上品只按链群配置，品牌须留空');
  if(cells.length>headers.length)add(row,'数据','数据列多于表头');
  if(cells.some(value=>String(value).startsWith('[公式：')))add(row,'数据','请将公式粘贴为值后导入');
  const key=JSON.stringify([category,plan,brand]);if(seen.has(key))add(row,'计划','文件内同一链群、品牌和计划重复');seen.add(key);
  if(values.every(value=>value===''))return;
  values.forEach((value,quarter)=>{if(value!==''&&(!/^\d+$/.test(value)||!ltValidCell(Number(value),category,brand,plan)))add(row,quarter===4?'年度目标':'Q'+(quarter+1),'须为0至'+ltTargetLimit(category,brand,plan)+'的整数')});
  if(errors.length!==start)return;
  const identity={row,category,plan,...(brand?{brand}:{})};
  entries.push(identity);
  activeRows.push(cells);
  values.forEach((value,quarter)=>{if(value==='')return;if(quarter===4)quarter=null;const before=ltPlanValue(year,category,plan,quarter,brand),after=Number(value);if(before!==after)changes.push({...identity,quarter,before,after})});
 });
 if(!entries.length&&!errors.length)add(2,'数据','文件没有可导入的目标');
 const sourceTable=errors.length?table:Object.assign([table[0],...activeRows],{sheetName:table.sheetName});
 return {year,revision:ltStore.years[year]?.revision||0,rowCount:table.slice(1).filter(cells=>cells.some(value=>String(value??'').trim())).length,entries,changes,errors,sourceTable};
}
function ltCommitTargetImport(batch,file){
 if(!batch||batch.errors.length||!batch.entries.length)throw Error('请先选择并校验文件');
 if(batch.revision!==(ltStore.years[batch.year]?.revision||0))throw Error('目标已更新，请重新选择文件校验');
 return ltCommitTargetChanges(batch.year,batch.changes,{kind:'import',file,rows:batch.entries.length,status:batch.changes.length?'导入成功':'无变更'});
}
