const qcSysModels={
 'system-audit':(r,s)=>qcSysAudit(r,s.mode),
 'system-docs':r=>qcSysFileControl(r),'system-standards':(r,s)=>qcSysStandards(r,s.phase),
 'system-training':qcSysTraining
};
function qcSysMount(sections,parent,root){
 const refresh=[];
 for(const [key,title] of qcSysSections){
  if(key==='management')continue;
  const audit=key==='system-audit',sec=document.createElement('section');
  sec.className='section';sec.dataset.systemSection=key;sec.id='qc-'+key;sec.dataset.moduleSticky='';
  parent.append(sec);sections.set(key,sec);
  const monthly=key==='system-docs'||key==='system-standards';
  const s={date:monthly?qcSysDefaults.asOf:qcSysDefaults.date,mode:monthly?'month':'week',phase:2,filters:{},query:'',page:1};
  let model,timeControl;
  const detail=()=>qcLbDeptDetail(sec,s,model);
  function paint(){
   timeControl?.destroy();
   model=qcSysModels[key](qcLbPeriod(s.mode,s.date),s);
   const scope=s.filters.kind?s.filters.band+' · '+s.filters.kind:s.filters.assignee?'责任人 · '+s.filters.assignee:'';
   const clear=scope?'<button class="link" type="button" data-clear-audit-scope title="清除图表筛选">'+esc(scope)+' ×</button>':'';
   sec.innerHTML=qcDepartmentSpecialHTML(sec.id,title,s,model,{detailActions:clear});
   timeControl=qcLbDeptBindTime(sec,s,period,dashboardSyncDate);detail();
  }
  function period(date){s.date=date;s.filters={};s.page=1;s.query='';paint()}
  function select(filters){s.filters=filters;s.query='';s.page=1;paint()}
  sec.oninput=e=>{if(e.target.matches('[data-lb-search]')){s.query=e.target.value;s.page=1;detail()}};
  sec.onclick=e=>{
   const b=e.target.closest('[data-segment],[data-lb-chart],button');if(!b)return;
   const {lbMode,lbStage,lbChart,value,segment}=b.dataset;
   if(lbMode){s.mode=lbMode;period(s.date);return}
   if(lbStage!==undefined){
    s.phase=Number(lbStage);delete s.filters.stageStatus;s.page=1;paint();
    sec.querySelector('[data-lb-stage="'+s.phase+'"]')?.focus({preventScroll:true});return;
   }
   if(b.hasAttribute('data-clear-audit-scope')){
    const {kind,assignee,...rest}=s.filters;
    if(kind)delete rest.band;
    select(rest);return;
   }
   if(audit&&b.hasAttribute('data-audit-kind')){
    select({band:b.closest('[data-audit-band]').dataset.auditBand,kind:b.dataset.auditKind});return;
   }
   if(b.hasAttribute('data-lb-option')){
    const field=b.closest('[data-lb-group]').dataset.lbGroup;
    if(field==='band'&&s.filters.band!==b.dataset.lbOption)delete s.filters.kind;
    s.filters[field]=b.dataset.lbOption;s.page=1;paint();return;
   }
   if(lbChart){
    if(audit&&lbChart==='assignee'){select({assignee:value});return}
    const filters=lbChart==='course'?{course:value}:{band:value};
    if(lbChart==='band'&&segment)filters.status=segment;
    if(lbChart==='stage')filters.stageStatus=segment;
    select(filters);return;
   }
  };
  refresh.push(paint);
 }
 root.qcPaintSpecials=()=>refresh.forEach(p=>p());root.qcPaintSpecials();
}
