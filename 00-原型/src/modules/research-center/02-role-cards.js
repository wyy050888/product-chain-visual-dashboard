// 台账岗位每项只展示一次数量，汇总与个人共用相同的合计口径。
function rdDeliveryTable(block,values,{summary=false}={}){
 const first=block.groups[0];
 const hasTarget=summary&&block.groups.some(g=>g.target!=null);
 const headers=[first.itemHeading,'总任务数',hasTarget?'已完成 / 目标':'已完成','未完成'];
 const row=(title,quantity,done,total,target,op)=>{
  const goal=target==null?'':`<span class="rd-delivery-target"> / ${goalPrefix(op)}${fmt(target)}</span>`;
  const tone=goalMissed(done,target,op)?' class="target-missed"':'';
  return `<tr><th scope="row">${title}</th><td>${quantity}</td><td${tone}>${fmt(done)}${goal}</td><td>${fmt(total-done)}</td></tr>`;
 };
 let total=0,done=0;
 const rows=values.map(({count,completed},i)=>{
  const {label,columns}=block.groups[i];
  total+=count;
  done+=completed;
  const unit=first.sectionNote?'':`<small>（${rdFileUnit(label)}）</small>`;
  return row(esc(columns[0])+unit,rdMetricLink('files',label,label,fmt(count)),completed,count,hasTarget?block.groups[i].target:null,block.groups[i].targetOp);
 });
 return `<table class="rd-delivery-table" aria-label="${esc(block.label)}">
  <thead><tr>${headers.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead>
  <tbody>${rows.join('')}</tbody><tfoot>${row('合计',fmt(total),done,total)}</tfoot></table>`;
}

function rdProjectTag(type){
 return `<span class="rd-project-type" data-type="${esc(type)}">${esc(type)}</span>`;
}

// 任务按计划结束日归期，合计直接用任务数计算，不平均各环节百分比。
function rdDesignTasks(block,values){
 const totals={total:0,completed:0,onTime:0};
 const row=(title,{total,completed,onTime},showBar=true)=>{
  const percent=qcMetricPercent(qcMetricRatio(onTime,total));
  const bar=showBar&&total?`<i aria-hidden="true" style="--rate:${percent}"></i>`:'';
  return `<tr><th scope="row">${title}</th><td>${fmt(total)}</td><td>${fmt(completed)}</td><td>${fmt(onTime)}</td>
   <td><span class="qc-stage-rate">${bar}${percent}</span></td></tr>`;
 };
 const rows=block.groups.map(({label,type},index)=>{
  const [progress,rate]=values.slice(index*2,index*2+2);
  const stats={...progress,onTime:rate.numerator};
  for(const key of Object.keys(totals))totals[key]+=stats[key];
  return row(esc(label)+rdProjectTag(type),stats);
 });
 return `<div class="qc-stage-scroll" role="region" aria-label="交付管理"${rows.length>5?' tabindex="0"':''}><table class="qc-stage-table">
  <thead><tr>${['任务环节','总任务','已完成','按时完成','按时完成率'].map(title=>`<th scope="col">${title}</th>`).join('')}</tr></thead>
  <tbody>${rows.join('')}</tbody><tfoot>${row('合计',totals,false)}</tfoot></table></div>`;
}

function rdDesignFiles(block,values){
 const totals=new Map([['自研',0],['创新研发',0]]);
 const qty=n=>`<span class="rd-qty">${fmt(n)}</span>`;
 // 自研按各岗位的长文件组分栏，创新研发按原目录顺序接在末栏。
 const columns=[[],[],[]];
 const selfColumns={
  'ID 3D设计及评审':1,[rdIdFreezeStage]:2,
  '功能手板打样及评审测试':1,'投模评审':1,'投模决策':1,'T0试模评审':2,'T1试产评审':2
 };
 values.forEach(({byFile,count},i)=>{
  const {type,label:stage}=block.groups[i];
  const column=type==='创新研发'?2:selfColumns[stage]??0;
  totals.set(type,totals.get(type)+count);
  const files=[...byFile].map(([name,n])=>`<div class="rd-file-row"><span>${esc(name)}</span>${qty(n)}</div>`).join('');
  columns[column].push(`<section class="rd-file-stage" data-type="${esc(type)}">
   <h5><span>${esc(stage)}</span>${rdProjectTag(type)}<span class="rd-qty">${fmt(count)}<small>份</small></span></h5>${files}</section>`);
 });
 const sum=[...totals.values()].reduce((a,b)=>a+b,0);
 return `<div class="rd-delivery-totals">${[...totals].map(([type,n])=>`<span>${esc(type)}${qty(n)}</span>`).join('')}
  <span>合计${qty(sum)}份</span></div><div class="rd-file-columns">${columns.map(items=>`<div>${items.join('')}</div>`).join('')}</div>`;
}

