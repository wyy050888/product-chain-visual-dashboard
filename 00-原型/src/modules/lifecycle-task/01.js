

// 期间汇总共读按品链月度事实；不保留旧八渠道的计划、完成率或拆分规则。
lifeMonth=function(stage,month,p=periodFor()){const items=channels.map((_,channel)=>lifeChannelMonth(stage,channel,month,p));return{target:targetSum(items.map(x=>x.target)),actual:targetSum(items.map(x=>x.actual))}};
function lifeChannelRows(stage,p=periodFor()){
 const b=bounds(p),actualMonths=months(p),yearMonths=months(p,true);
 return channels.map((name,c)=>({name,target:targetSum(Array.from({length:b.last-b.first+1},(_,i)=>lifeChannelMonth(stage,c,b.first+i,p).target)),actual:targetSum(actualMonths.map(m=>lifeChannelMonth(stage,c,m,p).actual)),yearTarget:targetSum(Array.from({length:12},(_,i)=>lifeChannelMonth(stage,c,i+1,p).target)),yearActual:targetSum(yearMonths.map(m=>lifeChannelMonth(stage,c,m,p).actual))}));
}
function lifeSumRows(rows,name='公司整体'){return{name,...Object.fromEntries(['target','actual','yearTarget','yearActual'].map(k=>[k,targetSum(rows.map(r=>r[k]))]))}}
lifeData=function(stage){return ltDashboardActive()?ltSelectedTotals(stage):lifeSumRows(lifeChannelRows(stage))};
function lifeChainRows(stage,p=periodFor()){return ltDashboardActive()?ltDashboardRows(stage,p):lifeBaseChainRows(stage,p)}
function lifeBaseChainRows(stage,p=periodFor()){
 const b=bounds(p),actualMonths=new Set(months(p)),yearMonths=new Set(months(p,true)),rows=chains.map(name=>({name,target:0,actual:0,yearTarget:0,yearActual:0}));
 for(let month=1;month<=12;month++){
  const facts=lifeChainMonthFacts(stage,month,p);
  rows.forEach((row,i)=>{const fact=facts[i];row.yearTarget+=fact.target;if(month>=b.first&&month<=b.last)row.target+=fact.target;if(actualMonths.has(month))row.actual+=fact.actual;if(yearMonths.has(month))row.yearActual+=fact.actual});
 }return rows;
}
function renderLife(){
 ltRenderChainTabs();
 const combined=!$('#lifecycle').hidden;
 $('#lifetabs').style.display=combined?'none':'';
 if(combined)lifeView='chain';
 withPeriod('lifecycle',()=>{
  const period=periodFor(),annual=period.mode==='year',summary=lifeData(lifeIndex);
  const rows=lifeView==='summary'?[summary]:lifeView==='chain'?lifeChainRows(lifeIndex).filter((_,index)=>!combined||ltChainMatches(index)):lifeChannelRows(lifeIndex);
  ltMainCards(period);
  $('#lifetitle').textContent=lifeNames[lifeIndex];
  const columns=ltComparisonColumns(rows,annual);
  const headers=[combined?'链群':'业务维度',...(columns.current?[word()+'目标',word()+'实际完成',word()+'达成率']:[word()+'实际完成']),
   ...(annual?[]:columns.year?['年度目标','年度累计完成','年度达成率']:['年度累计完成'])];
  const cells=row=>ltMainCells(row,annual,columns);
  let content=table(headers,rows.map(cells));
  if(combined&&ltChainScope()==='all'){
   const summaryRow=`<tr class="life-summary-row" data-life-summary>${cells({...summary,name:'汇总'}).map(v=>`<td>${v}</td>`).join('')}</tr>`;
   content=content.replace('<tbody>','<tbody>'+summaryRow);
  }else if(!combined&&lifeView!=='summary')content=content.replace('</table>',`<tfoot><tr>${cells({...summary,name:'合计'}).map(v=>`<td>${v}</td>`).join('')}</tr></tfoot></table>`);
  $('#lifetable').innerHTML=content;
  decorateModule('lifecycle');
 });
}
window.dashboardLifecycleSnapshot=()=>withPeriod('lifecycle',()=>({period:{...periodFor()},stage:lifeIndex,view:lifeView,chainFilter:ltChainScope(),filteredChains:lifeChainRows(lifeIndex).filter((_,index)=>ltChainMatches(index)),summary:lifeData(lifeIndex),channels:lifeChannelRows(lifeIndex),chains:lifeChainRows(lifeIndex)}));
