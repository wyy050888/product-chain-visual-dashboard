// 店铺与产品使用同一套六平台字段，事件筛选、统计与明细共用原因口径。
function sdViolationDetail(m,event){
 const product=m.products[0]?.product||{spuId:m.shop.shopId,spuCode:'—',name:m.shop.name,brand:m.shop.brand};
 const types={fine:'罚款',frozen:'资金冻结',offShelf:'下架',drop:'掉权',limited:'限单'};
 const detail=upViolationDetail(product,{...event,shopId:m.shop.shopId,shopName:m.shop.name,platform:m.shop.channel,type:types[event.type]});
 return {...detail,shop:m.shop.name,object:event.object+'\n'+event.objectId,number:event.id,status:event.status,reason:event.reason,action:event.result,
  description:event.reason+'；'+event.result,subject:event.objectId,period:['frozen','offShelf','drop','limited'].includes(event.type)?event.date+' 起；结束时间待核实':'—',
  appealDeadline:'—',appeal:'待核实',advice:event.reasonType==='quality'?'按记录中的违规对象和品质原因核对，提交整改结果':'按记录中的违规对象、原因和状态核对，回填处理结果'};
}
function sdViolationMetrics(m,state){
 const qualityOnly=state.violationQualityOnly!==false,excludeReviewed=state.violationExcludeReviewed!==false;
 const c=rpShopPeriodFacts(m.shop,state.start,state.end,qualityOnly,excludeReviewed),range=riskRange(state.start,state.end),p=rpShopPeriodFacts(m.shop,range.previousStart,range.previousEnd,qualityOnly,excludeReviewed);
 return ['violations',...rpShopMetricKeys(m.shop.channel)].map(key=>{
  if(key==='problemSpus')return rpShopProblemField(m.shop,state.end,range.previousEnd);
  const name=key==='violations'?'违规次数':sdEventNames[key];
  const money=['fine','frozen'].includes(key);
  return {key,name,value:money?pfMoneyYuan(c[key]):c[key]+'次',tone:money?rpQualityAmountTone(c[key]):'',...(money?{target:c[key+'Count']+'次',targetTone:'rp-quality-gray'}:rpCountComparison(c[key],p[key]))};
 });
}
// 两类链接明细复用榜单浮层，数量、字段与指标值保持同源。
function sdPddLinkDetails(shop,end){
 if(shop.channel!=='拼多多')return '';
 const groups=rpPddLinkGroups(shop,end);if(!groups.all.length)return '<section class="sd-core-links"><h3>拼多多核心链接考核</h3><p class="muted">未配置核心链接</p></section>';
 const tables=['red','yellow',...(groups.unknown.length?['unknown']:[])].map(tone=>`<section class="sd-pdd-links" data-sd-link-tone="${tone}" aria-label="${tone==='red'?'红灯':tone==='yellow'?'黄灯':'待补数据'}链接明细">${rpPddLinkTable(shop,tone,end,true)}</section>`).join('');
 return `<section class="sd-core-links" aria-labelledby="sd-core-links-title"><h3 id="sd-core-links-title">拼多多核心链接考核</h3>${tables}</section>`;
}
function sdMountViolations(root,m,state){
 const host=root.querySelector('[data-up-panel="violations"]');state.violationType||='all';
 if(!rpShopMetricAllowed(state.violationType,m.shop.channel))state.violationType='all';
 const metrics=sdViolationMetrics(m,state),types=rpShopMetricKeys(m.shop.channel).filter(key=>key!=='problemSpus').map(key=>[key,sdEventNames[key]]);
 host.innerHTML=`<div class="sd-violation-stats" style="--sd-violation-metrics:${metrics.length}">${metrics.map(upQualityMetric).join('')}</div><div class="sd-violation-filters"><input type="search" placeholder="搜索违规对象 / 编号 / 原因" aria-label="搜索店铺违规" value="${esc(state.violationQuery||'')}"><div>${[['all','全部'],...types].map(([key,label])=>`<button class="btn small ${state.violationType===key?'active':''}" data-sd-type="${key}" aria-pressed="${state.violationType===key}">${label}</button>`).join('')}</div>${rpViolationDetailChecks('sd',state)}</div><div class="up-table" data-sd-violation-table></div><div data-sd-violation-pager></div>${sdPddLinkDetails(m.shop,state.end)}`;
 const grid=host.querySelector('[data-sd-violation-table]'),pager=host.querySelector('[data-sd-violation-pager]');
 const columns=upViolationColumns[m.shop.channel],headers=[...columns.map(([label])=>label),...rpViolationReviewHeaders];
 const fill=()=>{
  const q=(state.violationQuery||'').trim().toLowerCase();
  const rows=m.events.filter(e=>(state.violationQualityOnly===false||e.reasonType==='quality')
   &&(state.violationExcludeReviewed===false||!rpViolationIsReviewed(e))
   &&(state.violationType==='all'||e.type===state.violationType)
   &&(!q||[e.object,e.objectId,e.id,e.reason].join(' ').toLowerCase().includes(q)));
  const cells=rows.map(event=>{
   const detail=sdViolationDetail(m,event);
   return [...columns.map(([,key])=>{
    if(key==='shop')return upViolationShopCell(detail);
    if(key==='object')return upViolationObjectCell(event.object,event.objectId);
    return `<span class="sd-violation-cell">${esc(detail[key]??'—')}</span>`;
   }),...rpViolationReviewCells(event)];
  });
  upMountTable(grid,pager,headers,cells,'当前筛选下暂无违规条目');
  if(!rows.length)grid.insertAdjacentHTML('afterbegin',table(headers,[]).replace(/<tbody>[\s\S]*?<\/tbody>/,'<tbody></tbody>'));
 };
 const refresh=()=>{host.querySelector('.sd-violation-stats').innerHTML=sdViolationMetrics(m,state).map(upQualityMetric).join('');fill()};
 host.querySelector('input[type=search]').oninput=e=>{state.violationQuery=e.target.value;fill()};
 host.querySelector('[data-sd-violation-quality]').onchange=e=>{state.violationQualityOnly=e.target.checked;refresh()};
 host.querySelector('[data-sd-violation-exclude-reviewed]').onchange=e=>{state.violationExcludeReviewed=e.target.checked;refresh()};
 rpMountViolationReview(grid,refresh,1);
 for(const button of host.querySelectorAll('[data-sd-type]'))button.onclick=()=>{state.violationType=button.dataset.sdType;sdMountViolations(root,m,state)};
 fill();
}