function rdGapBadge(actual,target,unit='',format=fmt,op='gte'){
 if(!Number.isFinite(actual)||!Number.isFinite(target))return '';
 const gap=actual-target;
 const tone=goalMissed(actual,target,op)?'':gap!==0?' rd-surplus':' rd-on-target';
 return `<em class="pc-launch-gap${tone}">差额 ${gap>0?'+':''}${format(gap)}${unit}</em>`;
}

function rdIdPerformanceIntro(data,range,mode){
 const {people,total}=rdIdFreezeCounts(data,range);
 const {values,ops}=performanceGoals('id',mode,range[0]);
 const cost=rdIdCostPerformance(mode,range[0]);
 const amount=cents=>ccMoney(cents).replace(/\.?0{1,2}$/,'');
 const metric=(key,label,actual,target,unit,format)=>{
  const tone=goalMissed(actual,target,ops[key])?' class="target-missed"':'';
  const goal=target==null?'':`<span class="rd-${key}-target">目标 ${goalPrefix(ops[key])}${format(target)}${unit}</span>`;
  const value=Number.isFinite(actual)?`<strong${tone}>${format(actual)}</strong>${unit}`:'—';
  const path=key==='freeze'?'M14 3H5v18h14V8zM14 3v6h5M8 14l3 3 5-5':'M19 8V3L4 7a2 2 0 0 0-1 2v9a2 2 0 0 0 2 2h16V8H5M21 12h-5a2 2 0 0 0 0 4h5M16 14h.2';
  return `<div class="rd-${key}-count"><h4><svg class="pc-metric-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>${label}</h4>
   <span>${value}</span>${goal}${rdGapBadge(actual,target,unit,format,ops[key])}</div>`;
 };
 const intro=name=>{
  const actual=name?people.get(name):total;
  const target=values.freeze!=null?values.freeze*(name?1:people.size):null;
  const freeze=metric('freeze','ID冻结数量',actual,target,' 个',fmt);
  const saving=cost?metric('saving',name?'岗位降本达成':'降本达成',cost.actual,cost.target,' 万元',amount):'';
  return `<section class="rd-id-performance" aria-label="ID绩效指标">${freeze}${saving}</section>`;
 };
 return {overviewIntro:intro(),personIntro:intro};
}

function rdMetricBoard(role,range,chain,mode){
 const data=rdPeriodRows(role,range,chain);
 const allowed=data.map(({person})=>[[person.chains.join('、')],[{...person,cardTitle:person.role}]]);
 const byName=new Map(data.map(row=>[row.person.name,row]));
 const combined=data.length?rdCombine(data):null;
 const targets=role==='electronics'?rdElectronicsTargets(mode,range[0]):null;
 const order=rdMetricBlocks(role,targets);
 if(rdTaskStages[role]){
  const tasks=Object.entries(rdTaskStages[role]).flatMap(([type,stages])=>
   stages.map(label=>({label,type,columns:qcMetricProgressColumns,stageTable:rdDesignTasks,
    sectionHelp:rdTaskHelp(role),read:row=>rdTaskProgress(row.tasks,label,type)})));
  order.unshift(['交付管理',tasks]);
 }
 const blocks=order.map(([label,items])=>{
  const values=row=>items.flatMap(g=>g.read(row));
  const rows=qcMetricRows(allowed,p=>values(byName.get(p.name)),new Map());
  return {label,section:label,groups:items,rows,summary:combined?values(combined):null};
 });
 const board={cardsOnly:true,allowed,blocks};
 if(role==='id'&&combined)Object.assign(board,rdIdPerformanceIntro(data,range,mode));
 if(role==='electronics'&&combined)Object.assign(board,rdElectronicsIntro(data,range,chain,mode,targets));
 if(role==='structure'&&combined){
  const goals=performanceGoals('structure',mode,range[0]);
  const performance=rdStructurePerformance(data,range,chain,mode);
  board.overviewIntro=rdStructureStrip(performance.total,mode,goals);
  board.personIntro=name=>rdStructureStrip(performance.people.get(name),mode,goals);
 }
 return board;
}
