// 计划是链群的数量目标，没有对应的项目名单。
function qcInitiationPlan(period,type,category,filter){
 if(type!=='all'||filter.owner)return {available:false,total:null};
 const chain=category==='厨房'?'厨电':category;
 const members=ltCategories.flatMap((label,i)=>{
  if(!qcIncludesChain('cost-benefit',label)||(chain!=='all'&&label!==chain))return [];
  const cells=ltCorrectionPlans.map(({kind})=>ltTargetFor(ltQualityStage,[i],period,false,undefined,kind).value);
  return [{label,cells,total:ltAggregate(cells).value}];
 });
 const values=ltCorrectionPlans.map((_,i)=>ltAggregate(members.map(row=>row.cells[i])).value);
 const grouped=Object.fromEntries(ltCorrectionPlans.map(({kind},i)=>[kind,values[i]]));
 return {available:members.length>0,members,...grouped,total:ltAggregate(values).value};
}
function qcPlanBreakdown(plan){
 if(!plan.available)return '<p class="pt-message">计划按链群和普通、专项维护，当前筛选范围没有独立目标。</p>';
 const cells=(name,nums)=>`<tr><th scope="row">${esc(name)}</th>${nums.map(n=>`<td>${n==null?'—':fmt(n)}</td>`).join('')}</tr>`;
 return ptTable('计划立项分解',['链群','普通整改','专项整改','合计'],
  plan.members.map(row=>cells(row.label,[...row.cells,row.total])).join('')+
  cells('汇总',[plan.普通,plan.专项,plan.total]));
}
function qcInitiationRows(rows){
 return ptTable('整改立项项目',['产品名称','链群','整改类型','实际立项日','品质','操作'],rows.map(row=>
  `<tr><th scope="row">${esc(row.product?.name||row.spuCode||'—')}</th>
   <td>${esc(row.category)}</td><td>${projectTypeBadge("品质整改",row.correctionType)}</td><td>${esc(row.started||'—')}</td>
   <td>${esc(row.owner||'—')}</td><td><button type="button" class="link" data-qc-product="${esc(row.id)}">查看</button></td></tr>`
 ).join('')||'<tr><td colspan="6" class="cec-empty">暂无项目</td></tr>');
}
