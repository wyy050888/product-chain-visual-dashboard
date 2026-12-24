const pcKpiDepartments={product:'产品中心',quality:'品质中心',research:'研发中心'};
function pcKpiQuarter(date){return date.slice(0,4)+'-Q'+Math.ceil(Number(date.slice(5,7))/3)}
function pcKpiRoster(dept){
 const rows=dept==='research'?rdRoster:dept==='quality'?[...qcRoster,...qcWeek43ScoreRows.map(([name,role])=>({name,role}))]:Object.values(pcPeopleWeeklyReports).flat();
 const roles=new Set(rows.map(p=>p.role));
 if(dept==='research')for(const [,label] of rdRoles)roles.add(label);
 return {names:new Set(rows.map(p=>p.name)),roles};
}
function pcKpiText(value){return String((typeof value==='object'?value?.cached:value)??'').trim()}
function pcKpiParseSheet(sheet,dept,quarter,roster){
 const rows=sheet.rows,tab=sheet.name.trim(),title=pcKpiText(rows[0]?.[0]);
 const headerAt=rows.findIndex(row=>row.some(cell=>/^KPI指标项?$/i.test(pcKpiText(cell))));
 if(headerAt<0)throw Error('缺少 KPI 指标表头');
 const header=rows[headerAt].map(pcKpiText);
 const col=pattern=>header.findIndex(value=>pattern.test(value));
 const kpi=col(/^KPI指标项?$/i),weight=col(/权重/),definition=col(/指标定义/),target=col(/目标值/),method=col(/计分方法/);
 if([weight,definition,target].includes(-1))throw Error('缺少权重、指标定义或目标值列');
 const other=Object.values(pcKpiDepartments).find(name=>name!==pcKpiDepartments[dept]&&title.includes(name));
 if(other)throw Error('工作表属于'+other);
 const [year,q]=quarter.split('-Q');
 const months=[...new Set([...((title+' '+header[target]).matchAll(/(\d{1,2})月/g))].map(m=>+m[1]))];
 if((title.match(/20\d\d年/)?.[0]||year+'年')!==year+'年'||
  [...(title+' '+header[target]).matchAll(/Q([1-4])/gi)].some(m=>m[1]!==q)||
  months.some(month=>Math.ceil(month/3)!==Number(q)))throw Error('标题或目标列与所选季度不一致');
 const namesIn=text=>[...roster.names].filter(name=>text.includes(name));
 const tabNames=namesIn(tab),titleNames=namesIn(title);
 const namedTab=tab.match(/[-－]([\u4e00-\u9fff]{2,4})(?:[（(].*)?$/)?.[1];
 const names=[...new Set([...tabNames,...titleNames,...(namedTab?[namedTab]:[])])];
 if(names.length>1)throw Error('页签和表内姓名冲突（'+names.join('、')+'）');
 const owner=names[0]||tab;
 if(!names.length&&!roster.roles.has(tab))throw Error('无法对应本部门人员或岗位');
 const items=[];
 for(const row of rows.slice(headerAt+1)){
  const name=pcKpiText(row[kpi]),w=pcKpiText(row[weight]);
  if(!name||!w||!Number.isFinite(Number(w.replace(/%$/,'')))||!pcKpiText(row[definition]))continue;
  items.push({name,weight:w,definition:pcKpiText(row[definition]),target:pcKpiText(row[target]),method:pcKpiText(row[method]),row:row.sourceRow});
 }
 if(!items.length)throw Error('未找到有效的绩效指标');
 return {sheet:tab,owner,by:names.length?'name':'role',month:months[0]||0,items};
}
function pcKpiParse(sheets,dept,quarter){
 const roster=pcKpiRoster(dept),profiles=[],issues=[];
 for(const sheet of sheets){
  try{profiles.push(pcKpiParseSheet(sheet,dept,quarter,roster))}
  catch(error){issues.push({sheet:sheet.name,reason:error.message})}
 }
 const key=p=>JSON.stringify([p.by,p.owner,p.month]);
 const keys=profiles.map(key);
 return {profiles:profiles.filter(p=>{
  if(keys.indexOf(key(p))===keys.lastIndexOf(key(p)))return true;
  issues.push({sheet:p.sheet,reason:'同一人员或岗位在同一期间有重复工作表'});return false;
 }),issues};
}
function pcKpiProfile(book,person,date){
 const month=Number(date.slice(5,7));
 const eligible=(book?.profiles||[]).filter(p=>(p.owner===person[p.by]||p.by==='role'&&p.owner===person.kpiRole)&&(!p.month||p.month===month));
 const priority=p=>p.by==='name'?2:p.owner===person.role?1:0;
 return eligible.sort((a,b)=>priority(b)-priority(a)||b.month-a.month)[0];
}
