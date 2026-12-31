function kpmProductCountValue(count,target,op='gte'){
 return `<span class="kpm-product-count${op&&goalMissed(count,target,op)?' target-missed':''}">${fmt(count)}<small class="kpm-product-count-unit">个</small></span>`;
}

function kpmCompanyGoalsAvailable(){
 return kpmBusinessScope==='all'&&pcChain()===null&&qcScope('key-products')===null&&Object.keys(kpmFilters).every(key=>!pfSelected(kpmFilters[key]).length);
}
function kpmGradeGap(count,target){
 if(!Number.isFinite(target))return '—';
 const gap=count-target;
 return `<span class="kpm-grade-gap${gap<0?' red':gap>0?' green':''}">${gap>0?'+':''}${kpmProductCountValue(gap)}</span>`;
}
function kpmGradeSummaryTables(rows){
 const period=periodFor('matrix');
 const goals=kpmCompanyGoalsAvailable()&&['month','quarter','year'].includes(period.mode)?ptGradeGoals(period,'',true):{};
 const compare=Object.values(goals).some(Number.isFinite);

 const structure=kpmManagementStructure(rows),groups=structure.filter(group=>group.level!=='unrated');
 // 两图共用占比刻度，条尾预留金额宽度。
 const peak=Math.max(1,...groups.flatMap(group=>[group.share,group.operating.share]));
 const row=(level,facts,operating)=>{
  const kind=operating?'operating':'grade',selected=kpmGradeSelected(level,operating);
  const label=operating?esc(kpmGrades[level]):level+'级';
  const share=Math.max(0,facts.share??0);
  const amount=facts.gsv===null?'—':fmt(facts.gsv/1000000,1)+'万';
  const rateClass=facts.margin===null?' missing':facts.margin<0?' negative':'';
  return `<tr class="kpm-summary-${kind}" data-kpm-summary-level="${level}"${selected?' data-selected':''}>
   <th scope="row"><button type="button" data-kpm-summary-select="${kind}" value="${level}" aria-pressed="${selected}"><span class="kpm-grade ${level}">${label}</span></button></th>
   <td><div class="kpm-gsv-track"><i aria-hidden="true" style="--share:${share}%;--ratio:${share/peak}"></i><b>${amount}</b></div></td>
   <td>${upPercent(facts.share)}</td>
   <td>${kpmProductCountValue(facts.count,operating?null:goals[level])}</td>
   ${!operating&&compare?`<td class="kpm-grade-goal">${Number.isFinite(goals[level])?kpmProductCountValue(goals[level]):'—'}</td><td>${kpmGradeGap(facts.count,goals[level])}</td>`:''}
   <td>${formatSalesQuantity(facts.netSales).replace(/w$/,'万')}</td>
   <td><span class="kpm-distribution-rate${rateClass}">${upPercent(facts.margin)}</span></td></tr>`;
 };
 const sa=groups.filter(g=>['S','A'].includes(g.level)).reduce((sum,g)=>sum+g.count,0);
 const saGoal=ltAggregate([goals.S,goals.A]).value;
 const saLine=`<small class="pt-sa-line"><span class="kpm-sa-actual">S+A ${kpmProductCountValue(sa,saGoal)}</span>${saGoal===null?'':`
  <span>目标 ${kpmProductCountValue(saGoal)}</span><span>差额 ${kpmGradeGap(sa,saGoal)}</span>`}</small>`;
 const gradeHelp='<span class="metric-help" data-kpm-grade-help role="button" tabindex="0" aria-label="查看产品等级与经营标签规则"></span>';
 const table=(heading,operating)=>`<section class="kpm-distribution"><h3>产品${heading}分布${operating?'':gradeHelp+saLine}</h3>
  <table aria-label="${heading}" data-up-basic${!operating&&compare?' class="kpm-grade-compare"':''}>
   <thead><tr><th scope="col">${heading}</th><th scope="col" data-up-basic>GSV</th><th scope="col">GSV占比</th><th scope="col">SPU 数</th>
   ${!operating&&compare?'<th scope="col" data-metric-help-disabled>目标</th><th scope="col">差额</th>':''}
   <th scope="col" data-up-basic>${netSalesLabel('销量','netSales')}</th><th scope="col" data-up-basic>利润率</th></tr></thead>
   <tbody>${groups.map(group=>row(group.level,operating?group.operating:group,operating)).join('')}</tbody>
  </table></section>`;
 const unrated=structure.find(group=>group.level==='unrated');
 const note=unrated?.count?`<p class="kpm-summary-unrated">未分级 ${fmt(unrated.count)} 个</p>`:'';
 return table('等级',false)+table('经营标签',true)+note;
}

