// 筛选集中在汇总表上方；整体随父抽屉快照恢复，详情返回不重建状态。
function nspAssessmentMetricTabs(){
 const tabs=document.createElement('span');
 tabs.className='nsp-assessment-title-controls';
 tabs.innerHTML='<span class="period-segment" role="group" aria-label="考核指标"><button type="button" data-nsp-metric="sales">销售成功</button><button type="button" data-nsp-metric="returns">退货达标</button></span>'+nspKpiHelp('考核区别');
 return tabs;
}
function nspAssessmentHeaderHTML(period){
 const years=dashboardYears(2,period.year).filter(y=>y<=Number(DATA_CUTOFF.slice(0,4)));
 return '<select data-nsp-assess-year aria-label="考核年份">'+years.map(y=>'<option value="'+y+'" '+(y===period.year?'selected':'')+'>'+y+'年</option>').join('')+'</select><span class="period-segment" role="group" aria-label="考核视图">'+[['quarter','季度总览'],['year','年度考核']].map(([key,label])=>'<button type="button" data-nsp-assess-kind="'+key+'" aria-pressed="'+(period.mode===key)+'">'+label+'</button>').join('')+'</span>';
}
// 保留年份触发器和周期按钮，期间变化只更新选项与选中状态，避免重复挂载测量。
function nspRenderAssessmentHeader(host,period){
 const source=host.querySelector('[data-nsp-assess-year]');
 if(!source){host.innerHTML=nspAssessmentHeaderHTML(period);return}
 const template=document.createElement('template');template.innerHTML=nspAssessmentHeaderHTML(period);
 const nextYear=template.content.querySelector('[data-nsp-assess-year]');
 const optionsKey=select=>JSON.stringify([...select.options].map(o=>[o.value,o.textContent,o.disabled]));
 if(optionsKey(source)!==optionsKey(nextYear))source.replaceChildren(...nextYear.options);
 if(source.value!==String(period.year))source.value=String(period.year);
 for(const button of host.querySelectorAll('[data-nsp-assess-kind]')){const selected=String(button.dataset.nspAssessKind===period.mode);if(button.getAttribute('aria-pressed')!==selected)button.setAttribute('aria-pressed',selected)}

}
// 数据行变化保留表头、排序按钮和用户列宽，避免重新初始化整张表。
function nspRenderAssessmentTable(host,markup,sort){
 const current=host.querySelector(':scope>table');
 if(!current||!markup.startsWith('<table'))host.innerHTML=markup;
 else{const template=document.createElement('template');template.innerHTML=markup;const next=template.content.querySelector('table');
  if(current.tHead.rows[0].cells.length!==next.tHead.rows[0].cells.length)host.replaceChildren(next);
  else current.tBodies[0].replaceChildren(...next.tBodies[0].children);
 }
 nspAssessmentSortAria(host,sort);
}
function nspAssessmentResultTabs(data){
 const total=data.rows.length,success=data.summary.success;
 const returns=data.assessment.metric==='returns';
 return [['all','全部纳入',total],['success',returns?'达标':'成功',success],['failure',returns?'未达标':'不成功',total-success]].map(([key,label,count])=>({key,label:label+' '+count}));
}
// 上市季度取实际上市日期，独立于当前考核周期。
function nspAssessmentLaunchQuarterTag(launch){
 if(!uiPeriodValidDate(launch))return '<span class="muted">—</span>';
 const year=launch.slice(0,4),quarter=Math.ceil(Number(launch.slice(5,7))/3);
 return `<span class="nsp-launch-quarter" data-launch-quarter="${quarter}" data-launch-year="${year}">${year.slice(-2)}/Q${quarter}</span>`;
}
function nspReturnDetailCells(product){
 const {member,main,returnTarget,receivedTarget,passed}=product.returnAssessment;
 const selected={...product,spuId:member.spuId,members:[member],primarySales:{channel:main.platform}};
 const actual=(rate,target,kind)=>{
  const rule=rpQualityReturnRule(rate,target,kind);
  const value='<span class="'+rule.tone+'">'+upPercent(rate)+'</span>';
  if(!rule.target)return value;
  const comparison=rpTargetText({...rule,target:'偏差 '+rpDeviationGapText(rate-target)});
  return value+'<small class="nsp-return-gap '+rule.targetTone+'">'+comparison+'</small>';
 };
 return [nspSpuCell(selected),esc(product.shortName),upMoney(main.gsvCents),
  upPercent(returnTarget),actual(main.returnRate,returnTarget,'return'),upPercent(receivedTarget),
  actual(main.receivedRate,receivedTarget,'received'),upPercent(upUnreceivedRate(main)),
  passed?'<span class="green">达标</span>':'<span class="red">未达标</span>',nspSpuPicker(selected,true)];
}
function nspAssessmentDetailCells(product,assessment){
 if(product.returnAssessment)return nspReturnDetailCells(product);
 const {success,approval,facts}=product.successAssessment;
 const status=success?(approval?'特批成功':'成功'):'不成功';
 const statusTitle=approval?status+' · '+approval.reason:status;
 const identity=nspSpuCell(product,{
  leading:`<span class="nsp-assessment-status" data-success="${success}" role="img" aria-label="${status}" title="${esc(statusTitle)}"></span>`
 });
 const details=product.primarySales;
 const unitPrice=(cents,rule)=>Number.isFinite(cents)?`<span data-preserve-terms title="${primaryChannelRule}&#10;${esc(rule)}">${fmt(cents/100,2)}元</span>`:'—';
 return [identity,esc(product.shortName),esc(product.actualLaunch||'—'),product.days==null?'—':product.days+'天',
  upMoney(facts.gsvCents),upPercent(facts.profitRate),upPercent(facts.returnRate),
  unitPrice(details?.priceCents,'统计期内，主销渠道原始销量最高的SKU在筛选截止日的指导价'),nspAssessmentLaunchQuarterTag(product.actualLaunch),
  unitPrice(details?.supplyCents,'统计期内，主销渠道原始销量最高的SKU在筛选截止日的渠道供价'),nspApprovalActions(product,assessment)];
}
const nspAssessmentPreviousProfile=drawerProfile;
drawerProfile=function(body,title){
 const root=body.querySelector(':scope>.nsp-assessment');if(!root)return nspAssessmentPreviousProfile(body,title);
 return {root,entries:[{node:root,key:'shared'}],tabs:[],activeKey:'shared'};
};
