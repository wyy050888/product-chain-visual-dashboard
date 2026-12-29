const stRoute=procurementTargetPages[0].route;
function stInput(value,scope,label){
 const input=`<input type="number" min="${scope.type==='standards'?1:0}" max="99999" step="1" class="lt-target-input" value="${value??''}" placeholder="请输入整数" data-st-value="${esc(JSON.stringify({year:stEditor.year,...scope}))}" aria-label="${esc(label)}">`;
 return smTargetCell(input,'家',value);
}
function stSummary(values){const total=stTotal(values);return total===null?'<span class="lt-unconfigured">未配置</span>':`<span class="lt-amount">${fmt(total)}</span>`}
function stRenderFeedback(){$('#st-error').textContent=stEditor.error}
function stOverviewEditor(){
 const {year,tier,mode}=stEditor;
 const buttons=(name,items,active)=>Object.entries(items).map(([id,label])=>
  `<button type="button" data-st-${name}="${id}" class="${active===id?'active':''}" aria-pressed="${active===id}">${label}</button>`).join('');
 const fields={newAdmitted:'新准入',newCooperation:'新合作'};
 if(tier==='machine')Object.assign(fields,{ecosystem:'新增生态链供应商数量',strategic:'新增战略供应商数量',core:'新增核心供应商数量'});
 const columns=Array.from({length:mode==='month'?12:mode==='quarter'?4:1},(_,i)=>{
  const value=i+1,label=mode==='month'?value+'月':mode==='quarter'?'Q'+value:year+'年';
  return {value,label,goals:scpTierGoals(tier,{mode,year,value})};
 });
 const body=Object.entries(fields).map(([key,label])=>'<tr><th scope="row">'+label+'</th>'+columns.map(c=>
  '<td>'+stInput(c.goals[key],{type:'summary',tier,mode,period:c.value,key},scpTierLabels[tier]+c.label+label+'目标数量')+'</td>').join('')+'</tr>').join('');
 return `<div class="st-tier-toolbar"><div class="period-segment">${buttons('tier',scpTierLabels,tier)}</div>
 <div class="period-segment">${buttons('mode',{month:'月',quarter:'季',year:'年'},mode)}</div></div>
 <div class="st-overview-scroll"><table class="cec-table st-overview" aria-label="${scpTierLabels[tier]}汇总目标">
 <thead><tr><th>指标</th>${columns.map(c=>'<th>'+c.label+'</th>').join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
}
function stPrimaryTargets(values){
 const rows=[...scpProjectTypes.flatMap(type=>scpProjectStages.map(([,label,key])=>['每个项目供应商引入（'+type+'）',label,scpStageKey(type,key)])),
 ['每个三级类目（累计）','总准入','categoryAdmitted'],['每个三级类目（累计）','总合作','categoryCooperation']].map(([scope,label,key])=>[scope,label,stInput(values.standards[key],{type:'standards',key},scope+label+'目标数量')]);
 const body=rows.map(([scope,label,input],index)=>{
  const first=index===0||rows[index-1][0]!==scope;let span=1;
  while(rows[index+span]?.[0]===scope)span++;
  return `<tr>${first?`<th scope="${span>1?'rowgroup':'row'}" rowspan="${span}">${scope}</th>`:''}<td>${label}</td><td>${input}</td></tr>`;
 }).join('');
 return `<h3>项目及类目维度目标</h3><table class="cec-table st-primary-table" aria-label="一级供应商目标"><thead><tr><th>适用范围</th><th>指标</th><th>目标数量</th></tr></thead><tbody>${body}</tbody></table>`;
}
function stRenderPage(){
 $('#st-year').value=String(stEditor.year);
 const values=stYear(stEditor.year);
 $('#st-table').innerHTML=stOverviewEditor()+(stEditor.tier==='machine'?stPrimaryTargets(values):stMaterialTargetsView());
 stRenderFeedback();
}
registerProcurementTarget({
 id:'st-target-page',
 controls:`<label class="lt-year-field"><select id="st-year" aria-label="目标年度">${stYears.map(year=>`<option value="${year}">${year}年</option>`).join('')}</select></label>`,
 markup:`<section class="lt-panel"><div id="st-error" role="alert"></div><div id="st-table" tabindex="0" aria-label="供应商目标配置表"></div></section>`,
 onShow(){stEditor.error='';stRenderPage()}
});