// 六卡共用基础范围，计数忽略自身等级和异动筛选。
function kpmManagementStructureView(rows){
 const changes=['up','down'].map(key=>{
  const count=rows.filter(p=>p.assessment.change===key).length,active=kpmChangeSelected(key);
  return '<button type="button" class="kpm-structure-item kpm-change-card '+key+(active?' active':'')+'" data-kpm-summary-change="'+key+'" aria-pressed="'+active+'"><span class="kpm-structure-title"><i aria-hidden="true"></i>'+kpmChanges[key]+'</span><span class="kpm-structure-quantity"><strong class="kpm-structure-count">'+count+'</strong><span class="kpm-structure-unit">个</span></span></button>';
 }).join('');
 const metric=(s,operating=false)=>{
  const facts=operating?s.operating:s;
  const direction=facts.count===facts.before?'flat':facts.count>facts.before?'up':'down',active=kpmGradeSelected(s.level,operating);
  const label=operating?kpmGrades[s.level]:'<span class="kpm-structure-level">'+s.level+'级</span>';
  return '<button type="button" class="kpm-structure-metric '+(operating?'kpm-operating-metric':'kpm-scale-metric')+(active?' active':'')+'" data-kpm-'+(operating?'operating':'grade')+'="'+s.level+'" aria-pressed="'+active+'"><span class="'+(operating?'kpm-operating-title':'kpm-structure-title')+'">'+label+'</span><span class="kpm-metric-quantity"><strong class="'+(operating?'kpm-operating-count':'kpm-structure-count')+'">'+facts.count+'</strong><span class="kpm-structure-unit">个</span></span><span class="kpm-metric-comparison"><span>较上期</span><b class="kpm-structure-delta" data-direction="'+direction+'" aria-label="较上期变化">'+(direction==='flat'?'持平':(direction==='up'?'↑':'↓')+Math.abs(facts.count-facts.before))+'</b></span></button>';
 };
 return changes+kpmManagementStructure(rows).filter(s=>s.level!=='unrated').map(s=>'<div class="kpm-structure-item kpm-dual-card" data-kpm-card-grade="'+s.level+'">'+metric(s)+metric(s,true)+'</div>').join('');
}
function kpmManagementView(){
 return `<section class="kpm-management" data-management-view="matrix" aria-label="产品经营矩阵">
 <div class="kpm-management-body">
 <section class="kpm-management-section" data-kpm-management-section="structure" aria-labelledby="kpm-structure-heading">
 <header class="kpm-structure-heading"><h3 id="kpm-structure-heading">产品分级经营</h3>
  <button type="button" class="link" data-kpm-guide-open aria-haspopup="dialog" aria-controls="dialog">
   <svg class="kpm-guide-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>
    <rect x="9" y="3" width="6" height="4" rx="1"/>
    <path d="m8 11 1 1 2-2m2 1h3m-8 5 1 1 2-2m2 1h3"/>
   </svg>
   查看经营指引
  </button>
 </header>
 <div data-kpm-plot-slot></div>
 </section></div></section>`;
}
function kpmRenderManagementFacts(rows,gradeRows){
 const structure=$('#matrix.kpm-main #matrix-structure-summary .kpm-structure-summary');
 if(structure)structure.innerHTML=kpmManagementStructureView(gradeRows);
}
function kpmRenderManagementOnly(){
 if(!$('#matrix.kpm-main .kpm-management'))return;
 withPeriod('matrix',()=>{const rows=kpmRows();kpmRenderManagementFacts(kpmFilterRows(rows,true,false),kpmFilterRows(rows,false,false))});
}

function kpmGradeDetailTitle(){
 if(kpmSelectedOperating)return kpmGrades[kpmSelectedOperating]+'明细';
 if(kpmSelectedGrade!=='all')return kpmSelectedGrade==='unrated'?'未分级明细':kpmSelectedGrade+'级明细';
 const change=kpmChanges[kpmSelectedChange]??kpmChangeSignals.find(rule=>rule.key===kpmSelectedChange)?.label;
 return (change||'全部产品')+'明细';
}

function kpmSyncGradeSelection(section){
 const heading=section.querySelector('#kpm-details-title'),title=kpmGradeDetailTitle();
 if(heading.textContent!==title)heading.textContent=title;
 const controls=section.querySelectorAll('.kpm-grade-summary [data-kpm-summary-select],.kpm-structure-summary :is([data-kpm-summary-change],[data-kpm-grade],[data-kpm-operating])');
 for(const button of controls){
  const {kpmSummarySelect,kpmSummaryChange,kpmGrade,kpmOperating}=button.dataset;
  const active=kpmSummaryChange?kpmChangeSelected(kpmSummaryChange):
   kpmGradeSelected(kpmGrade??kpmOperating??button.value,Boolean(kpmOperating)||kpmSummarySelect==='operating');
  const pressed=String(active);
  if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
  if(kpmSummarySelect)button.closest('tr').toggleAttribute('data-selected',active);
  else button.classList.toggle('active',active);
 }
}

document.addEventListener('click',event=>{
 const summary=event.target.closest('#matrix.kpm-main [data-kpm-summary-change]');
 if(summary){
  const key=summary.dataset.kpmSummaryChange;kpmSelectedGrade='all';kpmSelectedOperating=null;
  if(kpmSelectedChange===key){kpmSelectedChange='all';kpmPage.value=1;kpmRenderGradeSelection();}else kpmSelectChangeFilter(key);
 }
});
document.addEventListener('product-todos-updated',kpmRenderManagementOnly);
