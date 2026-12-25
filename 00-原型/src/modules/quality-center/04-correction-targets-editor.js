const qcTargetRoute='#system-correction-targets';
const qcTargetPage=smRegisterPage({route:qcTargetRoute,id:'qc-target-page',title:'品质中心目标',group:'目标管理',menuOrder:40,markup:`
 <header class="lt-page-head sm-target-head">
  <h2 class="sm-page-title">品质中心目标</h2>
  <div class="sm-page-tabs" role="tablist" aria-label="品质中心目标">
   <button type="button" role="tab" id="qc-correction-tab" aria-controls="qc-correction-target-panel" aria-selected="true" tabindex="0">整改目标</button>
   <button type="button" role="tab" id="qc-violation-tab" aria-controls="qc-violation-target-panel" aria-selected="false" tabindex="-1">违规考核</button>
   <button type="button" role="tab" id="qc-role-tab" aria-controls="qc-role-target-panel" aria-selected="false" tabindex="-1">岗位目标</button>
  </div>
  <label class="lt-year-field"><select aria-label="目标年度" id="qc-target-year"></select></label>
 </header>
 <section class="lt-panel"><div id="qc-target-error" class="red" role="alert" hidden></div>
  <div id="qc-correction-target-panel" role="tabpanel" aria-labelledby="qc-correction-tab" class="cec-table-scroll">
   <table class="cec-table" aria-label="整改目标配置"><thead><tr><th scope="col">指标</th><th scope="col">年度目标（万元）</th></tr></thead><tbody>
   ${qcCorrectionTargetFields.map(([key,label])=>`<tr><td><label for="qc-target-${key}">${label}目标</label></td><td><input id="qc-target-${key}" class="lt-target-input" data-qc-annual-target="${key}" inputmode="decimal" placeholder="未配置"></td></tr>`).join('')}
   </tbody></table>
  </div>
  <div id="qc-violation-target-panel" role="tabpanel" aria-labelledby="qc-violation-tab" class="cec-table-scroll" hidden>
   <table class="cec-table" aria-label="违规考核配置"><thead><tr><th scope="col">指标</th><th scope="col">年度考核次数</th></tr></thead><tbody>
   ${qcViolationTargetFields.map(([key,label])=>`<tr><td><label for="qc-violation-target-${key}">${label}</label></td><td><input id="qc-violation-target-${key}" class="lt-target-input" data-qc-violation-target="${key}" inputmode="numeric" placeholder="未配置"></td></tr>`).join('')}
   </tbody></table>
  </div>
  <div id="qc-role-target-panel" role="tabpanel" aria-labelledby="qc-role-tab" hidden></div>
 </section>`,onShow(){
  const year=pcPeoplePeriod(qcCostState.mode,qcCostState.date||dashboardSyncDate()).year;
  const select=$('#qc-target-year');
  select.innerHTML=dashboardYears(1,year).map(value=>`<option value="${value}">${value}年</option>`).join('');
  select.value=String(year);
  qcRenderTargetInputs();
 }});
smBindTabs(qcTargetPage,qcTargetPage.querySelector('.sm-page-tabs'),()=>qcTargetFeedback(''));

function qcRenderTargetInputs(){
 const year=Number($('#qc-target-year').value);
 for(const input of qcTargetPage.querySelectorAll('[data-qc-annual-target],[data-qc-violation-target]')){
  const key=input.dataset.qcAnnualTarget??'violation.'+input.dataset.qcViolationTarget;
  input.parentElement.querySelector('[data-annual-op]')?.remove();
  input.insertAdjacentHTML('beforebegin',annualSelect(year,key,input.labels[0].textContent));
 }
 $('#qc-role-target-panel').innerHTML=qcRoleTargetTable(year);
 for(const input of qcTargetPage.querySelectorAll('[data-qc-annual-target]')){
  const cents=qcAnnualCorrectionTarget(year,input.dataset.qcAnnualTarget);
  input.value=cents===null?'':qcTargetWanFormat.format(cents/qcCentsPerWan);
  input.removeAttribute('aria-invalid');
 }
 for(const input of qcTargetPage.querySelectorAll('[data-qc-violation-target]')){
  input.value=qcAnnualViolationTarget(year,input.dataset.qcViolationTarget)??'';
  input.removeAttribute('aria-invalid');
 }
 qcTargetFeedback('');
}
function qcTargetFeedback(message){
 const alert=$('#qc-target-error');alert.textContent=message;alert.hidden=!message;
}
function qcRefreshCorrectionComparison(){
 $('#qc-cost-benefit')?.dispatchEvent(new Event('correction-target-change'));
}
function qcRefreshViolationSummary(){
 if($('#riskrail [data-rp-board="0"] .rp-quality-summary'))renderRisks([0]);
}
qcTargetPage.addEventListener('change',event=>{
 const input=event.target;
 if(input.dataset.annualOp){
  if(persistAnnualOp(input,$('#qc-target-year').value,$('#qc-target-error'))){
   qcTargetFeedback('');qcRefreshCorrectionComparison();qcRefreshViolationSummary();qualityEntryView?.qcPaintPeople?.(true);
  }
  return;
 }
 if(input.dataset.qcRoleGoal)return qcUpdateRoleTarget(input);
 if(input.id==='qc-target-year'){qcRenderTargetInputs();return}
 const violation=input.hasAttribute('data-qc-violation-target'),metric=violation?input.dataset.qcViolationTarget:input.dataset.qcAnnualTarget;
 if(!metric)return;
 const year=Number($('#qc-target-year').value);
 const error=(violation?qcSaveViolationTarget:qcSaveCorrectionTarget)(year,metric,input.value);
 input.setAttribute('aria-invalid',String(Boolean(error)));
 qcTargetFeedback(error);
 if(!error)(violation?qcRefreshViolationSummary:qcRefreshCorrectionComparison)();
});
window.addEventListener('lifecycle-targets-updated',qcRefreshCorrectionComparison);
window.addEventListener('storage',event=>{
 const operators=event.key?.startsWith(ptPrefix+'operators/');
 if(operators||event.key===null||event.key.startsWith(ptPrefix+'quality/'))qualityEntryView?.qcPaintPeople?.(true);
 if(operators||event.key===null||event.key.startsWith(qcCorrectionTargetPrefix))qcRefreshCorrectionComparison();
 if(operators||event.key===null||event.key.startsWith(qcViolationTargetPrefix))qcRefreshViolationSummary();
});
