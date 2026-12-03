// 三个专项各自保留周期及查询条件。
function qcLbMount(sectionMap,director){
 const all=qcLbSource();
 const rows=all.filter(r=>qcLbPeople.includes(r.owner));
 for(const [key,title] of qcLbSections.filter(([key])=>key!=='management')){
  const section=document.createElement('section');
  section.className='section';section.dataset.labSection=key;section.id='qc-'+key;section.dataset.moduleSticky='';
  director.append(section);sectionMap.set(key,section);
  const s={mode:'month',date:'2026-11-26',filters:{},query:'',page:1,symptom:''};
  const samples=key==='lab-samples';
  const orders=key==='lab-orders';
  const resultScope={};
  if(key==='lab-faults')s.filters.status='待分析';
  let model,timeControl;
  function paint(){
   timeControl?.destroy();
   const range=qcLbPeriod(s.mode,s.date);
   model=samples?qcLbSamples(rows,range,resultScope,s.filters.band):orders?qcLbOrders(rows,all,range,s.mode):qcLbFaults(rows,all,range);
   const activeNote=s.symptom?'<button class="link" data-lb-clear-chart>'+esc(s.symptom)+' ×</button>':'';
   section.innerHTML=qcDepartmentSpecialHTML(section.id,title,s,model,{detailActions:activeNote});
   timeControl=qcLbDeptBindTime(section,s,changePeriod);detail();
  }
  const detail=()=>qcLbDeptDetail(section,s,model);
  function changePeriod(date){if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date))return;s.date=date;s.page=1;s.symptom='';paint()}
  if(samples)section.onchange=event=>{
   const select=event.target.closest('[data-lb-result-scope]');
   if(!select)return;
   const field=select.dataset.lbResultScope;
   resultScope[field]=select.value;
   model=qcLbSamples(rows,qcLbPeriod(s.mode,s.date),resultScope,s.filters.band);
   const chart=model.charts.find(entry=>entry.selector?.field===field);
   select.closest('.qc-distribution').outerHTML=qcLbDeptChart(chart,s);
   section.querySelector('[data-lb-result-scope="'+field+'"]')?.focus({preventScroll:true});
  };
  section.oninput=e=>{if(e.target.matches('[data-lb-search]')){s.query=e.target.value;s.page=1;detail()}};
  section.onclick=e=>{
   const b=e.target.closest('[data-segment],[data-lb-chart],button');if(!b)return;
   if(b.hasAttribute('data-lb-clear-chart')){s.symptom='';s.page=1;paint();return}
   if(b.dataset.lbMode){s.mode=b.dataset.lbMode;changePeriod(s.date);return}
   if(b.dataset.lbOption){s.filters[b.closest('[data-lb-group]').dataset.lbGroup]=b.dataset.lbOption;s.symptom='';s.page=1;paint();return}
   if(b.dataset.lbChart){const {lbChart:a,value,segment}=b.dataset;
    if((samples||orders)&&segment&&segment!=='未完成')return;
    s.symptom='';s.query='';s.page=1;
    if(samples||orders)s.filters={band:value};
    else if(a==='symptom'){s.filters={};s.symptom=value}
    else s.filters={band:value,status:segment||'all'};
    paint();return;
   }
  };
  paint();
 }
}
