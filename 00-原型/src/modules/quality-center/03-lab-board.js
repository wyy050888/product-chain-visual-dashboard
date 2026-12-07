// 各专项独立保留周期及查询条件。
function qcLbMount(sectionMap,director){
 const paints=[];
 const sources={
  'lab-competitors':{...qcLabTestHelp,sheet:'竞品测试台账'},
  'lab-samples':{...qcLabTestHelp,sheet:'自研品和自选品测试台账'},
  'lab-orders':{...qcLabDailyLedger,sheet:'实验室拍单测试记录'},
  'lab-faults':{...qcLabDailyLedger,sheet:'实验室故障样品拆机分析台账'}
 };
 for(const [key,title] of qcLbSections.filter(([key])=>key!=='management')){
  const section=document.createElement('section');
  section.className='section';section.dataset.labSection=key;section.id='qc-'+key;section.dataset.moduleSticky='';
  director.append(section);sectionMap.set(key,section);
  const s={mode:'month',date:'2026-11-26',filters:key==='lab-faults'?{status:qcLbFaultStatuses[0]}:{},query:'',page:1};
  const samples=key==='lab-samples';
  const competitors=key==='lab-competitors';
  const orders=key==='lab-orders';
  const sampleScopes={dimension:'category',progress:{},result:{}};
  const specialScope={dimension:orders?'platform':'category',improvementDimension:'category',
   phenomenon:{dimension:'category',category:'all',brand:'all'},repeat:'all'};
  let model;
  function buildModel(){
   const range=qcLbPeriod(s.mode,s.date);
   const rows=qcLbSource(range).filter(r=>qcLbPeople.includes(r.owner));
   if(samples)return qcLbSamples(rows,range,sampleScopes,s.filters.band);
   if(competitors)return qcLbCompetitors(rows,range);
   if(orders){
    const ledger=qcLbSource().filter(row=>qcLbPeople.includes(row.owner));
    return qcLbOrders(rows,range,s.mode,specialScope,ledger);
   }
   return qcLbFaults(rows,range,specialScope);
  }
  function paint(){
   model=buildModel();
   section.innerHTML=qcDepartmentSpecialHTML(section.id,title,s,model,{source:sources[key]});
   qcLbDeptBindTime(section,s,date=>{
    changePeriod(date);section.querySelector('[data-lb-period-trigger],[data-period-month-value]')?.focus({preventScroll:true});
   });
   qcLbDeptBindSource(section,()=>{
    qcLbRealCache=undefined;
    paint();
   });
   detail();
  }
  const detail=()=>qcLbDeptDetail(section,s,model);
  function changePeriod(date){
   if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
   s.date=date;s.page=1;paint();
  }
  section.oninput=e=>{
   if(!e.target.matches('[data-lb-search]'))return;
   s.query=e.target.value;s.page=1;detail();
  };
  section.onclick=e=>{
   const b=e.target.closest('[data-segment],[data-lb-chart],button');if(!b)return;
   if(b.dataset.lbMode){s.mode=b.dataset.lbMode;changePeriod(s.date);return}
   if(samples&&(b.dataset.lbSampleDimension||b.dataset.lbSampleOption)){
    const host=b.closest('[data-lb-sample-chart]'),key=host.dataset.lbSampleChart;
    const {lbSampleDimension,lbSampleOption}=b.dataset;
    if(lbSampleDimension){
     if(sampleScopes.dimension===lbSampleDimension)return;
     sampleScopes.dimension=lbSampleDimension;
     s.page=1;
     paint();
    }else{
     sampleScopes[key][sampleScopes.dimension]=lbSampleOption;
     model=buildModel();
     host.outerHTML=qcLbDeptChart(model.charts.find(chart=>chart.sampleChart===key),s);
     if(key==='progress'){s.page=1;detail()}
    }
    const attribute=lbSampleDimension?'data-lb-sample-dimension':'data-lb-sample-option';
    section.querySelector('[data-lb-sample-chart="'+key+'"] ['+attribute+'="'+CSS.escape(lbSampleDimension||lbSampleOption)+'"]')?.focus({preventScroll:true});
    return;
   }
   if(b.dataset.lbSpecialDimension){
    const dimension=b.dataset.lbSpecialDimension;
    if(specialScope.dimension===dimension)return;
    const selector='[data-lb-special-dimension="'+dimension+'"]';
    const index=[...section.querySelectorAll(selector)].indexOf(b);
    specialScope.dimension=dimension;
    paint();
    section.querySelectorAll(selector)[index]?.focus({preventScroll:true});
    return;
   }
   if(b.dataset.lbFaultImprovementDimension){
    const dimension=b.dataset.lbFaultImprovementDimension;
    if(specialScope.improvementDimension===dimension)return;
    specialScope.improvementDimension=dimension;
    paint();
    section.querySelector('[data-lb-fault-improvement-dimension="'+dimension+'"]')?.focus({preventScroll:true});
    return;
   }
   const {lbDefectPhenDimension,lbDefectPhenOption,lbDefectRepeatCategory}=b.dataset;
   if(lbDefectPhenDimension||lbDefectPhenOption||lbDefectRepeatCategory){
    if(lbDefectPhenDimension)specialScope.phenomenon.dimension=lbDefectPhenDimension;
    else if(lbDefectPhenOption)specialScope.phenomenon[specialScope.phenomenon.dimension]=lbDefectPhenOption;
    else specialScope.repeat=lbDefectRepeatCategory;
    const attribute=lbDefectPhenDimension?'data-lb-defect-phen-dimension':lbDefectPhenOption?'data-lb-defect-phen-option':'data-lb-defect-repeat-category';
    const value=lbDefectPhenDimension||lbDefectPhenOption||lbDefectRepeatCategory;
    paint();
    section.querySelector('['+attribute+'="'+CSS.escape(value)+'"]')?.focus({preventScroll:true});
    return;
   }
   if(b.dataset.lbOption){
    const group=b.closest('[data-lb-group]').dataset.lbGroup,value=b.dataset.lbOption;
    s.filters[group]=value;s.page=1;paint();
    section.querySelector('[data-lb-group="'+group+'"] [data-lb-option="'+CSS.escape(value)+'"]')?.focus({preventScroll:true});
    return;
   }
   const {lbChart,value,segment}=b.dataset;
   if(lbChart==='band'||(orders&&['platform','category'].includes(lbChart))){
    if(segment&&segment!==qcLbTestStates[2])return;
    s.query='';s.page=1;
    if(orders)s.filters[lbChart]=value;
    else s.filters={band:value};
    paint();return;
   }
  };
  paint();
  paints.push(paint);
 }
 return ()=>paints.forEach(paint=>paint());
}
