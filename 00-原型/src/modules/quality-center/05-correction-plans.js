// 与产品规划共享整体整改目标，月度按对应季度拆分。
function qcInitiationPlan(period,type,category,filter={}){
 if(type!=='all'||filter.owner||category!=='all'||!ltCategories.every(c=>qcIncludesChain('cost-benefit',c)))return {available:false,total:null};
 const grouped=Object.fromEntries(ltCorrectionPlans.map(item=>[
  item.kind,ltPlanPeriod(period.year,-1,ltPlans.indexOf(item),period)
 ]));
 return {available:true,...grouped,total:ltAggregate(Object.values(grouped)).value};
}
function qcPlanBreakdown(plan){
 if(!plan.available)return '<p class="pt-message">当前范围没有独立目标。</p>';
 return ptTable('计划立项分解',['统计范围','普通整改','专项整改','合计'],
  '<tr><th scope="row">公司整体</th>'+[plan.普通,plan.专项,plan.total].map(n=>`<td>${n==null?'—':fmt(n)}</td>`).join('')+'</tr>');
}
function qcInitiationRows(rows){
 return ptTable('整改立项项目',['产品名称','链群','整改类型','实际立项日','品质','操作'],rows.map(row=>
  `<tr><th scope="row">${esc(row.product?.name||row.spuCode||'—')}</th>
   <td>${esc(row.category)}</td><td>${projectTypeBadge("品质整改",row.correctionType)}</td><td>${esc(row.started||'—')}</td>
   <td>${esc(row.owner||'—')}</td><td><button type="button" class="link" data-qc-product="${esc(row.id)}">查看</button></td></tr>`
 ).join('')||'<tr><td colspan="6" class="cec-empty">暂无项目</td></tr>');
}
