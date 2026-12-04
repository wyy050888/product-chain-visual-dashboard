const qcSysControlStates=['按时受控','延期受控','未受控'];
const qcSysFulfillmentColumns=[
 {label:'计划数',value:([onTime,late,pending])=>onTime+late+pending},
 {label:'已受控',value:([onTime,late])=>onTime+late}
];
function qcSysStageChart(title,phases,selected,bands,entries){
 const labels=[...qcSysStandardStageStates,'已取消'];
 const palette=labels.map(status=>({'未启动':3,'进行中':1,'已完成':0})[status]??5);
 return {title,labels,palette,rows:bands.map(band=>[band,labels.map(status=>
  entries.filter(row=>row.band===band&&row.stageStatus===status).length)]),
  tabs:{attribute:'data-lb-file-phase',label:'环节',selected:String(selected),inHeader:true,
   options:phases.map((name,index)=>[String(index),name])}};
}
// 《文件清单》按预计完成时间归期，按受控日期判断在统计时点的状态。
function qcSysFileControl(range,source=qcSysFileRows,selected=2){
 if(source===qcSysFileRows)source=qcDecemberRows(source,[17,18,19],range);
 const at=range[1]<qcSysDefaults.asOf?range[1]:qcSysDefaults.asOf;
 const states=qcSysControlStates;
 const cancelled=r=>['取消','已取消'].includes(r[10].trim());
 const planned=source.filter(r=>qcLbIn(r[17],range));
 const due=planned.filter(r=>!cancelled(r));
 const archive=source.filter(r=>!cancelled(r)&&qcLbIn(r[19],range)&&r[19]<=at);
 const status=r=>!r[19]||r[19]>at?states[2]:r[19]<=r[17]?states[0]:states[1];
 const category=r=>r[2].trim()||'未填写';
 const levels=qcSysUnique([...qcSystemDocumentLevels,...due.map(category),...archive.map(category)]);
 const rows=qcSysList(due,category,status,r=>r);
 const entries=rows.filter(x=>x.status===states[2]).map(x=>({...x,controlState:x.r[13].trim()||'未填写'}));
 const controlOptions=qcSysUnique([...qcSysStandardStageStates,...entries.map(x=>x.controlState)]);
 const filters=[qcLbGroup('band','受控分类',levels),qcLbGroup('controlState','受控状态',controlOptions)];
 const cards=[],cardTones=[];
 const levelGroups=[['流程',['流程']],['SOP / 表单',['SOP','表单']],['制度',['制度']]];
 for(const [tone,[label,types]] of levelGroups.entries()){
  const rs=due.filter(r=>types.includes(category(r))),onTime=rs.filter(r=>status(r)===states[0]).length;
  cards.push([label+qcSystemPlanControlledLabel,rs.length+' / '+rs.filter(r=>status(r)!==states[2]).length],[label+'按时完成率',qcLbRatio(onTime,rs.length)]);
  cardTones.push(tone,tone);
 }
 cards.push(['受控归档总数',archive.length,'份']);
 cardTones.push(3);
 const fulfillment=qcSysBreakdown('文件修订履约',rows,levels,states);
 const stageEntries=planned.map(r=>({band:category(r),stageStatus:cancelled(r)?'已取消':r[11+selected].trim()}));
 const stageLevels=qcSysUnique([...levels,...stageEntries.map(row=>row.band)]);
 const stage=qcSysStageChart('文件受控状态',qcSysFileHeaders.slice(11,17),selected,stageLevels,stageEntries);
 const charts=[{...fulfillment,readOnly:true,extraCounts:qcSysFulfillmentColumns},stage];
 return {cards,cardTones,charts,originalCells:true,previewColumns:[1,3,4,5,6,7,8,9,10],
  formatCell:(value,column)=>column>=11&&column<=16&&value?gdTag(value,({'已完成':'green','进行中':'orange','未启动':'muted'})[value]||'muted'):undefined,
  entries,filters,title:'未受控文件清单',headers:qcSysFileHeaders,search:'搜索文件名称 / 负责人 / 原表内容'};
}
const qcSysPhaseTone=value=>({'进行中':'orange','已完成':'green',[qcSysControlStates[0]]:'green',[qcSysControlStates[1]]:'orange',[qcSysControlStates[2]]:'red'})[value]||'muted';
function qcSysStandards(range,{phase=2,standardCategory='all'}={},source=qcSysSourceDocs){
 if(source===qcSysSourceDocs)source=qcDecemberRows(source,[12,13,14],range);
 const due=source.filter(r=>qcLbIn(r[12],range));
 const at=range[1]<qcSysDefaults.asOf?range[1]:qcSysDefaults.asOf;
 const states=qcSysControlStates,cancelled='已取消',phases=qcSysStandardHeaders.slice(6,12);
 const missingBand='未填产品链';
 const band=r=>r[2].trim().replace(/链$/,'')||missingBand;
 const entries=due.map(r=>{
  const isCancelled=r[5].trim()==='取消',controlled=r[14];
  const status=isCancelled?cancelled:!controlled||controlled>at?states[2]:controlled<=r[12]?states[0]:states[1];
  const stageStatus=isCancelled?cancelled:r[6+phase]?.trim();
  return {...qcLbRow(r,band(r),status,r),stageStatus,controlState:r[8].trim()};
 });
 const active=entries.filter(r=>r.status!==cancelled);
 const pending=active.filter(r=>r.status===states[2]);
 const completed=active.length-pending.length;
 const onTime=active.filter(r=>r.status===states[0]).length;
 const bands=qcSysUnique(entries.map(row=>row.band));
 const displayBands=qcSysUnique([...qcSystemAuditCategories.filter(name=>bands.includes(name)),...bands]);
 const chart=qcSysBreakdown('企标履约',active,displayBands,states);
 const fulfillment={
  ...chart,extraCounts:qcSysFulfillmentColumns,
  rows:standardCategory==='all'?chart.rows:chart.rows.filter(([band])=>band===standardCategory),
  tabs:{attribute:'data-lb-standard-category',label:'类目',selected:standardCategory,inHeader:true,
   options:[['all','全部类目'],...qcSystemAuditCategories.map(name=>[name,name])]}
 };
 const stage=qcSysStageChart('企标受控状态',phases,phase,displayBands,entries);
 const charts=[fulfillment,stage].map(chart=>({...chart,
  rows:chart.rows.map(([name,counts])=>[name===missingBand?'--':name,counts])
 }));
 return {cards:[[qcSystemPlanControlledLabel,`${active.length} / ${completed}`],['按时完成数',onTime,'项'],['按时完成率',qcLbRatio(onTime,active.length)]],
  charts,entries:pending,originalCells:true,previewColumns:[3],
  filters:[qcLbGroup('band','产品链',qcSysUnique([...qcSystemAuditCategories,...displayBands])),qcLbGroup('controlState','文件受控状态',qcSysStandardStageStates)],
  title:'未受控企业标准',headers:qcSysStandardHeaders,
  formatCell:(value,column)=>value&&column>=6&&column<12?gdTag(value,qcSysPhaseTone(value)):undefined,
  search:'搜索企标名称 / 负责人 / 原表内容'};
}
function qcSysTrainingSummaryRate(sessions,numerator,denominator){
 const known=sessions.filter(row=>Number.isFinite(row[numerator])&&Number.isFinite(row[denominator]));
 const total=qcSysSum(known,denominator);
 return total?qcLbRatio(qcSysSum(known,numerator),total):'—';
}
function qcSysTraining(range){
 const isoDate=/^\d{4}-\d{2}-\d{2}$/;
 const asNumber=value=>value.trim()===''?NaN:Number(value);
 const ledger=qcSysSourceTraining.map(r=>({
  title:r[2],dimension:r[1],planned:r[6].trim(),date:r[12].trim(),
  expected:asNumber(r[13]),attended:asNumber(r[14]),passed:asNumber(r[15])
 })).filter(r=>isoDate.test(r.planned)||isoDate.test(r.date));
 const sessions=qcDecemberRows(ledger.length?ledger:qcSystemDemo.courses,['planned','date'],range)
  .filter(r=>!['取消','已取消'].includes(r.status));
 const courses=sessions.filter(r=>isoDate.test(r.date)&&qcLbIn(r.date,range));
 const plans=sessions.filter(r=>isoDate.test(r.planned)&&qcLbIn(r.planned,range));
 const trainedPlans=plans.filter(r=>isoDate.test(r.date)&&qcLbIn(r.date,range));
 const onTimeCount=trainedPlans.filter(r=>r.date<=r.planned).length;
 const coverage=rows=>qcSysTrainingSummaryRate(rows,'attended','expected');
 const passRate=rows=>qcSysTrainingSummaryRate(rows,'passed','attended');
 const pending=qcSysSourceTraining.filter(r=>!r[12].trim());
 const countCourses=rows=>new Set(rows.map(r=>r.title)).size;
 const rows=qcSystemTrainingDimensions.map(name=>{
  const sessions=courses.filter(r=>r.dimension===name);
  const trained=countCourses(sessions),untrained=pending.filter(r=>r[1]===name).length;
  const onTime=sessions.every(r=>isoDate.test(r.planned))
   ?countCourses(sessions.filter(r=>r.date<=r.planned)):'—';
  return [name,[trained+untrained,trained,onTime,untrained,coverage(sessions),passRate(sessions)]];
 });
 const chart={title:'各价值维度数据',rowLabel:'价值维度',
  labels:['课程数','已培训','按时培训','未培训','参训覆盖率','考核通过率'],
  palette:[5,0,5,1,5,5],barSeries:[1,3],rows,readOnly:true};
 return {cards:[[qcSystemPlanTrainedLabel,`${plans.length} / ${trainedPlans.length}`],
   ['按时培训数',onTimeCount,'场'],
   ['按时完成率',qcLbRatio(onTimeCount,plans.length)]],
  charts:[chart],
  entries:qcSysList(pending,r=>r[1],()=>'',r=>r),
  filters:[qcLbGroup('band','价值维度',qcSystemTrainingDimensions)],
  originalCells:true,previewColumns:[2,3,4,5,8,10,11],
  headers:qcSysTrainingHeaders,title:'未培训课程',search:'搜索课程 / 价值维度 / 讲师'};
}
