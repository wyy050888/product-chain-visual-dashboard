// 榜单按全平台判级。相同结束日可对应不同的统计起点和门槛。
const rpGradeCache=boundedCache(4);
function rpRankingGrade(record){
 const identity=upIdentity(record);
 if(!identity)return 'unrated';
 const mode=kpmGradeMode(periodFor('risk'));
 const end=riskRange().end,key=mode+'|'+end+'|'+upRuleRevision;
 let rows=rpGradeCache.get(key);if(!rows){rows=new Map();rpGradeCache.set(key,rows)}
 const id=identity.spuId;
 if(!rows.has(id))rows.set(id,kpmGradeAssessment(identity,end,'all',mode).level||'unrated');
 return rows.get(id);
}
function rpRankingGradeMarkup(record){
 const grade=rpRankingGrade(record);
 return grade==='unrated'?'':'<span class="rp-product-grade '+grade+'" data-rp-grade="'+grade+'">'+grade+'</span>';
}

window.dashboardRankingGradeSnapshot=()=>rpWithListPeriod(()=>{
 const host=document.querySelector('.rp-list-table');if(!host)return null;const k=Number(host.dataset.rpKind),filters=rpSavedFilters(k);
 return {kind:k,filters:{...filters},rows:rpFilterRows(k,rpListRows(k),filters).map(r=>({spuId:upIdentity(rpProduct(r)||r).spuId,grade:rpRankingSupportsGrade(k)?rpRankingGrade(r):null}))};
});
