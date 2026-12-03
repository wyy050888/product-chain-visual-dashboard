const qcSysControlStates=['按时受控','延期受控','未受控'];
// 《文件清单》按预计完成时间归期，按受控日期判断在统计时点的状态。
function qcSysFileControl(range,source=qcSysFileRows){
 const at=range[1]<qcSysDefaults.asOf?range[1]:qcSysDefaults.asOf;
 const states=qcSysControlStates,valid=source.filter(r=>!['取消','已取消'].includes(r[10]));
 const due=valid.filter(r=>qcLbIn(r[17],range)),archive=valid.filter(r=>qcLbIn(r[19],range)&&r[19]<=at);
 const status=r=>!r[19]||r[19]>at?states[2]:r[19]<=r[17]?states[0]:states[1];
 const category=r=>r[2]||'未填写';
 const levels=qcSysUnique([...qcSystemDocumentLevels,...due.map(category),...archive.map(category)]);
 const rows=qcSysList(due,category,status,r=>r);
 const entries=rows.filter(x=>x.status===states[2]).map(x=>({...x,controlState:x.r[13]||'未填写'}));
 const filters=[qcLbGroup('controlState','受控状态',qcSysUnique(entries.map(x=>x.controlState))),qcLbGroup('band','受控分类',levels)];
 const cards=[];
 for(const [label,types] of [['流程',['流程']],['SOP / 表单',['SOP','表单']]]){
  const rs=due.filter(r=>types.includes(r[2])),onTime=rs.filter(r=>status(r)===states[0]).length;
  cards.push([label+'实际/计划数',rs.filter(r=>status(r)!==states[2]).length+' / '+rs.length],[label+'按时受控数',onTime,'份'],[label+'按时完成率',qcLbRatio(onTime,rs.length)]);
 }
 cards.push(['受控分类归档数量',archive.length,'份']);
 const archiveCounts=new Map();
 for(const file of archive){
  const level=category(file);
  archiveCounts.set(level,(archiveCounts.get(level)||0)+1);
 }
 const fulfillment=qcSysBreakdown('文件修订履约',rows,levels,states);
 const charts=[
  {...fulfillment,rows:[['合计',states.map(value=>rows.filter(row=>row.status===value).length)],...fulfillment.rows],fulfillment:true,render:qcSysFileChart},
  {title:'受控归档',rows:[['合计',[archive.length]],...levels.map(level=>[level,[archiveCounts.get(level)||0]])],render:qcSysFileChart}
 ];
 return {cards,cardTones:[0,0,0,1,1,1,2],charts,originalCells:true,previewColumns:[1,3,4,5,6,7,8,9,10],
  formatCell:(value,column)=>column>=11&&column<=16&&value?gdTag(value,({'已完成':'green','进行中':'orange','未启动':'muted'})[value]||'muted'):undefined,
  entries,filters,title:'未受控文件清单',headers:qcSysFileHeaders,search:'搜索文件名称 / 负责人 / 原表内容'};
}
function qcSysFileChart({title,rows,unit='份',fulfillment,linkPending,colors=['pp-green','pp-yellow','pp-red'],breakdown},state){
 const scale=Math.max(1,...rows.map(([,counts])=>counts.reduce((sum,count)=>sum+count,0)));
 const chartRows=rows.map(([name,counts],index)=>{
  const total=counts.reduce((sum,count)=>sum+count,0);
  const segments=counts.map((count,i)=>count?'<i class="'+colors[i]+'" style="width:'+100*count/scale+'%"></i>':'').join('');
  const count=fulfillment?'计划 <strong>'+total+'</strong>':'<strong>'+total+'</strong> '+unit;
  const summary=fulfillment?'计划 '+total:total+' '+unit;
  const parts=ppDistributionRowParts(name,segments,count,summary,false);
  const split=fulfillment?qcSysFulfillmentSplit(counts,name,index,linkPending,state):breakdown?.(name,counts,index,state);
  return '<div class="pp-link'+(index===0?' qc-file-total':'')+'">'+parts.join('')+
   (split?'<div class="qc-file-split">'+split+'</div>':'')+'</div>';
 }).join('');
 return '<article class="qc-cost-chart pp-distribution qc-file-chart"><div class="pp-card-head"><h3>'+esc(title)+'</h3></div>'+
  '<div class="pp-bars">'+chartRows+'</div></article>';
}
function qcSysFulfillmentSplit([onTime,late,pending],name,index,openPending,state){
 const label='未受控 '+pending;
 const pendingText=openPending&&index&&pending?
  qcSysChartCountLink(label,name,'band','未受控',state.filters.band===name&&state.filters.status==='未受控'):
  '<span class="red">'+label+'</span>';
 return '<span>已受控 <b>'+(onTime+late)+'</b>（<span class="green">按时 '+onTime+'</span> / <span class="orange">延期 '+late+'</span>）</span>'+pendingText;
}
function qcSysChartCountLink(label,band,action,status,pressed){
 return '<button type="button" class="link" data-lb-chart="'+action+'" data-value="'+esc(band)+'" data-segment="'+esc(status)+'" aria-label="'+esc(band+' '+label)+'" aria-pressed="'+pressed+'">'+esc(label)+'</button>';
}
const qcSysPhaseTone=value=>({'进行中':'orange','已完成':'green',[qcSysControlStates[0]]:'green',[qcSysControlStates[1]]:'orange',[qcSysControlStates[2]]:'red'})[value]||'muted';
function qcSysStandards(range,selected=2,source=qcSysSourceDocs){
 const due=source.filter(r=>qcLbIn(r[12],range));
 const at=range[1]<qcSysDefaults.asOf?range[1]:qcSysDefaults.asOf;
 const states=qcSysControlStates,cancelled='已取消',phases=qcSysStandardHeaders.slice(6,12);
 const phaseStates=[...qcSysStandardStageStates,cancelled];
 const band=r=>r[2].trim().replace(/链$/,'')||'未填产品链';
 const entries=due.map(r=>{
  const isCancelled=r[5].trim()==='取消',controlled=r[14];
  const status=isCancelled?cancelled:!controlled||controlled>at?states[2]:controlled<=r[12]?states[0]:states[1];
  const stageStatus=isCancelled?cancelled:r[6+selected]?.trim();
  return {...qcLbRow(r,band(r),status,r),stageStatus};
 });
 const active=entries.filter(r=>r.status!==cancelled);
 const pending=active.filter(r=>r.status===states[2]);
 const bands=qcSysUnique(entries.map(row=>row.band));
 const displayBands=qcSysUnique([...qcSystemAuditCategories.filter(name=>bands.includes(name)),...bands]);
 const phaseCounts=(records,band)=>phaseStates.map(status=>records.filter(row=>(!band||row.band===band)&&row.stageStatus===status).length);
 const pendingByBand=new Map(displayBands.map(name=>[name,phaseCounts(pending,name)]));
 const colors=phaseStates.map(status=>({'未启动':'qc-weekly-color-0','进行中':'pp-yellow','已完成':'pp-green'})[status]||'qc-file-cancelled');
 const chart=qcSysBreakdown('企标履约',active,displayBands,states);
 const fulfillment={...chart,rows:[['合计',states.map(value=>active.filter(row=>row.status===value).length)],...chart.rows],
  fulfillment:true,linkPending:true,render:qcSysFileChart};
 const stage={title:phases[selected]+'状态',rows:[['合计',phaseCounts(entries)],...displayBands.map(name=>[name,phaseCounts(entries,name)])],
  unit:'项',colors,render:qcSysFileChart,breakdown:(name,counts,index,state)=>phaseStates.map((status,i)=>{
   const label=status+' '+counts[i],dot='<i class="dot '+colors[i]+'" aria-hidden="true"></i>';
   const canOpen=index&&counts[i]&&pendingByBand.get(name)[i]===counts[i];
   const pressed=state.filters.band===name&&state.filters.stageStatus===status;
   return '<span>'+dot+(canOpen?qcSysChartCountLink(label,name,'stage',status,pressed):esc(label))+'</span>';
  }).join('')};
 const chartControls='<div class="rp-group-navigation qc-standard-stages" role="group" aria-label="企标环节">'+
  phases.map((label,index)=>'<button type="button" data-lb-stage="'+index+'" aria-pressed="'+(index===selected)+'" class="'+(index===selected?'is-current':'')+'">'+esc(label)+'</button>').join('')+'</div>';
 return {cards:[['计划数',active.length,'项'],['按时完成率',qcLbRatio(active.filter(r=>r.status===states[0]).length,active.length)]],
  chartControls,charts:[fulfillment,stage],entries:pending,originalCells:true,previewColumns:[3],
  filters:[qcLbGroup('band','产品链',qcSysUnique([...qcSystemAuditCategories,...displayBands])),qcLbGroup('stageStatus',phases[selected]+'状态',qcSysStandardStageStates)],
  title:'未受控企业标准',headers:qcSysStandardHeaders,
  formatCell:(value,column)=>value&&column>=6&&column<12?gdTag(value,qcSysPhaseTone(value)):undefined,
  search:'搜索企标名称 / 负责人 / 原表内容'};
}
function qcSysTrainingSummaryRate(sessions,numerator,denominator){
 const known=sessions.filter(row=>Number.isFinite(row[numerator])&&Number.isFinite(row[denominator]));
 const total=qcSysSum(known,denominator);
 return total?qcLbRatio(qcSysSum(known,numerator),total):'—';
}
function qcSysTrainingSummary({title,rows}){
 const headers=['价值维度','课程数','参训覆盖率','考核通过率'];
 return '<article class="qc-cost-chart pp-distribution"><div class="pp-card-head"><h3>'+esc(title)+'</h3></div>'+
  '<div class="pc-data-scroll" tabindex="0" role="region" aria-label="'+esc(title)+'">'+
  table(headers,rows.map(row=>row.map(value=>esc(String(value)))),'pc-data-table')+'</div></article>';
}
function qcSysTraining(range){
 const asNumber=value=>value.trim()===''?NaN:Number(value);
 const delivered=qcSysSourceTraining.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r[12])).map(r=>({
  title:r[2],dimension:r[1],date:r[12],expected:asNumber(r[13]),attended:asNumber(r[14]),passed:asNumber(r[15])
 }));
 const courses=(delivered.length?delivered:qcSystemDemo.courses).filter(r=>qcLbIn(r.date,range));
 const coverage=rows=>qcSysTrainingSummaryRate(rows,'attended','expected');
 const passRate=rows=>qcSysTrainingSummaryRate(rows,'passed','attended');
 const dimensions=qcSystemTrainingDimensions.map(name=>[name,courses.filter(r=>r.dimension===name)]);
 const summary=dimensions.map(([name,sessions])=>[name,new Set(sessions.map(r=>r.title)).size,coverage(sessions),passRate(sessions)]);
 const pending=qcSysSourceTraining.filter(r=>!r[12].trim());
 return {cards:[['总次数',courses.length,'次'],...dimensions.map(([name,sessions])=>[name,sessions.length,'次']),
   ['参训覆盖率',coverage(courses)],['培训考核通过率',passRate(courses)]],
  charts:[{title:'各价值维度培训次数',labels:['课程场次'],rows:dimensions.map(([name,sessions])=>[name,[sessions.length]]),readOnly:true},
   {title:'三个价值维度的培训',rows:summary,render:qcSysTrainingSummary}],
  entries:qcSysList(pending,r=>r[1],()=>'',r=>r),filters:[],originalCells:true,previewColumns:[2,3,4,5,8,10,11],
  headers:qcSysTrainingHeaders,title:'未培训课程',search:'搜索课程 / 价值维度 / 讲师'};
}
