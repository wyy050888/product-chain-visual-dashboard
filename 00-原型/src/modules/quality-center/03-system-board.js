const qcSysModels={
 'system-audit':(r,s)=>qcSysAudit(r,s.mode,s.auditCategory,s.auditDimension),
 'system-docs':(r,s)=>qcSysFileControl(r,undefined,s.phase),'system-standards':qcSysStandards,
 'system-training':qcSysTraining
};
function qcSysMount(sections,parent,root,setPeriod){
 const refresh=[];
 const sources={
  'system-docs':{...qcSystemDocumentSource,sheet:'文件清单'},
  'system-audit':{...qcSystemAuditSource,items:[
   ['执行情况抽查覆盖率','已覆盖类目数 ÷ 5 × 100%\n按稽核时间筛选，排除取消项，类目去重']
  ]},
  'system-standards':{...qcSystemDocumentSource,sheet:'企业标准'},
  'system-training':{...qcSystemDocumentSource,sheet:'部门培训',items:[
   ['培训总次数','按实际培训时间筛选，同名课程分别计数'],
   ['参训覆盖率','实际参训人数合计 ÷ 应参训人数合计 × 100%'],
   ['考核通过率','考试通过人数合计 ÷ 实际参训人数合计 × 100%']
  ]}
 };
 for(const [key,title] of qcSysSections){
  if(!Object.hasOwn(qcSysModels,key))continue;
  const sec=document.createElement('section');
  sec.className='section';sec.dataset.systemSection=key;sec.id='qc-'+key;sec.dataset.moduleSticky='';
  parent.append(sec);sections.set(key,sec);
  const s={phase:2,auditCategory:'all',auditDimension:'chain',standardCategory:'all',filters:{},query:'',page:1,
   get date(){return qcPeopleState.date},get mode(){return qcPeopleState.mode}};
  let model;
  const detail=()=>qcLbDeptDetail(sec,s,model);
  function loadModel(){
   const data=qcSysModels[key](qcLbPeriod(s.mode,s.date),s);
   // 体系图表统计总体情况，原表清单只展示待处理记录。
   return {...data,charts:data.charts.map(chart=>({...chart,readOnly:true}))};
  }
  function paint(periodChanged){
   if(periodChanged){s.filters={};s.page=1;s.query=''}
   model=loadModel();
   sec.innerHTML=qcDepartmentSpecialHTML(sec.id,title,s,model,{maxDate:dashboardSyncDate(),source:sources[key]});
   qcLbDeptBindTime(sec,s,date=>{
    setPeriod(s.mode,date);sec.querySelector('[data-lb-period-trigger],[data-period-month-value]')?.focus({preventScroll:true});
   },dashboardSyncDate,dashboardYears()[0]+'-01-01');
   qcLbDeptBindSource(sec,paint);
   detail();
  }
  function refreshChart(control,attribute){
   model=loadModel();
   const chart=model.charts.find(chart=>chart.tabs?.attribute===attribute);
   control.closest('.qc-distribution').outerHTML=(chart.render||qcLbDeptChart)(chart,s);
   sec.querySelector('['+attribute+'][aria-pressed="true"]')?.focus({preventScroll:true});
  }
  sec.oninput=e=>{if(e.target.matches('[data-lb-search]')){s.query=e.target.value;s.page=1;detail()}};
  sec.onclick=e=>{
   const b=e.target.closest('[data-lb-mode],[data-lb-option],[data-lb-audit-category],[data-lb-audit-dimension],[data-lb-standard-category],[data-lb-file-phase]');if(!b)return;
   const {lbMode,lbOption,lbAuditCategory,lbAuditDimension,lbStandardCategory,lbFilePhase}=b.dataset;
   if(lbMode){
    setPeriod(lbMode);sec.querySelector('[data-lb-mode="'+lbMode+'"]').focus({preventScroll:true});return;
   }
   if(lbAuditCategory!==undefined){
    s.auditCategory=lbAuditCategory;
    return refreshChart(b,'data-lb-audit-category');
   }
   if(lbAuditDimension!==undefined){
    s.auditDimension=lbAuditDimension;
    return refreshChart(b,'data-lb-audit-dimension');
   }
   if(lbStandardCategory!==undefined){
    s.standardCategory=lbStandardCategory;
    return refreshChart(b,'data-lb-standard-category');
   }
   if(lbFilePhase!==undefined){
    s.phase=Number(lbFilePhase);
    return refreshChart(b,'data-lb-file-phase');
   }
   const field=b.closest('[data-lb-group]').dataset.lbGroup;
   s.filters[field]=lbOption;s.page=1;detail();
  };
  refresh.push(paint);
 }
 root.qcPaintSpecials=periodChanged=>refresh.forEach(p=>p(periodChanged));root.qcPaintSpecials();
}

function qcSysBoardAccess(grants){
 const scopes=Object.fromEntries(qcSysRiskPermissions.filter(id=>Object.hasOwn(grants.scopes,id)).map(id=>[id,grants.scopes[id]]));
 return {...grants,modules:['rating','people-metrics',...qcSysRiskPermissions],scopes,peopleRole:'system',systemBoard:true};
}
function qcOnSystemBoard(){return qcIsActive()&&qcAccess.systemBoard===true}

function qcSysShopViolationRows(platform){
 const {start,end}=riskRange();
 return sbAllShops().filter(shop=>pfIncludes(platform,shop.channel))
  .map(shop=>({shop,violations:rpShopPeriodEvents(shop,start,end,true).length}))
  .filter(row=>row.violations>0).sort((a,b)=>b.violations-a.violations).map(row=>row.shop);
}
